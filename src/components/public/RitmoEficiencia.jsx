import { useMemo } from 'react'
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts'
import { calcTeamTotals, calcRealPartido, calcRealAgregado, paresReales } from '../../lib/avanzadas'

// Ritmo y eficiencia REALES del equipo + cuatro factores (Unicaja vs rival),
// calculados con las stats de los jugadores y las del rival (`stats_rival`).

const VERDE = '#4E9E47', LIMA = '#9DC41A', ROJO = '#F87171', AZUL = '#60A5FA', AMBAR = '#FBBF24'
const f1 = v => (v == null ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
const sg = v => (v == null ? '—' : (v > 0 ? '+' : '') + f1(v))

// Los cuatro factores de Oliver, con su peso aproximado y si "más" es mejor.
const FACTORES = [
  { key: 'efg', label: 'eFG%', peso: 40, mejorAlto: true,  desc: 'Qué tal se tira. Es el porcentaje de tiros de campo, pero el triple vale más porque da 3 puntos.' },
  { key: 'tov', label: 'TOV%', peso: 25, mejorAlto: false, desc: 'Pérdidas de balón: de cada 100 veces que se ataca, en cuántas se pierde el balón sin tirar.' },
  { key: 'orb', label: 'ORB%', peso: 20, mejorAlto: true,  desc: 'Segundas oportunidades: de los tiros que falla el propio equipo, en qué porcentaje coge el rebote de ataque.' },
  { key: 'ftr', label: 'FT/FGA', peso: 15, mejorAlto: true, desc: 'Capacidad de llegar a la línea: tiros libres anotados por cada 100 tiros de campo intentados.' },
]

function CajaAyuda({ titulo, children }) {
  return (
    <div style={{ background: '#111827', border: '1px solid #1F2937', borderLeft: '3px solid #60A5FA', borderRadius: 10, padding: '12px 14px', marginTop: 10, fontSize: 12.5, lineHeight: 1.7, color: '#9CA3AF' }}>
      <b style={{ color: '#E5E7EB' }}>{titulo}</b>
      <div style={{ marginTop: 4 }}>{children}</div>
    </div>
  )
}

function TooltipOscuro({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: '#1F2937', border: '1px solid #374151', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
      <div style={{ color: '#9CA3AF', marginBottom: 6 }}>{label}</div>
      {payload.map((p, i) => <div key={i} style={{ color: p.color, fontWeight: 700 }}>{p.name}: {p.value}</div>)}
    </div>
  )
}

function Tarjeta({ titulo, valor, detalle, color = '#fff' }) {
  return (
    <div style={{ background: '#1F2937', border: '1px solid #374151', borderRadius: 12, padding: '14px 16px', minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF' }}>{titulo}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color, margin: '4px 0 2px' }}>{valor}</div>
      <div style={{ fontSize: 12, lineHeight: 1.5, color: '#9CA3AF' }}>{detalle}</div>
    </div>
  )
}

// Fila de un factor: barra partida Unicaja | rival y quién gana ese factor.
function FilaFactor({ f, uni, riv }) {
  const dif = uni != null && riv != null ? Math.round((uni - riv) * 10) / 10 : null
  const gana = dif == null || dif === 0 ? null : (f.mejorAlto ? dif > 0 : dif < 0)
  const total = (uni || 0) + (riv || 0) || 1
  return (
    <div style={{ padding: '12px 0', borderBottom: '1px solid #1F2937' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
        <b style={{ color: '#fff', fontSize: 14 }}>{f.label}</b>
        <span style={{ fontSize: 11, color: '#6B7280' }}>peso {f.peso}% · {f.mejorAlto ? 'más es mejor' : 'menos es mejor'}</span>
        <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: gana == null ? '#9CA3AF' : gana ? VERDE : ROJO }}>
          {dif == null ? '—' : gana == null ? 'Igualados' : gana ? `Ventaja Unicaja (${sg(dif)})` : `Ventaja rival (${sg(dif)})`}
        </span>
      </div>
      <div style={{ display: 'flex', height: 22, borderRadius: 6, overflow: 'hidden', background: '#111827' }}>
        <div style={{ width: `${(uni / total) * 100}%`, background: LIMA, display: 'flex', alignItems: 'center', paddingLeft: 8, fontSize: 12, fontWeight: 700, color: '#111827', minWidth: 0 }}>{f1(uni)}{f.key === 'ftr' ? '' : '%'}</div>
        <div style={{ flex: 1, background: '#374151', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 8, fontSize: 12, fontWeight: 700, color: '#E5E7EB' }}>{f1(riv)}{f.key === 'ftr' ? '' : '%'}</div>
      </div>
      <div style={{ fontSize: 11.5, color: '#6B7280', marginTop: 4 }}>{f.desc}</div>
    </div>
  )
}

export default function RitmoEficiencia({ partidos, stats, statsRival, totalPartidos }) {
  const { agg, lista } = useMemo(() => {
    const ids = partidos.map(p => p.id)
    const pares = paresReales(stats, statsRival, ids)
    const porId = Object.fromEntries(partidos.map(p => [p.id, p]))
    return {
      agg: calcRealAgregado(pares),
      lista: pares
        .map(pr => ({ p: porId[pr.partido_id], r: calcRealPartido(pr.tm, pr.rv) }))
        .filter(x => x.r && x.p)
        .sort((a, b) => (a.p.fecha || '').localeCompare(b.p.fecha || ''))
        .map(x => ({ partido: `${x.p.es_local === false ? '@' : 'vs'} ${x.p.rival?.substring(0, 8) || ''}`, Ritmo: x.r.pace, ORTG: x.r.ortg, DRTG: x.r.drtg })),
    }
  }, [partidos, stats, statsRival])

  if (!agg) return null

  return (
    <>
      <p style={{ fontSize: 12, color: '#9CA3AF', margin: '0 0 12px' }}>
        Datos reales calculados con {agg.n} de {totalPartidos ?? partidos.length} partidos que ya tienen el box score del rival.
      </p>

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 12 }}>
        <Tarjeta titulo="Ritmo (pace)" valor={f1(agg.pace)} color={AZUL} detalle="Posesiones por 40 minutos" />
        {/* Oculta (casi igual que Ritmo). Para mostrarla, quita las llaves y el comentario:
        <Tarjeta titulo="Posesiones / partido" valor={f1(agg.poss)} detalle="Media de las de los dos equipos" />
        */}
        <Tarjeta titulo="ORTG del equipo" valor={f1(agg.ortg)} color={LIMA} detalle="Puntos anotados por 100 posesiones" />
        <Tarjeta titulo="DRTG del equipo" valor={f1(agg.drtg)} color={AMBAR} detalle="Puntos recibidos por 100 posesiones" />
        <Tarjeta titulo="Net Rating" valor={sg(agg.net)} color={agg.net >= 0 ? VERDE : ROJO} detalle="ORTG − DRTG: lo que ganamos por cada 100 posesiones" />
      </div>

      {lista.length >= 2 && (
        <div className="chart-card" style={{ marginBottom: 12 }}>
          <h3>Ritmo, ataque y defensa partido a partido</h3>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={lista} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="partido" tick={{ fill: '#6B7280', fontSize: 10 }} />
              <YAxis tick={{ fill: '#6B7280', fontSize: 11 }} domain={['dataMin - 5', 'dataMax + 5']} />
              <Tooltip content={<TooltipOscuro />} />
              <Legend wrapperStyle={{ fontSize: 12, color: '#D1D5DB' }} />
              <Line type="monotone" dataKey="ORTG" stroke={LIMA} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="DRTG" stroke={AMBAR} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="Ritmo" stroke={AZUL} strokeWidth={2} strokeDasharray="4 4" dot={false} />
            </LineChart>
          </ResponsiveContainer>
          <CajaAyuda titulo="Cómo leer esta gráfica">
            Cada punto es un partido, de izquierda a derecha por fecha. Hay tres líneas:
            <ul style={{ margin: '6px 0 6px', paddingLeft: 18 }}>
              <li><b style={{ color: LIMA }}>ORTG (lima)</b>: los puntos que habríamos anotado en 100 posesiones. Cuanto más alta, mejor ataque.</li>
              <li><b style={{ color: AMBAR }}>DRTG (ámbar)</b>: los puntos que habríamos recibido en 100 posesiones. Aquí cuanto más baja, mejor defensa.</li>
              <li><b style={{ color: AZUL }}>Ritmo (azul, discontinua)</b>: las posesiones que hubo por cada 40 minutos. Alta = partido rápido; baja = partido lento y de pocas posesiones.</li>
            </ul>
            <b style={{ color: '#E5E7EB' }}>Lo importante es la distancia entre la lima y la ámbar:</b> si la lima está por encima de la ámbar, en ese partido fuimos mejores que el rival (y el Net Rating es positivo); si está por debajo, fue al revés.
            Se usa "por 100 posesiones" para poder comparar un partido de 90 puntos con uno de 70 sin que el ritmo engañe.
            Pasa el ratón (o toca) sobre un punto para ver el valor exacto.
          </CajaAyuda>
        </div>
      )}

      <div className="card" style={{ padding: '14px 16px', marginBottom: 12 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 2 }}>Los cuatro factores: Unicaja contra el rival</div>
        <p style={{ fontSize: 12, lineHeight: 1.6, color: '#9CA3AF', margin: '0 0 6px' }}>
          Un partido se gana, sobre todo, por cuatro cosas: tirar bien, no perder balones, coger rebotes de ataque y llegar a la línea de tiros libres. Aquí comparamos cómo lo hacemos nosotros con lo que hace el rival, en media de los partidos de arriba.
        </p>
        <CajaAyuda titulo="Cómo leer las barras">
          Cada barra enfrenta a los dos equipos: la parte <b style={{ color: LIMA }}>lima es Unicaja</b> y la parte <b style={{ color: '#D1D5DB' }}>gris es el rival</b>, con su cifra dentro.
          Cuanto más ancha es la parte de un equipo, más alto es su valor, pero ojo: en <b style={{ color: '#E5E7EB' }}>TOV% (pérdidas) más alto es peor</b>, por eso ahí gana quien tiene la parte más pequeña.
          A la derecha de cada título pone quién tiene la ventaja y por cuánto. Verde = ventaja nuestra, rojo = ventaja del rival.
          El "peso" indica cuánto influye ese factor en ganar: el acierto de tiro (40%) es lo que más y los tiros libres (15%) lo que menos.
        </CajaAyuda>
        {FACTORES.map(f => <FilaFactor key={f.key} f={f} uni={agg.uni[f.key]} riv={agg.riv[f.key]} />)}
      </div>

      <div style={{ background: '#111827', border: '1px solid #1F2937', borderRadius: 12, padding: '12px 16px', fontSize: 12, lineHeight: 1.65, color: '#9CA3AF' }}>
        <b style={{ color: '#D1D5DB' }}>Cómo se calcula.</b> Una posesión es cada vez que un equipo tiene el balón para atacar:
        tiros de campo − rebotes ofensivos + 0,44 × tiros libres + pérdidas. Se hace la media de las posesiones de los dos equipos.
        El ritmo son las posesiones por 40 minutos y ORTG / DRTG los puntos a favor / en contra por 100 posesiones, así que se pueden
        comparar partidos rápidos y lentos. Las pérdidas de Unicaja suman las de sus jugadores, por lo que pueden faltar una o dos de equipo.
      </div>
    </>
  )
}

// Versión compacta para un solo partido (PartidoDetalle).
export function RitmoPartido({ stats, statsRival }) {
  const r = useMemo(() => {
    if (!statsRival) return null
    const t = calcTeamTotals(stats)
    const m25 = Math.round(t.min / 25) * 25
    return calcRealPartido({ ...t, min: Math.abs(t.min - m25) <= 1 ? m25 : t.min }, statsRival)
  }, [stats, statsRival])
  if (!r) return null
  return (
    <div className="card" style={{ padding: '14px 16px', marginBottom: 16 }}>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', marginBottom: 14 }}>
        <Tarjeta titulo="Ritmo" valor={f1(r.pace)} color={AZUL} detalle={`${f1(r.poss)} posesiones`} />
        <Tarjeta titulo="ORTG" valor={f1(r.ortg)} color={LIMA} detalle="Puntos por 100 posesiones" />
        <Tarjeta titulo="DRTG" valor={f1(r.drtg)} color={AMBAR} detalle="Recibidos por 100 posesiones" />
        <Tarjeta titulo="Net" valor={sg(r.net)} color={r.net >= 0 ? VERDE : ROJO} detalle="ORTG − DRTG" />
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, color: '#fff' }}>Cuatro factores del partido</div>
      {FACTORES.map(f => <FilaFactor key={f.key} f={f} uni={r.uni[f.key]} riv={r.riv[f.key]} />)}
    </div>
  )
}