import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { supabase } from '../../lib/supabase'

// Panel de visitas. Las visitas se copian cada día desde Vercel Analytics a tu
// Supabase (tablas visitas_dia y visitas_pagina_dia), así que se conservan para
// siempre y se pueden ver con cualquier rango de fechas.

const VERDE = '#4E9E47', LIMA = '#9DC41A', AZUL = '#60A5FA'

const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const restar = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d) }
const nf = n => (n == null ? '—' : Math.round(n).toLocaleString('es-ES'))
const diasEntre = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000) + 1
const fechaLarga = f => new Date(`${f}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })
const fechaCorta = f => new Date(`${f}T00:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })

function lunesDe(f) {
  const d = new Date(`${f}T00:00:00`)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return iso(d)
}
function clave(f, por) {
  if (por === 'week') return lunesDe(f)
  if (por === 'month') return f.slice(0, 7)
  return f
}
function etiqueta(k, por) {
  if (por === 'month') return new Date(`${k}-01T00:00:00`).toLocaleDateString('es-ES', { month: 'short', year: '2-digit' })
  if (por === 'week') return `Sem. ${fechaCorta(k)}`
  return fechaCorta(k)
}

async function leerTodo(tabla, columnas) {
  const filas = []
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase.from(tabla).select(columnas).order('fecha').range(desde, desde + 999)
    if (error) throw error
    filas.push(...data)
    if (data.length < 1000) return filas
  }
}

function Tarjeta({ titulo, valor, detalle, color = '#fff' }) {
  return (
    <div className="card" style={{ padding: '14px 16px', minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: 'var(--gris-500)' }}>{titulo}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, fontWeight: 800, color, margin: '4px 0 2px' }}>{valor}</div>
      <div style={{ fontSize: 12, color: 'var(--gris-500)' }}>{detalle}</div>
    </div>
  )
}

function TooltipOscuro({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#1F2937', border: '1px solid #374151', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ color: '#9CA3AF', marginBottom: 6 }}>{label}</div>
      {payload.map(p => <div key={p.dataKey} style={{ color: p.color, fontWeight: 700 }}>{p.name}: {nf(p.value)}</div>)}
    </div>
  )
}

export default function Visitas() {
  const [dias, setDias] = useState(null)          // todas las filas de visitas_dia
  const [error, setError] = useState('')
  const [preset, setPreset] = useState('30')
  const [desde, setDesde] = useState(restar(29))
  const [hasta, setHasta] = useState(iso(new Date()))
  const [por, setPor] = useState('auto')
  const [paginas, setPaginas] = useState([])
  const [total, setTotal] = useState(null)        // total de siempre según Vercel
  const [sync, setSync] = useState({ estado: 'idle', texto: '' })
  const sincronizando = useRef(false)

  const cargarDias = useCallback(async () => {
    try { setDias(await leerTodo('visitas_dia', 'fecha, pageviews, visitantes')); setError('') }
    catch (e) { setError(e.message || 'No se pudieron leer las visitas guardadas. ¿Has ejecutado visitas.sql en Supabase?') }
  }, [])

  const llamar = useCallback(async params => {
    const { data: { session } } = await supabase.auth.getSession()
    const r = await fetch(`/api/sincronizar-visitas?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${session?.access_token || ''}` } })
    if (!(r.headers.get('content-type') || '').includes('application/json')) throw new Error('local')
    const j = await r.json()
    if (!r.ok) throw new Error(j.error || 'Error al sincronizar')
    return j
  }, [])

  // Copia de Vercel a Supabase por tandas (para poder recuperar meses de golpe).
  const sincronizar = useCallback(async (opciones = {}) => {
    if (sincronizando.current) return
    sincronizando.current = true
    setSync({ estado: 'trabajando', texto: 'Actualizando visitas…' })
    try {
      let params = opciones.desde ? { desde: opciones.desde } : {}
      let aviso = ''
      for (let i = 0; i < 40; i++) {
        const j = await llamar(params)
        if (j.aviso) aviso = j.aviso
        if (!j.siguiente) break
        setSync({ estado: 'trabajando', texto: `Guardando histórico… hasta ${fechaLarga(j.hasta)}` })
        params = { desde: j.siguiente }
      }
      try { setTotal((await llamar({ solo_total: '1' })).total) } catch { /* el total es opcional */ }
      await cargarDias()
      setSync({ estado: 'ok', texto: aviso || 'Visitas al día' })
    } catch (e) {
      setSync({
        estado: 'error',
        texto: e.message === 'local'
          ? 'Sincronización no disponible en local (solo en la web publicada). Se muestran los datos ya guardados.'
          : e.message,
      })
    } finally {
      sincronizando.current = false
    }
  }, [llamar, cargarDias])

  useEffect(() => { cargarDias().then(() => sincronizar()) }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  const primera = dias?.[0]?.fecha
  const ultima = dias?.[dias.length - 1]?.fecha

  const elegirPreset = p => {
    setPreset(p)
    setHasta(iso(new Date()))
    setDesde(p === 'todo' ? (primera || restar(29)) : restar(Number(p) - 1))
  }
  useEffect(() => { if (preset === 'todo' && primera) setDesde(primera) }, [primera, preset])

  const enRango = useMemo(() => (dias || []).filter(d => d.fecha >= desde && d.fecha <= hasta), [dias, desde, hasta])
  const nDias = Math.max(1, diasEntre(desde, hasta))
  const agrupacion = por !== 'auto' ? por : nDias <= 45 ? 'day' : nDias <= 200 ? 'week' : 'month'

  const serie = useMemo(() => {
    const m = new Map()
    enRango.forEach(d => {
      const k = clave(d.fecha, agrupacion)
      const a = m.get(k) || { k, Visitas: 0, Visitantes: 0 }
      a.Visitas += d.pageviews; a.Visitantes += d.visitantes
      m.set(k, a)
    })
    return [...m.values()].sort((a, b) => a.k.localeCompare(b.k)).map(a => ({ ...a, fecha: etiqueta(a.k, agrupacion) }))
  }, [enRango, agrupacion])

  const visitasPeriodo = enRango.reduce((a, d) => a + d.pageviews, 0)
  const visitantesPeriodo = enRango.reduce((a, d) => a + d.visitantes, 0)
  const guardadas = (dias || []).reduce((a, d) => a + d.pageviews, 0)
  const mejor = enRango.reduce((m, d) => (!m || d.pageviews > m.pageviews ? d : m), null)

  useEffect(() => {
    if (!dias) return
    let cancel = false
    supabase.rpc('visitas_top_paginas', { p_desde: desde, p_hasta: hasta, p_limite: 15 })
      .then(({ data }) => { if (!cancel) setPaginas(data || []) })
    return () => { cancel = true }
  }, [desde, hasta, dias])

  const maxPag = Math.max(1, ...paginas.map(p => Number(p.pageviews)))
  const totalPag = paginas.reduce((a, p) => a + Number(p.pageviews), 0)

  const PRESETS = [['7', '7 días'], ['30', '30 días'], ['90', '3 meses'], ['365', '12 meses'], ['todo', 'Todo el histórico']]

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Visitas</h2>
          <p>Todas las visitas de la web, guardadas día a día en tu base de datos</p>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" disabled={sync.estado === 'trabajando'} onClick={() => sincronizar()}>
          {sync.estado === 'trabajando' ? 'Actualizando…' : 'Actualizar ahora'}
        </button>
      </div>

      {sync.texto && (
        <p style={{ fontSize: 12, margin: '0 0 12px', color: sync.estado === 'error' ? '#F87171' : 'var(--gris-500)' }}>
          {sync.estado === 'ok' && ultima ? `${sync.texto}. Guardado hasta el ${fechaLarga(ultima)}.` : sync.texto}
        </p>
      )}

      {error ? (
        <div className="card" style={{ padding: 16, borderColor: '#F87171' }}>
          <b style={{ color: '#F87171' }}>No se pueden mostrar las visitas</b>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gris-400)' }}>{error}</p>
        </div>
      ) : !dias ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : dias.length === 0 ? (
        <div className="card" style={{ padding: 16 }}>
          <b>Todavía no hay visitas guardadas</b>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--gris-400)' }}>
            {sync.estado === 'trabajando' ? 'Se están copiando desde Vercel, espera un momento.' : 'Pulsa "Actualizar ahora" para copiarlas desde Vercel.'}
          </p>
        </div>
      ) : (
        <>
          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {PRESETS.map(([id, label]) => (
                <button key={id} type="button" onClick={() => elegirPreset(id)} className={`btn btn-sm ${preset === id ? 'btn-primary' : 'btn-ghost'}`}>{label}</button>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label>Desde</label>
                <input type="date" value={desde} max={hasta} onChange={e => { setPreset('personalizado'); setDesde(e.target.value) }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label>Hasta</label>
                <input type="date" value={hasta} min={desde} max={iso(new Date())} onChange={e => { setPreset('personalizado'); setHasta(e.target.value) }} />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label>Agrupar por</label>
                <select value={por} onChange={e => setPor(e.target.value)}>
                  <option value="auto">Automático</option>
                  <option value="day">Día</option>
                  <option value="week">Semana</option>
                  <option value="month">Mes</option>
                </select>
              </div>
            </div>
            <p style={{ fontSize: 12, color: 'var(--gris-500)', margin: '10px 0 0' }}>
              Hay datos guardados desde el {fechaLarga(primera)} hasta el {fechaLarga(ultima)}.
            </p>
          </div>

          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', marginBottom: 16 }}>
            <Tarjeta titulo="Visitas totales" valor={nf(total?.pageviews ?? guardadas)} color={LIMA} detalle={total ? 'Desde que se activó Analytics' : 'Todas las guardadas'} />
            <Tarjeta titulo="Visitas del periodo" valor={nf(visitasPeriodo)} color={AZUL} detalle={`${nDias} ${nDias === 1 ? 'día' : 'días'} elegidos`} />
            <Tarjeta titulo="Visitantes del periodo" valor={nf(visitantesPeriodo)} detalle="Suma de personas de cada día" />
            <Tarjeta titulo="Media diaria" valor={nf(visitasPeriodo / nDias)} detalle="Visitas por día en el periodo" />
            <Tarjeta titulo="Mejor día" valor={mejor ? nf(mejor.pageviews) : '—'} detalle={mejor ? fechaLarga(mejor.fecha) : 'Sin datos'} />
          </div>

          <div className="card" style={{ padding: 16, marginBottom: 16 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, marginBottom: 10 }}>
              Visitas {agrupacion === 'day' ? 'por día' : agrupacion === 'week' ? 'por semana' : 'por mes'}
            </div>
            {serie.length === 0 ? (
              <div className="empty-state"><p>Sin datos en estas fechas.</p></div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <AreaChart data={serie} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="vis-g" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor={LIMA} stopOpacity={0.45} />
                      <stop offset="1" stopColor={LIMA} stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="fecha" tick={{ fill: '#6B7280', fontSize: 11 }} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} allowDecimals={false} />
                  <Tooltip content={<TooltipOscuro />} />
                  <Area type="monotone" dataKey="Visitas" stroke={LIMA} strokeWidth={2.5} fill="url(#vis-g)" />
                  <Area type="monotone" dataKey="Visitantes" stroke={AZUL} strokeWidth={2} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            )}
            <p style={{ fontSize: 12, color: 'var(--gris-500)', margin: '8px 0 0' }}>
              <b style={{ color: LIMA }}>Visitas</b> son páginas vistas (si alguien mira 5 páginas, son 5). <b style={{ color: AZUL }}>Visitantes</b> son personas distintas cada día:
              si una persona vuelve otro día, cuenta de nuevo.
            </p>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Páginas más vistas</div>
            {paginas.length === 0 ? (
              <div className="empty-state"><p>Sin datos en estas fechas.</p></div>
            ) : paginas.map((p, i) => (
              <div key={p.ruta} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderTop: i ? '1px solid var(--gris-800)' : 'none' }}>
                <span style={{ width: 22, fontSize: 12, color: 'var(--gris-500)', fontWeight: 700 }}>{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.ruta === '/' ? 'Inicio' : p.ruta}</div>
                  <div style={{ height: 5, borderRadius: 99, background: 'var(--gris-800)', marginTop: 4, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${(Number(p.pageviews) / maxPag) * 100}%`, background: VERDE }} />
                  </div>
                </div>
                <div style={{ textAlign: 'right', minWidth: 70 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>{nf(Number(p.pageviews))}</div>
                  <div style={{ fontSize: 11, color: 'var(--gris-500)' }}>{totalPag ? Math.round((Number(p.pageviews) / totalPag) * 100) : 0}%</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}