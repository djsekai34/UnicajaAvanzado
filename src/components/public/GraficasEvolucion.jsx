import { useMemo, useState } from 'react'
import {
  ComposedChart, LineChart, Line, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Legend, Cell,
} from 'recharts'

// Gráficas de evolución partido a partido: una para la ficha del jugador
// (métrica elegible + media móvil) y otra para el equipo (puntos a favor
// vs. en contra + margen). Autocontenido: no depende de nada más.

const VENTANA = 5
const r1 = v => Math.round(v * 10) / 10

const EJE = { fill: '#6B7280', fontSize: 11 }
const GRID = '#374151'

function TooltipOscuro({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#1F2937', border: '1px solid #374151', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ color: '#9CA3AF', marginBottom: 6 }}>{label}</div>
      {payload.filter(p => p.value != null).map((p, i) => (
        <div key={i} style={{ color: p.color || p.payload?.fill, fontWeight: 700 }}>{p.name}: {p.value}</div>
      ))}
    </div>
  )
}

// Media de los últimos N partidos (con los que haya al principio).
function mediaMovil(valores, n = VENTANA) {
  return valores.map((_, i) => {
    const trozo = valores.slice(Math.max(0, i - n + 1), i + 1).filter(v => v != null)
    return trozo.length ? r1(trozo.reduce((a, b) => a + b, 0) / trozo.length) : null
  })
}

const METRICAS = [
  { key: 'pts', label: 'Puntos', get: s => s.pts },
  { key: 'rt', label: 'Rebotes', get: s => s.rt },
  { key: 'as_', label: 'Asistencias', get: s => s.as_ },
  { key: 'val', label: 'Valoración', get: s => s.val },
  { key: 'ts', label: 'TS%', pct: true, get: s => {
    const d = 2 * ((s.t2_intentos || 0) + (s.t3_intentos || 0) + 0.44 * (s.tl_intentos || 0))
    return d > 0 ? r1(((s.pts || 0) / d) * 100) : null
  } },
  { key: 'min', label: 'Minutos', get: s => (s.min != null ? r1(s.min) : null) },
  { key: 'pm', label: '+/-', get: s => s.plus_minus },
]

function NotaMovil({ tema, ejemplo, siguiente, base, colorBase, colorMovil, nombreMovil }) {
  const b = { color: '#D1D5DB' }
  return (
    <div style={{ fontSize: 12, lineHeight: 1.65, color: '#9CA3AF', margin: '0 0 14px', padding: '10px 12px', background: '#111827', borderRadius: 8 }}>
      <div><b style={b}>Cómo leer la gráfica</b></div>
      <div>• <b style={{ color: colorBase }}>{base}:</b> lo que hizo {tema} en cada partido (sube y baja mucho).</div>
      <div>• <b style={{ color: colorMovil }}>{nombreMovil} (media móvil):</b> el promedio de sus <b style={b}>últimos {VENTANA} partidos</b>. Así un partido raro no despista y se ve si va a mejor o a peor.</div>
      <div>• Si la {nombreMovil.toLowerCase()} <b style={b}>sube</b>, {tema} está mejorando; si <b style={b}>baja</b>, está empeorando.</div>
      <div style={{ marginTop: 6 }}>
        <b style={b}>Ejemplo:</b> {ejemplo} La media de esos 5 es <b style={b}>14</b>.
        Si en el partido siguiente {siguiente}, se quita el más antiguo (el 20) y se hace la media de 4, 18, 6, 22 y 10: sale <b style={b}>12</b>. Por eso la línea baja un poco.
      </div>
    </div>
  )
}

// statsOrdenadas: stats del jugador ordenadas por fecha; partidos: lista de partidos.
export function EvolucionJugador({ statsOrdenadas, partidos }) {
  const [metrica, setMetrica] = useState('val')
  const [movil, setMovil] = useState(true)
  const m = METRICAS.find(x => x.key === metrica)

  const { datos, media } = useMemo(() => {
    const valores = statsOrdenadas.map(m.get)
    const mm = mediaMovil(valores)
    const validos = valores.filter(v => v != null)
    return {
      media: validos.length ? r1(validos.reduce((a, b) => a + b, 0) / validos.length) : null,
      datos: statsOrdenadas.map((s, i) => {
        const p = partidos.find(pp => pp.id === s.partido_id)
        return { partido: `vs ${p?.rival?.substring(0, 8) || ''}`, valor: valores[i], movil: mm[i] }
      }),
    }
  }, [statsOrdenadas, partidos, metrica])

  if (statsOrdenadas.length < 2) return null
  const btn = on => ({
    padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
    border: '1px solid ' + (on ? '#4E9E47' : '#374151'),
    background: on ? '#4E9E47' : 'transparent', color: on ? '#fff' : '#9CA3AF',
  })

  return (
    <div className="chart-card" style={{ marginBottom: 20 }}>
      <h3>Evolución por partido</h3>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16, alignItems: 'center' }}>
        {METRICAS.map(x => (
          <button key={x.key} type="button" onClick={() => setMetrica(x.key)} style={btn(metrica === x.key)}>{x.label}</button>
        ))}
        <button type="button" onClick={() => setMovil(v => !v)} style={{ ...btn(movil), marginLeft: 'auto', borderColor: movil ? '#9DC41A' : '#374151', background: movil ? '#9DC41A' : 'transparent', color: movil ? '#111827' : '#9CA3AF' }}>
          Media móvil ({VENTANA})
        </button>
      </div>
      {movil && <NotaMovil tema="el jugador" ejemplo="un jugador ha metido 20, 4, 18, 6 y 22 puntos en sus últimos 5 partidos."  siguiente="mete 10 puntos" base="Línea verde" colorBase="#4E9E47" colorMovil="#9DC41A" nombreMovil="Línea verde clara" />}
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={datos} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
          <XAxis dataKey="partido" tick={{ ...EJE, fontSize: 10 }} />
          <YAxis tick={EJE} unit={m.pct ? '%' : ''} />
          <Tooltip content={<TooltipOscuro />} />
          <Legend wrapperStyle={{ fontSize: 12, color: '#D1D5DB' }} />
          {media != null && <ReferenceLine y={media} stroke="#6B7280" strokeDasharray="4 4" label={{ value: `Media ${media}`, fill: '#6B7280', fontSize: 10, position: 'insideTopRight' }} />}
          {m.key === 'pm' && <ReferenceLine y={0} stroke="#6B7280" />}
          <Line type="monotone" dataKey="valor" name={m.label} stroke="#4E9E47" strokeWidth={movil ? 1.5 : 2.5} strokeOpacity={movil ? 0.6 : 1} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls />
          {movil && <Line type="monotone" dataKey="movil" name={`Media móvil (${VENTANA})`} stroke="#9DC41A" strokeWidth={3} dot={false} connectNulls />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

// partidos: partidos filtrados del equipo (con puntos_unicaja y puntos_rival).
export function EvolucionEquipo({ partidos }) {
  const [movil, setMovil] = useState(true)

  const datos = useMemo(() => {
    const jugados = partidos
      .filter(p => p.puntos_unicaja != null && p.puntos_rival != null)
      .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
    const margenes = jugados.map(p => p.puntos_unicaja - p.puntos_rival)
    const mm = mediaMovil(margenes)
    return jugados.map((p, i) => ({
      partido: `${p.es_local === false ? '@' : 'vs'} ${p.rival?.substring(0, 8) || ''}`,
      Unicaja: p.puntos_unicaja,
      Rival: p.puntos_rival,
      Margen: margenes[i],
      movil: mm[i],
    }))
  }, [partidos])

  if (datos.length < 2) return null
  const mediaMargen = r1(datos.reduce((a, d) => a + d.Margen, 0) / datos.length)

  return (
    <>
      <div className="chart-card" style={{ marginBottom: 16 }}>
        <h3>Puntos a favor vs. en contra</h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={datos} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="partido" tick={{ ...EJE, fontSize: 10 }} />
            <YAxis tick={EJE} domain={['dataMin - 5', 'dataMax + 5']} />
            <Tooltip content={<TooltipOscuro />} />
            <Legend wrapperStyle={{ fontSize: 12, color: '#D1D5DB' }} />
            <Line type="monotone" dataKey="Unicaja" name="Unicaja" stroke="#9DC41A" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            <Line type="monotone" dataKey="Rival" name="Rival" stroke="#F87171" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="chart-card" style={{ marginBottom: 8 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 16 }}>
          <h3 style={{ margin: 0 }}>Margen por partido <span style={{ color: '#9CA3AF', fontWeight: 400, fontSize: 13 }}>(media {mediaMargen > 0 ? '+' : ''}{mediaMargen})</span></h3>
          <button type="button" onClick={() => setMovil(v => !v)} style={{
            padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: 'pointer',
            border: '1px solid ' + (movil ? '#9DC41A' : '#374151'),
            background: movil ? '#9DC41A' : 'transparent', color: movil ? '#111827' : '#9CA3AF',
          }}>Media móvil ({VENTANA})</button>
        </div>
        {movil && <NotaMovil tema="el equipo" ejemplo="el equipo ha ganado sus últimos 5 partidos por 20, 4, 18, 6 y 22 puntos."  siguiente="gana por 10" base="Barras" colorBase="#4E9E47" colorMovil="#FBBF24" nombreMovil="Línea amarilla" />}
        <ResponsiveContainer width="100%" height={260}>
          <ComposedChart data={datos} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={GRID} />
            <XAxis dataKey="partido" tick={{ ...EJE, fontSize: 10 }} />
            <YAxis tick={EJE} />
            <Tooltip content={<TooltipOscuro />} />
            <ReferenceLine y={0} stroke="#6B7280" />
            <Bar dataKey="Margen" name="Margen" radius={[3, 3, 3, 3]}>
              {datos.map((d, i) => <Cell key={i} fill={d.Margen >= 0 ? '#4E9E47' : '#F87171'} />)}
            </Bar>
            {movil && <Line type="monotone" dataKey="movil" name={`Media móvil (${VENTANA})`} stroke="#FBBF24" strokeWidth={3} dot={false} />}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </>
  )
}
