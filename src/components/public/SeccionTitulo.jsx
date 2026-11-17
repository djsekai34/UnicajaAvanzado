// Cabecera de sección: puntito de color + título + descripción corta, y
// opcionalmente algo a la derecha (un botón). Autocontenida (estilos en
// línea): se ve igual aunque Tailwind no esté activo.
export default function SeccionTitulo({ titulo, children, color = '#4E9E47', derecha, className }) {
  const pegado = className && className.includes('mt-2')
  return (
    <div style={{
      display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px 16px',
      margin: `${pegado ? 8 : 32}px 0 16px`, paddingBottom: 12, borderBottom: '1px solid #374151',
    }}>
      <div style={{ minWidth: 0 }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700, color: '#FFFFFF' }}>
          <i style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: color }} />
          {titulo}
        </h3>
        {children && <p style={{ marginTop: 4, maxWidth: 768, fontSize: 13, lineHeight: 1.6, color: '#9CA3AF' }}>{children}</p>}
      </div>
      {derecha}
    </div>
  )
}
