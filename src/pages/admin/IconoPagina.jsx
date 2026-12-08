import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'
import logoPorDefecto from '../../assets/Unicaja.png'
import LogoMarca from '../../components/public/LogoMarca'
import { ESTRELLAS_NAVIDAD } from '../../components/public/AdornoNavidad'

export default function IconoPagina() {
  const [logoUrl, setLogoUrl] = useState(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [confirmarRestaurar, setConfirmarRestaurar] = useState(false)
  const [navidad, setNavidad] = useState(false)
  const [guardandoNavidad, setGuardandoNavidad] = useState(false)
  const [texto, setTexto] = useState('')
  const [estrella, setEstrella] = useState('estrella')
  const [guardado, setGuardado] = useState({ texto: '', estrella: 'estrella' })
  const [guardandoTitulo, setGuardandoTitulo] = useState(false)

  const load = async () => {
    setLoading(true)
    const { data } = await supabase.from('configuracion').select('logo_url').eq('id', 1).single()
    setLogoUrl(data?.logo_url || null)
    // Consulta aparte: si la columna `navidad` aún no existe, no rompe el logo
    let cfg = null
    for (const cols of ['navidad, navidad_titulo, navidad_estrella', 'navidad, navidad_titulo', 'navidad']) {
      const r = await supabase.from('configuracion').select(cols).eq('id', 1).single()
      if (!r.error) { cfg = r.data; break }
    }
    setNavidad(cfg?.navidad === true)
    const t = (cfg?.navidad_titulo ?? '¡Felices Fiestas!').trim()
    const e = cfg?.navidad_estrella || 'estrella'
    setTexto(t); setEstrella(e); setGuardado({ texto: t, estrella: e })
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const guardarUrl = async (nuevaUrl) => {
    const { error } = await supabase.from('configuracion').update({ logo_url: nuevaUrl, updated_at: new Date().toISOString() }).eq('id', 1)
    if (error) { toast.error(`Error al guardar: ${error.message || 'error desconocido'}`); return false }
    setLogoUrl(nuevaUrl)
    return true
  }

  const cambiarNavidad = async () => {
    const nuevo = !navidad
    setGuardandoNavidad(true)
    const { error } = await supabase.from('configuracion').update({ navidad: nuevo, updated_at: new Date().toISOString() }).eq('id', 1)
    setGuardandoNavidad(false)
    if (error) {
      toast.error('No se pudo guardar. ¿Creaste la columna «navidad» en Supabase? (mira el aviso de abajo)')
      return
    }
    setNavidad(nuevo)
    toast.success(nuevo ? 'Adornos navideños activados' : 'Adornos navideños desactivados')
  }

  const guardarArbol = async () => {
    const t = texto.trim()
    setGuardandoTitulo(true)
    const { error } = await supabase.from('configuracion').update({ navidad_titulo: t, navidad_estrella: estrella, updated_at: new Date().toISOString() }).eq('id', 1)
    setGuardandoTitulo(false)
    if (error) { toast.error('No se pudo guardar. ¿Creaste las columnas «navidad_titulo» y «navidad_estrella»? (mira el aviso de abajo)'); return }
    setTexto(t); setGuardado({ texto: t, estrella })
    toast.success('Arbolito guardado')
  }

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    const ext = file.name.split('.').pop()
    const path = `configuracion/logo-${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('fotos').upload(path, file, { upsert: true })
    if (error) { toast.error('Error al subir la imagen'); setUploading(false); return }
    const { data: { publicUrl } } = supabase.storage.from('fotos').getPublicUrl(path)
    const ok = await guardarUrl(publicUrl)
    setUploading(false)
    if (ok) toast.success('Icono actualizado en toda la web')
  }

  const restaurarPorDefecto = async () => {
    const ok = await guardarUrl(null)
    setConfirmarRestaurar(false)
    if (ok) toast.success('Restaurado el icono por defecto')
  }

  if (loading) return <div className="loading-screen"><div className="spinner" /></div>

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Icono de la pagina web</h1>
          <p>
            El logo que subas aquí sustituye al de siempre en toda la web (cabecera, panel admin, login) y en
            el icono de la pestaña del navegador. Usa una imagen con fondo transparente si puede ser (PNG).
          </p>
        </div>
      </div>

      <div className="card" style={{ maxWidth: 520 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20 }}>
          <div style={{
            width: 160, height: 160, borderRadius: 16, background: '#0D0D0D',
            border: '1px solid var(--gris-700)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', padding: 16,
          }}>
            {logoUrl
              ? <LogoMarca personalizado src={logoUrl} alturaPersonalizada={110} alt="Icono actual" />
              : <img src={logoPorDefecto} alt="Icono actual" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />}
          </div>

          <p style={{ fontSize: 12.5, color: 'var(--gris-500)', textAlign: 'center', margin: 0 }}>
            {logoUrl ? 'Icono personalizado en uso' : 'Usando el icono por defecto (no has subido ninguno todavía)'}
          </p>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <label className="btn btn-primary" style={{ cursor: uploading ? 'default' : 'pointer', opacity: uploading ? 0.6 : 1 }}>
              {uploading ? 'Subiendo...' : (logoUrl ? 'Cambiar icono' : 'Subir icono')}
              <input type="file" accept="image/*" onChange={handleUpload} disabled={uploading} style={{ display: 'none' }} />
            </label>
            {logoUrl && (
              <button className="btn btn-ghost" onClick={() => setConfirmarRestaurar(true)} disabled={uploading}>
                Restaurar el de siempre
              </button>
            )}
          </div>
        </div>
      </div>


      <div className="card" style={{ maxWidth: 520, marginTop: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 16 }}>🎄 Adornos navideños</h3>
            <p style={{ fontSize: 12.5, color: 'var(--gris-500)', margin: '6px 0 0' }}>
              Guirnalda de luces bajo el menú y nieve suave en toda la web. Desactívalo cuando pasen las fiestas y
              vuelve a activarlo el año que viene.
            </p>
          </div>
          <button
            className={navidad ? 'btn btn-ghost' : 'btn btn-primary'}
            onClick={cambiarNavidad}
            disabled={guardandoNavidad}
          >
            {guardandoNavidad ? '...' : navidad ? 'Desactivar' : 'Activar'}
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, flexWrap: 'wrap', marginTop: 16 }}>
          <div style={{ flex: 1, minWidth: 150 }}>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--gris-500)', marginBottom: 6 }}>Estrella del arbolito</label>
            <select value={estrella} onChange={e => setEstrella(e.target.value)} style={{ width: '100%' }}>
              {ESTRELLAS_NAVIDAD.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
            </select>
          </div>
          <div style={{ flex: 1, minWidth: 150 }}>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--gris-500)', marginBottom: 6 }}>Texto (vacío = sin texto)</label>
            <input
              type="text" value={texto} maxLength={30} placeholder="¡Felices Fiestas!" style={{ width: '100%' }}
              onChange={e => setTexto(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') guardarArbol() }}
            />
          </div>
          <button
            className="btn btn-primary"
            onClick={guardarArbol}
            disabled={guardandoTitulo || (texto.trim() === guardado.texto && estrella === guardado.estrella)}
          >
            {guardandoTitulo ? '...' : 'Guardar'}
          </button>
        </div>
        <p style={{ fontSize: 11.5, color: 'var(--gris-500)', margin: '8px 0 0' }}>
          Un arbolito en el centro de la cabecera de cada página. La «estrella» de la punta puede ser un trofeo de los de la web.
        </p>
        <p style={{ fontSize: 11.5, color: 'var(--gris-500)', margin: '8px 0 0' }}>
          Cada título sale encima de su arbolito (déjalo vacío para quitarlo). Máximo 30 letras cada uno.
        </p>
        <p style={{ fontSize: 11.5, color: 'var(--gris-500)', margin: '14px 0 0', lineHeight: 1.5 }}>
          Estado: <strong style={{ color: navidad ? '#4ADE80' : 'var(--gris-300)' }}>{navidad ? 'activados' : 'desactivados'}</strong>.
          Solo la primera vez, ejecuta esto en el SQL Editor de Supabase:{' '}
          <code>alter table configuracion add column if not exists navidad boolean not null default false, add column if not exists navidad_titulo text default '¡Felices Fiestas!', add column if not exists navidad_estrella text default 'estrella';</code>
        </p>
      </div>

      {confirmarRestaurar && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setConfirmarRestaurar(false)}>
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <h3>Restaurar el icono por defecto</h3>
              <button className="btn-close" onClick={() => setConfirmarRestaurar(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: 14, color: 'var(--gris-300)', lineHeight: 1.6 }}>
                Se dejará de usar el icono personalizado y volverá el de siempre en toda la web (cabecera, panel
                admin, login y la pestaña del navegador).
              </p>
              <div className="form-actions" style={{ marginTop: 20 }}>
                <button className="btn btn-ghost" onClick={() => setConfirmarRestaurar(false)}>Cancelar</button>
                <button className="btn btn-primary" onClick={restaurarPorDefecto}>Restaurar</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
