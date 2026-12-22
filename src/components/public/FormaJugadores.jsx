import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

// "En forma y en baja": compara lo que ha hecho cada jugador en sus últimos 5
// partidos jugados con su media de toda la temporada (en los partidos que se
// están viendo con los filtros). Solo entran jugadores con partidos suficientes.

const ULTIMOS = 5      // partidos recientes que se miran
const MIN_PJ = 8       // partidos jugados mínimos para poder compararlo
const UMBRAL = 15      // % de cambio a partir del cual se considera forma / baja
const MAX_LISTA = 4    // máximo de jugadores que salen en cada lista
const VERDE = '#4E9E47', ROJO = '#F87171', GRIS = '#9CA3AF'

const METRICAS = [
  { key: 'pts', label: 'PTS', nombre: 'puntos', valor: s => s.pts || 0, minMedia: 3 },
  { key: 'reb', label: 'REB', nombre: 'rebotes', valor: s => s.rt ?? ((s.ro || 0) + (s.rd || 0)), minMedia: 1.5 },
  { key: 'ast', label: 'AST', nombre: 'asistencias', valor: s => s.as_ || 0, minMedia: 1 },
  { key: 'val', label: 'VAL', nombre: 'valoración', valor: s => s.val || 0, minMedia: 3 },
]

function slugify(nombre) {
  return nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}
const f1 = v => v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const media = a => a.reduce((x, y) => x + y, 0) / a.length

function Fila({ f, color, flecha, metrica }) {
  return (
    <Link to={`/${slugify(f.j.nombre)}`} style={{
      display: 'flex', alignItems: 'center', gap: 10, padding: '9px 0', textDecoration: 'none', borderTop: '1px solid #1F2937',
    }}>
      <span style={{ width: 26, fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 12, color: '#6B7280' }}>#{f.j.dorsal}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.j.nombre}</div>
        <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>
          Temporada {f1(f.temp)} {metrica.label} · últimos {ULTIMOS}: <b style={{ color: '#E5E7EB' }}>{f1(f.reciente)}</b>
        </div>
      </div>
      <div style={{ textAlign: 'right', fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 18, color, whiteSpace: 'nowrap' }}>
        {flecha} {f.cambio > 0 ? '+' : ''}{Math.round(f.cambio)}%
      </div>
    </Link>
  )
}

function Columna({ titulo, color, flecha, filas, metrica, vacio }) {
  return (
    <div className="card" style={{ padding: '14px 16px', minWidth: 0 }}>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color, marginBottom: 6 }}>{titulo}</div>
      {filas.length === 0
        ? <p style={{ fontSize: 12.5, color: '#6B7280', margin: '6px 0 0' }}>{vacio}</p>
        : filas.map(f => <Fila key={f.j.id} f={f} color={color} flecha={flecha} metrica={metrica} />)}
    </div>
  )
}

export default function FormaJugadores({ partidos, stats, jugadores }) {
  const [clave, setClave] = useState('pts')
  const metrica = METRICAS.find(m => m.key === clave)

  const { enForma, enBaja, estables, elegibles } = useMemo(() => {
    const orden = Object.fromEntries(
      [...partidos].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || a.id - b.id).map((p, i) => [p.id, i])
    )
    const porJ = {}
    stats.forEach(s => {
      if (!(s.min > 0) || orden[s.partido_id] == null) return
      ;(porJ[s.jugador_id] ||= []).push(s)
    })
    const res = []
    jugadores.forEach(j => {
      const st = (porJ[j.id] || []).sort((a, b) => orden[a.partido_id] - orden[b.partido_id])
      if (st.length < MIN_PJ) return
      const todos = st.map(metrica.valor)
      const temp = media(todos)
      if (temp < metrica.minMedia) return        // medias muy bajas dan porcentajes sin sentido
      const reciente = media(todos.slice(-ULTIMOS))
      res.push({ j, pj: st.length, temp, reciente, cambio: ((reciente - temp) / temp) * 100 })
    })
    return {
      elegibles: res.length,
      enForma: res.filter(r => r.cambio >= UMBRAL).sort((a, b) => b.cambio - a.cambio).slice(0, MAX_LISTA),
      enBaja: res.filter(r => r.cambio <= -UMBRAL).sort((a, b) => a.cambio - b.cambio).slice(0, MAX_LISTA),
      estables: res.filter(r => Math.abs(r.cambio) < UMBRAL).sort((a, b) => Math.abs(a.cambio) - Math.abs(b.cambio)),
    }
  }, [partidos, stats, jugadores, metrica])

  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        {METRICAS.map(m => (
          <button key={m.key} type="button" onClick={() => setClave(m.key)} className={`btn btn-sm ${clave === m.key ? 'btn-primary' : 'btn-ghost'}`}>{m.label}</button>
        ))}
      </div>

      {elegibles === 0 ? (
        <div className="empty-state card"><p>Todavía no hay jugadores con al menos {MIN_PJ} partidos jugados para poder comparar su forma.</p></div>
      ) : (
        <>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', marginBottom: 12 }}>
            <Columna titulo="En forma" color={VERDE} flecha="▲" filas={enForma} metrica={metrica} vacio={`Nadie sube más de un ${UMBRAL}% sobre su media en ${metrica.nombre}.`} />
            <Columna titulo="Se mantienen" color={GRIS} flecha="=" filas={estables} metrica={metrica} vacio={`Todos han cambiado más de un ${UMBRAL}% en ${metrica.nombre}.`} />
            <Columna titulo="En baja" color={ROJO} flecha="▼" filas={enBaja} metrica={metrica} vacio={`Nadie baja más de un ${UMBRAL}% por debajo de su media en ${metrica.nombre}.`} />
          </div>
        </>
      )}

      <div style={{ background: '#111827', border: '1px solid #1F2937', borderLeft: '3px solid #4E9E47', borderRadius: 10, padding: '12px 14px', fontSize: 12.5, lineHeight: 1.7, color: '#9CA3AF' }}>
        <b style={{ color: '#E5E7EB' }}>Cómo leerlo.</b> Para cada jugador se compara su media de {metrica.nombre} en sus últimos {ULTIMOS} partidos
        jugados con su media de toda la temporada. Ejemplo: si promedia 10 de {metrica.label} en la temporada y 13 en sus últimos {ULTIMOS}, está un <b style={{ color: '#E5E7EB' }}>+30%</b> y aparece en forma.
        Si sube o baja menos de un {UMBRAL}% se considera que se mantiene, y de cada lado solo se muestran los {MAX_LISTA} que más cambian. Solo cuentan los partidos en los que ha jugado, y entran los jugadores con al menos {MIN_PJ} partidos jugados
        y una media mínima, para que un porcentaje no engañe con números muy pequeños.
      </div>
    </>
  )
}