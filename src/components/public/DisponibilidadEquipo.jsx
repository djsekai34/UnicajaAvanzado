import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'

// Disponibilidad del equipo: bajas del último partido, bajas largas, tabla por
// jugador (partidos perdidos por motivo) y el balance del equipo con y sin
// cada jugador. Carga las ausencias por su cuenta; usa los partidos, stats y
// jugadores que ya tiene la página (así respeta los filtros).

const MIN_MUESTRA = 3   // por debajo de estos partidos "sin él", el dato es poco fiable
const BAJA_LARGA = 2    // partidos seguidos fuera para considerarla "baja larga"
const VERDE = '#4E9E47', ROJO = '#F87171', AMBAR = '#FBBF24'

function slugify(nombre) {
  return nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}
const pct = (v, d) => (v + d > 0 ? Math.round((v / (v + d)) * 100) : null)
const signo = v => (v > 0 ? '+' : '') + v

const th = { textAlign: 'right', padding: '8px 10px', fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF', whiteSpace: 'nowrap', borderBottom: '1px solid #374151' }
const td = { textAlign: 'right', padding: '9px 10px', fontSize: 13, color: '#E5E7EB', whiteSpace: 'nowrap', borderBottom: '1px solid #1F2937' }

function Chip({ jugador, texto, color = ROJO }) {
  return (
    <Link to={`/${slugify(jugador.nombre)}`} style={{
      display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', padding: '6px 10px',
      border: `1px solid ${color}55`, borderRadius: 999, background: '#111827', fontSize: 12,
    }}>
      <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: '#6B7280' }}>#{jugador.dorsal}</span>
      <span style={{ fontWeight: 600, color: '#E5E7EB' }}>{jugador.nombre}</span>
      <span style={{ color, fontWeight: 600 }}>{texto}</span>
    </Link>
  )
}

export default function DisponibilidadEquipo({ partidos, stats, jugadores }) {
  const [ausencias, setAusencias] = useState([])
  const idsClave = partidos.map(p => p.id).sort((a, b) => a - b).join(',')

  useEffect(() => {
    if (!idsClave) { setAusencias([]); return }
    let cancel = false
    supabase.from('ausencias').select('jugador_id, partido_id, motivo').in('partido_id', idsClave.split(',').map(Number))
      .then(({ data }) => { if (!cancel) setAusencias(data || []) })
    return () => { cancel = true }
  }, [idsClave])

  const calc = useMemo(() => {
    const porId = Object.fromEntries(jugadores.map(j => [j.id, j]))
    // Partidos "reales" del equipo: los que tienen alguna stat metida.
    const conStats = new Set(stats.map(s => s.partido_id))
    const juegos = partidos.filter(p => conStats.has(p.id)).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
    const resultado = p => (p.puntos_unicaja != null && p.puntos_rival != null ? p.puntos_unicaja > p.puntos_rival : null)

    const jugo = new Set(stats.map(s => `${s.jugador_id}-${s.partido_id}`))
    const aus = new Map()   // `${jugador}-${partido}` -> motivo
    ausencias.forEach(a => { if (porId[a.jugador_id]) aus.set(`${a.jugador_id}-${a.partido_id}`, a.motivo || 'Sin motivo') })

    const filas = jugadores.map(j => {
      let pj = 0, conV = 0, conD = 0, sinV = 0, sinD = 0, sinN = 0
      const motivos = {}
      juegos.forEach(p => {
        const k = `${j.id}-${p.id}`
        const g = resultado(p)
        if (jugo.has(k)) {
          pj++
          if (g === true) conV++; else if (g === false) conD++
        } else if (aus.has(k)) {
          sinN++
          motivos[aus.get(k)] = (motivos[aus.get(k)] || 0) + 1
          if (g === true) sinV++; else if (g === false) sinD++
        }
      })
      // Baja larga: partidos seguidos fuera contando desde el más reciente.
      let seguidos = 0, motivoActual = null
      for (let i = juegos.length - 1; i >= 0; i--) {
        const k = `${j.id}-${juegos[i].id}`
        if (jugo.has(k)) break
        if (!aus.has(k)) break
        if (seguidos === 0) motivoActual = aus.get(k)
        seguidos++
      }
      return { j, pj, conV, conD, sinN, sinV, sinD, motivos, seguidos, motivoActual }
    }).filter(f => f.pj > 0 || f.sinN > 0)

    const ultimo = juegos[juegos.length - 1] || null
    const bajasUltimo = ultimo ? jugadores.filter(j => aus.has(`${j.id}-${ultimo.id}`)).map(j => ({ j, motivo: aus.get(`${j.id}-${ultimo.id}`) })) : []
    return {
      filas: filas.sort((a, b) => b.sinN - a.sinN || (a.j.dorsal ?? 0) - (b.j.dorsal ?? 0)),
      ultimo, bajasUltimo,
      largas: filas.filter(f => f.seguidos >= BAJA_LARGA).sort((a, b) => b.seguidos - a.seguidos),
      hayAusencias: aus.size > 0,
    }
  }, [partidos, stats, jugadores, ausencias])

  if (!calc.hayAusencias) return null
  const { filas, ultimo, bajasUltimo, largas } = calc

  const caja = { background: '#1F2937', border: '1px solid #374151', borderRadius: 12, padding: '14px 16px', minWidth: 0 }
  const tituloCaja = { fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 10 }

  return (
    <>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', marginBottom: 12 }}>
        <div style={caja}>
          <div style={tituloCaja}>Bajas del último partido{ultimo ? ` · ${ultimo.es_local === false ? '@' : 'vs'} ${ultimo.rival}` : ''}</div>
          {bajasUltimo.length === 0
            ? <p style={{ fontSize: 13, color: '#9CA3AF', margin: 0 }}>No hubo bajas registradas: jugó toda la plantilla.</p>
            : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{bajasUltimo.map(b => <Chip key={b.j.id} jugador={b.j} texto={b.motivo} />)}</div>}
        </div>
        <div style={caja}>
          <div style={tituloCaja}>Bajas largas</div>
          {largas.length === 0
            ? <p style={{ fontSize: 13, color: '#9CA3AF', margin: 0 }}>Nadie lleva {BAJA_LARGA} o más partidos seguidos sin jugar.</p>
            : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {largas.map(f => <Chip key={f.j.id} jugador={f.j} color={AMBAR} texto={`${f.seguidos} seguidos · ${f.motivoActual}`} />)}
              </div>}
        </div>
      </div>

      <div className="card" style={{ padding: '14px 16px', marginBottom: 8 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 4 }}>Disponibilidad y equipo con / sin cada jugador</div>
        <p style={{ fontSize: 12, lineHeight: 1.6, color: '#9CA3AF', margin: '0 0 10px' }}>
          <b style={{ color: '#D1D5DB' }}>Con</b>: balance del equipo (victorias-derrotas) en los partidos que jugó.{' '}
          <b style={{ color: '#D1D5DB' }}>Sin</b>: balance en los partidos que faltó con baja registrada.{' '}
          Si hay menos de {MIN_MUESTRA} partidos sin él, el dato es poco fiable y se marca con *.
        </p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 620 }}>
            <thead><tr>
              <th style={{ ...th, textAlign: 'left' }}>Jugador</th><th style={th}>Jugó</th><th style={th}>Faltó</th>
              <th style={{ ...th, textAlign: 'left' }}>Motivos</th><th style={th}>Con</th><th style={th}>Sin</th><th style={th}>Diferencia</th>
            </tr></thead>
            <tbody>
              {filas.map(f => {
                const pCon = pct(f.conV, f.conD), pSin = pct(f.sinV, f.sinD)
                const dif = pCon != null && pSin != null ? pCon - pSin : null
                const pocos = f.sinV + f.sinD < MIN_MUESTRA
                return (
                  <tr key={f.j.id}>
                    <td style={{ ...td, textAlign: 'left' }}>
                      <Link to={`/${slugify(f.j.nombre)}`} style={{ textDecoration: 'none', display: 'inline-flex', gap: 8 }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: '#6B7280' }}>#{f.j.dorsal}</span>
                        <span style={{ fontWeight: 600, color: '#E5E7EB' }}>{f.j.nombre}</span>
                      </Link>
                    </td>
                    <td style={td}>{f.pj}</td>
                    <td style={{ ...td, color: f.sinN ? ROJO : '#6B7280', fontWeight: f.sinN ? 700 : 400 }}>{f.sinN || '—'}</td>
                    <td style={{ ...td, textAlign: 'left', color: '#9CA3AF' }}>
                      {Object.entries(f.motivos).map(([m, n]) => `${m} ×${n}`).join(' · ') || '—'}
                    </td>
                    <td style={td}>{f.conV}-{f.conD}{pCon != null && <span style={{ color: '#6B7280' }}> ({pCon}%)</span>}</td>
                    <td style={td}>{f.sinV + f.sinD > 0 ? <>{f.sinV}-{f.sinD}<span style={{ color: '#6B7280' }}> ({pSin}%){pocos ? ' *' : ''}</span></> : '—'}</td>
                    <td style={{ ...td, fontWeight: 700, color: dif == null ? '#6B7280' : dif > 0 ? VERDE : dif < 0 ? AMBAR : '#9CA3AF', opacity: pocos ? 0.55 : 1 }}>
                      {dif == null ? '—' : `${signo(dif)}%`}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p style={{ fontSize: 11, color: '#6B7280', margin: '10px 0 0' }}>
          Diferencia = % de victorias con él menos % sin él. Si es positiva, el equipo gana más cuando juega. Solo cuentan los partidos con marcador.
        </p>
      </div>
    </>
  )
}
