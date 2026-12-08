import { useLocation } from 'react-router-dom'

const MESES = [
  { v: 'todos', l: 'Todos los meses' },
  { v: '1',  l: 'Enero' },
  { v: '2',  l: 'Febrero' },
  { v: '3',  l: 'Marzo' },
  { v: '4',  l: 'Abril' },
  { v: '5',  l: 'Mayo' },
  { v: '6',  l: 'Junio' },
  { v: '9',  l: 'Septiembre' },
  { v: '10', l: 'Octubre' },
  { v: '11', l: 'Noviembre' },
  { v: '12', l: 'Diciembre' },
]

// Clases compartidas de los campos (selects y fechas)
const POSICIONES = ['Base', 'Escolta', 'Alero', 'Ala-Pívot', 'Pívot']
const CAMPO =
  'h-9 w-full min-w-0 cursor-pointer rounded-lg border border-gris-700 bg-negro px-3 text-[13px] text-blanco outline-none transition-colors hover:border-gris-600 focus:border-verde [color-scheme:dark]'

// Fechas: menos padding y letra algo menor para que «dd/mm/aaaa» no se tape con el icono del calendario
// En móvil (sobre todo iOS/Safari) los input date ignoran el ancho y se hacen enormes:
// appearance-none + block + max-w-full + min-w-0 los obliga a respetar la celda.
const FECHA = CAMPO.replace('px-3 text-[13px]', 'pl-2.5 pr-1.5 text-[12px]') +
  ' block max-w-full min-w-0 appearance-none [-webkit-appearance:none] [&::-webkit-date-and-time-value]:min-h-0 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0'

function Campo({ label, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className="text-[10px] font-bold uppercase tracking-widest text-gris-500">{label}</span>
      {children}
    </label>
  )
}

export default function FiltrosBar({
  temporadas, competiciones, jugadores,
  temporadaId, setTemporadaId,
  compId, setCompId,
  mes, setMes,
  posicion, setPosicion,
  fechaDesde, setFechaDesde,
  fechaHasta, setFechaHasta,
  jugadoresIds, toggleJugador,
  extra,
}) {
  const location = useLocation()
  const esComparador = location.pathname.startsWith('/comparador')
  const esEquipo = location.pathname.startsWith('/equipo') || location.pathname.startsWith('/quintetos')

  const mostrarPosicion = !esEquipo && setPosicion
  const hayFiltros = fechaDesde || fechaHasta || mes !== 'todos' || compId !== 'todas' || (mostrarPosicion && posicion !== 'todas')

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 items-end gap-3 rounded-xl border border-gris-700 bg-gris-800 p-4 sm:grid-cols-3 lg:flex lg:flex-wrap">
        <div className="lg:w-28">
          <Campo label="Temporada">
            <select className={CAMPO} value={temporadaId} onChange={e => setTemporadaId(e.target.value)}>
              {temporadas.map(t => (
                <option key={t.id} value={t.id}>{t.nombre}{t.activa ? ' ★' : ''}</option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="lg:w-28">
          <Campo label="Competición">
            <select className={CAMPO} value={compId} onChange={e => setCompId(e.target.value)}>
              <option value="todas">Todas</option>
              {competiciones.map(c => (
                <option key={c.id} value={String(c.id)}>{c.nombre}</option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="lg:w-[150px]">
          <Campo label="Mes">
            <select className={CAMPO} value={mes} onChange={e => setMes(e.target.value)}>
              {MESES.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </Campo>
        </div>

        {mostrarPosicion && (
          <div className="lg:w-[100px]">
            <Campo label="Posición">
              <select className={CAMPO} value={posicion} onChange={e => setPosicion(e.target.value)}>
                <option value="todas">Todas</option>
                {POSICIONES.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </Campo>
          </div>
        )}

        <div className="lg:w-[132px]">
          <Campo label="Desde">
            <input type="date" className={FECHA} value={fechaDesde} onChange={e => setFechaDesde(e.target.value)} />
          </Campo>
        </div>

        <div className="lg:w-[132px]">
          <Campo label="Hasta">
            <input type="date" className={FECHA} value={fechaHasta} onChange={e => setFechaHasta(e.target.value)} />
          </Campo>
        </div>

        {hayFiltros && (
          <button
            type="button"
            className="h-9 cursor-pointer rounded-lg border border-gris-700 bg-transparent px-3 text-xs font-semibold text-gris-300 transition-colors hover:border-verde hover:text-blanco"
            onClick={() => {
              setFechaDesde(''); setFechaHasta(''); setMes('todos'); setCompId('todas'); setPosicion && setPosicion('todas')
            }}
          >
            ✕ Limpiar
          </button>
        )}

        {extra && (
          <div className="col-span-2 sm:col-span-3 lg:ml-auto">
            {extra}
          </div>
        )}
      </div>

      {/* Selector de jugadores — no aplica en /comparador */}
      {!esComparador && !esEquipo && (
        <div className="mb-5 flex flex-wrap gap-2">
          {jugadores.filter(j => !mostrarPosicion || posicion === 'todas' || j.posicion === posicion).map(j => {
            const sel = jugadoresIds.includes(j.id)
            return (
              <button
                key={j.id}
                type="button"
                onClick={() => toggleJugador(j.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  sel
                    ? 'border-verde bg-verde/15 text-blanco'
                    : 'border-gris-700 bg-transparent text-gris-400 hover:border-gris-600 hover:text-blanco'
                }`}
              >
                <span className="font-display text-xs font-bold text-verde">#{j.dorsal}</span>
                {j.nombre}
                {j.posicion && <span className="text-[10px] text-gris-500">{j.posicion[0]}</span>}
              </button>
            )
          })}
          {jugadoresIds.length > 0 && (
            <button
              type="button"
              className="cursor-pointer rounded-full border border-gris-700 bg-transparent px-3 py-1.5 text-xs font-semibold text-gris-300 transition-colors hover:border-verde hover:text-blanco"
              onClick={() => jugadoresIds.forEach(id => toggleJugador(id))}
            >
              Ver todos
            </button>
          )}
        </div>
      )}
    </div>
  )
}
