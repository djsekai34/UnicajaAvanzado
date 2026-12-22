/**
 * UNICAJA ADVANCED STATS ENGINE
 * ─────────────────────────────
 * Todas las métricas se calculan a partir de las stats básicas del box score.
 * Los totales de equipo se obtienen sumando las stats individuales de todos
 * los jugadores del partido.
 *
 * Constantes de referencia (ACB / Euroliga aproximadas):
 *   - Ritmo medio:        75 posesiones por 40 min
 *   - Puntos por posesión: 1.05
 *   - DRB% de liga:       0.73
 *   - FG% de liga:        0.46
 *   - FT% de liga:        0.75
 *   - FTA/FG de liga:     0.30
 */

// ─── CONSTANTES DE LIGA (ACB/BCL aproximadas) ───────────────────────────────
const LG = {
  PTS_PER_POSS:   1.05,   // puntos por posesión
  PACE:           75,      // posesiones por 40 min
  DRB_PCT:        0.73,    // % rebotes defensivos de liga
  FT_RATE:        0.30,    // FTA / FGA de liga
  FT_PCT:         0.75,    // % TL de liga
  FG_PCT:         0.46,    // % tiros de liga
  AST_FG_RATIO:   0.58,    // asistencias / FGM de liga
  GAME_MINUTES:   40,      // minutos por partido (ACB/BCL = 40, NBA = 48)
}

// ─── HELPER: posesiones individuales estimadas ───────────────────────────────
function estimatePoss(p) {
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fta = p.tl_intentos || 0
  const tov = p.per || 0
  const orb = p.ro || 0
  return fga - orb + 0.44 * fta + tov - fgm * 0 + 0.001
}

// ─── HELPER: totales de equipo sumando jugadores del partido ─────────────────
export function calcTeamTotals(jugadoresStats) {
  const acc = jugadoresStats.reduce((acc, p) => {
    acc.pts          += p.pts          || 0
    acc.t2_anotados  += p.t2_anotados  || 0
    acc.t2_intentos  += p.t2_intentos  || 0
    acc.t3_anotados  += p.t3_anotados  || 0
    acc.t3_intentos  += p.t3_intentos  || 0
    acc.tl_anotados  += p.tl_anotados  || 0
    acc.tl_intentos  += p.tl_intentos  || 0
    acc.ro           += p.ro           || 0
    acc.rd           += p.rd           || 0
    acc.rt           += p.rt           || 0
    acc.as_          += p.as_          || 0
    acc.per          += p.per          || 0
    acc.rec          += p.rec          || 0
    acc.tap          += p.tap          || 0
    acc.tr           += p.tr           || 0
    acc.fp           += p.fp           || 0
    acc.fr           += p.fr           || 0
    acc.val          += p.val          || 0
    acc.plus_minus   += p.plus_minus   || 0
    return acc
  }, {
    pts:0, t2_anotados:0, t2_intentos:0,
    t3_anotados:0, t3_intentos:0, tl_anotados:0, tl_intentos:0,
    ro:0, rd:0, rt:0, as_:0, per:0, rec:0, tap:0, tr:0, fp:0, fr:0, val:0, plus_minus:0
  })
  // Los minutos se suman en segundos exactos (no sumando los decimales
  // guardados tal cual), para que no se note ni el redondeo de cada
  // jugador ni el ruido de coma flotante al sumar muchos a la vez —
  // funciona incluso con partidos que ya tenías guardados de antes.
  acc.min = sumarMinutos(jugadoresStats.map(p => p.min))
  return acc
}

// ────────────────────────────────────────────────────────────────────────────
//  1. TS% — True Shooting Percentage
//     Fórmula: PTS / (2 * (FGA + 0.44 * FTA))
//  Referencia: Basketball-Reference
// ────────────────────────────────────────────────────────────────────────────
export function calcTS(p) {
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const fta = p.tl_intentos || 0
  const pts = p.pts || 0
  const denom = 2 * (fga + 0.44 * fta)
  if (denom === 0) return null
  return round(pts / denom * 100, 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  2. eFG% — Effective Field Goal Percentage
//     Fórmula: (FGM + 0.5 * 3PM) / FGA
//  Referencia: Basketball-Reference
// ────────────────────────────────────────────────────────────────────────────
export function calcEFG(p) {
  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const t3m = p.t3_anotados || 0
  if (fga === 0) return null
  return round((fgm + 0.5 * t3m) / fga * 100, 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  3. USG% — Usage Rate
//     Fórmula: 100 * ((FGA + 0.44*FTA + TOV) * (TmMP/5)) / (MP * (TmFGA + 0.44*TmFTA + TmTOV))
//     Sin datos de equipo: estimación individual normalizada
//  Referencia: Basketball-Reference
// ────────────────────────────────────────────────────────────────────────────
export function calcUSG(p, team) {
  const fga  = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const fta  = p.tl_intentos || 0
  const tov  = p.per || 0
  const mp   = p.min || 0
  if (mp === 0) return null

  if (team && team.min > 0) {
    const tmFGA = (team.t2_intentos || 0) + (team.t3_intentos || 0)
    const tmFTA = team.tl_intentos || 0
    const tmTOV = team.per || 0
    const tmMP  = team.min
    const num = (fga + 0.44 * fta + tov) * (tmMP / 5)
    const den = mp * (tmFGA + 0.44 * tmFTA + tmTOV)
    if (den === 0) return null
    return round(100 * num / den, 1)
  }

  // Estimación sin datos de equipo
  const poss = fga + 0.44 * fta + tov
  return round(Math.min((poss / mp) * LG.GAME_MINUTES / LG.PACE * 100 * 5, 45), 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  4. AST% — Assist Percentage
//     Fórmula: 100 * AST / ((MP / (TmMP/5)) * TmFGM - FGM)
//  Referencia: Basketball-Reference
// ────────────────────────────────────────────────────────────────────────────
export function calcASTPct(p, team) {
  const ast = p.as_ || 0
  const mp  = p.min || 0
  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  if (mp === 0) return null

  if (team && team.min > 0) {
    const tmFGM = (team.t2_anotados || 0) + (team.t3_anotados || 0)
    const tmMP  = team.min
    const denom = (mp / (tmMP / 5)) * tmFGM - fgm
    if (denom <= 0) return null
    return round(100 * ast / denom, 1)
  }

  // Estimación
  const possPlayed = mp / LG.GAME_MINUTES
  const estTmFGM = possPlayed * LG.PACE * LG.FG_PCT
  const denom = Math.max(estTmFGM - fgm, 1)
  return round(Math.min(100 * ast / denom, 60), 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  5. REB% / OREB% / DREB% — Rebound Percentage
//     Fórmula: 100 * (REB * (TmMP/5)) / (MP * rebotes_disponibles)
//     TmMP = minutos TOTALES del equipo en el partido (≈200), no los del jugador.
//
//     No se guardan los rebotes del rival, así que los rebotes disponibles se
//     sacan de los tiros fallados (cada fallo acaba en un rebote):
//       - Rebotes tras fallo de Unicaja (RO propio + RD rival):
//           FGA - FGM + 0.44 * (TLI - TLA)
//       - Rebotes tras fallo del rival (RD propio + RO rival):
//           RD propios / DRB% de liga
//     OREB% usa los primeros, DREB% los segundos y REB% la suma de ambos.
//     Es una estimación (faltan los datos reales del rival), pero la fórmula
//     ya es la correcta.
// ────────────────────────────────────────────────────────────────────────────
export function calcREBPct(p, team) {
  const c = _rebOportunidades(team)
  return _rebPct(p.rt || 0, p.min, team, c ? c.tmFallos + c.rivFallos : null)
}
export function calcOREBPct(p, team) {
  const c = _rebOportunidades(team)
  return _rebPct(p.ro || 0, p.min, team, c ? c.tmFallos : null)
}
export function calcDREBPct(p, team) {
  const c = _rebOportunidades(team)
  return _rebPct(p.rd || 0, p.min, team, c ? c.rivFallos : null)
}

function _rebOportunidades(team) {
  if (!team || !(team.min > 0)) return null
  const fga = (team.t2_intentos || 0) + (team.t3_intentos || 0)
  const fgm = (team.t2_anotados || 0) + (team.t3_anotados || 0)
  const tlFallados = Math.max((team.tl_intentos || 0) - (team.tl_anotados || 0), 0)
  const tmFallos = Math.max(fga - fgm + 0.44 * tlFallados, team.ro || 0)
  const rivFallos = (team.rd || 0) / LG.DRB_PCT
  if (tmFallos <= 0 || rivFallos <= 0) return null
  return { tmFallos, rivFallos }
}

function _rebPct(reb, mp, team, disponibles) {
  if (!mp || mp === 0) return null
  if (team && team.min > 0 && disponibles > 0) {
    return round(100 * (reb * (team.min / 5)) / (mp * disponibles), 1)
  }
  // Sin datos de equipo: estimación con las constantes de liga
  const possMin = mp / LG.GAME_MINUTES
  const estAvailReb = possMin * LG.PACE * (1 - LG.FG_PCT) * 2
  return round(Math.min(100 * reb / Math.max(estAvailReb, 1), 35), 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  6. TOV% — Turnover Percentage
//     Fórmula: 100 * TOV / (FGA + 0.44*FTA + TOV)
//  Referencia: Basketball-Reference
// ────────────────────────────────────────────────────────────────────────────
export function calcTOVPct(p) {
  const tov = p.per || 0
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const fta = p.tl_intentos || 0
  const denom = fga + 0.44 * fta + tov
  if (denom === 0) return null
  return round(100 * tov / denom, 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  7. AST/TO — Ratio asistencias / pérdidas
// ────────────────────────────────────────────────────────────────────────────
export function calcASTTO(p) {
  const ast = p.as_ || 0
  const tov = p.per || 0
  // Sin pérdidas el ratio no está definido (dividir entre 0): no se muestra
  // un número inventado, sale "—".
  if (tov === 0) return null
  return round(ast / tov, 2)
}

// ────────────────────────────────────────────────────────────────────────────
//  8. PER — Player Efficiency Rating (Hollinger completo)
//     uPER = (1/MP) * [3P + (2/3)*AST + (2 - factor*(TmAST/TmFG))*FG
//             + (FT*0.5*(1+(1-(TmAST/TmFG))+(2/3)*(TmAST/TmFG)))
//             - VOP*TOV - VOP*DRB%*(FGA-FG)
//             - VOP*0.44*(0.44+0.56*DRB%)*(FTA-FT)
//             + VOP*(1-DRB%)*(TRB-ORB) + VOP*DRB%*ORB
//             + VOP*STL + VOP*DRB%*BLK
//             - PF*((lgFT/lgPF) - 0.44*(lgFTA/lgPF)*VOP)]
//  Referencia: Basketball-Reference / Hollinger
// ────────────────────────────────────────────────────────────────────────────
export function calcPER(p, team) {
  const mp  = p.min || 0
  if (mp === 0) return null

  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const t3m = p.t3_anotados || 0
  const ftm = p.tl_anotados || 0
  const fta = p.tl_intentos || 0
  const ast = p.as_  || 0
  const tov = p.per  || 0
  const orb = p.ro   || 0
  const trb = p.rt   || 0
  const stl = p.rec  || 0
  const blk = p.tap  || 0
  const pf  = p.fp   || 0

  // Constantes de liga
  const VOP    = LG.PTS_PER_POSS
  const DRBpct = LG.DRB_PCT
  const lgFTr  = LG.FT_RATE   // FTA/FGA liga
  const lgFTpct= LG.FT_PCT

  // Factor de asistencias de equipo
  let tmASTratio = LG.AST_FG_RATIO
  if (team && team.as_ > 0 && (team.t2_anotados + team.t3_anotados) > 0) {
    tmASTratio = team.as_ / ((team.t2_anotados || 0) + (team.t3_anotados || 0))
  }
  const factor = 2/3 - (0.5 * tmASTratio) / (2 * tmASTratio)

  // Constantes FT de liga por falta
  const lgFTperPF  = lgFTpct * 2
  const lgFTAperPF = 2

  const uPER = (1 / mp) * (
    t3m
    + (2/3) * ast
    + (2 - factor * tmASTratio) * fgm
    + (ftm * 0.5 * (1 + (1 - tmASTratio) + (2/3) * tmASTratio))
    - VOP * tov
    - VOP * DRBpct * (fga - fgm)
    - VOP * 0.44 * (0.44 + 0.56 * DRBpct) * (fta - ftm)
    + VOP * (1 - DRBpct) * (trb - orb)
    + VOP * DRBpct * orb
    + VOP * stl
    + VOP * DRBpct * blk
    - pf * (lgFTperPF - 0.44 * lgFTAperPF * VOP)
  )

  // Ajuste de ritmo (normalizamos a ritmo de liga)
  const paceFactor = LG.PACE / LG.PACE // = 1 sin datos reales de pace
  const aPER = paceFactor * uPER

  // Normalizar a media 15 (factor empírico ACB ≈ 0.22)
  const lgAvgUPER = 0.22
  if (lgAvgUPER === 0) return null
  const PER = aPER * (15 / lgAvgUPER)
  return round(Math.max(PER, -10), 1)
}

// ────────────────────────────────────────────────────────────────────────────
//  9. ORTG — Offensive Rating (puntos producidos por 100 posesiones individuales)
//     Basado en Dean Oliver "Basketball on Paper"
// ────────────────────────────────────────────────────────────────────────────
export function calcORTG(p, team) {
  const mp  = p.min || 0
  if (mp === 0) return null

  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const t3m = p.t3_anotados || 0
  const ftm = p.tl_anotados || 0
  const fta = p.tl_intentos || 0
  const ast = p.as_ || 0
  const orb = p.ro  || 0
  const tov = p.per || 0
  const pts = p.pts || 0

  // Puntos producidos
  let qAST = 0.5
  if (team && team.min > 0) {
    const tmFGM = (team.t2_anotados || 0) + (team.t3_anotados || 0)
    const tmAST = team.as_ || 0
    qAST = ((mp / (team.min / 5)) * (1.14 * ((tmAST - ast) / tmFGM))) /
           ((fga - orb * 0.33) / (fgm || 1))
    qAST = Math.min(Math.max(qAST, 0), 1)
  }

  const ptsProd = (
    2 * (fgm + 0.5 * t3m) * (1 - 0.5 * qAST)
    + 2 * ((ast / 2) * (2 * LG.FG_PCT))
    + ftm
  )

  // Posesiones individuales
  const FGpart  = fga * (1 - (1 - (fgm / Math.max(fga, 1))) ** 2 * LG.FT_RATE)
  const FTpart  = 0.4 * fta
  const TMpart  = tov
  const poss    = FGpart + FTpart + TMpart
  if (poss === 0) return null

  return round((ptsProd / poss) * 100, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// 10. DRTG — Defensive Rating (puntos permitidos por 100 posesiones individuales)
//     Estimación basada en Oliver: DRtg ≈ TeamDRtg + corrección individual
// ────────────────────────────────────────────────────────────────────────────
export function calcDRTG(p, team, puntosRival) {
  const mp  = p.min || 0
  if (mp === 0) return null

  const stl = p.rec || 0
  const blk = p.tap || 0
  const drb = p.rd  || 0
  const pf  = p.fp  || 0

  // Base: DRtg del equipo estimado desde puntos del rival
  let teamDRTG = 105 // valor de liga por defecto
  if (team && team.drtg_real != null) {
    // DRTG real del equipo (posesiones reales con las stats del rival)
    teamDRTG = team.drtg_real
  } else if (team && team.min > 0 && puntosRival != null) {
    const tmPoss = estimateTeamPoss(team)
    if (tmPoss > 0) teamDRTG = (puntosRival / tmPoss) * 100
  }

  // Stops individuales (Oliver)
  const stopsP1 = stl + blk * (1 - LG.DRB_PCT) + drb * 0.5
  const stopsP2 = (pf * LG.FT_PCT * 0.44)
  const dPoss   = mp / (team ? (team.min / 5) : LG.GAME_MINUTES) * (team?.pace_real ?? LG.PACE) * 0.2

  const stopPct = dPoss > 0 ? (stopsP1 - stopsP2) / dPoss : 0
  const adjFactor = 1 - stopPct * 0.15

  return round(teamDRTG * adjFactor, 1)
}

// Media de puntos del rival en los partidos que ha jugado el jugador (los que
// tienen el marcador rival guardado). Es lo que usa el DRTG como "puntos
// permitidos por partido", coherente con los totales de equipo que también
// son la media de esos mismos partidos.
export function mediaPuntosRival(statsJugador, partidos) {
  if (!statsJugador?.length || !partidos?.length) return null
  const porId = Object.fromEntries(partidos.map(p => [p.id, p]))
  const ids = [...new Set(statsJugador.map(s => s.partido_id))]
  const valores = ids.map(id => porId[id]?.puntos_rival).filter(v => v != null)
  if (valores.length === 0) return null
  return valores.reduce((a, v) => a + v, 0) / valores.length
}

// ────────────────────────────────────────────────────────────────────────────
// 11. Net Rating = ORTG - DRTG
// ────────────────────────────────────────────────────────────────────────────
export function calcNetRating(ortg, drtg) {
  if (ortg == null || drtg == null) return null
  return round(ortg - drtg, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// 12. BPM — Box Plus/Minus
//     Aproximación de Myers con coeficientes box score:
//     BPM ≈ -2.81 + 0.125*PTS/36 + 0.368*TRB/36 + 0.688*AST/36
//            + 1.354*STL/36 + 0.734*BLK/36 - 0.968*TOV/36
//            - 0.365*(FGA-FGM)/36 - 0.182*(FTA-FTM)/36 + 0.043*3PM/36
//     Referencia: Basketball-Reference / Daniel Myers
// ────────────────────────────────────────────────────────────────────────────
export function calcBPM(p) {
  const mp = p.min || 0
  if (mp < 1) return null

  const per36 = (x) => (x / mp) * 36

  const pts  = per36(p.pts || 0)
  const trb  = per36(p.rt  || 0)
  const ast  = per36(p.as_ || 0)
  const stl  = per36(p.rec || 0)
  const blk  = per36(p.tap || 0)
  const tov  = per36(p.per || 0)
  const fgm  = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fga  = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const ftm  = p.tl_anotados || 0
  const fta  = p.tl_intentos || 0
  const t3m  = p.t3_anotados || 0
  const missedFG = per36(fga - fgm)
  const missedFT = per36(fta - ftm)
  const threes   = per36(t3m)

  const bpm = -2.81
    + 0.125  * pts
    + 0.368  * trb
    + 0.688  * ast
    + 1.354  * stl
    + 0.734  * blk
    - 0.968  * tov
    - 0.365  * missedFG
    - 0.182  * missedFT
    + 0.043  * threes

  return round(bpm, 2)
}

// ────────────────────────────────────────────────────────────────────────────
// 13. Win Shares (WS) y WS/40
//     OWS = (PtsProd - 0.92 * LgPtsPoss * IndPoss) / MargPtsWin
//     DWS = (PlayerMin/TmMin) * TmDWS   →  estimado
//     WS/40 = WS / MinutosJugados * 40
//  Referencia: Basketball-Reference / Oliver (adaptado a partidos de 40 min)
// ────────────────────────────────────────────────────────────────────────────
export function calcWS(p, team, puntosRival, totalJuegos) {
  const mp  = p.min || 0
  if (mp === 0) return { ws: null, ws40: null }

  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const t3m = p.t3_anotados || 0
  const ftm = p.tl_anotados || 0
  const fta = p.tl_intentos || 0
  const ast = p.as_ || 0
  const orb = p.ro  || 0
  const trb = p.rt  || 0
  const stl = p.rec || 0
  const blk = p.tap || 0
  const tov = p.per || 0
  const pf  = p.fp  || 0

  const VOP = LG.PTS_PER_POSS
  const DRBpct = LG.DRB_PCT

  // Puntos producidos individuales (Oliver)
  const ptsProd = 2 * (fgm + 0.5 * t3m) + ftm + 0.5 * ast * 2 * LG.FG_PCT

  // Posesiones individuales
  const indPoss = fga - orb * (1 - DRBpct) + 0.44 * fta + tov

  // Marginal offense
  const margOffense = ptsProd - VOP * indPoss

  // Marginal points per win (Oliver: ≈ 0.32 * avgPPG_both_teams)
  const avgPPG   = team ? (team.pts || 80) : 80
  const margPtsWin = 0.32 * (avgPPG + (puntosRival || 80))

  const OWS = margOffense / Math.max(margPtsWin, 1)

  // Defensive WS estimado desde stops individuales
  const tmMP = team ? team.min : mp * 5
  const dStops = stl + blk * (1 - DRBpct) + trb * DRBpct * 0.5
  const tmDWS  = 0.25  // DWS típico del equipo por partido estimado
  const DWS    = (mp / tmMP) * tmDWS + (dStops / Math.max(mp, 1)) * 0.5

  const WS   = OWS + DWS
  const WS40 = (WS / mp) * 40

  return {
    ws:   round(WS, 3),
    ws40: round(WS40, 3),
    dws:  round(DWS, 3),
    ows:  round(OWS, 3),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// 13b. PF/40 — Faltas personales por 40 minutos
//      Fórmula: FP / MIN * 40
//      Dato exacto, no requiere estimación: cuantas más faltas por 40 min,
//      más "indisciplinado" defensivamente (o más agresivo) es el jugador.
// ────────────────────────────────────────────────────────────────────────────
export function calcPF40(p) {
  const mp = p.min || 0
  const pf = p.fp  || 0
  if (mp === 0) return null
  return round((pf / mp) * 40, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// 14. EPM — Estimated Plus/Minus (aproximación box-score a RPM/EPM)
//     Basado en los coeficientes públicos de EPM de dunksandthrees.com
//     EPM ≈ coef * stats_per_poss + intercepto
//  Referencia: dunksandthrees.com / Jacob Goldstein EPM
// ────────────────────────────────────────────────────────────────────────────
export function calcEPM(p) {
  const mp = p.min || 0
  if (mp < 1) return null

  const poss = Math.max(estimatePoss(p), 1)
  const pp = (x) => (x / poss) * 100 // por 100 posesiones

  const pts = pp(p.pts || 0)
  const ast = pp(p.as_ || 0)
  const orb = pp(p.ro  || 0)
  const drb = pp(p.rd  || 0)
  const stl = pp(p.rec || 0)
  const blk = pp(p.tap || 0)
  const tov = pp(p.per || 0)
  const fga = (p.t2_intentos || 0) + (p.t3_intentos || 0)
  const fgm = (p.t2_anotados || 0) + (p.t3_anotados || 0)
  const fta = p.tl_intentos || 0
  const ts  = calcTS(p) || 50

  // Coeficientes aproximados EPM (ofensivos y defensivos)
  const OEPM =
    + 0.082  * pts
    + 0.124  * ast
    + 0.062  * orb
    - 0.145  * tov
    + 0.021  * (ts - 55)
    - 1.2

  const DEPM =
    + 0.198  * stl
    + 0.082  * blk
    + 0.065  * drb
    - 0.5

  return {
    oepm: round(OEPM, 2),
    depm: round(DEPM, 2),
    epm:  round(OEPM + DEPM, 2),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// 15. RAPTOR (aproximación — FiveThirtyEight)
//     RAPTOR real requiere tracking; hacemos una aproximación box-score
//     RAPTOR ≈ combina BPM con ajuste de ritmo y rol
//  Referencia: FiveThirtyEight RAPTOR methodology
// ────────────────────────────────────────────────────────────────────────────
export function calcRAPTOR(p, team) {
  const mp = p.min || 0
  if (mp < 1) return null

  const usg   = calcUSG(p, team) || 20
  const bpm   = calcBPM(p)
  const ts    = calcTS(p) || 50
  const astto = calcASTTO(p)

  if (bpm == null) return null

  // Ajuste ofensivo: penalizamos baja eficiencia con alto uso
  const tsAdj   = (ts - 55) * 0.04
  const usgAdj  = (usg - 20) * 0.03

  // RAPTOR ofensivo
  const ORAPTOR = bpm * 0.65 + tsAdj + usgAdj

  // RAPTOR defensivo: más conservador (sin tracking)
  const stl36 = ((p.rec || 0) / mp) * 36
  const blk36 = ((p.tap || 0) / mp) * 36
  const drb36 = ((p.rd  || 0) / mp) * 36
  const DRAPTOR = -1.5 + stl36 * 0.38 + blk36 * 0.14 + drb36 * 0.07

  return {
    oraptor: round(ORAPTOR, 2),
    draptor: round(DRAPTOR, 2),
    raptor:  round(ORAPTOR + DRAPTOR, 2),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// 16. LEBRON (aproximación — BBall-Index)
//     LEBRON real usa RAPM + role archetypes; aproximamos con box score
//     LEBRON ≈ 0.6 * BPM + 0.3 * EPM + 0.1 * PER_adj
// ────────────────────────────────────────────────────────────────────────────
export function calcLEBRON(p, team) {
  const mp = p.min || 0
  if (mp < 1) return null

  const bpm = calcBPM(p)
  const epm = calcEPM(p)
  const per = calcPER(p, team)

  if (bpm == null || epm == null) return null

  // Normalizar PER a escala BPM (PER 15 ≈ BPM 0)
  const perAdj = per != null ? (per - 15) / 5 : 0

  const OLEBRON = 0.55 * bpm + 0.35 * epm.oepm + 0.10 * perAdj
  const DLEBRON = 0.55 * (bpm * 0.3) + 0.45 * epm.depm

  return {
    olebron: round(OLEBRON, 2),
    dlebron: round(DLEBRON, 2),
    lebron:  round(OLEBRON + DLEBRON, 2),
  }
}

// ────────────────────────────────────────────────────────────────────────────
// 17. DPM (aproximación — darko.app, de Kostya Medvedovsky)
//     El DPM real es un modelo bayesiano (filtro de Kalman) que combina
//     estadísticas de caja con +/- ajustado de TODA la liga, actualizado
//     día a día dando más peso a lo reciente. No se puede reproducir con
//     los datos de un solo equipo (haría falta +/- de toda la ACB y su
//     histórico completo), así que aproximamos combinando:
//     - el impacto de caja ya calculado en EPM
//     - el +/- REAL de cada partido (lo más parecido que tenemos a los
//       datos de entradas/salidas que usa el DPM real), dando más peso
//       a los partidos más recientes — la misma idea del "día a día" de
//       DARKO, aunque de forma mucho más simple.
// ────────────────────────────────────────────────────────────────────────────
export function calcDPM(p, team, todosLosPartidosStats, partidos) {
  const mp = p.min || 0
  if (mp < 1) return null

  const epm = calcEPM(p)
  if (!epm) return null

  // +/- por 36 min de este tramo (media de los partidos ya filtrados)
  let pm36 = ((p.plus_minus || 0) / mp) * 36

  // Si tenemos el partido a partido, ponderamos los más recientes con más
  // peso (decaimiento del 7% por partido hacia atrás en el tiempo).
  if (todosLosPartidosStats && partidos && todosLosPartidosStats.length > 1) {
    const conFecha = todosLosPartidosStats
      .map(s => ({ s, fecha: partidos.find(pp => pp.id === s.partido_id)?.fecha }))
      .filter(x => x.fecha && (x.s.min || 0) > 0)
      .sort((a, b) => a.fecha.localeCompare(b.fecha)) // más antiguo primero

    if (conFecha.length > 0) {
      let sumaPeso = 0, sumaPonderada = 0
      conFecha.forEach((x, i) => {
        const antiguedad = conFecha.length - 1 - i // 0 = el más reciente
        const peso = Math.pow(0.93, antiguedad) * x.s.min
        const pmPartido = (x.s.plus_minus || 0) / x.s.min * 36
        sumaPonderada += pmPartido * peso
        sumaPeso += peso
      })
      if (sumaPeso > 0) pm36 = sumaPonderada / sumaPeso
    }
  }

  // Mezcla: 60% caja (EPM) + 40% +/- real ponderado (escalado para que se
  // mueva en un rango parecido al DPM real, aprox. entre -6 y +7).
  const DPM = epm.epm * 0.6 + (pm36 / 5) * 0.4

  return { dpm: round(DPM, 2) }
}

// ────────────────────────────────────────────────────────────────────────────
// 17. Tendencia VAL — Media móvil últimos N partidos
// ────────────────────────────────────────────────────────────────────────────
export function calcTendenciaVal(statsOrdenadas, n = 5) {
  if (!statsOrdenadas || statsOrdenadas.length === 0) return null
  const ultimos = statsOrdenadas.slice(-n)
  const suma = ultimos.reduce((acc, s) => acc + (s.val || 0), 0)
  return round(suma / ultimos.length, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// 18. Dobles-dobles y Triples-dobles
// ────────────────────────────────────────────────────────────────────────────
export function calcDDs(statsArray) {
  let dd = 0, td = 0
  for (const s of statsArray) {
    const cats = [
      s.pts || 0,
      s.rt  || 0,
      s.as_ || 0,
      s.rec || 0,
      s.tap || 0,
    ].filter(v => v >= 10).length
    if (cats >= 3) td++
    else if (cats >= 2) dd++
  }
  return { dd, td }
}

// ────────────────────────────────────────────────────────────────────────────
// 19. % Aportación al equipo — qué parte de la "producción" total del
//     equipo (PTS+REB+AST+ROB+TAP) pone el jugador. Usa los totales de
//     equipo reales de los partidos que jugó (no una estimación).
// ────────────────────────────────────────────────────────────────────────────
export function calcAportacionEquipo(p, team) {
  if (!team) return null
  const jugador = (p.pts || 0) + (p.rt || 0) + (p.as_ || 0) + (p.rec || 0) + (p.tap || 0)
  const equipo  = (team.pts || 0) + (team.rt || 0) + (team.as_ || 0) + (team.rec || 0) + (team.tap || 0)
  if (equipo <= 0) return null
  return round(100 * jugador / equipo, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// 20. % Minutos del equipo — qué parte de los minutos TOTALES jugados por
//     el equipo a lo largo de la temporada/rango filtrado (suma de los
//     minutos de todos los jugadores en todos los partidos, no una media)
//     se lleva este jugador. Usa el TOTAL de minutos del jugador (suma de
//     todos sus partidos) sobre el TOTAL de minutos del equipo.
// ────────────────────────────────────────────────────────────────────────────
export function calcMinutosEquipoPct(minTotalJugador, minTotalEquipo) {
  if (!minTotalEquipo) return null
  return round(100 * (minTotalJugador || 0) / minTotalEquipo, 1)
}

// ────────────────────────────────────────────────────────────────────────────
// FUNCIÓN PRINCIPAL — calcula todas las métricas para un jugador
// ────────────────────────────────────────────────────────────────────────────
// ────────────────────────────────────────────────────────────────────────────
// 14. % de victoria siendo titular vs siendo suplente
//     Dato exacto: cruza cada partido jugado (con su "titular" sí/no) con el
//     resultado real de ese partido (puntos_unicaja vs puntos_rival).
// ────────────────────────────────────────────────────────────────────────────
export function calcWinPctPorRol(statsJugador, partidos) {
  if (!statsJugador?.length || !partidos?.length) {
    return { win_pct_titular: null, win_pct_suplente: null, partidos_titular: 0, partidos_suplente: 0 }
  }

  const partidoById = Object.fromEntries(partidos.map(p => [p.id, p]))
  let winTit = 0, totTit = 0, winSup = 0, totSup = 0

  statsJugador.forEach(s => {
    const p = partidoById[s.partido_id]
    if (!p || p.puntos_unicaja == null || p.puntos_rival == null) return
    const gano = p.puntos_unicaja > p.puntos_rival
    if (s.titular) {
      totTit++
      if (gano) winTit++
    } else {
      totSup++
      if (gano) winSup++
    }
  })

  return {
    win_pct_titular:  totTit > 0 ? round((winTit / totTit) * 100, 1) : null,
    win_pct_suplente: totSup > 0 ? round((winSup / totSup) * 100, 1) : null,
    partidos_titular:  totTit,
    partidos_suplente: totSup,
  }
}

export function calcAllAdvanced(playerStats, teamStats, puntosRival, todosLosPartidosStats, partidos, minTotalEquipoTemporada = null) {
  const p    = playerStats
  const team = teamStats || null

  const ts   = calcTS(p)
  const efg  = calcEFG(p)
  const usg  = calcUSG(p, team)
  const astP = calcASTPct(p, team)
  const rebP = calcREBPct(p, team)
  const orebP= calcOREBPct(p, team)
  const drebP= calcDREBPct(p, team)
  const tovP = calcTOVPct(p)
  const asto = calcASTTO(p)
  const per  = calcPER(p, team)
  const ortg = calcORTG(p, team)
  const drtg = calcDRTG(p, team, puntosRival)
  const nrtg = calcNetRating(ortg, drtg)
  const bpm  = calcBPM(p)
  const { ws, ws40, dws, ows } = calcWS(p, team, puntosRival)
  const pf40 = calcPF40(p)
  const epm  = calcEPM(p)
  const raptor = calcRAPTOR(p, team)
  const lebron = calcLEBRON(p, team)
  const dpm = calcDPM(p, team, todosLosPartidosStats, partidos)

  // Tendencia y DD/TD requieren histórico
  const tendVal = todosLosPartidosStats
    ? calcTendenciaVal(todosLosPartidosStats)
    : null
  const { dd, td } = todosLosPartidosStats
    ? calcDDs(todosLosPartidosStats)
    : { dd: null, td: null }

  const winPorRol = calcWinPctPorRol(todosLosPartidosStats, partidos)
  const aportacionEquipo = calcAportacionEquipo(p, team)
  const minTotalJugador = todosLosPartidosStats
    ? sumarMinutos(todosLosPartidosStats.map(s => s.min))
    : null
  const minutosEquipoPct = calcMinutosEquipoPct(minTotalJugador, minTotalEquipoTemporada)

  return {
    // Tiro
    ts_pct:  ts,
    efg_pct: efg,
    // Uso y creación
    usg_pct:  usg,
    ast_pct:  astP,
    ast_to:   asto,
    tov_pct:  tovP,
    // Rebote
    reb_pct:  rebP,
    oreb_pct: orebP,
    dreb_pct: drebP,
    // Rating ofensivo/defensivo
    ortg,
    drtg,
    net_rating: nrtg,
    // Eficiencia global
    per,
    bpm,
    ws,
    ws40,
    dws,
    ows,
    pf40,
    // Métricas propietarias aproximadas
    epm:     epm?.epm     ?? null,
    oepm:    epm?.oepm    ?? null,
    depm:    epm?.depm    ?? null,
    raptor:  raptor?.raptor  ?? null,
    oraptor: raptor?.oraptor ?? null,
    draptor: raptor?.draptor ?? null,
    lebron:  lebron?.lebron  ?? null,
    olebron: lebron?.olebron ?? null,
    dlebron: lebron?.dlebron ?? null,
    dpm:     dpm?.dpm ?? null,
    // Histórico
    tendencia_val: tendVal,
    dobles_dobles: dd,
    triples_dobles: td,
    win_pct_titular:   winPorRol.win_pct_titular,
    win_pct_suplente:  winPorRol.win_pct_suplente,
    partidos_titular:  winPorRol.partidos_titular,
    partidos_suplente: winPorRol.partidos_suplente,
    // Peso en el equipo
    aportacion_equipo_pct: aportacionEquipo,
    minutos_equipo_pct:    minutosEquipoPct,
  }
}

// ─── HELPER privado ──────────────────────────────────────────────────────────
// Minutos decimales (12.7) → segundos enteros (762). Recupera el segundo
// exacto casi siempre, aunque el decimal guardado tenga algo de redondeo.
function minutosASegundos(decimal) {
  if (decimal == null) return 0
  const minutos = Math.floor(decimal)
  const segundos = Math.round((decimal - minutos) * 60)
  return minutos * 60 + segundos
}

// Suma varios valores de minutos SIN arrastrar el redondeo de cada uno:
// en vez de sumar los decimales tal cual (lo que puede perder fracciones
// de segundo y notarse al sumar muchos jugadores/partidos), cada valor
// se pasa a segundos enteros, se suma en segundos y se convierte de
// vuelta a minutos decimales al final.
export function sumarMinutos(valores) {
  const segundosTotales = valores.reduce((acc, v) => acc + minutosASegundos(v), 0)
  return segundosTotales / 60
}

function round(n, dec) {
  if (n == null || isNaN(n) || !isFinite(n)) return null
  return Math.round(n * 10 ** dec) / 10 ** dec
}

// Los minutos se guardan como decimales (12:42 → 12.7), pero se escriben
// y se leen como en cualquier acta de baloncesto: "12:42". Esta función
// pasa el decimal guardado de vuelta a mm:ss para mostrarlo igual en toda
// la web pública (antes solo se hacía en el panel admin).
export function formatMinutos(decimal) {
  if (decimal == null || decimal === '' || isNaN(decimal)) return null
  const minutos = Math.floor(decimal)
  const segundos = Math.round((decimal - minutos) * 60)
  // Si el redondeo de segundos llega a 60 (ej. 12.999999), se sube al
  // minuto siguiente para no mostrar "12:60".
  return segundos === 60
    ? `${minutos + 1}:00`
    : `${minutos}:${String(segundos).padStart(2, '0')}`
}

function estimateTeamPoss(team) {
  const fga = (team.t2_intentos || 0) + (team.t3_intentos || 0)
  const fta = team.tl_intentos || 0
  const tov = team.per || 0
  const orb = team.ro  || 0
  return fga - orb + 0.44 * fta + tov
}

// ════════════════════════════════════════════════════════════════════════════
//  DATOS REALES CON LAS STATS DEL RIVAL  (tabla `stats_rival`)
// ────────────────────────────────────────────────────────────────────────────
//  Con el box score de los dos equipos ya no hace falta suponer el ritmo ni
//  las constantes de liga: se calculan con posesiones reales.
//    · Posesiones de un equipo = FGA − ORB + 0.44·FTA + TOV
//    · Posesiones del partido  = media de las de los dos equipos
//    · Ritmo (pace)            = posesiones por 40 minutos
//    · ORTG / DRTG             = puntos a favor / en contra por 100 posesiones
//    · Cuatro factores (Oliver): eFG%, TOV%, ORB% y FT/FGA, para nosotros y
//      para el rival (lo que "nos hacen").
//  Nota: el TOV de Unicaja sale de sumar el de sus jugadores, así que no
//  incluye las pérdidas de equipo que sí suma el box score del rival; la
//  diferencia es pequeña (0-2 pérdidas por partido).
// ════════════════════════════════════════════════════════════════════════════

const LG_POR_DEFECTO = { ...LG }

// Minutos "oficiales" del partido (200 / 225 / 250…), igual que en PartidoDetalle:
// si la suma real queda a menos de 1 minuto de un múltiplo de 25, se redondea.
function _minutosEquipo(min) {
  if (!(min > 0)) return LG.GAME_MINUTES * 5
  const cercano = Math.round(min / 25) * 25
  return Math.abs(min - cercano) * 60 <= 60 ? cercano : min
}

const _fgaDe = t => (t.t2_intentos || 0) + (t.t3_intentos || 0)
const _fgmDe = t => (t.t2_anotados || 0) + (t.t3_anotados || 0)

export function posesionesEquipo(t) {
  return _fgaDe(t) - (t.ro || 0) + 0.44 * (t.tl_intentos || 0) + (t.per || 0)
}

// Los cuatro factores de UN equipo (a) frente a su rival (b).
function _factores(a, b) {
  const fga = _fgaDe(a), fta = a.tl_intentos || 0, tov = a.per || 0
  const t3m = a.t3_anotados || 0
  return {
    efg: fga > 0 ? round(100 * (_fgmDe(a) + 0.5 * t3m) / fga, 1) : null,
    tov: (fga + 0.44 * fta + tov) > 0 ? round(100 * tov / (fga + 0.44 * fta + tov), 1) : null,
    orb: ((a.ro || 0) + (b.rd || 0)) > 0 ? round(100 * (a.ro || 0) / ((a.ro || 0) + (b.rd || 0)), 1) : null,
    ftr: fga > 0 ? round(100 * (a.tl_anotados || 0) / fga, 1) : null,
  }
}

// tm: totales de Unicaja (calcTeamTotals) · rv: fila de stats_rival.
export function calcRealPartido(tm, rv) {
  if (!tm || !rv) return null
  const posU = posesionesEquipo(tm), posR = posesionesEquipo(rv)
  const poss = (posU + posR) / 2
  if (!(poss > 0)) return null
  const minEq = _minutosEquipo(tm.min) / 5
  const ptsU = tm.pts || 0, ptsR = rv.pts || 0
  return {
    poss: round(poss, 1),
    pace: round((poss / minEq) * LG.GAME_MINUTES, 1),
    ortg: round((ptsU / poss) * 100, 1),
    drtg: round((ptsR / poss) * 100, 1),
    net:  round(((ptsU - ptsR) / poss) * 100, 1),
    uni: _factores(tm, rv),
    riv: _factores(rv, tm),
  }
}

const _CLAVES_SUMA = ['pts', 't2_anotados', 't2_intentos', 't3_anotados', 't3_intentos', 'tl_anotados', 'tl_intentos', 'ro', 'rd', 'as_', 'per', 'rec', 'tap', 'fp']
function _sumar(lista) {
  const acc = Object.fromEntries(_CLAVES_SUMA.map(k => [k, 0]))
  lista.forEach(t => _CLAVES_SUMA.forEach(k => { acc[k] += t[k] || 0 }))
  return acc
}

// Agrega varios partidos (cada par: { tm, rv }) como ratios de TOTALES, no
// como media de medias (así los partidos largos pesan lo que les toca).
export function calcRealAgregado(pares) {
  const validos = (pares || []).filter(p => p?.tm && p?.rv)
  if (validos.length === 0) return null
  const tm = _sumar(validos.map(p => p.tm)), rv = _sumar(validos.map(p => p.rv))
  const poss = validos.reduce((a, p) => a + (posesionesEquipo(p.tm) + posesionesEquipo(p.rv)) / 2, 0)
  const minEq = validos.reduce((a, p) => a + _minutosEquipo(p.tm.min) / 5, 0)
  if (!(poss > 0)) return null
  return {
    n: validos.length,
    poss: round(poss / validos.length, 1),
    pace: round((poss / minEq) * LG.GAME_MINUTES, 1),
    ortg: round((tm.pts / poss) * 100, 1),
    drtg: round((rv.pts / poss) * 100, 1),
    net:  round(((tm.pts - rv.pts) / poss) * 100, 1),
    uni: _factores(tm, rv),
    riv: _factores(rv, tm),
    tm, rv, possTotal: poss, minTotal: minEq,
  }
}

// Une las stats de jugadores y las del rival por partido.
//   allStats: stats de jugadores · statsRival: filas de stats_rival
//   ids: partidos a considerar (opcional)
export function paresReales(allStats, statsRival, ids = null) {
  if (!statsRival?.length) return []
  const rivPorPartido = Object.fromEntries(statsRival.map(r => [r.partido_id, r]))
  const porPartido = {}
  allStats.forEach(s => { (porPartido[s.partido_id] ||= []).push(s) })
  const lista = ids ? [...ids] : Object.keys(porPartido).map(Number)
  return lista
    .filter(id => rivPorPartido[id] && porPartido[id])
    .map(id => ({ partido_id: id, tm: calcTeamTotals(porPartido[id]), rv: rivPorPartido[id] }))
}

// Constantes de liga calibradas con los partidos reales (Unicaja + rivales
// como muestra de liga). Con menos de 3 partidos no se tocan las de por defecto.
export function calcLigaReal(allStats, statsRival) {
  const pares = paresReales(allStats, statsRival)
  if (pares.length < 3) return null
  const agg = calcRealAgregado(pares)
  if (!agg) return null
  const { tm, rv } = agg
  const fga = _fgaDe(tm) + _fgaDe(rv), fgm = _fgmDe(tm) + _fgmDe(rv)
  const fta = (tm.tl_intentos + rv.tl_intentos), ftm = (tm.tl_anotados + rv.tl_anotados)
  const rebDef = tm.rd + rv.rd, rebTot = tm.rd + rv.rd + tm.ro + rv.ro
  const liga = {
    n: pares.length,
    PTS_PER_POSS: (tm.pts + rv.pts) / (2 * agg.possTotal),
    PACE:         agg.pace,
    DRB_PCT:      rebTot > 0 ? rebDef / rebTot : LG_POR_DEFECTO.DRB_PCT,
    FG_PCT:       fga > 0 ? fgm / fga : LG_POR_DEFECTO.FG_PCT,
    FT_PCT:       fta > 0 ? ftm / fta : LG_POR_DEFECTO.FT_PCT,
    FT_RATE:      fga > 0 ? fta / fga : LG_POR_DEFECTO.FT_RATE,
    AST_FG_RATIO: fgm > 0 ? (tm.as_ + rv.as_) / fgm : LG_POR_DEFECTO.AST_FG_RATIO,
  }
  // Valores fuera de lo razonable = datos mal copiados: se ignora la calibración.
  const ok = liga.PACE > 55 && liga.PACE < 100 && liga.PTS_PER_POSS > 0.8 && liga.PTS_PER_POSS < 1.4 &&
    liga.FG_PCT > 0.35 && liga.FG_PCT < 0.6 && liga.DRB_PCT > 0.55 && liga.DRB_PCT < 0.85
  return ok ? liga : null
}

// Aplica (o quita, con null) la calibración a las constantes que usan las avanzadas.
export function setLigaReal(liga) {
  Object.assign(LG, LG_POR_DEFECTO)
  if (liga) Object.assign(LG, {
    PTS_PER_POSS: liga.PTS_PER_POSS, PACE: liga.PACE, DRB_PCT: liga.DRB_PCT,
    FG_PCT: liga.FG_PCT, FT_PCT: liga.FT_PCT, FT_RATE: liga.FT_RATE, AST_FG_RATIO: liga.AST_FG_RATIO,
  })
}

// Ratios reales del equipo en los partidos de un jugador (para su DRTG/ritmo).
// Se guardan en teamAvg: drtg_real, ortg_real, pace_real.
export function adjuntarRealAlEquipo(teamAvg, allStats, statsRival, partidoIds) {
  const agg = calcRealAgregado(paresReales(allStats, statsRival, partidoIds))
  if (agg && teamAvg) {
    teamAvg.drtg_real = agg.drtg
    teamAvg.ortg_real = agg.ortg
    teamAvg.pace_real = agg.pace
  }
  return teamAvg
}
