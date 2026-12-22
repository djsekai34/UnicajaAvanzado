import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import toast from 'react-hot-toast'

// Stats del RIVAL en un partido: se copian de la fila de TOTALES del box
// score del otro equipo, con los mismos campos que un jugador. Se guardan en
// `stats_rival` (una fila por partido). Las del Unicaja no se piden: salen
// solas de las stats de sus jugadores.

const CAMPOS = [
  { key: 'min',         label: 'MIN' },
  { key: 'pts',         label: 'PTS' },
  { key: 't2_anotados', label: 'T2' },
  { key: 't2_intentos', label: 'T2i' },
  { key: 't3_anotados', label: 'T3' },
  { key: 't3_intentos', label: 'T3i' },
  { key: 'tl_anotados', label: 'TL' },
  { key: 'tl_intentos', label: 'TLi' },
  { key: 'ro',          label: 'RO' },
  { key: 'rd',          label: 'RD' },
  { key: 'as_',         label: 'AS' },
  { key: 'per',         label: 'PÉR' },
  { key: 'rec',         label: 'REC' },
  { key: 'tap',         label: 'TAP' },
  { key: 'tr',          label: 'TR' },
  { key: 'mat',         label: 'MAT' },
  { key: 'fp',          label: 'FP' },
  { key: 'fr',          label: 'FR' },
  { key: 'val',         label: 'VAL' },
]
// En BCL: mismo orden que su box score, y sin TR / MAT / FR (no los publica).
const ORDEN_BCL = ['min', 'pts', 't2_anotados', 't2_intentos', 't3_anotados', 't3_intentos', 'tl_anotados', 'tl_intentos',
  'ro', 'rd', 'as_', 'fp', 'per', 'rec', 'tap', 'val']
const SIN_BCL = ['tr', 'mat', 'fr']

function parseMinutos(v) {
  if (v === '' || v == null) return null
  const s = String(v).trim()
  const m = s.match(/^(\d{1,3}):([0-5]?\d)$/)
  if (m) return Math.round((Number(m[1]) + Number(m[2]) / 60) * 10000) / 10000
  const n = parseFloat(s.replace(',', '.'))
  return Number.isNaN(n) ? null : n
}
function formatMinutos(d) {
  if (d == null || d === '') return ''
  const min = Math.floor(d)
  return `${min}:${String(Math.round((d - min) * 60)).padStart(2, '0')}`
}

const vacio = () => ({ ...Object.fromEntries(CAMPOS.map(c => [c.key, ''])), prorrogas: '0' })

// Minutos totales del equipo: 5 jugadores x 40 min = 200, y +25 por prórroga (5 x 5).
const minutosTotales = pr => 200 + 25 * Math.max(0, parseInt(pr) || 0)
const n = v => Number(v) || 0
const pctForm = (a, i) => (n(i) > 0 ? Math.round((n(a) / n(i)) * 1000) / 10 : '—')

export default function StatsRival({ partido, esBCL }) {
  const [fila, setFila] = useState(null)       // fila guardada, o null
  const [cargado, setCargado] = useState(false)
  const [abierto, setAbierto] = useState(false)
  const [form, setForm] = useState(vacio())
  const [guardando, setGuardando] = useState(false)

  const cargar = async () => {
    const { data } = await supabase.from('stats_rival').select('*').eq('partido_id', partido.id).maybeSingle()
    setFila(data || null)
    setCargado(true)
  }
  useEffect(() => { cargar() }, [partido.id])

  const abrir = () => {
    setForm(fila
      ? {
          ...Object.fromEntries(CAMPOS.map(c => [c.key, fila[c.key] ?? ''])),
          prorrogas: String(fila.min > 200 ? Math.round((fila.min - 200) / 25) : 0),
        }
      : vacio())
    setAbierto(true)
  }

  const poner = (key, val) => setForm(f => {
    const next = { ...f, [key]: val }
    if (['t2_anotados', 't3_anotados', 'tl_anotados'].includes(key)) {
      next.pts = n(next.t2_anotados) * 2 + n(next.t3_anotados) * 3 + n(next.tl_anotados)
    }
    return next
  })

  const guardar = async () => {
    setGuardando(true)
    const p = { partido_id: partido.id }
    CAMPOS.forEach(c => {
      if (c.key === 'min') { p.min = minutosTotales(form.prorrogas); return }
      if (esBCL && SIN_BCL.includes(c.key)) { p[c.key] = null; return }
      const v = form[c.key]
      p[c.key] = v === '' || v == null || Number.isNaN(parseInt(v)) ? null : parseInt(v)
    })
    const pct = (a, b) => (n(b) > 0 ? Math.round((n(a) / n(b)) * 1000) / 10 : null)
    p.t2_pct = pct(p.t2_anotados, p.t2_intentos)
    p.t3_pct = pct(p.t3_anotados, p.t3_intentos)
    p.tl_pct = pct(p.tl_anotados, p.tl_intentos)
    p.rt = n(p.ro) + n(p.rd)
    p.pts = n(p.t2_anotados) * 2 + n(p.t3_anotados) * 3 + n(p.tl_anotados)
    const { error } = await supabase.from('stats_rival').upsert(p, { onConflict: 'partido_id' })
    setGuardando(false)
    if (error) { toast.error('Error al guardar: ' + error.message); return }
    if (partido.puntos_rival == null && p.pts > 0) {
      await supabase.from('partidos').update({ puntos_rival: p.pts }).eq('id', partido.id)
      toast.success('Marcador del rival rellenado con sus puntos: ' + p.pts)
    }
    toast.success('Stats del rival guardadas')
    setAbierto(false)
    cargar()
  }

  const eliminar = async () => {
    if (!window.confirm('¿Eliminar las stats del rival de este partido?')) return
    const { error } = await supabase.from('stats_rival').delete().eq('partido_id', partido.id)
    if (error) { toast.error('Error: ' + error.message); return }
    toast.success('Stats del rival eliminadas')
    setAbierto(false)
    cargar()
  }

  if (!cargado) return null

  const campos = (esBCL ? ORDEN_BCL.map(k => CAMPOS.find(c => c.key === k)) : CAMPOS)
  const descuadre = abierto && partido.puntos_rival != null && n(form.pts) > 0 && n(form.pts) !== partido.puntos_rival

  return (
    <div className="card" style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>Stats del rival · {partido.rival}</div>
          <div style={{ fontSize: 12, color: 'var(--gris-500)' }}>La fila de totales de su box score. Las del Unicaja salen solas de los jugadores.</div>
        </div>
        {fila
          ? <span className="badge badge-local">Guardadas</span>
          : <span style={{ fontSize: 11, color: '#F59E0B', fontWeight: 700 }}>● Pendientes</span>}
        {!abierto && (
          <button className="btn btn-lima btn-sm" style={{ marginLeft: 'auto' }} onClick={abrir}>
            {fila ? 'Editar' : '+ Añadir'}
          </button>
        )}
      </div>

      {abierto && (
        <div style={{ marginTop: 16 }}>
          {esBCL && (
            <div style={{ marginBottom: 10, fontSize: 12, color: 'var(--gris-500)' }}>
              BCL no registra TR, MAT ni FR en su box score, por eso no se piden aquí.
            </div>
          )}
          <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            {[
              { label: 'T2%', val: pctForm(form.t2_anotados, form.t2_intentos), pct: true },
              { label: 'T3%', val: pctForm(form.t3_anotados, form.t3_intentos), pct: true },
              { label: 'TL%', val: pctForm(form.tl_anotados, form.tl_intentos), pct: true },
              { label: 'RT',  val: n(form.ro) + n(form.rd), pct: false },
            ].map(c => (
              <div key={c.label} style={{
                background: 'var(--negro)', border: '1px solid var(--verde)', borderRadius: 'var(--radius)',
                padding: '8px 16px', textAlign: 'center', minWidth: 72,
              }}>
                <div style={{ fontSize: 10, color: 'var(--gris-500)', textTransform: 'uppercase', letterSpacing: '.8px', marginBottom: 4 }}>{c.label}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'var(--lima)', fontSize: 20 }}>
                  {c.val}{typeof c.val === 'number' && c.pct ? '%' : ''}
                </div>
              </div>
            ))}
            <div style={{ fontSize: 12, color: 'var(--gris-500)' }}>← Calculo automatico</div>
          </div>
          <div className="stats-input-grid">
            {campos.map(c => (
              <div key={c.key} className="form-group">
                <label>
                  {c.label}
                  {(c.key === 'pts' || c.key === 'min') && <span style={{ color: 'var(--verde)', fontSize: 10, marginLeft: 4 }}>auto</span>}
                </label>
                {c.key === 'min' ? (
                  <input type="text" value={formatMinutos(minutosTotales(form.prorrogas))} readOnly tabIndex={-1}
                    title="Se calcula solo: 200 min + 25 por cada prórroga"
                    style={{ background: 'var(--gris-900)', color: 'var(--verde)', fontWeight: 700, cursor: 'not-allowed' }} />
                ) : c.key === 'pts' ? (
                  <input type="number" value={form.pts} readOnly tabIndex={esBCL ? -1 : undefined}
                    title="Se calcula solo: T2×2 + T3×3 + TL"
                    style={{ background: 'var(--gris-900)', color: 'var(--verde)', fontWeight: 700, cursor: 'not-allowed' }} />
                ) : (
                  <input type="number" step="1" value={form[c.key]} onChange={e => poner(c.key, e.target.value)} placeholder="0"
                    min={c.key === 'plus_minus' ? undefined : 0} />
                )}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, maxWidth: 260 }} className="form-group">
            <label>¿Cuántas prórrogas?</label>
            <input type="number" min="0" step="1" value={form.prorrogas} onChange={e => setForm(f => ({ ...f, prorrogas: e.target.value }))} placeholder="0" />
            <div style={{ fontSize: 11, color: 'var(--gris-500)', marginTop: 4 }}>
              Minutos del equipo: 200 + 25 por prórroga = {minutosTotales(form.prorrogas)}. Déjalo en 0 si no hubo.
            </div>
          </div>
          {descuadre && (
            <p style={{ margin: '10px 0 0', fontSize: 12, color: '#F59E0B' }}>
              Ojo: los puntos calculados ({n(form.pts)}) no coinciden con el marcador del rival ({partido.puntos_rival}). Revisa los tiros anotados.
            </p>
          )}
          <div className="form-actions" style={{ marginTop: 14 }}>
            {fila && <button className="btn btn-danger" onClick={eliminar}>Eliminar</button>}
            <button className="btn btn-ghost" onClick={() => setAbierto(false)}>Cancelar</button>
            <button className="btn btn-primary" onClick={guardar} disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar'}</button>
          </div>
        </div>
      )}
    </div>
  )
}
