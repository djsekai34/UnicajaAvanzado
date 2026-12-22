import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Config de la sección «Notas» (Admin → Notas): si los resultados se muestran
// en la web, qué momentos están publicados, hasta qué fecha cuentan los datos
// de juego y qué votación está abierta ('cerrada' | 'mitad' | 'final').
// Si las columnas aún no existen en Supabase, devuelve «oculto/cerrada» sin
// romper nada.
const VACIA = { visible: false, mitad: false, final: false, corteMitad: null, corteFinal: null, votacion: 'cerrada' }

export function useNotasConfig() {
  const [cfg, setCfg] = useState(VACIA)
  const [cargado, setCargado] = useState(false)

  useEffect(() => {
    let activo = true
    supabase.from('configuracion')
      .select('notas_visible, notas_mitad, notas_final, notas_corte_mitad, notas_corte_final, notas_votacion')
      .eq('id', 1).single()
      .then(({ data, error }) => {
        if (!activo) return
        if (!error && data) {
          setCfg({
            visible: data.notas_visible === true,
            mitad: data.notas_mitad === true,
            final: data.notas_final === true,
            corteMitad: data.notas_corte_mitad || null,
            corteFinal: data.notas_corte_final || null,
            votacion: data.notas_votacion || 'cerrada',
          })
        }
        setCargado(true)
      })
    return () => { activo = false }
  }, [])

  return { ...cfg, cargado, hayNotas: cfg.visible && (cfg.mitad || cfg.final) }
}
