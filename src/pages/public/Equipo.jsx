import { useMemo, useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { usePublicData } from '../../hooks/usePublicData'
import { calcTeamTotals } from '../../lib/avanzadas'
import FiltrosBar from '../../components/public/Filtros'
import AniversarioBadge from '../../components/public/Aniversario'
import EquipoRecordCard from '../../components/public/EquipoRecordTarjeta'
import CapturaBoton from '../../components/public/CapturaBoton'
import TablaSede from '../../components/public/TablaSede'
import SeccionTitulo from '../../components/public/SeccionTitulo'
import { EvolucionEquipo } from '../../components/public/GraficasEvolucion'
import RecordsEquipo from '../../components/public/RecordsEquipo'
import DisponibilidadEquipo from '../../components/public/DisponibilidadEquipo'
import RitmoEficiencia from '../../components/public/RitmoEficiencia'
import DefensaEquipo from '../../components/public/DefensaEquipo'
import FormaJugadores from '../../components/public/FormaJugadores'
import trofeoACB from '../../assets/titulos/acb.png'
import trofeoBCL from '../../assets/titulos/bcl.png'
import trofeoCopa from '../../assets/titulos/copa.png'
import trofeoSupercopa from '../../assets/titulos/supercopa.png'
import trofeoIntercontinental from '../../assets/titulos/intercontinental.png'

// Imagen de trofeo por competición. Si mañana añadís una competición nueva
// sin imagen aquí, se muestra sin icono (no rompe nada).
const TROFEO_IMG = {
  ACB: trofeoACB,
  BCL: trofeoBCL,
  'Copa del Rey': trofeoCopa,
  Supercopa: trofeoSupercopa,
  Intercontinental: trofeoIntercontinental,
}

// Algunas imágenes de trofeo se ven más "pequeñas" que otras según cómo
// esté recortado/centrado el PNG que se use — este mapa permite darle un
// empujón de tamaño solo a esas, sin tocar el resto del grid.
const TROFEO_SIZE = {
  'Copa del Rey': 78,
  Intercontinental: 78,
}
const TROFEO_SIZE_DEFAULT = 64

function slugify(nombre) {
  return nombre
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
}

function rnd(v, d = 1) { return v != null ? Math.round(v * 10 ** d) / 10 ** d : null }

// % de tiro para el ranking: exige un mínimo de intentos de media para que
// un jugador con 1 solo tiro anotado (100%) no salga primero.
function pctTiro(m, i, minIntentos = 1) {
  return i != null && i >= minIntentos ? rnd((m / i) * 100) : null
}

// Categorías del ranking: qué estadística, de dónde sacarla (media por
// jugador ya calculada por el hook) y cómo formatear el valor.
const RANKING_CATS = [
  { key: 'pts',  label: 'Puntos',         get: d => d.stats.pts,          fmt: v => rnd(v) },
  { key: 'rt',   label: 'Rebotes',        get: d => d.stats.rt,           fmt: v => rnd(v) },
  { key: 'as_',  label: 'Asistencias',    get: d => d.stats.as_,          fmt: v => rnd(v) },
  { key: 'rec',  label: 'Recuperaciones', get: d => d.stats.rec,          fmt: v => rnd(v) },
  { key: 'tap',  label: 'Tapones',        get: d => d.stats.tap,          fmt: v => rnd(v) },
  { key: 'per',  label: 'Pérdidas',       get: d => d.stats.per,          fmt: v => rnd(v) },
  { key: 'val',  label: 'Valoración',     get: d => d.stats.val,          fmt: v => rnd(v) },
  { key: 'ws',   label: 'Win Shares',     get: d => d.advanced?.ws,       fmt: v => v != null ? rnd(v, 2) : null },
  { key: 'ts_pct',           label: 'TS%',        get: d => d.advanced?.ts_pct,           fmt: v => v + '%' },
  { key: 'usg_pct',          label: 'USG%',       get: d => d.advanced?.usg_pct,          fmt: v => v + '%' },
  { key: 'net_rating',       label: 'NRTG',       get: d => d.advanced?.net_rating,       fmt: v => (v > 0 ? '+' : '') + v },
  { key: 'win_pct_titular',  label: 'V% Titular', get: d => d.advanced?.win_pct_titular,  fmt: v => v + '%' },
  { key: 'tc_pct', label: '%TC', get: d => pctTiro(d.stats.t2_anotados + d.stats.t3_anotados, d.stats.t2_intentos + d.stats.t3_intentos), fmt: v => v + '%' },
  { key: 't2_pct', label: '%T2', get: d => pctTiro(d.stats.t2_anotados, d.stats.t2_intentos), fmt: v => v + '%' },
  { key: 't3_pct', label: '%T3', get: d => pctTiro(d.stats.t3_anotados, d.stats.t3_intentos), fmt: v => v + '%' },
  { key: 'tl_pct', label: '%TL', get: d => pctTiro(d.stats.tl_anotados, d.stats.tl_intentos), fmt: v => v + '%' },
]


export default function EquipoPage() {
  const data = usePublicData()
  const { jugadores, promediosPorJugador, partidosFiltrados, loading } = data
  const temporadaActual = data.temporadas?.find(t => String(t.id) === String(data.temporadaId))
  const temporadaNombre = temporadaActual?.nombre

  // Totales y medias del equipo — suma de TODAS las stats de TODOS los
  // jugadores en los partidos filtrados (lo mismo que se mete partido a
  // partido en el admin, agregado)
  const totales = useMemo(() => calcTeamTotals(data.statsFiltradas), [data.statsFiltradas])
  const numPartidos = partidosFiltrados.length
  // Ojo: la media se saca sobre los partidos que tienen stats metidas
  // (no sobre todos los del calendario filtrado, que pueden incluir
  // partidos aún no jugados o sin estadísticas registradas todavía).
  const numPartidosConStats = useMemo(
    () => new Set(data.statsFiltradas.map(s => s.partido_id)).size,
    [data.statsFiltradas]
  )
  const media = key => numPartidosConStats > 0 ? totales[key] / numPartidosConStats : 0

  // Minutos totales del equipo: en cada partido son siempre múltiplos de 25
  // (200 en tiempo reglamentario, 225 con una prórroga...). Si la suma real
  // de un partido se queda a menos de un minuto de esa cifra, se redondea a
  // ella (pequeños desajustes de segundos al anotar el acta) — igual que en
  // el detalle del partido — y luego se suman todos los partidos.
  const minutosEquipo = useMemo(() => {
    const porPartido = {}
    data.statsFiltradas.forEach(s => { (porPartido[s.partido_id] ||= []).push(s) })
    return Object.values(porPartido).reduce((acc, st) => {
      const bruto = calcTeamTotals(st).min
      const limpio = Math.round(bruto / 25) * 25
      return acc + (Math.abs(bruto - limpio) * 60 <= 60 ? limpio : bruto)
    }, 0)
  }, [data.statsFiltradas])

  // Puntos encajados: no viene de las stats de jugadores, sino del marcador
  // del rival guardado en cada partido (puntos_rival).
  const partidosConRival = useMemo(
    () => partidosFiltrados.filter(p => p.puntos_rival != null),
    [partidosFiltrados]
  )
  const totalPuntosEncajados = partidosConRival.reduce((acc, p) => acc + p.puntos_rival, 0)
  const mediaPuntosEncajados = partidosConRival.length > 0 ? totalPuntosEncajados / partidosConRival.length : null

  // Local vs visitante (y sede neutra si la hay): mismas medias del equipo
  // pero separadas por dónde se jugó el partido.
  const sedes = useMemo(() => {
    const grupos = { Local: [], Visitante: [], Neutral: [] }
    partidosFiltrados.forEach(p => {
      grupos[p.es_local === true ? 'Local' : p.es_local === false ? 'Visitante' : 'Neutral'].push(p)
    })
    return ['Local', 'Visitante', 'Neutral'].map(nombre => {
      const ps = grupos[nombre]
      const ids = new Set(ps.map(p => p.id))
      const st = data.statsFiltradas.filter(s => ids.has(s.partido_id))
      const conStats = new Set(st.map(s => s.partido_id)).size
      const tot = calcTeamTotals(st)
      const m = key => conStats > 0 ? tot[key] / conStats : null
      const jug = ps.filter(p => p.puntos_unicaja != null && p.puntos_rival != null)
      if (conStats === 0 && jug.length === 0) return null
      const v = jug.filter(p => p.puntos_unicaja > p.puntos_rival).length
      const pf = jug.length ? jug.reduce((a, p) => a + p.puntos_unicaja, 0) / jug.length : null
      const pc = jug.length ? jug.reduce((a, p) => a + p.puntos_rival, 0) / jug.length : null
      return {
        nombre, partidos: Math.max(conStats, jug.length),
        v, d: jug.length - v, winPct: jug.length ? rnd((v / jug.length) * 100) : null,
        pts: m('pts'), pc, margen: pf != null ? pf - pc : null,
        rt: m('rt'), as_: m('as_'), per: m('per'), val: m('val'),
      }
    }).filter(Boolean)
  }, [partidosFiltrados, data.statsFiltradas])

  const tcIntentos = totales.t2_intentos + totales.t3_intentos
  const tcpct = tcIntentos > 0 ? rnd(((totales.t2_anotados + totales.t3_anotados) / tcIntentos) * 100) : null
  const t2pct = totales.t2_intentos > 0 ? rnd((totales.t2_anotados / totales.t2_intentos) * 100) : null
  const t3pct = totales.t3_intentos > 0 ? rnd((totales.t3_anotados / totales.t3_intentos) * 100) : null
  const tlpct = totales.tl_intentos > 0 ? rnd((totales.tl_anotados / totales.tl_intentos) * 100) : null

  // Rankings — solo jugadores con al menos 1 partido en el rango filtrado
  const jugadoresConDatos = Object.values(promediosPorJugador).filter(d => d.partidos > 0)

  const rankings = useMemo(() => {
    return RANKING_CATS.map(cat => ({
      ...cat,
      ordenado: [...jugadoresConDatos]
        .filter(d => cat.get(d) != null)
        .sort((a, b) => cat.get(b) - cat.get(a)),
    }))
  }, [promediosPorJugador, partidosFiltrados])

  const [expandido, setExpandido] = useState({})
  const rankingsRef = useRef(null)
  const toggleExpandido = (key) => setExpandido(e => ({ ...e, [key]: !e[key] }))

  // Al descargar la imagen del ranking, el botón "Ver todo (X)" / "Ver
  // menos" de cada categoría se oculta un instante (es un control de la
  // web, no aporta nada en una imagen fija) — mismo patrón que en la
  // ficha del jugador.
  const capturaBotonRef = useRef(null)
  const [ocultandoBotones, setOcultandoBotones] = useState(false)
  const [capturaTrigger, setCapturaTrigger] = useState(0)

  useEffect(() => {
    if (capturaTrigger > 0) capturaBotonRef.current?.capturar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [capturaTrigger])

  const iniciarCapturaRanking = () => {
    setOcultandoBotones(true)
    setCapturaTrigger(t => t + 1)
  }

  // Títulos conseguidos esta temporada, cruzados con TODAS las competiciones
  // para poder pintar también las que no se han ganado (apagadas)
  const [titulos, setTitulos] = useState([])
  useEffect(() => {
    if (!temporadaActual?.id) { setTitulos([]); return }
    let cancel = false
    supabase.from('titulos').select('competicion_id, conseguido').eq('temporada_id', temporadaActual.id)
      .then(({ data }) => { if (!cancel) setTitulos(data || []) })
    return () => { cancel = true }
  }, [temporadaActual?.id])

  const titulosPorCompeticion = useMemo(() => {
    const map = {}
    titulos.forEach(t => { map[t.competicion_id] = t.conseguido })
    return map
  }, [titulos])

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Equipo</h2>
          <p>{numPartidosConStats} partidos · totales, medias y rankings de la plantilla</p>
        </div>
        <AniversarioBadge temporadaNombre={temporadaNombre} />
      </div>

      <FiltrosBar {...data} extra={<EquipoRecordCard temporada={temporadaActual} />} />

      {numPartidos === 0 ? (
        <div className="empty-state card">
          <p>No hay partidos con los filtros seleccionados.</p>
        </div>
      ) : (
        <>
          {/* ── TOTALES Y MEDIAS DEL EQUIPO ── */}
          <SeccionTitulo titulo="Producción del equipo" className="mt-2">
            Suma de todos los jugadores en los partidos filtrados. Grande: media por partido; debajo, total acumulado.
          </SeccionTitulo>

          {/* Anotación: puntos a favor, en contra y diferencia */}
          <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              { label: 'Puntos a favor', valor: rnd(media('pts')), total: rnd(totales.pts), color: 'text-lima' },
              { label: 'Puntos encajados', valor: rnd(mediaPuntosEncajados), total: rnd(totalPuntosEncajados), color: 'text-blanco' },
              {
                label: 'Diferencia',
                valor: media('pts') != null && mediaPuntosEncajados != null ? rnd(media('pts') - mediaPuntosEncajados) : null,
                color: 'text-blanco', diferencia: true,
              },
            ].map(t => {
              const dif = t.diferencia && t.valor != null
              return (
                <div key={t.label} className="rounded-xl border border-gris-700 bg-gris-800 px-4 py-3">
                  <div className="text-[10px] font-bold uppercase tracking-widest text-gris-500">{t.label}</div>
                  <div className={`mt-1.5 font-display text-3xl font-bold leading-none ${dif ? (t.valor > 0 ? 'text-success' : t.valor < 0 ? 'text-danger' : 'text-blanco') : t.color}`}>
                    {t.valor == null ? '—' : dif && t.valor > 0 ? `+${t.valor}` : t.valor}
                  </div>
                  <div className="mt-1.5 text-[11px] text-gris-500">
                    {t.diferencia ? 'Media por partido' : `Media por partido · Total ${t.total ?? '—'}`}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Rebotes', value: rnd(media('rt')), total: rnd(totales.rt) },
              { label: 'Asistencias', value: rnd(media('as_')), total: rnd(totales.as_) },
              { label: 'Recuperaciones', value: rnd(media('rec')), total: rnd(totales.rec) },
              { label: 'Tapones', value: rnd(media('tap')), total: rnd(totales.tap) },
              { label: 'Pérdidas', value: rnd(media('per')), total: rnd(totales.per) },
              { label: 'Faltas', value: rnd(media('fp')), total: rnd(totales.fp) },
              { label: 'Valoración', value: rnd(media('val')), total: rnd(totales.val), lima: true },
              { label: 'Minutos', value: rnd(minutosEquipo), soloTotal: true },
            ].map(st => (
              <div key={st.label} className="rounded-xl border border-gris-700 bg-gris-800 px-4 py-3">
                <div className="text-[10px] font-bold uppercase tracking-widest text-gris-500">{st.label}</div>
                <div className={`mt-1.5 font-display text-2xl font-bold leading-none ${st.lima ? 'text-lima' : 'text-blanco'}`}>{st.value ?? '—'}</div>
                <div className="mt-1.5 text-[11px] text-gris-500">{st.soloTotal ? 'Total del año' : `Total ${st.total ?? '—'}`}</div>
              </div>
            ))}
          </div>

          {/* Tiro: porcentaje + barra + anotados/intentos por partido */}
          <SeccionTitulo titulo="Tiro" color="#9DC41A">Porcentajes del equipo y lo que anota / intenta de media en cada partido.</SeccionTitulo>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Tiros de campo', sub: 'TC', pct: tcpct, a: totales.t2_anotados + totales.t3_anotados, i: totales.t2_intentos + totales.t3_intentos },
              { label: 'Tiros de 2', sub: 'T2', pct: t2pct, a: totales.t2_anotados, i: totales.t2_intentos },
              { label: 'Triples', sub: 'T3', pct: t3pct, a: totales.t3_anotados, i: totales.t3_intentos },
              { label: 'Tiros libres', sub: 'TL', pct: tlpct, a: totales.tl_anotados, i: totales.tl_intentos },
            ].map(t => (
              <div key={t.sub} className="rounded-xl border border-gris-700 bg-negro px-4 py-3.5">
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-widest text-gris-500">{t.label}</span>
                  <span className="text-[10px] font-bold text-gris-600">{t.sub}</span>
                </div>
                <div className="mt-1 font-display text-3xl font-bold leading-none text-lima">{t.pct != null ? `${t.pct}%` : '—'}</div>
                <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-gris-800">
                  <div className="h-full rounded-full bg-lima" style={{ width: `${Math.min(t.pct ?? 0, 100)}%` }} />
                </div>
                <div className="mt-2 text-[11px] text-gris-500">
                  {numPartidosConStats > 0 ? `${rnd(t.a / numPartidosConStats)} / ${rnd(t.i / numPartidosConStats)} por partido` : '—'}
                </div>
              </div>
            ))}
          </div>

          {/* ── LO QUE PERMITIMOS AL RIVAL ── */}
          {data.statsRival?.length > 0 && (
            <>
              <SeccionTitulo titulo="Lo que permitimos al rival" color="#4E9E47">Cómo tira el rival contra nosotros, sus rebotes ofensivos, pérdidas que forzamos y los mejores y peores partidos.</SeccionTitulo>
              <DefensaEquipo partidos={partidosFiltrados} stats={data.statsFiltradas} statsRival={data.statsRival} />
            </>
          )}

          {/* ── EVOLUCIÓN ── */}
          <SeccionTitulo titulo="Evolución" color="#FBBF24">Puntos a favor y en contra partido a partido, y el margen con su media móvil.</SeccionTitulo>
          <EvolucionEquipo partidos={partidosFiltrados} />

          {/* ── EN FORMA Y EN BAJA ── */}
          <SeccionTitulo titulo="En forma y en baja" color="#4E9E47">Quién está rindiendo por encima o por debajo de su media en sus últimos 5 partidos.</SeccionTitulo>
          <FormaJugadores partidos={partidosFiltrados} stats={data.statsFiltradas} jugadores={jugadores} />

          {/* ── LOCAL VS VISITANTE ── */}
          {sedes.length >= 1 && (
            <>
              <SeccionTitulo titulo="Local vs visitante" color="#60A5FA">
                Las medias del equipo separadas según dónde se jugó el partido. La ★ marca el mejor registro de cada fila.
              </SeccionTitulo>
              <div className="card" style={{ marginBottom: 8, padding: '16px 20px' }}>
                {sedes.length === 1 && (
                  <p style={{ fontSize: 12, color: '#9CA3AF', marginBottom: 10 }}>
                    Con los filtros actuales solo hay partidos de sede «{sedes[0].nombre}», así que no hay con qué compararlos. Cambia el filtro o revisa la sede de los partidos en el admin (Partidos).
                  </p>
                )}
                <TablaSede
                  cabeceras={sedes.map(x => x.nombre)}
                  filas={[
                    { label: 'Partidos', celdas: sedes.map(x => ({ txt: x.partidos, num: null })) },
                    { label: 'Balance', celdas: sedes.map(x => ({ txt: x.winPct != null ? `${x.v}-${x.d} (${x.winPct}%)` : '—', num: x.winPct })) },
                    { label: 'Puntos', celdas: sedes.map(x => ({ txt: x.pts != null ? rnd(x.pts) : '—', num: x.pts != null ? rnd(x.pts) : null })) },
                    { label: 'Puntos encajados', menorEsMejor: true, celdas: sedes.map(x => ({ txt: x.pc != null ? rnd(x.pc) : '—', num: x.pc != null ? rnd(x.pc) : null })) },
                    { label: 'Margen', celdas: sedes.map(x => ({ txt: x.margen != null ? (x.margen > 0 ? '+' : '') + rnd(x.margen) : '—', num: x.margen != null ? rnd(x.margen) : null })) },
                    { label: 'Rebotes', celdas: sedes.map(x => ({ txt: x.rt != null ? rnd(x.rt) : '—', num: x.rt != null ? rnd(x.rt) : null })) },
                    { label: 'Asistencias', celdas: sedes.map(x => ({ txt: x.as_ != null ? rnd(x.as_) : '—', num: x.as_ != null ? rnd(x.as_) : null })) },
                    { label: 'Pérdidas', menorEsMejor: true, celdas: sedes.map(x => ({ txt: x.per != null ? rnd(x.per) : '—', num: x.per != null ? rnd(x.per) : null })) },
                    { label: 'Valoración', celdas: sedes.map(x => ({ txt: x.val != null ? rnd(x.val) : '—', num: x.val != null ? rnd(x.val) : null })) },
                  ]}
                />
              </div>
            </>
          )}

          {/* ── RÉCORDS Y CARA A CARA ── */}
          <SeccionTitulo titulo="Récords y cara a cara" color="#F87171">Balance, rachas, igualados, palizas y cara a cara. Margen = puntos a favor − en contra.</SeccionTitulo>
          <RecordsEquipo partidos={partidosFiltrados} />

          {/* ── RITMO Y EFICIENCIA REAL ── */}
          {data.statsRival?.length > 0 && (
            <>
              <SeccionTitulo titulo="Ritmo y eficiencia real" color="#60A5FA">Posesiones, ritmo y puntos por 100 posesiones, y los cuatro factores que deciden los partidos, comparados con los del rival.</SeccionTitulo>
              <RitmoEficiencia partidos={partidosFiltrados} stats={data.statsFiltradas} statsRival={data.statsRival} totalPartidos={partidosFiltrados.length} />
            </>
          )}

          {/* ── DISPONIBILIDAD Y BAJAS ── */}
          <SeccionTitulo titulo="Disponibilidad y bajas" color="#FBBF24">Quién ha faltado y por qué, y cómo le va al equipo con y sin cada jugador.</SeccionTitulo>
          <DisponibilidadEquipo partidos={partidosFiltrados} stats={data.statsFiltradas} jugadores={jugadores} />

          {/* ── TÍTULOS ── */}
          {data.competiciones.length > 0 && (
            <>
              <SeccionTitulo titulo="Títulos" color="#A78BFA">
                Competiciones conseguidas {temporadaNombre ? `en la temporada ${temporadaNombre}` : 'esta temporada'}.
              </SeccionTitulo>

              <div className="titulos-grid">
                {data.competiciones.filter(c => TROFEO_IMG[c.nombre]).map(c => {
                  const conseguido = !!titulosPorCompeticion[c.id]
                  const img = TROFEO_IMG[c.nombre]
                  return (
                    <div key={c.id} className={`titulo-card-grande${conseguido ? ' conseguido' : ''}`}>
                      {img && (
                        <img
                          src={img}
                          alt={c.nombre}
                          className="titulo-img-grande"
                          style={{
                            opacity: conseguido ? 1 : 0.25,
                            filter: conseguido ? 'none' : 'grayscale(1)',
                            width: TROFEO_SIZE[c.nombre] || TROFEO_SIZE_DEFAULT,
                            height: TROFEO_SIZE[c.nombre] || TROFEO_SIZE_DEFAULT,
                          }}
                        />
                      )}
                      <div className="titulo-nombre">{c.nombre}</div>
                      <div className={`titulo-estado${conseguido ? ' conseguido' : ''}`}>
                        {conseguido ? '🏆 Conseguido' : 'No conseguido'}
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {/* ── RANKINGS ── */}
          <SeccionTitulo
            titulo="Rankings"
            color="#9DC41A"
            derecha={
              <button className="btn btn-ghost btn-sm" onClick={iniciarCapturaRanking} disabled={ocultandoBotones}>
                {ocultandoBotones ? <><span className="spinner" /> Generando...</> : '📸 Descargar ranking'}
              </button>
            }
          >
            Top 5 de la plantilla por media en cada estadística. Pulsa en un jugador para ir a su ficha.
          </SeccionTitulo>
          <CapturaBoton
              ref={capturaBotonRef}
              targetRef={rankingsRef}
              mostrarBoton={false}
              onDone={() => setOcultandoBotones(false)}
              filename="ranking-unicaja-avanzado"
            />

          <div ref={rankingsRef} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, padding: 4 }}>
            {rankings.map(cat => {
              const abierto = !!expandido[cat.key]
              const lista = abierto ? cat.ordenado : cat.ordenado.slice(0, 5)
              // Barra de cada fila proporcional al líder (solo si el líder es > 0)
              const maximo = cat.ordenado.length ? cat.get(cat.ordenado[0]) : 0
              const pctBarra = (v) => (maximo > 0 && v > 0 ? Math.max((v / maximo) * 100, 4) : 0)
              return (
              <div key={cat.key} style={{ background: 'var(--gris-800)', border: '1px solid var(--gris-700)', borderRadius: 14, padding: '14px 14px 12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, padding: '0 4px' }}>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: 'var(--blanco)', margin: 0 }}>{cat.label}</h3>
                  <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.8px', textTransform: 'uppercase', color: 'var(--gris-500)' }}>
                    {abierto ? `Todos (${cat.ordenado.length})` : 'Top 5'}
                  </span>
                </div>
                {lista.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--gris-500)', padding: '0 4px' }}>Sin datos.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {lista.map((d, i) => {
                      const lider = i === 0
                      const tam = lider ? 40 : 28
                      return (
                        <Link
                          key={d.jugador.id}
                          to={`/${slugify(d.jugador.nombre)}`}
                          className="rk-fila"
                          style={{
                            display: 'flex', alignItems: 'center', gap: 10, textDecoration: 'none',
                            padding: lider ? '10px 8px' : '7px 8px', borderRadius: 10,
                            background: lider ? 'var(--negro)' : 'transparent',
                            border: lider ? '1px solid var(--gris-700)' : '1px solid transparent',
                            marginBottom: lider ? 6 : 0,
                          }}
                        >
                          <span style={{
                            width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 11, fontWeight: 800, fontFamily: 'var(--font-display)',
                            background: lider ? 'var(--lima)' : 'var(--gris-700)',
                            color: lider ? 'var(--negro)' : 'var(--gris-300)',
                          }}>{i + 1}</span>
                          <div style={{
                            width: tam, height: tam, borderRadius: '50%', flexShrink: 0,
                            background: 'var(--gris-700)',
                            backgroundImage: d.jugador.foto_url ? `url("${d.jugador.foto_url}")` : 'none',
                            backgroundSize: 'cover', backgroundPosition: 'center top', backgroundRepeat: 'no-repeat',
                            border: lider ? '2px solid var(--lima)' : '1px solid var(--gris-600)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: lider ? 13 : 10, color: 'var(--verde)',
                          }}>
                            {!d.jugador.foto_url && `#${d.jugador.dorsal}`}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: lider ? 14 : 13, fontWeight: 600, color: 'var(--blanco)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {d.jugador.nombre}
                            </div>
                            {pctBarra(cat.get(d)) > 0 && (
                              <div style={{ height: 3, background: 'var(--gris-700)', borderRadius: 99, marginTop: 5 }}>
                                <div style={{ height: '100%', width: `${pctBarra(cat.get(d))}%`, background: lider ? 'var(--lima)' : 'var(--verde)', borderRadius: 99 }} />
                              </div>
                            )}
                          </div>
                          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: lider ? 20 : 15, color: lider ? 'var(--lima)' : 'var(--gris-300)', flexShrink: 0 }}>
                            {cat.fmt(cat.get(d))}
                          </span>
                        </Link>
                      )
                    })}
                  </div>
                )}
                {cat.ordenado.length > 5 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ width: '100%', marginTop: 10, justifyContent: 'center', display: ocultandoBotones ? 'none' : 'flex' }}
                    onClick={() => toggleExpandido(cat.key)}
                  >
                    {abierto ? 'Ver menos' : `Ver todo (${cat.ordenado.length})`}
                  </button>
                )}
              </div>
              )
            })}
          </div>
        </>
      )}
      <style>{`.rk-fila:hover { background: var(--gris-900) !important; }`}</style>
    </div>
  )
}