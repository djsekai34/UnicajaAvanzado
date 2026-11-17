// Comparativa compacta por sede (Local / Visitante / Neutral): una línea por
// métrica, con el valor de cada sede y una barrita fina; la mejor se marca
// con una estrella (en "menorEsMejor", la más baja — p.ej. puntos encajados
// o pérdidas). Las filas sin `num` (partidos, minutos) salen sin barra.
// Autocontenido: estilos en línea, sin depender de Tailwind ni de index.css.
const COLORES = { Local: '#60A5FA', Visitante: '#F59E0B', Neutral: '#A78BFA' }

export default function TablaSede({ cabeceras, filas }) {
  const cols = { display: 'grid', gap: 14, gridTemplateColumns: `repeat(${cabeceras.length}, minmax(0, 1fr))` }
  const fila = { display: 'grid', gridTemplateColumns: 'minmax(78px, 110px) 1fr', alignItems: 'center', gap: 10, padding: '6px 0' }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <div style={fila}>
        <span />
        <div style={cols}>
          {cabeceras.map(c => (
            <span key={c} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.05em', color: '#9CA3AF' }}>
              <i style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: COLORES[c] || '#9CA3AF' }} />
              {c}
            </span>
          ))}
        </div>
      </div>

      {filas.map(f => {
        const nums = f.celdas.map(c => c.num).filter(v => v != null)
        const max = nums.length ? Math.max(...nums.map(v => Math.abs(v)), 0.0001) : 1
        const mejor = nums.length > 1 ? (f.menorEsMejor ? Math.min(...nums) : Math.max(...nums)) : null
        const todosIguales = nums.length > 1 && nums.every(v => v === nums[0])
        return (
          <div key={f.label} style={{ ...fila, borderTop: '1px solid rgba(255,255,255,.07)' }}>
            <span style={{ fontSize: 12, color: '#6B7280' }}>{f.label}</span>
            <div style={cols}>
              {f.celdas.map((c, i) => {
                const esMejor = mejor != null && !todosIguales && c.num === mejor
                return (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
                    <span style={{ whiteSpace: 'nowrap', fontFamily: 'var(--font-display)', fontSize: 13, fontWeight: 700, color: esMejor ? '#FFFFFF' : '#D1D5DB' }}>
                      {c.txt}
                      {esMejor && <span style={{ marginLeft: 4, fontSize: 10, color: '#4ADE80' }} title="Mejor registro">★</span>}
                    </span>
                    {c.num != null && (
                      <div style={{ height: 3, overflow: 'hidden', borderRadius: 2, background: 'rgba(255,255,255,.07)' }}>
                        <div style={{ height: '100%', borderRadius: 2, opacity: 0.85, width: `${Math.max(6, (Math.abs(c.num) / max) * 100)}%`, background: COLORES[cabeceras[i]] || '#9CA3AF' }} />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
