import { useMemo } from 'react'
import { Link } from 'react-router-dom'

// Quinteto ideal de la afición sobre media pista de parquet (mismo estilo que
// la página de Quintetos). Recibe la lista de notas de mejor a peor:
// [{ j: jugador, nota: number, n: votos (0 si no aplica) }].
// Se monta un jugador por posición (principal o secundaria) con la mejor suma
// de notas; si no se puede cubrir alguna posición, se ponen los 5 mejor
// valorados en los huecos que queden libres.

const VERDE = '#4E9E47', LIMA = '#9DC41A', AMBAR = '#FBBF24', ROJO = '#F87171'
const colorNota = n => (n >= 8 ? LIMA : n >= 6.5 ? VERDE : n >= 5 ? AMBAR : ROJO)
const fmt = n => Number(n).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const primerNombre = n => (n || '').split(' ')[0]
function slugify(nombre) {
  return nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}
const norm = p => (p || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// Posición en la cancha (% del ancho/alto). La canasta está arriba.
const HUECOS = {
  base:        { x: 50, y: 76, label: 'Base' },
  escolta:     { x: 82, y: 58, label: 'Escolta' },
  alero:       { x: 18, y: 58, label: 'Alero' },
  'ala-pivot': { x: 66, y: 30, label: 'Ala-Pívot' },
  pivot:       { x: 34, y: 30, label: 'Pívot' },
}
const SLOTS = Object.keys(HUECOS)

function montar(items) {
  const cands = items.slice(0, 9)
  const puede = (x, slot) => norm(x.j.posicion) === slot || norm(x.j.posicion_secundaria) === slot
  let mejor = null
  const usado = new Set()
  const elegido = []
  const rec = (i, total, prim) => {
    if (i === SLOTS.length) {
      const score = total + prim * 0.001
      if (!mejor || score > mejor.score) mejor = { score, lista: [...elegido] }
      return
    }
    cands.forEach((x, k) => {
      if (usado.has(k) || !puede(x, SLOTS[i])) return
      usado.add(k); elegido.push({ x, slot: SLOTS[i] })
      rec(i + 1, total + x.nota, prim + (norm(x.j.posicion) === SLOTS[i] ? 1 : 0))
      usado.delete(k); elegido.pop()
    })
  }
  rec(0, 0, 0)
  if (mejor) return { porPosicion: true, fichas: mejor.lista.map(({ x, slot }) => ({ ...x, hueco: HUECOS[slot] })) }

  // Respaldo: los 5 mejores en su hueco si está libre, y el resto en los que sobren.
  const libres = new Set(SLOTS)
  const top = items.slice(0, 5)
  const fichas = []
  const sobrantes = []
  top.forEach(x => {
    const s = SLOTS.find(sl => norm(x.j.posicion) === sl && libres.has(sl))
    if (s) { libres.delete(s); fichas.push({ ...x, hueco: HUECOS[s] }) } else sobrantes.push(x)
  })
  sobrantes.forEach(x => {
    const s = SLOTS.find(sl => norm(x.j.posicion_secundaria) === sl && libres.has(sl)) || SLOTS.find(sl => libres.has(sl))
    libres.delete(s); fichas.push({ ...x, hueco: HUECOS[s] })
  })
  return { porPosicion: false, fichas }
}

// Media pista de parquet (vista cenital, canasta arriba). SVG puro.
function Cancha() {
  const l = { stroke: '#FFFFFF', strokeWidth: 3, fill: 'none' }
  const tablas = Array.from({ length: 20 }, (_, i) => i)
  return (
    <svg viewBox="0 0 500 470" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} aria-hidden="true">
      <defs>
        <linearGradient id="qi-madera" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#D9A25E" />
          <stop offset="1" stopColor="#C58A45" />
        </linearGradient>
        <radialGradient id="qi-luz" cx="50%" cy="35%" r="75%">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.28" />
        </radialGradient>
      </defs>
      <rect x="0" y="0" width="500" height="470" fill="url(#qi-madera)" />
      {tablas.map(i => (
        <g key={i}>
          <rect x={i * 25} y="0" width="25" height="470" fill={i % 2 ? '#8A5A24' : '#FFFFFF'} fillOpacity={i % 2 ? 0.1 : 0.05} />
          <line x1={i * 25} y1="0" x2={i * 25} y2="470" stroke="#7A4A16" strokeOpacity="0.35" strokeWidth="1" />
          {[0, 1, 2, 3].map(k => {
            const y = ((i * 37 + k * 118) % 470)
            return <line key={k} x1={i * 25} y1={y} x2={i * 25 + 25} y2={y} stroke="#7A4A16" strokeOpacity="0.3" strokeWidth="1" />
          })}
        </g>
      ))}
      <rect x="170" y="2" width="160" height="188" fill="#2F7A3E" fillOpacity="0.9" />
      <path d="M190 190 A60 60 0 0 0 310 190 Z" fill="#2F7A3E" fillOpacity="0.9" />
      <path d="M210 52 A40 40 0 0 0 290 52 Z" fill="#1F5A2C" fillOpacity="0.9" />
      <rect x="0" y="0" width="500" height="470" fill="url(#qi-luz)" />
      <rect x="2" y="2" width="496" height="466" {...l} />
      <rect x="170" y="2" width="160" height="188" {...l} />
      <path d="M190 190 A60 60 0 0 1 310 190" {...l} />
      <path d="M190 190 A60 60 0 0 0 310 190" {...l} strokeDasharray="8 7" />
      <path d="M30 2 L30 140 A237 237 0 0 0 470 140 L470 2" {...l} />
      <path d="M210 52 A40 40 0 0 0 290 52" {...l} />
      <path d="M190 468 A60 60 0 0 1 310 468" {...l} />
      <line x1="220" y1="40" x2="280" y2="40" stroke="#F3F4F6" strokeWidth="5" strokeLinecap="round" />
      <line x1="250" y1="40" x2="250" y2="43" stroke="#F3F4F6" strokeWidth="3" />
      <circle cx="250" cy="52" r="9" stroke="#F97316" strokeWidth="3.5" fill="none" />
    </svg>
  )
}

export default function QuintetoIdeal({ items }) {
  const { porPosicion, fichas } = useMemo(() => (items.length >= 5 ? montar(items) : { fichas: [] }), [items])
  if (fichas.length < 5) return null
  const media = fichas.reduce((a, f) => a + f.nota, 0) / fichas.length

  return (
    <div style={{ background: 'linear-gradient(180deg, #131c2d 0%, #0d1522 100%)', border: '1px solid #374151', borderRadius: 14, padding: 14, margin: '0 auto 8px', maxWidth: 530 }}>
      <style>{`
        .qi-pizarra { position: relative; width: 100%; max-width: 470px; margin: 0 auto; aspect-ratio: 500 / 470; border-radius: 12px; overflow: hidden; border: 1px solid #374151; }
        .qi-jug { position: absolute; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; width: 82px; text-align: center; text-decoration: none; }
        .qi-ficha { position: relative; width: 50px; height: 50px; border-radius: 50%; border-width: 3px; border-style: solid; background: #1F2937; display: flex; align-items: center; justify-content: center; font-family: var(--font-display); font-weight: 700; font-size: 13px; color: #9DC41A; box-shadow: 0 6px 14px rgba(0,0,0,.55); }
        .qi-foto { position: absolute; inset: 0; border-radius: 50%; background-size: cover; background-position: center top; background-repeat: no-repeat; }
        .qi-nota { position: absolute; right: -10px; bottom: -5px; min-width: 28px; height: 19px; padding: 0 5px; border-radius: 99px; color: #0D0D0D; font-size: 11.5px; font-weight: 800; display: flex; align-items: center; justify-content: center; border: 2px solid #102a17; }
        .qi-nombre { margin-top: 5px; font-size: 11px; font-weight: 700; color: #fff; background: rgba(13,13,13,.72); padding: 1px 6px; border-radius: 99px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .qi-pos { margin-top: 1px; font-size: 9px; text-transform: uppercase; letter-spacing: .6px; color: #fff; font-weight: 700; text-shadow: 0 1px 3px #000, 0 0 6px #000; }
        @media (max-width: 560px) {
          .qi-jug { width: 60px; }
          .qi-ficha { width: 36px; height: 36px; font-size: 11px; }
          .qi-nombre { font-size: 9px; padding: 1px 5px; }
          .qi-pos { display: none; }
        }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '4px 12px', fontSize: 12, color: '#9CA3AF', marginBottom: 10 }}>
        <span>
          {porPosicion
            ? 'El mejor valorado de cada posición'
            : 'Los cinco mejor valorados'}
        </span>
        <span style={{ whiteSpace: 'nowrap' }}>Nota media del cinco: <b style={{ color: colorNota(media) }}>{fmt(media)}</b></span>
      </div>

      <div className="qi-pizarra">
        <Cancha />
        {fichas.map(f => (
          <Link key={f.j.id} to={`/${slugify(f.j.nombre)}`} className="qi-jug" style={{ left: `${f.hueco.x}%`, top: `${f.hueco.y}%` }}>
            <div className="qi-ficha" style={{ borderColor: colorNota(f.nota) }}>
              {f.j.foto_url
                ? <div className="qi-foto" role="img" aria-label={f.j.nombre} style={{ backgroundImage: `url("${f.j.foto_url}")` }} />
                : <span>#{f.j.dorsal}</span>}
              <b className="qi-nota" style={{ background: colorNota(f.nota) }}>{fmt(f.nota)}</b>
            </div>
            <div className="qi-nombre">{primerNombre(f.j.nombre)}</div>
            <div className="qi-pos">{f.hueco.label}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
