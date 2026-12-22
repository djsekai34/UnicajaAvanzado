import { useMemo, useState } from 'react'

// Récords del equipo a partir del marcador de cada partido (puntos_unicaja
// y puntos_rival): balance, partidos igualados y palizas, rachas, rendimiento
// por competición y cara a cara contra cada rival. Autocontenido (estilos en
// línea) y respeta los partidos que le pases (los filtros de la página).

const AJUSTADO = 5   // diferencia máxima para considerar un partido "igualado"
const PALIZA = 15    // diferencia mínima para considerar una "paliza"
const VERDE = '#4E9E47', LIMA = '#9DC41A', ROJO = '#F87171', AZUL = '#60A5FA'

const r1 = v => Math.round(v * 10) / 10
const signo = v => (v > 0 ? '+' : '') + v
const norm = s => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

function racha(lista) {
  // lista: partidos jugados ordenados por fecha. Devuelve racha actual y mejores rachas.
  let mejorV = 0, peorD = 0, v = 0, d = 0
  lista.forEach(p => {
    if (p.m > 0) { v++; d = 0 } else { d++; v = 0 }
    mejorV = Math.max(mejorV, v); peorD = Math.max(peorD, d)
  })
  let actual = 0, gana = null
  for (let i = lista.length - 1; i >= 0; i--) {
    const g = lista[i].m > 0
    if (gana === null) gana = g
    if (g !== gana) break
    actual++
  }
  return { actual, gana, mejorV, peorD }
}

function resumen(ps) {
  const v = ps.filter(p => p.m > 0).length
  return {
    n: ps.length, v, d: ps.length - v,
    pf: ps.length ? r1(ps.reduce((a, p) => a + p.pf, 0) / ps.length) : null,
    pc: ps.length ? r1(ps.reduce((a, p) => a + p.pc, 0) / ps.length) : null,
    margen: ps.length ? r1(ps.reduce((a, p) => a + p.m, 0) / ps.length) : null,
  }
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

const th = { textAlign: 'right', padding: '8px 10px', fontSize: 11, fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase', color: '#9CA3AF', whiteSpace: 'nowrap', borderBottom: '1px solid #374151' }
const td = { textAlign: 'right', padding: '9px 10px', fontSize: 13, color: '#E5E7EB', whiteSpace: 'nowrap', borderBottom: '1px solid #1F2937' }
const colorMargen = m => (m > 0 ? VERDE : m < 0 ? ROJO : '#9CA3AF')

export default function RecordsEquipo({ partidos }) {
  const [verTodos, setVerTodos] = useState(false)
  const [orden, setOrden] = useState(null) // { col, dir } — null = orden por defecto

  const { jugados, balance, rachas, igualados, palizasF, palizasC, porComp, rivales, mejorVic, peorDer } = useMemo(() => {
    const jugados = partidos
      .filter(p => p.puntos_unicaja != null && p.puntos_rival != null)
      .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''))
      .map(p => ({ ...p, pf: p.puntos_unicaja, pc: p.puntos_rival, m: p.puntos_unicaja - p.puntos_rival }))

    const ig = jugados.filter(p => Math.abs(p.m) <= AJUSTADO)
    const compMap = {}
    jugados.forEach(p => { (compMap[p.competiciones?.nombre || 'Sin competición'] ||= []).push(p) })
    const rivMap = {}
    jugados.forEach(p => {
      const k = norm(p.rival)
      if (!k) return
      ;(rivMap[k] ||= { nombre: p.rival, ps: [] }).ps.push(p)
    })

    return {
      jugados,
      balance: resumen(jugados),
      rachas: racha(jugados),
      igualados: { n: ig.length, v: ig.filter(p => p.m > 0).length },
      palizasF: jugados.filter(p => p.m >= PALIZA).length,
      palizasC: jugados.filter(p => p.m <= -PALIZA).length,
      porComp: Object.entries(compMap).map(([nombre, ps]) => ({ nombre, ...resumen(ps) })).sort((a, b) => b.n - a.n),
      rivales: Object.values(rivMap).map(r => {
        const s = resumen(r.ps)
        return {
          nombre: r.nombre, ...s,
          mejor: r.ps.reduce((a, p) => (p.m > a.m ? p : a)),
          peor: r.ps.reduce((a, p) => (p.m < a.m ? p : a)),
        }
      }).sort((a, b) => b.n - a.n || a.margen - b.margen),
      mejorVic: jugados.reduce((a, p) => (!a || p.m > a.m ? p : a), null),
      peorDer: jugados.reduce((a, p) => (!a || p.m < a.m ? p : a), null),
    }
  }, [partidos])

  if (jugados.length < 1) return null

  const conVarios = rivales.filter(r => r.n >= 1)
  const pesadilla = [...conVarios].filter(r => r.margen < 0).sort((a, b) => a.margen - b.margen)[0]
  const favorito = [...conVarios].filter(r => r.margen > 0).sort((a, b) => b.margen - a.margen)[0]
  const VALOR = {
    nombre: r => norm(r.nombre), n: r => r.n, v: r => r.v - r.d,
    margen: r => r.margen, mejor: r => r.mejor.m, peor: r => r.peor.m,
  }
  const ordenados = !orden ? rivales : [...rivales].sort((a, b) => {
    const x = VALOR[orden.col](a), y = VALOR[orden.col](b)
    const c = typeof x === 'string' ? x.localeCompare(y) : x - y
    return orden.dir === 'asc' ? c : -c
  })
  const visibles = verTodos ? ordenados : ordenados.slice(0, 8)
  // Primer clic: de mayor a menor (menor a mayor en el nombre); segundo clic: invierte.
  const ordenarPor = col => setOrden(o => (o?.col === col
    ? { col, dir: o.dir === 'asc' ? 'desc' : 'asc' }
    : { col, dir: col === 'nombre' ? 'asc' : 'desc' }))
  const Cab = ({ col, children, izq }) => (
    <th style={{ ...th, ...(izq ? { textAlign: 'left' } : null), padding: 0 }} aria-sort={orden?.col === col ? (orden.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => ordenarPor(col)} style={{
        background: 'transparent', border: 0, cursor: 'pointer', font: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit',
        color: orden?.col === col ? LIMA : '#9CA3AF', padding: '8px 10px', width: '100%', textAlign: izq ? 'left' : 'right', whiteSpace: 'nowrap',
      }}>
        {children}{' '}<span style={{ opacity: orden?.col === col ? 1 : 0.35 }}>{orden?.col === col ? (orden.dir === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  )
  const rl = p => `${p.es_local === false ? '@' : 'vs'} ${p.rival}`

  return (
    <>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', marginBottom: 12 }}>
        <Tarjeta titulo="Balance" valor={`${balance.v}-${balance.d}`} color={LIMA}
          detalle={`${balance.n} partidos con marcador · margen medio ${signo(balance.margen)}`} />
        <Tarjeta titulo="Racha actual"
          valor={`${rachas.actual} ${rachas.gana ? (rachas.actual === 1 ? 'victoria' : 'victorias') : (rachas.actual === 1 ? 'derrota' : 'derrotas')}`}
          color={rachas.gana ? VERDE : ROJO}
          detalle={`Mejor racha: ${rachas.mejorV} ${rachas.mejorV === 1 ? 'victoria' : 'victorias seguidas'} · peor: ${rachas.peorD} ${rachas.peorD === 1 ? 'derrota' : 'derrotas seguidas'}`} />
        <Tarjeta titulo={`Igualados (±${AJUSTADO})`} valor={`${igualados.v}-${igualados.n - igualados.v}`} color={AZUL}
          detalle={igualados.n ? `De ${igualados.n} partidos decididos por ${AJUSTADO} puntos o menos` : 'Ningún partido tan igualado'} />
        <Tarjeta titulo={`Palizas (±${PALIZA})`} valor={`${palizasF} a favor`} color={VERDE}
          detalle={`${palizasC} en contra · diferencia de ${PALIZA} o más`} />
        {mejorVic && mejorVic.m > 0 && (
          <Tarjeta titulo="Mayor victoria" valor={`+${mejorVic.m}`} color={VERDE}
            detalle={`${rl(mejorVic)} (${mejorVic.pf}-${mejorVic.pc})`} />
        )}
        {peorDer && peorDer.m < 0 && (
          <Tarjeta titulo="Mayor derrota" valor={String(peorDer.m)} color={ROJO}
            detalle={`${rl(peorDer)} (${peorDer.pf}-${peorDer.pc})`} />
        )}
      </div>

      <div className="card" style={{ marginBottom: 12, padding: '14px 16px' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 8 }}>Por competición</div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 420 }}>
            <thead><tr>
              <th style={{ ...th, textAlign: 'left' }}>Competición</th><th style={th}>PJ</th><th style={th}>V-D</th>
              <th style={th}>PF</th><th style={th}>PC</th><th style={th}>Margen</th>
            </tr></thead>
            <tbody>
              {porComp.map(c => (
                <tr key={c.nombre}>
                  <td style={{ ...td, textAlign: 'left', fontWeight: 600 }}>{c.nombre}</td>
                  <td style={td}>{c.n}</td><td style={td}>{c.v}-{c.d}</td>
                  <td style={td}>{c.pf}</td><td style={td}>{c.pc}</td>
                  <td style={{ ...td, fontWeight: 700, color: colorMargen(c.margen) }}>{signo(c.margen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {rivales.length > 0 && (
        <div className="card" style={{ marginBottom: 8, padding: '14px 16px' }}>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, color: '#fff', marginBottom: 4 }}>Cara a cara contra cada rival</div>
          {(pesadilla || favorito) && (
            <p style={{ fontSize: 12, lineHeight: 1.6, color: '#9CA3AF', margin: '0 0 10px' }}>
              {pesadilla && <><b style={{ color: '#D1D5DB' }}>Quien más daño nos ha hecho:</b> {pesadilla.nombre} (margen medio {signo(pesadilla.margen)}). </>}
              {favorito && <><b style={{ color: '#D1D5DB' }}>Rival favorito:</b> {favorito.nombre} (margen medio {signo(favorito.margen)}).</>}
            </p>
          )}
          <p style={{ fontSize: 11, color: '#6B7280', margin: '0 0 6px' }}>Pulsa en el título de una columna para ordenar (otra vez para invertir).</p>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 560 }}>
              <thead><tr>
                <Cab col="nombre" izq>Rival</Cab><Cab col="n">PJ</Cab><Cab col="v">V-D</Cab>
                <Cab col="margen">Margen medio</Cab><Cab col="mejor">Mejor victoria</Cab><Cab col="peor">Peor derrota</Cab>
              </tr></thead>
              <tbody>
                {visibles.map(r => (
                  <tr key={r.nombre}>
                    <td style={{ ...td, textAlign: 'left', fontWeight: 600 }}>{r.nombre}</td>
                    <td style={td}>{r.n}</td><td style={td}>{r.v}-{r.d}</td>
                    <td style={{ ...td, fontWeight: 700, color: colorMargen(r.margen) }}>{signo(r.margen)}</td>
                    <td style={{ ...td, color: r.mejor.m > 0 ? VERDE : '#6B7280' }}>{r.mejor.m > 0 ? `+${r.mejor.m} (${r.mejor.pf}-${r.mejor.pc})` : '—'}</td>
                    <td style={{ ...td, color: r.peor.m < 0 ? ROJO : '#6B7280' }}>{r.peor.m < 0 ? `${r.peor.m} (${r.peor.pf}-${r.peor.pc})` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rivales.length > 8 && (
            <button type="button" onClick={() => setVerTodos(v => !v)} style={{ marginTop: 10, background: 'transparent', border: 0, color: LIMA, fontSize: 13, fontWeight: 600, cursor: 'pointer', padding: 0 }}>
              {verTodos ? 'Ver menos' : `Ver todos (${rivales.length})`}
            </button>
          )}
        </div>
      )}
    </>
  )
}
