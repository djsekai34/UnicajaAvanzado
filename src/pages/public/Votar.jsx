import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'
import { useNotasConfig } from '../../hooks/useNotasConfig'
import { sumarMinutos, formatMinutos } from '../../lib/avanzadas'

const OPCIONES = Array.from({ length: 21 }, (_, i) => i / 2)
const fmt = n => String(n).replace('.', ',')
const TITULO = { mitad: 'mitad de temporada', final: 'final de año' }
const MAX_COMENTARIO = 500

function leer(k) { try { return localStorage.getItem(k) } catch { return null } }
function guardar(k, v) { try { localStorage.setItem(k, v) } catch { /* sin almacenamiento: no pasa nada */ } }
function idVotante() {
  let id = leer('unicaja_votante')
  if (!id) {
    id = (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'v' + Date.now() + Math.random().toString(36).slice(2)
    guardar('unicaja_votante', id)
  }
  return id
}

const r1 = v => Math.round(v * 10) / 10
const pctDe = (a, b) => (b > 0 ? r1((a / b) * 100) + '%' : '—')
const fechaLarga = f => new Date(f + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })

// Medias del jugador con los partidos hasta la fecha de corte (si la hay).
function estadisticas(stats, fechaPartido, corte) {
  const st = stats.filter(s => !corte || (fechaPartido[s.partido_id] && fechaPartido[s.partido_id] <= corte))
  const n = st.length
  if (n === 0) return null
  const sum = k => st.reduce((a, s) => a + (s[k] || 0), 0)
  const fga = sum('t2_intentos') + sum('t3_intentos'), fta = sum('tl_intentos')
  const den = 2 * (fga + 0.44 * fta)
  const m = k => r1(sum(k) / n)
  return {
    principales: [
      ['PJ', n], ['MIN', formatMinutos(sumarMinutos(st.map(s => s.min)) / n)], ['PTS', m('pts')],
      ['REB', r1((sum('ro') + sum('rd')) / n)], ['AST', m('as_')], ['REC', m('rec')],
      ['TAP', m('tap')], ['PÉR', m('per')], ['VAL', m('val')],
    ],
    tiro: [
      ['TS%', den > 0 ? r1((sum('pts') / den) * 100) + '%' : '—'],
      ['T2%', pctDe(sum('t2_anotados'), sum('t2_intentos'))],
      ['T3%', pctDe(sum('t3_anotados'), sum('t3_intentos'))],
      ['TL%', pctDe(sum('tl_anotados'), sum('tl_intentos'))],
    ],
  }
}

const caja = { background: '#1F2937', border: '1px solid #374151', borderRadius: 14, padding: 16 }

export default function Votar() {
  const cfg = useNotasConfig()
  const [temporada, setTemporada] = useState(null)
  const [jugadores, setJugadores] = useState([])
  const [cargando, setCargando] = useState(true)
  const [autor, setAutor] = useState('')
  const [votos, setVotos] = useState({})   // jugador_id -> { nota, comentario }
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [faltan, setFaltan] = useState([])
  const [hecho, setHecho] = useState(false)
  const [statsJug, setStatsJug] = useState([])
  const [fechaPartido, setFechaPartido] = useState({})
  const [ficha, setFicha] = useState(null)   // índice del jugador cuya ficha se enseña

  const momento = cfg.votacion === 'mitad' || cfg.votacion === 'final' ? cfg.votacion : null
  const claveVotado = temporada && momento ? `unicaja_votado_${temporada.id}_${momento}` : null

  useEffect(() => {
    if (!cfg.cargado) return
    if (!momento) { setCargando(false); return }
    let cancel = false
    ;(async () => {
      const { data: temps } = await supabase.from('temporadas').select('*').order('id', { ascending: false })
      const t = temps?.find(x => x.activa) || temps?.[0]
      if (!t) { setCargando(false); return }
      const { data: part } = await supabase.from('notas_participantes').select('jugador_id').eq('temporada_id', t.id).eq('momento', momento)
      const ids = (part || []).map(p => p.jugador_id)
      let js = []
      if (ids.length) {
        const r = await supabase.from('jugadores').select('*').eq('temporada_id', t.id).order('dorsal')
        js = (r.data || []).filter(j => ids.includes(j.id))
      }
      const { data: ps } = await supabase.from('partidos').select('id, fecha').eq('temporada_id', t.id)
      let st = []
      if (ps?.length && js.length) {
        const r = await supabase.from('stats').select('*').in('partido_id', ps.map(p => p.id)).in('jugador_id', js.map(j => j.id))
        st = r.data || []
      }
      if (cancel) return
      setFechaPartido(Object.fromEntries((ps || []).map(p => [p.id, p.fecha])))
      setStatsJug(st)
      setTemporada(t); setJugadores(js); setCargando(false)
    })()
    return () => { cancel = true }
  }, [cfg.cargado, momento])

  useEffect(() => { if (claveVotado && leer(claveVotado)) setHecho(true) }, [claveVotado])

  const puestas = useMemo(() => Object.entries(votos).filter(([, v]) => v.nota !== '' && v.nota != null), [votos])
  const cambiar = (id, campo, valor) => {
    if (campo === 'nota') setFaltan(f => f.filter(x => x !== Number(id)))
    setVotos(v => ({ ...v, [id]: { nota: '', comentario: '', ...v[id], [campo]: valor } }))
  }

  const enviar = async () => {
    setError('')
    const sinNota = jugadores.filter(j => (votos[j.id]?.nota ?? '') === '')
    if (sinNota.length > 0) {
      setFaltan(sinNota.map(j => j.id))
      setError(sinNota.length === 1 ? `Falta la nota de ${sinNota[0].nombre}.` : `Faltan las notas de ${sinNota.length} jugadores (marcados en rojo).`)
      document.getElementById(`votar-${sinNota[0].id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    setFaltan([])
    setEnviando(true)
    const votante = idVotante()
    const filas = puestas.map(([id, v]) => ({
      temporada_id: temporada.id, jugador_id: Number(id), momento, nota: Number(v.nota),
      comentario: (v.comentario || '').trim().slice(0, MAX_COMENTARIO) || null,
      autor: autor.trim().slice(0, 40) || null, voter_id: votante,
    }))
    const { error: err } = await supabase.from('notas_votos').insert(filas)
    setEnviando(false)
    if (err) {
      if (err.code === '23505') { guardar(claveVotado, '1'); setHecho(true); return }
      setError('No se ha podido enviar. Inténtalo de nuevo en un momento.')
      return
    }
    guardar(claveVotado, '1')
    setHecho(true)
  }

  if (!cfg.cargado || cargando) return <div className="loading-screen"><div className="spinner" /></div>

  if (!momento) {
    return <div className="empty-state card"><p>Ahora mismo no hay ninguna votación abierta. ¡Vuelve pronto!</p></div>
  }
  if (hecho) {
    return (
      <div style={{ ...caja, maxWidth: 520, margin: '40px auto', textAlign: 'center' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, color: '#9DC41A', marginBottom: 8 }}>¡Gracias por votar!</div>
        <p style={{ margin: 0, color: '#9CA3AF', fontSize: 14, lineHeight: 1.6 }}>
          Tus notas de la {TITULO[momento]} ya están guardadas. Los resultados se publicarán en la sección Notas.
        </p>
      </div>
    )
  }
  if (jugadores.length === 0) {
    return <div className="empty-state card"><p>La votación está abierta, pero todavía no hay jugadores para valorar.</p></div>
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h2>Vota las notas</h2>
          <p>Valora del 0 al 10 a los jugadores · {TITULO[momento]}{temporada ? ` · ${temporada.nombre}` : ''}</p>
        </div>
      </div>

      <div style={{ ...caja, marginBottom: 14, fontSize: 13.5, lineHeight: 1.65, color: '#D1D5DB' }}>
        Pon una nota del 0 al 10 a <b>todos</b> los jugadores. El comentario es opcional: si quieres, explica por qué.
        Solo se puede votar <b>una vez</b>. Los comentarios se publican en la web; sé respetuoso, el administrador borra los inadecuados.
        <div style={{ marginTop: 10 }}>
          <label style={{ fontSize: 12, color: '#9CA3AF' }}>Tu nombre o usuario (opcional)</label>
          <input type="text" maxLength={40} value={autor} onChange={e => setAutor(e.target.value)} placeholder="Anónimo" />
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {jugadores.map(j => {
          const v = votos[j.id] || { nota: '', comentario: '' }
          return (
            <div key={j.id} id={`votar-${j.id}`} style={{ ...caja, ...(faltan.includes(j.id) ? { border: '1px solid #F87171' } : null) }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
                <div style={{
                  width: 48, height: 48, borderRadius: '50%', flexShrink: 0, background: '#374151',
                  backgroundImage: j.foto_url ? `url("${j.foto_url}")` : 'none', backgroundSize: 'cover', backgroundPosition: 'center top',
                  border: '2px solid #4B5563', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontFamily: 'var(--font-display)', fontWeight: 700, color: '#4E9E47',
                }}>{!j.foto_url && `#${j.dorsal}`}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: '#fff' }}>{j.nombre}</div>
                  <div style={{ fontSize: 12, color: '#9CA3AF' }}>#{j.dorsal}{j.posicion ? ` · ${j.posicion}` : ''}</div>
                  <button type="button" onClick={() => setFicha(jugadores.indexOf(j))} style={{ background: 'transparent', border: 0, padding: 0, marginTop: 2, cursor: 'pointer', color: '#9DC41A', fontSize: 12.5, fontWeight: 600 }}>
                    Ver estadísticas
                  </button>
                </div>
                <select value={v.nota} onChange={e => cambiar(j.id, 'nota', e.target.value)} style={{ width: 110, flexShrink: 0 }} aria-label={`Nota para ${j.nombre}`}>
                  <option value="">Nota…</option>
                  {OPCIONES.map(n => <option key={n} value={n}>{fmt(n)}</option>)}
                </select>
              </div>
              <textarea rows={3} maxLength={MAX_COMENTARIO} placeholder="Comentario (opcional): por qué esta nota, qué te ha gustado, qué debería mejorar, cómo lo ves en defensa o en ataque, su momento de forma…" value={v.comentario} onChange={e => cambiar(j.id, 'comentario', e.target.value)} style={{ resize: 'vertical' }} />
            </div>
          )
        })}
      </div>

      {error && <p style={{ color: '#F87171', fontSize: 13, margin: '12px 0 0' }}>{error}</p>}
      <div style={{ position: 'sticky', bottom: 0, padding: '14px 0', background: 'linear-gradient(transparent, #0D0D0D 40%)' }}>
        <button type="button" className="btn btn-primary" onClick={enviar} disabled={enviando} style={{ width: '100%', justifyContent: 'center', padding: '12px 18px' }}>
          {enviando ? 'Enviando…' : `Enviar mis notas (${puestas.length}/${jugadores.length})`}
        </button>
      </div>
      {ficha != null && jugadores[ficha] && (
        <FichaJugador jugadores={jugadores} indice={ficha} setIndice={setFicha} onCerrar={() => setFicha(null)}
          stats={statsJug} fechaPartido={fechaPartido} corte={momento === 'mitad' ? cfg.corteMitad : cfg.corteFinal} />
      )}
    </div>
  )
}

// Popup con las estadísticas del jugador para votar con información.
function FichaJugador({ jugadores, indice, setIndice, onCerrar, stats, fechaPartido, corte }) {
  const n = jugadores.length
  const j = jugadores[indice]
  const datos = useMemo(() => estadisticas(stats.filter(s => s.jugador_id === j.id), fechaPartido, corte), [stats, fechaPartido, corte, j.id])
  const ir = d => setIndice((indice + d + n) % n)

  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') onCerrar()
      if (e.key === 'ArrowRight') setIndice((indice + 1) % n)
      if (e.key === 'ArrowLeft') setIndice((indice - 1 + n) % n)
    }
    document.addEventListener('keydown', onKey)
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previo }
  }, [indice, n])

  const celda = ([k, v]) => (
    <div key={k} style={{ background: '#111827', borderRadius: 10, padding: '8px 4px', textAlign: 'center' }}>
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.05em', color: '#6B7280' }}>{k}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: '#E5E7EB' }}>{v ?? '—'}</div>
    </div>
  )
  const nav = { flex: 1, height: 42, borderRadius: 999, border: '1px solid #4B5563', background: '#111827', color: '#E5E7EB', fontWeight: 600, fontSize: 13, cursor: 'pointer' }

  return createPortal(
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div role="dialog" aria-modal="true" aria-label={`Estadísticas de ${j.nombre}`} onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: 460, maxHeight: '100%', overflowY: 'auto', background: '#1F2937', border: '1px solid #374151', borderRadius: 16, padding: 18,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div style={{
            width: 52, height: 52, borderRadius: '50%', flexShrink: 0, background: '#374151',
            backgroundImage: j.foto_url ? `url("${j.foto_url}")` : 'none', backgroundSize: 'cover', backgroundPosition: 'center top',
            border: '2px solid #4B5563', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', fontWeight: 700, color: '#4E9E47',
          }}>{!j.foto_url && `#${j.dorsal}`}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17, color: '#fff' }}>{j.nombre}</div>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>#{j.dorsal}{j.posicion ? ` · ${j.posicion}` : ''} · {indice + 1} de {n}</div>
          </div>
          <button type="button" onClick={onCerrar} aria-label="Cerrar" style={{ width: 34, height: 34, borderRadius: '50%', border: '1px solid #4B5563', background: '#111827', color: '#E5E7EB', cursor: 'pointer' }}>✕</button>
        </div>

        {!datos ? (
          <div style={{ background: '#111827', borderRadius: 12, padding: '18px 16px', textAlign: 'center', fontSize: 13.5, color: '#9CA3AF' }}>
            Todavía no hay estadísticas de este jugador{corte ? ` hasta el ${fechaLarga(corte)}` : ''}.
          </div>
        ) : (
          <>
            <p style={{ margin: '0 0 8px', fontSize: 12, color: '#9CA3AF' }}>
              Estadísticas{corte ? `, hasta el ${fechaLarga(corte)}` : ' de toda la temporada'}.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 6 }}>{datos.principales.map(celda)}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>{datos.tiro.map(celda)}</div>
          </>
        )}

        {n > 1 && (
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            <button type="button" onClick={() => ir(-1)} style={nav}>‹ Anterior</button>
            <button type="button" onClick={() => ir(1)} style={nav}>Siguiente ›</button>
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
