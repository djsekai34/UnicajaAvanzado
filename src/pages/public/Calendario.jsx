import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AniversarioBadge from '../../components/public/Aniversario'
import { competicionInfo, formatJornada, generarSlugPartido } from '../../lib/competiciones'

const RECINTO_LOCAL = 'Palacio de los Deportes José María Martín Carpena'

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]
const DIAS_SEMANA = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const DIAS_SEMANA_CORTO = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

function pad2(n) {
  return String(n).padStart(2, '0')
}

function toISO(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

function fmtFechaLarga(fechaISO) {
  const [y, m, d] = fechaISO.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const diaSemana = DIAS_SEMANA[dt.getDay()]
  return `${diaSemana.charAt(0).toUpperCase() + diaSemana.slice(1)}, ${d} de ${MESES[m - 1]} de ${y}`
}

// Genera la rejilla de celdas (semanas de lunes a domingo) para un mes,
// incluyendo los días de relleno del mes anterior/siguiente.
function generarRejillaMes(year, monthIndex) {
  const primerDia = new Date(year, monthIndex, 1)
  const offsetInicio = (primerDia.getDay() + 6) % 7 // 0 = lunes
  const diasEnMes = new Date(year, monthIndex + 1, 0).getDate()
  const totalCeldas = Math.ceil((offsetInicio + diasEnMes) / 7) * 7

  const celdas = []
  for (let i = 0; i < totalCeldas; i++) {
    const fecha = new Date(year, monthIndex, i - offsetInicio + 1)
    celdas.push({ fecha, esDelMes: fecha.getMonth() === monthIndex })
  }
  return celdas
}

export default function CalendarioPage() {
  const hoy = new Date()
  const hoyISO = toISO(hoy)
  // Si venimos de la página de un partido (botón "Volver al calendario"),
  // se abre el mes de ese partido en vez del mes actual.
  const location = useLocation()
  const fechaObjetivo = location.state?.fecha || null

  const [temporada, setTemporada] = useState(null)
  const [partidos, setPartidos] = useState([])
  const [loading, setLoading] = useState(true)
  const [cursor, setCursor] = useState(null)
  const [pabellones, setPabellones] = useState([])

  useEffect(() => {
    async function cargar() {
      setLoading(true)
      const { data: temps } = await supabase.from('temporadas').select('*').order('id', { ascending: false })
      const activa = temps?.find(t => t.activa) || temps?.[0] || null
      setTemporada(activa)

      const { data: esc } = await supabase.from('escudos_equipos').select('nombre, pabellon')
      setPabellones(esc || [])

      if (activa) {
        const { data: parts } = await supabase
          .from('partidos')
          .select('*, competiciones(nombre)')
          .eq('temporada_id', activa.id)
          .order('fecha')
        setPartidos(parts || [])
      } else {
        setPartidos([])
      }
      setLoading(false)
    }
    cargar()
  }, [])

  // Busca el pabellón guardado de un equipo (por nombre, normalizado para
  // que no falle por mayúsculas/tildes). Devuelve null si no hay ninguno.
  const pabellonDe = (nombreEquipo) => {
    if (!nombreEquipo) return null
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim()
    return pabellones.find(e => norm(e.nombre) === norm(nombreEquipo))?.pabellon || null
  }

  // Partido de referencia para saber en qué mes abrir el calendario:
  // el próximo que quede, o si ya pasó la temporada, el último jugado.
  const partidoRef = useMemo(() => {
    if (partidos.length === 0) return null
    return partidos.find(p => p.fecha >= hoyISO) || partidos[partidos.length - 1]
  }, [partidos, hoyISO])

  useEffect(() => {
    if (cursor) return
    if (fechaObjetivo) {
      const [y, m] = fechaObjetivo.split('-').map(Number)
      setCursor({ year: y, month: m - 1 })
      return
    }
    if (!partidoRef) return
    const [y, m] = partidoRef.fecha.split('-').map(Number)
    setCursor({ year: y, month: m - 1 })
  }, [partidoRef, cursor, fechaObjetivo])

  const partidosPorFecha = useMemo(() => {
    const mapa = {}
    for (const p of partidos) {
      if (!mapa[p.fecha]) mapa[p.fecha] = []
      mapa[p.fecha].push(p)
    }
    return mapa
  }, [partidos])

  const competicionesEnUso = useMemo(() => {
    const nombres = [...new Set(partidos.map(p => p.competiciones?.nombre).filter(Boolean))]
    return nombres.map(nombre => ({ nombre, ...competicionInfo(nombre) }))
  }, [partidos])

  const proximoPartido = useMemo(
    () => partidos.find(p => p.fecha >= hoyISO && !(p.puntos_unicaja != null && p.puntos_rival != null)) || null,
    [partidos, hoyISO]
  )

  // Resumen de la temporada: jugados, ganados, perdidos, restantes y racha.
  const resumen = useMemo(() => {
    const jugados = partidos.filter(p => p.puntos_unicaja != null && p.puntos_rival != null)
    const ganados = jugados.filter(p => p.puntos_unicaja > p.puntos_rival).length
    return {
      jugados: jugados.length,
      ganados,
      perdidos: jugados.length - ganados,
      restantes: partidos.length - jugados.length,
      racha: jugados.slice(-5).map(p => ({
        id: p.id,
        ganado: p.puntos_unicaja > p.puntos_rival,
        titulo: `${p.rival} · ${p.puntos_unicaja}-${p.puntos_rival}`,
      })),
    }
  }, [partidos])

  // Días que faltan para el próximo partido (0 = hoy).
  const diasParaProximo = useMemo(() => {
    if (!proximoPartido) return null
    const [y, m, d] = proximoPartido.fecha.split('-').map(Number)
    const objetivo = new Date(y, m - 1, d)
    const base = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())
    return Math.round((objetivo - base) / 86400000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proximoPartido, hoyISO])

  const minMax = useMemo(() => {
    if (partidos.length === 0) return null
    const [minY, minM] = partidos[0].fecha.split('-').map(Number)
    const [maxY, maxM] = partidos[partidos.length - 1].fecha.split('-').map(Number)
    return { minValor: minY * 12 + (minM - 1), maxValor: maxY * 12 + (maxM - 1) }
  }, [partidos])

  const cursorValor = cursor ? cursor.year * 12 + cursor.month : null
  const puedeRetroceder = cursor && minMax ? cursorValor > minMax.minValor : false
  const puedeAvanzar = cursor && minMax ? cursorValor < minMax.maxValor : false

  function cambiarMes(delta) {
    setCursor(c => {
      if (!c) return c
      let month = c.month + delta
      let year = c.year
      if (month < 0) { month = 11; year -= 1 }
      if (month > 11) { month = 0; year += 1 }
      return { year, month }
    })
  }

  function irAHoy() {
    if (!partidoRef) return
    const [y, m] = partidoRef.fecha.split('-').map(Number)
    setCursor({ year: y, month: m - 1 })
  }

  const aniosDisponibles = useMemo(() => {
    if (partidos.length === 0) return []
    const anios = new Set(partidos.map(p => Number(p.fecha.slice(0, 4))))
    return [...anios].sort((a, b) => a - b)
  }, [partidos])

  function irAMes(year, month) {
    if (!minMax) return
    const valor = year * 12 + month
    const acotado = Math.min(Math.max(valor, minMax.minValor), minMax.maxValor)
    setCursor({ year: Math.floor(acotado / 12), month: ((acotado % 12) + 12) % 12 })
  }

  const celdas = useMemo(() => cursor ? generarRejillaMes(cursor.year, cursor.month) : [], [cursor])

  if (loading) {
    return <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Calendario</h2>
          <p>{temporada ? `Partidos de Unicaja en la temporada ${temporada.nombre}` : 'Partidos de Unicaja'}</p>
        </div>
        {temporada && <AniversarioBadge temporadaNombre={temporada.nombre} />}
      </div>

      {partidos.length === 0 ? (
        <div className="empty-state card">
          <p>Todavía no hay partidos cargados para esta temporada.</p>
        </div>
      ) : (
        <>
          {/* Resumen de temporada */}
          <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Jugados', resumen.jugados, 'text-blanco'],
              ['Victorias', resumen.ganados, 'text-[#4ADE80]'],
              ['Derrotas', resumen.perdidos, 'text-[#F87171]'],
              ['Por jugar', resumen.restantes, 'text-gris-300'],
            ].map(([label, valor, color]) => (
              <div key={label} className="rounded-xl border border-gris-700 bg-gris-800 px-4 py-3">
                <div className={`font-display text-2xl font-bold leading-none ${color}`}>{valor}</div>
                <div className="mt-1.5 text-[11px] font-bold uppercase tracking-widest text-gris-500">{label}</div>
              </div>
            ))}
          </div>

          {proximoPartido && (() => {
            const info = competicionInfo(proximoPartido.competiciones?.nombre)
            const { largo: jornadaLarga } = formatJornada(proximoPartido.jornada)
            const lugar = proximoPartido.es_local === null
              ? 'Sede neutra'
              : proximoPartido.es_local
                ? (pabellonDe('UNICAJA') || RECINTO_LOCAL)
                : (pabellonDe(proximoPartido.rival) || `Fuera de casa · ${proximoPartido.rival}`)
            const textoDias = diasParaProximo === 0 ? 'Hoy' : diasParaProximo === 1 ? 'Mañana' : `${diasParaProximo}`
            const equipos = proximoPartido.es_local === false
              ? [proximoPartido.rival, 'Unicaja']
              : ['Unicaja', proximoPartido.rival]
            return (
              <div
                className="mb-4 overflow-hidden rounded-xl border border-verde"
                style={{ background: 'linear-gradient(135deg, rgba(78,158,71,.16), rgba(78,158,71,.03) 60%)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-widest text-verde">Próximo partido</span>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
                        style={{ color: info.color, borderColor: info.color }}
                      >
                        {info.abbr}{jornadaLarga ? ` · ${jornadaLarga}` : ''}
                      </span>
                    </div>
                    <div className="font-display text-xl font-bold leading-tight text-blanco sm:text-2xl">
                      {equipos.map((eq, i) => (
                        <span key={i}>
                          {i === 1 && <span className="mx-2 text-sm font-semibold text-gris-500">vs</span>}
                          <span className={eq === 'Unicaja' ? 'text-verde' : ''}>{eq}</span>
                        </span>
                      ))}
                    </div>
                    <div className="mt-2 text-[13px] text-gris-300">{fmtFechaLarga(proximoPartido.fecha)}</div>
                    <div className="mt-0.5 text-xs text-gris-500">{lugar}</div>
                  </div>
                  <div className="shrink-0 rounded-xl border border-gris-700 bg-negro px-5 py-3 text-center">
                    <div className="font-display text-3xl font-bold leading-none text-blanco">{textoDias}</div>
                    {diasParaProximo > 1 && (
                      <div className="mt-1.5 text-[11px] font-bold uppercase tracking-widest text-gris-500">días</div>
                    )}
                  </div>
                </div>
              </div>
            )
          })()}

          {cursor && (
            <div className="calendario-mes">
              <div className="calendario-mes-header">
                <div className="calendario-mes-nav">
                  <button
                    type="button"
                    className="calendario-nav-btn"
                    onClick={() => cambiarMes(-1)}
                    disabled={!puedeRetroceder}
                    aria-label="Mes anterior"
                  >
                    ‹
                  </button>
                  <div className="calendario-mes-titulo">
                    {MESES[cursor.month].charAt(0).toUpperCase() + MESES[cursor.month].slice(1)} {cursor.year}
                  </div>
                  <button
                    type="button"
                    className="calendario-nav-btn"
                    onClick={() => cambiarMes(1)}
                    disabled={!puedeAvanzar}
                    aria-label="Mes siguiente"
                  >
                    ›
                  </button>
                </div>
                <div className="calendario-mes-filtros">
                  <select
                    className="calendario-select-mes"
                    value={cursor.month}
                    onChange={e => irAMes(cursor.year, Number(e.target.value))}
                    aria-label="Ir a mes"
                  >
                    {MESES.map((m, i) => (
                      <option key={m} value={i}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
                    ))}
                  </select>
                  <select
                    className="calendario-select-anio"
                    value={cursor.year}
                    onChange={e => irAMes(Number(e.target.value), cursor.month)}
                    aria-label="Ir a año"
                  >
                    {aniosDisponibles.map(a => <option key={a} value={a}>{a}</option>)}
                  </select>
                  <button type="button" className="calendario-hoy-btn" onClick={irAHoy}>
                    Hoy
                  </button>
                </div>
              </div>

              <div className="calendario-grid">
                {DIAS_SEMANA_CORTO.map(d => (
                  <div key={d} className="calendario-grid-dia-label">{d}</div>
                ))}
                {celdas.map(({ fecha, esDelMes }) => {
                  const fechaISO = toISO(fecha)
                  const partidosDia = partidosPorFecha[fechaISO] || []
                  const esHoy = fechaISO === hoyISO
                  return (
                    <div
                      key={fechaISO}
                      className={`calendario-grid-celda${esDelMes ? '' : ' fuera-de-mes'}${esHoy ? ' es-hoy' : ''}${partidosDia.length ? ' con-partido' : ''}`}
                    >
                      <div className="calendario-grid-numero">{fecha.getDate()}</div>
                      {partidosDia.slice(0, 2).map(p => {
                        const info = competicionInfo(p.competiciones?.nombre)
                        const jugado = p.puntos_unicaja != null && p.puntos_rival != null
                        const ganado = jugado && p.puntos_unicaja > p.puntos_rival
                        const { corto: jornadaCorta, largo: jornadaLarga } = formatJornada(p.jornada)
                        const tituloJornada = jornadaLarga ? ` · ${jornadaLarga}` : ''
                        const tituloResultado = jugado ? ` · ${p.puntos_unicaja}-${p.puntos_rival}` : ''
                        const tituloRival = p.es_local === null
                          ? `Unicaja - ${p.rival} (sede neutra)`
                          : p.es_local ? 'Unicaja vs ' + p.rival : p.rival + ' vs Unicaja'
                        const titulo = `${info.abbr}${tituloJornada} · ${tituloRival} · ${fmtFechaLarga(fechaISO)}${tituloResultado}`
                        const Contenedor = jugado ? Link : 'div'
                        const propsContenedor = jugado ? { to: `/partido/${generarSlugPartido(p)}` } : {}
                        return (
                          <Contenedor
                            key={p.id}
                            {...propsContenedor}
                            className={`calendario-grid-partido${p.es_local === null ? ' neutral' : p.es_local ? ' local' : ' visitante'}${jugado ? ' con-link' : ''}`}
                            style={{ borderLeftColor: info.color }}
                            title={titulo}
                          >
                            <span className="calendario-grid-comp" style={{ color: info.color }}>
                              {info.abbr}{jornadaCorta ? ` · ${jornadaCorta}` : ''}
                            </span>
                            <span className="calendario-grid-rival">{p.rival}</span>
                            {jugado && (
                              <span className={`calendario-grid-resultado${ganado ? ' ganado' : ' perdido'}`}>
                                {p.puntos_unicaja}-{p.puntos_rival}
                              </span>
                            )}
                          </Contenedor>
                        )
                      })}
                      {partidosDia.length > 2 && (
                        <div className="calendario-grid-mas">+{partidosDia.length - 2} más</div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {resumen.racha.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-gris-700 bg-gris-800 px-4 py-3">
              <span className="text-[11px] font-bold uppercase tracking-widest text-gris-500">Últimos partidos</span>
              <div className="flex gap-1.5">
                {resumen.racha.map(r => (
                  <span
                    key={r.id}
                    title={r.titulo}
                    className="flex size-6 items-center justify-center rounded-md text-[11px] font-extrabold text-negro"
                    style={{ background: r.ganado ? '#4ADE80' : '#F87171' }}
                  >
                    {r.ganado ? 'G' : 'P'}
                  </span>
                ))}
              </div>
            </div>
          )}

          {competicionesEnUso.length > 0 && (
            <div className="calendario-leyenda">
              {competicionesEnUso.map(c => (
                <div key={c.nombre} className="calendario-leyenda-item">
                  <span className="calendario-leyenda-dot" style={{ background: c.color }} />
                  {c.nombre}
                </div>
              ))}
              <div className="calendario-leyenda-item">
                <span className="calendario-leyenda-swatch local" /> Casa
              </div>
              <div className="calendario-leyenda-item">
                <span className="calendario-leyenda-swatch visitante" /> Fuera
              </div>
              <div className="calendario-leyenda-item">
                <span className="calendario-leyenda-swatch neutral" /> Sede neutra
              </div>
            </div>
          )}
        </>
      )}

      <style>{`
        .calendario-mes {
          background: var(--gris-800);
          border: 1px solid var(--gris-700);
          border-radius: 12px;
          padding: 18px;
        }
        .calendario-mes-header {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 14px;
        }
        .calendario-mes-nav {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 1;
          min-width: 0;
        }
        .calendario-mes-filtros {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .calendario-mes-titulo {
          font-family: var(--font-display);
          font-size: 17px;
          font-weight: 700;
          color: var(--blanco);
          text-transform: capitalize;
          flex: 1;
          text-align: center;
        }
        .calendario-nav-btn {
          width: 30px;
          height: 30px;
          border-radius: var(--radius);
          border: 1px solid var(--gris-700);
          background: var(--gris-900);
          color: var(--blanco);
          font-size: 18px;
          line-height: 1;
          cursor: pointer;
          transition: background .15s, opacity .15s;
        }
        .calendario-nav-btn:hover:not(:disabled) { background: var(--gris-700); }
        .calendario-nav-btn:disabled { opacity: .3; cursor: not-allowed; }
        .calendario-hoy-btn {
          border-radius: var(--radius);
          border: 1px solid var(--gris-700);
          background: var(--gris-900);
          color: var(--gris-300);
          font-size: 12px;
          font-weight: 600;
          padding: 6px 12px;
          cursor: pointer;
          transition: background .15s;
        }
        .calendario-hoy-btn:hover { background: var(--gris-700); }
        .calendario-select-mes,
        .calendario-select-anio {
          height: 30px;
          box-sizing: border-box;
          border-radius: var(--radius);
          border: 1px solid var(--gris-700);
          background: var(--gris-900);
          color: var(--gris-300);
          font-size: 12px;
          font-weight: 600;
          padding: 0 6px;
          cursor: pointer;
          appearance: none;
          -webkit-appearance: none;
          text-align: center;
          text-align-last: center;
        }
        .calendario-select-mes { width: 84px; flex-shrink: 0; }
        .calendario-select-anio { width: 58px; flex-shrink: 0; }
        .calendario-select-mes:hover,
        .calendario-select-anio:hover { background: var(--gris-700); }

        .calendario-grid {
          display: grid;
          grid-template-columns: repeat(7, 1fr);
          gap: 6px;
        }
        .calendario-grid-dia-label {
          text-align: center;
          font-size: 11px;
          font-weight: 700;
          color: var(--gris-500);
          text-transform: uppercase;
          letter-spacing: .5px;
          padding-bottom: 6px;
        }
        .calendario-grid-celda {
          background: var(--gris-900);
          border: 1px solid var(--gris-700);
          border-radius: var(--radius);
          min-height: 92px;
          min-width: 0;
          padding: 6px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .calendario-grid-celda.fuera-de-mes { opacity: .35; }
        .calendario-grid-celda { transition: border-color .15s; }
        .calendario-grid-celda:hover { border-color: var(--gris-600); }
        .calendario-grid-celda.con-partido { background: var(--gris-800); }
        .calendario-grid-celda.es-hoy { border-color: var(--verde); box-shadow: inset 0 0 0 1px var(--verde); }
        .calendario-grid-numero { font-size: 12px; color: var(--gris-500); text-align: right; line-height: 1; }
        .calendario-grid-celda.es-hoy .calendario-grid-numero {
          color: var(--negro); background: var(--verde); font-weight: 800;
          align-self: flex-end; min-width: 18px; padding: 3px 5px; border-radius: 9px; text-align: center;
        }
        .calendario-grid-partido {
          border-left: 3px solid var(--verde);
          background: var(--gris-800);
          border-radius: 5px;
          padding: 4px 6px;
          display: flex;
          flex-direction: column;
          gap: 1px;
          overflow: hidden;
          text-decoration: none;
        }
        .calendario-grid-partido.con-link { cursor: pointer; }
        .calendario-grid-partido.con-link:hover { filter: brightness(1.25); }
        .calendario-grid-partido.local { background: rgba(78,158,71,.12); }
        .calendario-grid-partido.visitante { background: rgba(232,121,249,.14); box-shadow: inset 0 0 0 1px rgba(232,121,249,.2); }
        .calendario-grid-partido.neutral { background: rgba(234,179,8,.12); }
        .calendario-grid-comp { font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: .4px; }
        .calendario-grid-rival {
          font-size: 11px;
          color: var(--gris-100);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .calendario-grid-resultado {
          font-size: 10px;
          font-weight: 700;
          font-family: var(--font-display);
        }
        .calendario-grid-resultado.ganado { color: #4ADE80; }
        .calendario-grid-resultado.perdido { color: #F87171; }
        .calendario-grid-mas {
          font-size: 9.5px; color: var(--gris-500); text-align: center;
          padding: 1px 0;
        }

        .calendario-leyenda {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 16px;
          margin-top: 16px;
          padding-top: 14px;
          border-top: 1px solid var(--gris-800);
        }
        .calendario-leyenda-item {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          color: var(--gris-400);
        }
        .calendario-leyenda-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .calendario-leyenda-swatch { width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }
        .calendario-leyenda-swatch.local { background: rgba(78,158,71,.4); border: 1px solid var(--verde); }
        .calendario-leyenda-swatch.visitante { background: rgba(232,121,249,.4); border: 1px solid #E879F9; }
        .calendario-leyenda-swatch.neutral { background: rgba(234,179,8,.4); border: 1px solid #F59E0B; }

        @media (max-width: 640px) {
          .calendario-mes-header { flex-direction: column; align-items: stretch; gap: 10px; }
          .calendario-mes-filtros { justify-content: center; width: 100%; }
          .calendario-grid { gap: 3px; }
          .calendario-grid-celda { min-height: 76px; padding: 3px; gap: 2px; }
          .calendario-grid-numero { font-size: 11px; }
          .calendario-grid-partido { padding: 2px 4px; }
          .calendario-grid-comp { display: none; }
          .calendario-grid-rival { font-size: 10px; }
          .calendario-grid-resultado { font-size: 9px; }
          .calendario-grid-mas { font-size: 8.5px; }
          .calendario-mes-titulo { font-size: 15px; }
        }
      `}</style>
    </div>
  )
}
