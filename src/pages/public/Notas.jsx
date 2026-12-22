import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useNotasConfig } from '../../hooks/useNotasConfig'
import { sumarMinutos, formatMinutos } from '../../lib/avanzadas'
import SeccionTitulo from '../../components/public/SeccionTitulo'
import QuintetoIdeal from '../../components/public/QuintetoIdeal'

const VERDE = '#4E9E47', LIMA = '#9DC41A', AMBAR = '#FBBF24', ROJO = '#F87171'

function slugify(nombre) {
  return nombre.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')
}
const fmtNota = n => (n == null ? '—' : Number(n).toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
const colorNota = n => (n >= 8 ? LIMA : n >= 6.5 ? VERDE : n >= 5 ? AMBAR : ROJO)
const r1 = v => Math.round(v * 10) / 10
const fechaCorta = f => (f ? new Date(f + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '')

// Medias del jugador con los partidos hasta la fecha de corte (si la hay).
function datosJugador(stats, fechaPartido, corte) {
  const st = stats.filter(s => !corte || (fechaPartido[s.partido_id] && fechaPartido[s.partido_id] <= corte))
  const n = st.length
  if (n === 0) return null
  const sum = k => st.reduce((a, s) => a + (s[k] || 0), 0)
  const fga = sum('t2_intentos') + sum('t3_intentos'), fta = sum('tl_intentos')
  const den = 2 * (fga + 0.44 * fta)
  return {
    pj: n,
    min: formatMinutos(sumarMinutos(st.map(s => s.min)) / n),
    pts: r1(sum('pts') / n), reb: r1((sum('ro') + sum('rd')) / n), ast: r1(sum('as_') / n), val: r1(sum('val') / n),
    ts: den > 0 ? r1((sum('pts') / den) * 100) : null,
  }
}

function Datos({ d }) {
  if (!d) return <p style={{ fontSize: 12, color: '#6B7280', margin: 0 }}>Sin partidos jugados hasta esa fecha.</p>
  const celdas = [['PJ', d.pj], ['MIN', d.min], ['PTS', d.pts], ['REB', d.reb], ['AST', d.ast], ['VAL', d.val], ['TS%', d.ts != null ? d.ts + '%' : '—']]
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, textAlign: 'center' }}>
      {celdas.map(([k, v]) => (
        <div key={k} style={{ background: '#111827', borderRadius: 8, padding: '6px 2px' }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '.05em', color: '#6B7280' }}>{k}</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#E5E7EB' }}>{v ?? '—'}</div>
        </div>
      ))}
    </div>
  )
}

function Cabecera({ j, derecha }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{
        width: 52, height: 52, borderRadius: '50%', flexShrink: 0, background: '#374151',
        backgroundImage: j.foto_url ? `url("${j.foto_url}")` : 'none', backgroundSize: 'cover', backgroundPosition: 'center top',
        border: '2px solid #4B5563', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: 'var(--font-display)', fontWeight: 700, color: VERDE,
      }}>{!j.foto_url && `#${j.dorsal}`}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <Link to={`/${slugify(j.nombre)}`} style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: '#fff', textDecoration: 'none' }}>{j.nombre}</Link>
        <div style={{ fontSize: 12, color: '#9CA3AF' }}>#{j.dorsal}{j.posicion ? ` · ${j.posicion}` : ''}</div>
      </div>
      {derecha}
    </div>
  )
}

const cardStyle = { background: '#1F2937', border: '1px solid #374151', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }
const grid = { display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))' }

function NotaGrande({ nota, tam = 44 }) {
  return (
    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: tam, lineHeight: 1, color: nota == null ? '#6B7280' : colorNota(nota) }}>{fmtNota(nota)}</div>
  )
}

// Enlace de la tarjeta: abre el popup de ese jugador (si no tiene comentarios, solo lo dice).
function BotonComentarios({ n, onClick }) {
  if (n === 0) return <span style={{ alignSelf: 'flex-start', fontSize: 12, color: '#6B7280' }}>Sin comentarios todavía</span>
  return (
    <button type="button" onClick={onClick} style={{
      alignSelf: 'flex-start', background: 'transparent', border: 0, padding: 0, cursor: 'pointer',
      color: LIMA, fontSize: 13, fontWeight: 600,
    }}>
      Ver comentarios ({n})
    </button>
  )
}

// Popup con la ficha de un jugador: su nota y sus comentarios de uno en uno
// (flechas del cuadro). Para pasar de jugador (con o sin comentarios) hay
// flechas grandes en la pantalla, y también valen ← → del teclado.
function PopupJugador({ items, indice, setIndice, onCerrar, medias }) {
  const [ci, setCi] = useState(0)
  const n = items.length
  const it = items[indice]

  useEffect(() => { setCi(0) }, [indice])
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

  if (!it) return null
  const com = it.comentarios
  const nc = com.length
  const c = com[Math.min(ci, nc - 1)]
  const ir = d => setIndice((indice + d + n) % n)
  const flecha = { width: 40, height: 40, borderRadius: '50%', border: '1px solid #4B5563', background: '#111827', color: '#E5E7EB', fontSize: 18, cursor: 'pointer', flexShrink: 0 }
  const grande = { width: 52, height: 52, borderRadius: '50%', border: '1px solid #9DC41A', background: '#111827', color: '#9DC41A', fontSize: 26, cursor: 'pointer', boxShadow: '0 4px 16px rgba(0,0,0,.5)' }

  return createPortal(
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,.72)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px 16px 84px' }}>
      <style>{`
        .pn-lado { display: none; }
        .pn-barra { display: flex; }
        @media (min-width: 760px) { .pn-lado { display: block; } .pn-barra { display: none !important; } .pn-cont { padding-bottom: 16px !important; } }
      `}</style>

      {n > 1 && <button type="button" className="pn-lado" onClick={e => { e.stopPropagation(); ir(-1) }} aria-label="Jugador anterior" style={{ ...grande, position: 'fixed', left: 24, top: '50%', transform: 'translateY(-50%)' }}>‹</button>}
      {n > 1 && <button type="button" className="pn-lado" onClick={e => { e.stopPropagation(); ir(1) }} aria-label="Jugador siguiente" style={{ ...grande, position: 'fixed', right: 24, top: '50%', transform: 'translateY(-50%)' }}>›</button>}

      <div role="dialog" aria-modal="true" aria-label={`Notas y comentarios de ${it.j.nombre}`} onClick={e => e.stopPropagation()} style={{
        width: '100%', maxWidth: 480, maxHeight: '100%', overflowY: 'auto', background: '#1F2937', border: '1px solid #374151', borderRadius: 16, padding: 18,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div style={{
            width: 48, height: 48, borderRadius: '50%', flexShrink: 0, background: '#374151',
            backgroundImage: it.j.foto_url ? `url("${it.j.foto_url}")` : 'none', backgroundSize: 'cover', backgroundPosition: 'center top',
            border: '2px solid #4B5563', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontFamily: 'var(--font-display)', fontWeight: 700, color: VERDE,
          }}>{!it.j.foto_url && `#${it.j.dorsal}`}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16, color: '#fff' }}>{it.j.nombre}</div>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>{n > 1 ? `Jugador ${indice + 1} de ${n} · ` : ''}{medias ? 'media' : textoVotos(it.n)}</div>
          </div>
          <NotaGrande nota={it.nota} tam={34} />
          <button type="button" onClick={onCerrar} aria-label="Cerrar" style={{ ...flecha, width: 34, height: 34, fontSize: 16 }}>✕</button>
        </div>

        {nc === 0 ? (
          <div style={{ background: '#111827', borderRadius: 12, padding: '18px 16px', textAlign: 'center', fontSize: 13.5, color: '#9CA3AF' }}>
            Este jugador todavía no tiene comentarios publicados.
          </div>
        ) : (
          <>
            <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 8 }}>Comentario {Math.min(ci, nc - 1) + 1} de {nc}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {nc > 1 && <button type="button" onClick={() => setCi(x => (x - 1 + nc) % nc)} aria-label="Comentario anterior" style={flecha}>‹</button>}
              <div style={{ flex: 1, minWidth: 0, maxHeight: '40vh', overflowY: 'auto', background: '#111827', borderRadius: 12, padding: '14px 16px' }}>
                {c.etiqueta && <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: '#6B7280', marginBottom: 6 }}>{c.etiqueta}</div>}
                <div style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 6 }}>
                  <b style={{ color: '#D1D5DB' }}>{c.autor || 'Anónimo'}</b> · puso un <b style={{ color: colorNota(Number(c.nota)) }}>{fmtNota(c.nota)}</b>
                </div>
                <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.7, color: '#E5E7EB', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{c.comentario}</p>
              </div>
              {nc > 1 && <button type="button" onClick={() => setCi(x => (x + 1) % nc)} aria-label="Comentario siguiente" style={flecha}>›</button>}
            </div>
            {nc > 1 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
                {com.map((_, k) => (
                  <button key={k} type="button" onClick={() => setCi(k)} aria-label={`Ir al comentario ${k + 1}`} style={{
                    width: 8, height: 8, borderRadius: '50%', border: 0, padding: 0, cursor: 'pointer',
                    background: k === Math.min(ci, nc - 1) ? LIMA : '#4B5563',
                  }} />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {n > 1 && (
        <div className="pn-barra" onClick={e => e.stopPropagation()} style={{ position: 'fixed', left: 0, right: 0, bottom: 0, padding: '12px 16px 16px', gap: 10, alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(transparent, rgba(0,0,0,.85) 35%)' }}>
          <button type="button" onClick={() => ir(-1)} style={{ ...grande, width: 'auto', borderRadius: 999, padding: '0 20px', height: 48, fontSize: 14, fontWeight: 700, flex: 1, maxWidth: 190 }}>‹ Anterior</button>
          <button type="button" onClick={() => ir(1)} style={{ ...grande, width: 'auto', borderRadius: 999, padding: '0 20px', height: 48, fontSize: 14, fontWeight: 700, flex: 1, maxWidth: 190 }}>Siguiente ›</button>
        </div>
      )}
    </div>,
    document.body
  )
}

// Resume los votos de un jugador en un momento: media, nº de votos y comentarios aprobados.
function resumir(votos) {
  if (!votos.length) return null
  const media = votos.reduce((a, v) => a + Number(v.nota), 0) / votos.length
  return { media, n: votos.length, comentarios: votos.filter(v => v.comentario && v.comentario_visible) }
}

const textoVotos = n => `${n} ${n === 1 ? 'voto' : 'votos'}`

export default function NotasPage() {
  const cfg = useNotasConfig()
  const [temporadas, setTemporadas] = useState([])
  const [temporadaId, setTemporadaId] = useState('')
  const [jugadores, setJugadores] = useState([])
  const [fechaPartido, setFechaPartido] = useState({})
  const [stats, setStats] = useState([])
  const [votos, setVotos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [tab, setTab] = useState(null)
  const [popup, setPopup] = useState(null)   // índice dentro de la lista visible

  useEffect(() => {
    supabase.from('temporadas').select('*').order('id', { ascending: false }).then(({ data }) => {
      setTemporadas(data || [])
      const activa = data?.find(t => t.activa) || data?.[0]
      if (activa) setTemporadaId(String(activa.id))
    })
  }, [])

  useEffect(() => {
    if (!temporadaId) return
    let cancel = false
    ;(async () => {
      setCargando(true)
      const [{ data: js }, { data: ps }, { data: vs }] = await Promise.all([
        supabase.from('jugadores').select('*').eq('temporada_id', temporadaId),
        supabase.from('partidos').select('id, fecha').eq('temporada_id', temporadaId),
        supabase.from('notas_votos').select('id, jugador_id, momento, nota, comentario, autor, comentario_visible, created_at').eq('temporada_id', temporadaId).order('created_at'),
      ])
      let st = []
      if (ps?.length) {
        const r = await supabase.from('stats').select('*').in('partido_id', ps.map(p => p.id))
        st = r.data || []
      }
      if (cancel) return
      setJugadores(js || []); setVotos(vs || []); setStats(st)
      setFechaPartido(Object.fromEntries((ps || []).map(p => [p.id, p.fecha])))
      setCargando(false)
    })()
    return () => { cancel = true }
  }, [temporadaId])

  const tabs = useMemo(() => {
    const t = []
    if (cfg.mitad) t.push({ id: 'mitad', label: 'Notas mitad de temporada' })
    if (cfg.final) t.push({ id: 'final', label: 'Notas final de año' })
    if (cfg.mitad && cfg.final) t.push({ id: 'medias', label: 'Notas finales' })
    return t
  }, [cfg.mitad, cfg.final])

  const tabActiva = tabs.find(t => t.id === tab) ? tab : tabs[0]?.id

  const porJugador = useMemo(() => {
    const mapa = {}
    jugadores.forEach(j => {
      const mios = votos.filter(v => v.jugador_id === j.id)
      mapa[j.id] = {
        j, stats: stats.filter(s => s.jugador_id === j.id),
        mitad: resumir(mios.filter(v => v.momento === 'mitad')),
        final: resumir(mios.filter(v => v.momento === 'final')),
      }
    })
    return mapa
  }, [jugadores, votos, stats])

  if (!cfg.cargado) return <div className="loading-screen"><div className="spinner" /></div>
  if (!cfg.hayNotas) return <div className="empty-state card"><p>Esta sección no está disponible ahora mismo.</p></div>

  const lista = tabActiva === 'medias'
    ? Object.values(porJugador)
        .filter(x => x.mitad || x.final)
        .map(x => {
          const vals = [x.mitad?.media, x.final?.media].filter(v => v != null)
          return { ...x, media: vals.reduce((a, b) => a + b, 0) / vals.length, completo: vals.length === 2 }
        })
        .sort((a, b) => b.media - a.media)
    : Object.values(porJugador)
        .filter(x => x[tabActiva])
        .sort((a, b) => b[tabActiva].media - a[tabActiva].media)

  const corte = tabActiva === 'mitad' ? cfg.corteMitad : cfg.corteFinal

  const comentariosDe = x => (tabActiva === 'medias'
    ? [
        ...(x.mitad?.comentarios || []).map(c => ({ ...c, etiqueta: 'Mitad de temporada' })),
        ...(x.final?.comentarios || []).map(c => ({ ...c, etiqueta: 'Final de año' })),
      ]
    : x[tabActiva].comentarios)
  const quinteto = lista.map(x => ({
    j: x.j,
    nota: tabActiva === 'medias' ? x.media : x[tabActiva].media,
    n: tabActiva === 'medias' ? 0 : x[tabActiva].n,
  }))
  const items = lista.map(x => ({
    j: x.j, comentarios: comentariosDe(x),
    nota: tabActiva === 'medias' ? x.media : x[tabActiva].media,
    n: tabActiva === 'medias' ? 0 : x[tabActiva].n,
  }))

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Notas</h2>
          <p>Lo que opina la afición de cada jugador, con sus comentarios y sus números</p>
        </div>
        {temporadas.length > 1 && (
          <select value={temporadaId} onChange={e => setTemporadaId(e.target.value)} style={{ maxWidth: 160 }}>
            {temporadas.map(t => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
        {tabs.map(t => (
          <button key={t.id} type="button" onClick={() => { setTab(t.id); setPopup(null) }} style={{
            padding: '8px 16px', borderRadius: 999, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            border: '1px solid ' + (tabActiva === t.id ? VERDE : '#374151'),
            background: tabActiva === t.id ? VERDE : 'transparent', color: tabActiva === t.id ? '#fff' : '#9CA3AF',
          }}>{t.label}</button>
        ))}
      </div>

      {cargando ? (
        <div className="loading-screen"><div className="spinner" /></div>
      ) : lista.length === 0 ? (
        <div className="empty-state card"><p>Todavía no hay notas publicadas en esta temporada.</p></div>
      ) : tabActiva === 'medias' ? (
        <>
          <SeccionTitulo titulo="Notas finales" color="#9DC41A" className="mt-2">
            La media entre la nota de mitad de temporada y la de final de año. La flecha enseña cuánto ha cambiado de una a otra.
          </SeccionTitulo>
          <div style={grid}>
            {lista.map((x, idx) => {
              const dif = x.completo ? x.final.media - x.mitad.media : null
              return (
                <div key={x.j.id} style={cardStyle}>
                  <Cabecera j={x.j} derecha={
                    <div style={{ textAlign: 'right' }}>
                      <NotaGrande nota={x.media} />
                      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.06em', color: '#6B7280', marginTop: 2 }}>MEDIA</div>
                    </div>} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: '#111827', borderRadius: 10, padding: '8px 12px' }}>
                    <div style={{ flex: 1, textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: '#6B7280', fontWeight: 700 }}>MITAD</div>
                      <NotaGrande nota={x.mitad?.media} tam={22} />
                      {x.mitad && <div style={{ fontSize: 10, color: '#6B7280' }}>{textoVotos(x.mitad.n)}</div>}
                    </div>
                    <div style={{ color: dif == null ? '#4B5563' : dif > 0 ? VERDE : dif < 0 ? ROJO : '#9CA3AF', fontWeight: 700, fontSize: 13, minWidth: 54, textAlign: 'center' }}>
                      {dif == null ? '→' : dif === 0 ? '= igual' : `${dif > 0 ? '↑ +' : '↓ '}${fmtNota(Math.abs(dif)).replace(/^/, dif < 0 ? '−' : '')}`}
                    </div>
                    <div style={{ flex: 1, textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: '#6B7280', fontWeight: 700 }}>FINAL</div>
                      <NotaGrande nota={x.final?.media} tam={22} />
                      {x.final && <div style={{ fontSize: 10, color: '#6B7280' }}>{textoVotos(x.final.n)}</div>}
                    </div>
                  </div>
                  <BotonComentarios n={items[idx].comentarios.length} onClick={() => setPopup(idx)} />
                  <Datos d={datosJugador(x.stats, fechaPartido, cfg.corteFinal)} />
                </div>
              )
            })}
          </div>
          {quinteto.length >= 5 && (
            <>
              <SeccionTitulo titulo="Quinteto ideal de la afición" color="#9DC41A">
                El mejor valorado de cada posición según la media entre la nota de mitad de temporada y la de final de año.
              </SeccionTitulo>
              <QuintetoIdeal items={quinteto} />
            </>
          )}
        </>
      ) : (
        <>
          <SeccionTitulo titulo={tabActiva === 'mitad' ? 'Mitad de temporada' : 'Final de año'} color={tabActiva === 'mitad' ? '#60A5FA' : '#F59E0B'} className="mt-2">
            Media de las notas de la gente (del 0 al 10) y sus comentarios.{corte ? ` Datos de juego hasta el ${fechaCorta(corte)}.` : ''}
          </SeccionTitulo>
          <div style={grid}>
            {lista.map((x, idx) => (
              <div key={x.j.id} style={cardStyle}>
                <Cabecera j={x.j} derecha={
                  <div style={{ textAlign: 'right' }}>
                    <NotaGrande nota={x[tabActiva].media} />
                    <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.06em', color: '#6B7280', marginTop: 2 }}>{textoVotos(x[tabActiva].n).toUpperCase()}</div>
                  </div>} />
                <BotonComentarios n={items[idx].comentarios.length} onClick={() => setPopup(idx)} />
                <Datos d={datosJugador(x.stats, fechaPartido, corte)} />
              </div>
            ))}
          </div>
          {quinteto.length >= 5 && (
            <>
              <SeccionTitulo titulo="Quinteto ideal de la afición" color="#9DC41A">
                El mejor valorado de cada posición por la gente en {tabActiva === 'mitad' ? 'la mitad de temporada' : 'el final de año'}.
              </SeccionTitulo>
              <QuintetoIdeal items={quinteto} />
            </>
          )}
        </>
      )}
      {popup != null && items[popup] && (
        <PopupJugador items={items} indice={popup} setIndice={setPopup} onCerrar={() => setPopup(null)} medias={tabActiva === 'medias'} />
      )}
    </div>
  )
}
