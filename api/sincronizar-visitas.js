
const VERCEL = 'https://api.vercel.com/v1/query/web-analytics/visits'
const INICIO = '2025-01-01'     // antes de que existiera la web
const DIAS_POR_TANDA = 31       // días que se procesan en cada llamada
const RESINCRONIZAR = 3         // los últimos días se vuelven a pedir (el de hoy está incompleto)
const FECHA = /^\d{4}-\d{2}-\d{2}$/

const SB_URL = () => process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const SB_ANON = () => process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const SB_SERVICE = () => process.env.SUPABASE_SERVICE_ROLE_KEY

const iso = d => d.toISOString().slice(0, 10)
const sumarDias = (f, n) => { const d = new Date(`${f}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
const diasEntre = (a, b) => Math.round((new Date(`${b}T00:00:00Z`) - new Date(`${a}T00:00:00Z`)) / 86400000)

async function autorizado(req) {
  const auth = req.headers.authorization || ''
  if (process.env.CRON_SECRET && auth === `Bearer ${process.env.CRON_SECRET}`) return true   // el cron de Vercel
  if (!auth.startsWith('Bearer ') || !SB_URL() || !SB_ANON()) return false
  const r = await fetch(`${SB_URL()}/auth/v1/user`, { headers: { apikey: SB_ANON(), Authorization: auth } })
  return r.ok                                                                                   // el admin con sesión
}

async function vercel(ruta, params) {
  const q = new URLSearchParams({ projectId: process.env.VERCEL_PROJECT_ID, ...params })
  if (process.env.VERCEL_TEAM_ID) q.set('teamId', process.env.VERCEL_TEAM_ID)
  const r = await fetch(`${VERCEL}/${ruta}?${q}`, { headers: { Authorization: `Bearer ${process.env.VERCEL_ACCESS_TOKEN}` } })
  const cuerpo = await r.json().catch(() => ({}))
  if (!r.ok) { const e = new Error(cuerpo?.error?.message || `Vercel respondió ${r.status}`); e.status = r.status; throw e }
  return cuerpo.data
}

const sb = (ruta, opciones = {}) => fetch(`${SB_URL()}/rest/v1/${ruta}`, {
  ...opciones,
  headers: { apikey: SB_SERVICE(), Authorization: `Bearer ${SB_SERVICE()}`, 'Content-Type': 'application/json', ...(opciones.headers || {}) },
})

async function guardar(tabla, conflicto, filas) {
  for (let i = 0; i < filas.length; i += 500) {
    const r = await sb(`${tabla}?on_conflict=${conflicto}`, {
      method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(filas.slice(i, i + 500)),
    })
    if (!r.ok) throw new Error(`No se pudo guardar en ${tabla}: ${(await r.text()).slice(0, 200)}`)
  }
}

async function ultimaGuardada() {
  const r = await sb('visitas_dia?select=fecha&order=fecha.desc&limit=1')
  const j = r.ok ? await r.json() : []
  return j[0]?.fecha || null
}

async function enParalelo(items, n, fn) {
  const salida = []
  let i = 0
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; salida[k] = await fn(items[k]) }
  }))
  return salida
}

const rango = (d, h) => ({ since: `${d}T00:00:00.000Z`, until: `${h}T23:59:59.999Z` })

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (!(await autorizado(req))) return res.status(401).json({ error: 'No autorizado' })
  const faltan = ['VERCEL_ACCESS_TOKEN', 'VERCEL_PROJECT_ID', 'SUPABASE_SERVICE_ROLE_KEY'].filter(k => !process.env[k])
  if (faltan.length || !SB_URL()) return res.status(500).json({ error: `Faltan variables de entorno: ${[...faltan, ...(SB_URL() ? [] : ['VITE_SUPABASE_URL'])].join(', ')}` })

  try {
    // Solo el total de siempre (para la tarjeta del panel)
    if (req.query.solo_total) return res.status(200).json({ total: await vercel('count', {}) })

    const hoy = iso(new Date())
    const hasta = FECHA.test(req.query.hasta || '') ? req.query.hasta : hoy
    let desde = req.query.desde
    if (!FECHA.test(desde || '')) {
      const ultima = await ultimaGuardada()
      desde = ultima ? sumarDias(ultima, -RESINCRONIZAR) : INICIO
    }
    if (desde > hasta) return res.status(200).json({ desde, hasta: desde, siguiente: null, dias: 0, paginas: 0 })

    const finTanda = diasEntre(desde, hasta) >= DIAS_POR_TANDA ? sumarDias(desde, DIAS_POR_TANDA - 1) : hasta
    let aviso = null
    let desdeReal = desde

    let serie
    try {
      serie = await vercel('aggregate', { ...rango(desdeReal, finTanda), by: 'day', limit: '100' })
    } catch (e) {
      // Si Vercel no deja pedir fechas tan antiguas (plan Hobby), probamos con lo que sí permite
      const limite = sumarDias(hoy, -30)
      if ([400, 402, 403].includes(e.status) && desdeReal < limite) {
        desdeReal = limite
        aviso = 'Vercel no permite consultar fechas tan antiguas con tu plan; se guardó lo que sí estaba disponible.'
        serie = finTanda >= desdeReal ? await vercel('aggregate', { ...rango(desdeReal, finTanda), by: 'day', limit: '100' }) : []
      } else throw e
    }

    const dias = (serie || []).filter(f => (f.pageviews || 0) > 0 || (f.visitors || 0) > 0)
      .map(f => ({ fecha: String(f.timestamp).slice(0, 10), pageviews: f.pageviews || 0, visitantes: f.visitors || 0, actualizado: new Date().toISOString() }))
    await guardar('visitas_dia', 'fecha', dias)

    // Páginas de cada día con visitas
    const filasPagina = []
    await enParalelo(dias, 8, async d => {
      const pags = await vercel('aggregate', { ...rango(d.fecha, d.fecha), by: 'requestPath', limit: '100' })
      ;(pags || []).forEach(p => {
        if (p.requestPath) filasPagina.push({ fecha: d.fecha, ruta: p.requestPath, pageviews: p.pageviews || 0, visitantes: p.visitors || 0 })
      })
    })
    await guardar('visitas_pagina_dia', 'fecha,ruta', filasPagina)

    const siguiente = finTanda < hasta ? sumarDias(finTanda, 1) : null
    res.status(200).json({ desde: desdeReal, hasta: finTanda, siguiente, dias: dias.length, paginas: filasPagina.length, aviso })
  } catch (e) {
    res.status(502).json({ error: e.message })
  }
}
