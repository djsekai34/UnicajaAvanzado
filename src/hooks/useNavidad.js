import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const TEXTO_NAVIDAD_POR_DEFECTO = '¡Felices Fiestas!'

// Lee si los adornos navideños están activados, el texto y la «estrella» del
// arbolito (Admin → Icono de la página). Consulta aparte de useLogoConfig a
// propósito: si las columnas nuevas aún no existen, solo falla esto y el logo
// sigue yendo. Prueba con menos columnas hasta que una consulta funcione.
const CONSULTAS = ['navidad, navidad_titulo, navidad_estrella', 'navidad, navidad_titulo', 'navidad']

export function useNavidad() {
  const [navidad, setNavidad] = useState(false)
  const [texto, setTexto] = useState(TEXTO_NAVIDAD_POR_DEFECTO)
  const [estrella, setEstrella] = useState('estrella')

  useEffect(() => {
    let activo = true
    const leer = async () => {
      for (const cols of CONSULTAS) {
        const { data, error } = await supabase.from('configuracion').select(cols).eq('id', 1).single()
        if (error) continue
        if (!activo) return
        setNavidad(data?.navidad === true)
        if (data?.navidad_titulo != null) setTexto(data.navidad_titulo.trim())
        if (data?.navidad_estrella) setEstrella(data.navidad_estrella)
        return
      }
    }
    leer()
    return () => { activo = false }
  }, [])

  return { navidad, texto, estrella }
}
