
import { useState, forwardRef, useImperativeHandle } from 'react'
import html2canvas from 'html2canvas'

// Captura el contenido de `targetRef` como imagen PNG y la ofrece para
// guardar. En móvil, si el navegador soporta compartir archivos, se abre
// el panel nativo de compartir (desde ahí se puede guardar en la galería).
// En PC (o si el share falla/se cancela), se descarga como archivo normal.
//
// `displayForzado`: si el elemento a capturar está oculto por CSS (p.ej.
// una vista alternativa que no es la que se está mostrando ahora mismo),
// se le fuerza ese `display` justo antes de capturar y se restaura justo
// después — así se puede "fotografiar" algo que el usuario no está viendo
// en pantalla en ese momento. Para que no se vea un parpadeo en la web
// mientras tanto, se posiciona fuera de la pantalla (position:fixed con
// left muy negativo) en vez de mostrarlo en su sitio habitual; la imagen
// capturada sale completa igualmente, solo cambia dónde se renderiza
// mientras se genera.
//
// OJO con el ancho: un elemento position:fixed sin `width` explícito se
// dimensiona por "shrink-to-fit" (como uno absolutamente posicionado), y
// como aquí queda fuera del viewport (left:-99999px) el navegador no tiene
// ningún ancho de referencia — con grids de columnas en `fr` (p.ej. el
// comparador) eso hace que cada columna crezca a su max-content y el
// conjunto salga muchísimo más ancho de lo que se ve en la página normal.
// El resultado es una imagen gigantesca (y al verse forzosamente reducida
// en cualquier visor/red social, con peor calidad aparente). Por eso se le
// fija aquí el mismo ancho que tendría si se mostrase en su sitio (el
// ancho de su contenedor padre, que sigue visible y sin tocar).
//
// `mostrarBoton`: si es false, el componente no renderiza su propio botón
// (por si el que lo usa quiere lanzar la captura desde otro sitio, p.ej.
// tras confirmar algo en un modal previo). En ese caso se controla con una
// ref: `ref.current.capturar()`.
//
// `onDone`: callback opcional que se llama cuando la captura termina
// (con éxito, error o cancelación del share), útil para sincronizar un
// estado de "capturando" externo cuando `mostrarBoton` es false.
// Ancho de «pantalla de escritorio» con el que se hacen las capturas en pantallas
// estrechas (móvil, tablet, portátil pequeño): así la imagen sale igual que la de un PC (1400px de
// pantalla → bloque de 1336px → imagen de 2672px a escala 2).
const ANCHO_ESCRITORIO = 1400
// Ancho del propio bloque capturado en ese modo: el de la pantalla menos el padding
// lateral de escritorio (32px por lado), como cuando se ve en un PC.
const ANCHO_BLOQUE = ANCHO_ESCRITORIO - 64

const CapturaBoton = forwardRef(function CapturaBoton(
  { targetRef, filename = 'captura', label = '📸 Descargar imagen', displayForzado = null, mostrarBoton = true, onDone },
  ref
) {
  const [capturando, setCapturando] = useState(false)

  const capturar = async () => {
    if (!targetRef.current) return
    setCapturando(true)
    const el = targetRef.current
    // Cualquier pantalla de menos de 1400px (móvil, tablet, portátil pequeño) usa el ancho de PC.
    // Desde 1400px la web ya muestra el bloque a su ancho máximo (1336px) y no hace falta tocar nada.
    const pantallaEstrecha = window.innerWidth < ANCHO_ESCRITORIO
    const estiloOriginal = {
      display: el.style.display,
      position: el.style.position,
      left: el.style.left,
      top: el.style.top,
      zIndex: el.style.zIndex,
      width: el.style.width,
    }

    try {
      if (displayForzado) {
        // Ancho que tendría el elemento si se mostrase en su sitio: el de
        // su contenedor padre (que sigue visible normalmente, no se toca).
        const anchoDestino = pantallaEstrecha
          ? ANCHO_BLOQUE
          : (el.parentElement?.clientWidth || el.offsetWidth || ANCHO_ESCRITORIO)

        // Se muestra el elemento (para que html2canvas pueda capturarlo),
        // pero fuera de la pantalla — así nunca se ve un parpadeo en la
        // web, aunque en la imagen descargada sí salga completo.
        el.style.setProperty('display', displayForzado, 'important')
        el.style.setProperty('position', 'fixed', 'important')
        el.style.setProperty('left', '-99999px', 'important')
        el.style.setProperty('top', '0', 'important')
        el.style.setProperty('z-index', '-1', 'important')
        el.style.setProperty('width', `${anchoDestino}px`, 'important')
      }

      const canvas = await html2canvas(el, {
        backgroundColor: '#111827', // fondo real de la web (var(--gris-900)), no negro puro
        scale: 2, // más resolución para que se vea nítido al compartir
        useCORS: true,
        // En pantallas estrechas se «renderiza» como si fuese un PC (media queries incluidas)
        ...(pantallaEstrecha
          ? {
              windowWidth: ANCHO_ESCRITORIO,
              // Además de simular la pantalla de PC, se fuerza el ancho del bloque en la copia
              // que se fotografía (la página real no se toca), por si el navegador del móvil
              // lo estrecha: así la imagen sale siempre con la maquetación de escritorio.
              onclone: (doc, clonado) => {
                doc.documentElement.style.minWidth = `${ANCHO_ESCRITORIO}px`
                doc.body.style.minWidth = `${ANCHO_ESCRITORIO}px`
                clonado.style.setProperty('width', `${ANCHO_BLOQUE}px`, 'important')
                clonado.style.setProperty('max-width', 'none', 'important')
              },
            }
          : {}),
      })

      // Ya tenemos la imagen capturada, no hace falta seguir forzando la
      // visibilidad del elemento.
      if (displayForzado) {
        el.style.display = estiloOriginal.display
        el.style.position = estiloOriginal.position
        el.style.left = estiloOriginal.left
        el.style.top = estiloOriginal.top
        el.style.zIndex = estiloOriginal.zIndex
        el.style.width = estiloOriginal.width
      }

      canvas.toBlob(async (blob) => {
        if (!blob) { setCapturando(false); return }
        const file = new File([blob], `${filename}.png`, { type: 'image/png' })

        // El share nativo (navigator.share) solo lo intentamos en móvil.
        // En escritorio, algunos navegadores basados en Chromium (p.ej.
        // Opera GX en Windows) también dicen soportar canShare con
        // archivos, pero al llamarlo abren el panel de "Compartir" de
        // Windows en vez de simplemente descargar el archivo — así que
        // en PC forzamos siempre la descarga normal.
        const esMovil = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

        if (esMovil && navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: filename })
            setCapturando(false)
            onDone?.()
            return
          } catch (err) {
            // Si cancela el panel de compartir, seguimos con la descarga normal
          }
        }

        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.style.display = 'none'
        a.href = url
        a.download = `${filename}.png`
        document.body.appendChild(a)
        a.click()
        // Esperamos un poco antes de quitar el link y liberar la URL: si se
        // hace en el mismo tick, el navegador a veces no llega a registrar
        // bien la descarga y se queda "pendiente" — eso es lo que provocaba
        // que, al refrescar la página (F5) justo después, la descarga se
        // disparase sola otra vez.
        setTimeout(() => {
          document.body.removeChild(a)
          URL.revokeObjectURL(url)
        }, 200)
        setCapturando(false)
        onDone?.()
      }, 'image/png')
    } catch (err) {
      console.error('Error al generar la captura', err)
      if (displayForzado) {
        el.style.display = estiloOriginal.display
        el.style.position = estiloOriginal.position
        el.style.left = estiloOriginal.left
        el.style.top = estiloOriginal.top
        el.style.zIndex = estiloOriginal.zIndex
        el.style.width = estiloOriginal.width
      }
      setCapturando(false)
      onDone?.()
    }
  }

  useImperativeHandle(ref, () => ({ capturar }))

  if (!mostrarBoton) return null

  return (
    <button type="button" className="btn btn-captura btn-sm" onClick={capturar} disabled={capturando}>
      {capturando ? <><span className="spinner" /> Generando...</> : label}
    </button>
  )
})

export default CapturaBoton
  