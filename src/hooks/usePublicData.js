import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { calcAllAdvanced, calcTeamTotals, sumarMinutos, mediaPuntosRival, calcLigaReal, setLigaReal, adjuntarRealAlEquipo } from '../lib/avanzadas'

export function usePublicData() {
  const [temporadas, setTemporadas]     = useState([])
  const [competiciones, setCompeticiones] = useState([])
  const [jugadores, setJugadores]       = useState([])
  const [partidos, setPartidos]         = useState([])
  const [allStats, setAllStats]         = useState([])
  const [statsRival, setStatsRival]     = useState([])   // box score del rival (tabla stats_rival)
  const [loading, setLoading]           = useState(true)

  // Filtros
  const [temporadaId, setTemporadaId]   = useState('')
  const [compId, setCompId]             = useState('todas')
  const [jugadoresIds, setJugadoresIds] = useState([])
  const [mes, setMes]                   = useState('todos')
  const [posicion, setPosicion]         = useState('todas')
  const [fechaDesde, setFechaDesde]     = useState('')
  const [fechaHasta, setFechaHasta]     = useState('')

  // Cargar datos base
  useEffect(() => {
    async function load() {
      const [{ data: temps }, { data: comps }] = await Promise.all([
        supabase.from('temporadas').select('*').order('id', { ascending: false }),
        supabase.from('competiciones').select('*').order('id'),
      ])
      setTemporadas(temps || [])
      setCompeticiones(comps || [])
      const activa = temps?.find(t => t.activa) || temps?.[0]
      if (activa) setTemporadaId(String(activa.id))
    }
    load()
  }, [])

  // Cargar jugadores y partidos cuando cambia temporada
  useEffect(() => {
    if (!temporadaId) return
    async function load() {
      setLoading(true)
      const [{ data: jugs }, { data: parts }] = await Promise.all([
        supabase.from('jugadores').select('*').eq('temporada_id', temporadaId).order('dorsal'),
        supabase.from('partidos')
          .select('*, competiciones(nombre)')
          .eq('temporada_id', temporadaId)
          .order('fecha'),
      ])
      setJugadores(jugs || [])
      setPartidos(parts || [])

      if (parts && parts.length > 0) {
        const partidoIds = parts.map(p => p.id)
        const { data: stats } = await supabase
          .from('stats')
          .select('*')
          .in('partido_id', partidoIds)
        setAllStats(stats || [])
        // Stats del rival: si la tabla aún no existe o está vacía, todo sigue
        // funcionando con las estimaciones de siempre.
        const { data: riv, error: errRiv } = await supabase.from('stats_rival').select('*').in('partido_id', partidoIds)
        setStatsRival(errRiv ? [] : (riv || []))
      } else {
        setAllStats([])
        setStatsRival([])
      }
      setLoading(false)
    }
    load()
  }, [temporadaId])

  // Partidos filtrados
  // Los "Amistosos" se muestran normales, mezclados con todo, hasta que
  // ya se haya JUGADO el primer partido de una competición oficial (ACB,
  // BCL, Copa del Rey, Supercopa, Intercontinental) en la temporada. A
  // partir de ese momento pasan a la regla especial: solo se ven si se
  // selecciona expresamente el filtro "Amistosos" (y ahí se ignoran
  // mes/fechas).
  const OFICIALES = ['ACB', 'BCL', 'Copa del Rey', 'Supercopa', 'Intercontinental']
  const amistosoId = useMemo(
    () => competiciones.find(c => c.nombre === 'Amistosos')?.id ?? null,
    [competiciones]
  )
  const haOficialJugado = useMemo(
    () => partidos.some(p =>
      OFICIALES.includes(p.competiciones?.nombre) &&
      p.puntos_unicaja != null && p.puntos_rival != null
    ),
    [partidos]
  )
  const esFiltroAmistoso = amistosoId != null && compId === String(amistosoId)

  const partidosFiltrados = useMemo(() => {
    return partidos.filter(p => {
      if (compId !== 'todas') {
        if (String(p.competicion_id) !== compId) return false
      } else if (haOficialJugado && amistosoId != null && p.competicion_id === amistosoId) {
        return false
      }
      if (!esFiltroAmistoso) {
        if (mes !== 'todos') {
          const m = new Date(p.fecha).getMonth() + 1
          if (String(m) !== mes) return false
        }
        if (fechaDesde && p.fecha < fechaDesde) return false
        if (fechaHasta && p.fecha > fechaHasta) return false
      }
      return true
    })
  }, [partidos, compId, mes, fechaDesde, fechaHasta, amistosoId, esFiltroAmistoso, haOficialJugado])

  const partidoIds = useMemo(() => new Set(partidosFiltrados.map(p => p.id)), [partidosFiltrados])

  // Stats filtradas
  const statsFiltradas = useMemo(() => {
    return allStats.filter(s => partidoIds.has(s.partido_id))
  }, [allStats, partidoIds])

  // Total de minutos jugados por el equipo en todo el rango filtrado (suma
  // real de los minutos de TODOS los jugadores en TODOS los partidos, no
  // una media) — se usa para calcular el % de minutos del equipo de cada
  // jugador sobre el total real de la temporada.
  const minTotalEquipoTemporada = useMemo(
    () => sumarMinutos(statsFiltradas.map(s => s.min)),
    [statsFiltradas]
  )

  // Constantes de liga calibradas con los partidos que tienen box score del
  // rival (ritmo, % de tiro, rebote defensivo...). Se calculan con TODA la
  // temporada (no con los filtros) y se aplican antes de calcular las avanzadas.
  const ligaReal = useMemo(() => {
    const l = calcLigaReal(allStats, statsRival)
    setLigaReal(l)
    return l
  }, [allStats, statsRival])

  // Promedios por jugador en el rango filtrado
  const promediosPorJugador = useMemo(() => {
    const result = {}
    const jugMap = {}
    jugadores.forEach(j => { jugMap[j.id] = j })

    // Agrupar stats por jugador
    const byJugador = {}
    statsFiltradas.forEach(s => {
      if (!byJugador[s.jugador_id]) byJugador[s.jugador_id] = []
      byJugador[s.jugador_id].push(s)
    })

    Object.entries(byJugador).forEach(([jid, stats]) => {
      const n = stats.length
      if (n === 0) return
      const sum = key => stats.reduce((a, s) => a + (s[key] || 0), 0)
      const avg = key => sum(key) / n

      // Totales de equipo por partido (media de todos los partidos del jugador)
      const teamTotals = {}
      const jugPartidos = [...new Set(stats.map(s => s.partido_id))]
      jugPartidos.forEach(pid => {
        const partidoStats = allStats.filter(s => s.partido_id === pid)
        const tot = calcTeamTotals(partidoStats)
        Object.keys(tot).forEach(k => {
          teamTotals[k] = (teamTotals[k] || 0) + tot[k]
        })
      })
      const teamAvg = {}
      Object.keys(teamTotals).forEach(k => {
        teamAvg[k] = teamTotals[k] / jugPartidos.length
      })
      // DRTG y ritmo reales del equipo en los partidos de este jugador
      adjuntarRealAlEquipo(teamAvg, allStats, statsRival, jugPartidos)

      const avgStats = {
        min: avg('min'), pts: avg('pts'),
        t2_anotados: avg('t2_anotados'), t2_intentos: avg('t2_intentos'),
        t3_anotados: avg('t3_anotados'), t3_intentos: avg('t3_intentos'),
        tl_anotados: avg('tl_anotados'), tl_intentos: avg('tl_intentos'),
        ro: avg('ro'), rd: avg('rd'), rt: avg('rt'),
        as_: avg('as_'), per: avg('per'), rec: avg('rec'),
        tap: avg('tap'), tr: avg('tr'), mat: avg('mat'),
        fp: avg('fp'), fr: avg('fr'), plus_minus: avg('plus_minus'), val: avg('val'),
      }

      // Media de puntos del rival en los partidos del jugador (para el DRTG)
      const puntosRival = mediaPuntosRival(stats, partidos)

      const advanced = calcAllAdvanced(avgStats, teamAvg, puntosRival, stats, partidos, minTotalEquipoTemporada)

      result[jid] = {
        jugador: jugMap[jid],
        partidos: n,
        titularidades: stats.filter(s => s.titular).length,
        stats: avgStats,
        statsHistoricas: stats,
        advanced,
      }
    })

    // Jugadores SIN stats en el rango filtrado: se incluyen igualmente con
    // todo a 0, en vez de desaparecer de las tablas.
    const camposEnCero = [
      'min','pts','t2_anotados','t2_intentos','t3_anotados','t3_intentos',
      'tl_anotados','tl_intentos','ro','rd','rt','as_','per','rec','tap',
      'tr','mat','fp','fr','plus_minus','val',
    ]
    jugadores.forEach(j => {
      if (result[j.id]) return
      result[j.id] = {
        jugador: j,
        partidos: 0,
        titularidades: 0,
        stats: Object.fromEntries(camposEnCero.map(k => [k, 0])),
        statsHistoricas: [],
        advanced: {},
      }
    })
    return result
  }, [statsFiltradas, jugadores, partidos, allStats, statsRival, ligaReal, minTotalEquipoTemporada])

  // Toggle selección jugador
  const toggleJugador = (id) => {
    setJugadoresIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

const jugadoresConStats = Object.keys(promediosPorJugador).map(Number)

// Filtro por posición (principal): solo deja los jugadores de esa posición
const jugadoresPorPosicion = posicion === 'todas'
  ? jugadoresConStats
  : jugadoresConStats.filter(id => promediosPorJugador[id]?.jugador?.posicion === posicion)

const jugadoresSeleccionados = jugadoresIds.length > 0
  ? jugadoresIds.filter(id => jugadoresPorPosicion.includes(id))
  : jugadoresPorPosicion

  return {
    // Data
    temporadas, competiciones, jugadores, partidosFiltrados,
    promediosPorJugador, statsFiltradas, statsRival, ligaReal, loading,
    // Filtros
    temporadaId, setTemporadaId,
    compId, setCompId,
    mes, setMes,
    posicion, setPosicion,
    fechaDesde, setFechaDesde,
    fechaHasta, setFechaHasta,
    jugadoresIds, toggleJugador,
    jugadoresSeleccionados,
  }
}
