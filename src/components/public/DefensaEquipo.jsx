import { useMemo } from 'react'
import { calcRealPartido, paresReales } from '../../lib/avanzadas'

// Lo que le permitimos al rival: sus porcentajes y volumen de tiro contra
// nosotros, rebotes ofensivos que cogen, pérdidas que forzamos, robos y un
// ranking de los partidos en los que mejor y peor defendimos.

const VERDE = '#4E9E47', LIMA = '#9DC41A', ROJO = '#F87171'
const f1 = v => (v == null ? '—' : v.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))
const pct = (a, i) => (i > 0 ? (a / i) * 100 : null)
const suma = (arr, k) => arr.reduce((a, x) => a + (x[k] || 0), 0)

function Bloque({ titulo, valor, detalle, color = '#fff' }) {
  return (
    <div style={{ background: '#1F2937', border: '1px solid #374151', borderRadius: 12, padding: '14px 16px', minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF' }}>{titulo}</div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 800, color, margin: '4px 0 2px' }}>{valor}</div>
      <div style={{ fontSize: 12, lineHeight: 1.5, color: '#9CA3AF' }}>{detalle}</div>
    </div>
  )
}

function CajaAyuda({ titulo, children }) {
  return (
    <div style={{ background: '#111827', border: '1px solid #1F2937', borderLeft: '3px solid #4E9E47', borderRadius: 10, padding: '12px 14px', marginBottom: 12, fontSize: 12.5, lineHeight: 1.7, color: '#9CA3AF' }}>
      <b style={{ color: '#E5E7EB' }}>{titulo}</b>
      <div style={{ marginTop: 4 }}>{children}</div>
    </div>
  )
}

function TiroRival({ sigla, titulo, o }) {
  return (
    <div style={{ background: '#111827', border: '1px solid #374151', borderRadius: 12, padding: '14px 16px', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF' }}>{titulo}</span>
        <span style={{ fontSize: 10, fontWeight: 700, color: '#6B7280' }}>{sigla}</span>
      </div>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: 30, fontWeight: 800, lineHeight: 1, color: LIMA, margin: '6px 0 10px' }}>{o.pct != null ? `${f1(o.pct)}%` : '—'}</div>
      <div style={{ height: 6, borderRadius: 99, background: '#1F2937', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${Math.min(o.pct ?? 0, 100)}%`, background: LIMA, borderRadius: 99 }} />
      </div>
      <div style={{ marginTop: 8, fontSize: 12, color: '#D1D5DB' }}>
        Anotan <b style={{ color: '#fff' }}>{f1(o.a)}</b> de <b style={{ color: '#fff' }}>{f1(o.i)}</b> lanzados
      </div>
      <div style={{ fontSize: 11, color: '#6B7280' }}>de media por partido</div>
    </div>
  )
}

function Ranking({ titulo, color, filas }) {
  return (
    <div className="card" style={{ padding: '14px 16px', minWidth: 0 }}>
      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color, marginBottom: 8 }}>{titulo}</div>
      {filas.map((x, i) => (
        <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: i ? '1px solid #1F2937' : 'none' }}>
          <span style={{ width: 18, fontSize: 12, color: '#6B7280', fontWeight: 700 }}>{i + 1}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, color: '#fff', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {x.local === false ? '@ ' : 'vs '}{x.rival}
            </div>
            <div style={{ fontSize: 11.5, color: '#9CA3AF' }}>
              Rival {x.ptsR} pts · eFG {f1(x.efg)}% · {x.per} pérd. forzadas
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, fontWeight: 800, color }}>{f1(x.drtg)}</div>
            <div style={{ fontSize: 10, color: '#6B7280' }}>DRTG</div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function DefensaEquipo({ partidos, stats, statsRival }) {
  const d = useMemo(() => {
    const ids = partidos.map(p => p.id)
    const pares = paresReales(stats, statsRival, ids)
    if (!pares.length) return null
    const porId = Object.fromEntries(partidos.map(p => [p.id, p]))
    const rv = pares.map(p => p.rv), tm = pares.map(p => p.tm)
    const n = pares.length

    const t2a = suma(rv, 't2_anotados'), t2i = suma(rv, 't2_intentos')
    const t3a = suma(rv, 't3_anotados'), t3i = suma(rv, 't3_intentos')
    const tla = suma(rv, 'tl_anotados'), tli = suma(rv, 'tl_intentos')
    const ro = suma(rv, 'ro'), per = suma(rv, 'per')
    const nuestrosRd = suma(tm, 'rd'), rec = suma(tm, 'rec')
    const fga = t2i + t3i

    const partidosCalc = pares.map(({ partido_id, tm: t, rv: r }) => {
      const real = calcRealPartido(t, r)
      const p = porId[partido_id]
      const fgaR = (r.t2_intentos || 0) + (r.t3_intentos || 0)
      return real && p ? {
        id: partido_id, rival: p.rival, local: p.es_local, drtg: real.drtg,
        ptsR: r.pts ?? 0, per: r.per ?? 0, efg: real.riv.efg,
        _fga: fgaR,
      } : null
    }).filter(Boolean)

    const orden = [...partidosCalc].sort((a, b) => a.drtg - b.drtg)
    return {
      n,
      tc: { pct: pct(t2a + t3a, fga), a: (t2a + t3a) / n, i: fga / n },
      t2: { pct: pct(t2a, t2i), a: t2a / n, i: t2i / n },
      t3: { pct: pct(t3a, t3i), a: t3a / n, i: t3i / n },
      tl: { pct: pct(tla, tli), a: tla / n, i: tli / n },
      efg: fga > 0 ? ((t2a + t3a + 0.5 * t3a) / fga) * 100 : null,
      ro: ro / n,
      orbRiv: pct(ro, ro + nuestrosRd),
      per: per / n,
      rec: rec / n,
      mejores: orden.slice(0, Math.min(5, Math.floor(orden.length / 2) || 1)),
      peores: orden.slice(-Math.min(5, Math.floor(orden.length / 2) || 1)).reverse(),
      hayRanking: orden.length >= 2,
    }
  }, [partidos, stats, statsRival])

  if (!d) return null

  return (
    <>
      <p style={{ fontSize: 12, color: '#9CA3AF', margin: '0 0 12px' }}>
        Datos de {d.n} {d.n === 1 ? 'partido' : 'partidos'} con el box score del rival. Todo son medias por partido.
      </p>

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 12 }}>
        <TiroRival sigla="TC" titulo="Tiros de campo" o={d.tc} />
        <TiroRival sigla="T2" titulo="Tiros de 2" o={d.t2} />
        <TiroRival sigla="T3" titulo="Triples" o={d.t3} />
        <TiroRival sigla="TL" titulo="Tiros libres" o={d.tl} />
      </div>

      <CajaAyuda titulo="Cómo leer esto">
        Son los tiros del <b style={{ color: '#E5E7EB' }}>rival contra nosotros</b>. Por ejemplo, "Anotan 15 de 40" en tiros de 2 significa que, de media, el rival lanza 40 dobles por partido y mete 15.
        La barra y el porcentaje son ese acierto. <b style={{ color: '#E5E7EB' }}>Aquí cuanto más bajo, mejor defendemos</b>: si el rival no mete, es que le incomodamos o le obligamos a tirar mal.
        TC es el total de tiros de campo (T2 + T3).
        El eFG% es el acierto de campo dando más valor al triple, y sirve para compararlo con el nuestro.
      </CajaAyuda>

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', marginBottom: 12 }}>
        <Bloque titulo="eFG% del rival" valor={`${f1(d.efg)}%`} detalle="Su acierto de campo dando más valor al triple (1,5). Menos es mejor." />
        <Bloque titulo="Rebotes ofensivos que cogen" valor={f1(d.ro)} color="#FBBF24" detalle={`Segundas oportunidades del rival por partido: coge el ${f1(d.orbRiv)}% de los rebotes de ataque posibles. Menos es mejor.`} />
        <Bloque titulo="Pérdidas que forzamos" valor={f1(d.per)} color={VERDE} detalle="Veces por partido que el rival pierde el balón sin tirar. Más es mejor." />
        <Bloque titulo="Robos" valor={f1(d.rec)} color={VERDE} detalle="Balones que nuestros jugadores le quitan al rival por partido. Más es mejor." />
      </div>

      {d.hayRanking && (
        <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', marginBottom: 12 }}>
          <Ranking titulo="Donde mejor defendimos" color={VERDE} filas={d.mejores} />
          <Ranking titulo="Donde peor defendimos" color={ROJO} filas={d.peores} />
        </div>
      )}
      {d.hayRanking && (
        <CajaAyuda titulo="Cómo leer los rankings">
          Ordenamos los partidos por DRTG: los puntos que recibimos por cada 100 posesiones. Cuanto más bajo, mejor defendimos ese partido. Se usa DRTG y no los puntos recibidos
          para que un partido rápido (con muchas posesiones) no parezca peor solo porque el rival tuvo más ocasiones. Cada fila muestra los puntos del rival, su eFG% y las pérdidas que le forzamos.
        </CajaAyuda>
      )}

    </>
  )
}
