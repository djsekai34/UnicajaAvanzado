import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

function calcularRecord(partidos) {
  // Los amistosos no cuentan para el récord del entrenador.
  const oficiales = (partidos || []).filter(p => p.competiciones?.nombre !== 'Amistosos')
  const jugados = oficiales.filter(p => p.puntos_unicaja != null && p.puntos_rival != null)
  const victorias = jugados.filter(p => p.puntos_unicaja > p.puntos_rival).length
  const derrotas = jugados.length - victorias
  const pct = jugados.length > 0 ? Math.round((victorias / jugados.length) * 1000) / 10 : null
  return { victorias, derrotas, pct, total: jugados.length }
}

// Una línea de récord: etiqueta (temporada o "Total"), V-D y % de victorias.
function LineaRecord({ etiqueta, record }) {
  const pct = record.pct ?? 0
  return (
    <div className="flex items-center gap-2.5">
      <span className="w-16 shrink-0 whitespace-nowrap rounded-md border border-gris-700 bg-gris-800 px-1.5 py-0.5 text-center text-[10px] font-bold uppercase tracking-wide text-gris-400">
        {etiqueta}
      </span>
      <span className="font-display text-[13px] font-bold">
        <span className="text-[#4ADE80]">{record.victorias}V</span>
        <span className="mx-1 text-gris-500">-</span>
        <span className="text-[#F87171]">{record.derrotas}D</span>
      </span>
      <span className="text-[11px] font-semibold text-gris-400">{pct}%</span>
    </div>
  )
}

// Tarjeta pequeña con la foto/nombre del entrenador, el récord V-D de la
// temporada actual y, si ha repetido en más de una temporada, el récord
// total acumulado con el club.
export default function EquipoRecordCard({ temporada }) {
  const [recordActual, setRecordActual] = useState(null)
  const [recordTotal, setRecordTotal] = useState(null)
  const [repiteTemporadas, setRepiteTemporadas] = useState(false)

  useEffect(() => {
    if (!temporada?.id) { setRecordActual(null); setRecordTotal(null); return }
    let cancel = false

    async function load() {
      const { data: partidosActual } = await supabase
        .from('partidos')
        .select('puntos_unicaja, puntos_rival, competiciones(nombre)')
        .eq('temporada_id', temporada.id)
      if (!cancel) setRecordActual(calcularRecord(partidosActual))

      if (temporada.entrenador) {
        const { data: temporadasEntrenador } = await supabase
          .from('temporadas')
          .select('id')
          .eq('entrenador', temporada.entrenador)
        const ids = (temporadasEntrenador || []).map(t => t.id)
        if (!cancel) setRepiteTemporadas(ids.length > 1)
        if (ids.length > 1) {
          const { data: partidosTotal } = await supabase
            .from('partidos')
            .select('puntos_unicaja, puntos_rival, competiciones(nombre)')
            .in('temporada_id', ids)
          if (!cancel) setRecordTotal(calcularRecord(partidosTotal))
        } else if (!cancel) {
          setRecordTotal(null)
        }
      } else if (!cancel) {
        setRepiteTemporadas(false)
        setRecordTotal(null)
      }
    }
    load()
    return () => { cancel = true }
  }, [temporada?.id, temporada?.entrenador])

  if (!temporada) return null

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-gris-700 bg-negro px-4 py-2.5">
      <div className="flex items-center gap-3">
        {temporada.entrenador_foto_url ? (
          <img
            src={temporada.entrenador_foto_url}
            alt={temporada.entrenador || 'Entrenador'}
            className="size-10 rounded-full border-2 border-gris-700 object-cover"
          />
        ) : (
          <div className="flex size-10 items-center justify-center rounded-full border-2 border-gris-700 bg-gris-800 text-base">
            👤
          </div>
        )}
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-gris-500">Entrenador</div>
          <div className="text-sm font-semibold leading-tight text-blanco">{temporada.entrenador || '—'}</div>
        </div>
      </div>

      {(recordActual || (repiteTemporadas && recordTotal && recordTotal.total > 0)) && (
        <div className="flex flex-col gap-1.5 border-gris-700 sm:border-l sm:pl-4">
          {recordActual && <LineaRecord etiqueta={temporada.nombre} record={recordActual} />}
          {repiteTemporadas && recordTotal && recordTotal.total > 0 && (
            <LineaRecord etiqueta="Total" record={recordTotal} />
          )}
        </div>
      )}
    </div>
  )
}
