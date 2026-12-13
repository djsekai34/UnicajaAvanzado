import { useEffect, useState } from 'react'
import trofeoACB from '../../assets/titulos/acb.png'
import trofeoBCL from '../../assets/titulos/bcl.png'
import trofeoCopa from '../../assets/titulos/copa.png'
import trofeoSupercopa from '../../assets/titulos/supercopa.png'
import trofeoIntercontinental from '../../assets/titulos/intercontinental.png'

// Adornos navideños (se activan en Admin → Icono de la página):
//  · AdornoNavidad: guirnalda de luces bajo el menú + nieve suave
//  · ArbolNavidad: un arbolito en el centro de la cabecera de cada página, con un
//    título (trofeo) de estrella en la punta y el texto «Felices Fiestas»
// El arbolito espera a que la página termine de cargar (mientras hay un spinner
// no se muestra) y entonces aparece con ella, en cada cambio de sección.
// Todo es CSS/SVG; las luces dejan de parpadear con «reducir movimiento».

// Opciones para la estrella del arbolito (la lista del admin sale de aquí)
export const ESTRELLAS_NAVIDAD = [
  { id: 'estrella', nombre: 'Estrella normal', src: null },
  { id: 'acb', nombre: 'Liga ACB', src: trofeoACB },
  { id: 'bcl', nombre: 'Basketball Champions League', src: trofeoBCL },
  { id: 'copa', nombre: 'Copa del Rey', src: trofeoCopa },
  { id: 'supercopa', nombre: 'Supercopa', src: trofeoSupercopa },
  { id: 'intercontinental', nombre: 'Intercontinental', src: trofeoIntercontinental },
]

const COLORES = ['#EF4444', '#22C55E', '#FACC15', '#38BDF8']
const BOMBILLAS = Array.from({ length: 36 }, (_, i) => i)
const COPOS = Array.from({ length: 30 }, (_, i) => ({
  left: (i * 37 + 8) % 100,
  size: 4 + (i % 4),
  dur: 9 + (i % 6) * 2,
  delay: -((i * 1.7) % 12),
  drift: (i % 2 ? 1 : -1) * (12 + (i % 3) * 8),
}))

export function ArbolNavidad({ texto, estrella }) {
  // Oculto mientras la página de la sección esté cargando (spinner a pantalla);
  // cuando termina, se monta y hace su animación de entrada junto con el contenido.
  const [cargando, setCargando] = useState(true)
  useEffect(() => {
    const main = document.querySelector('main.pub-main')
    if (!main) { setCargando(false); return }
    const revisar = () => setCargando(!!main.querySelector('div.spinner'))
    revisar()
    const obs = new MutationObserver(revisar)
    obs.observe(main, { childList: true, subtree: true })
    return () => obs.disconnect()
  }, [])
  if (cargando) return null

  const opcion = ESTRELLAS_NAVIDAD.find(e => e.id === estrella) || ESTRELLAS_NAVIDAD[0]
  return (
    <div className="navidad-arbol-bloque" aria-hidden={texto ? undefined : 'true'}>
      <div className="navidad-arbol-col" aria-hidden="true">
        {opcion.src ? (
          <img className="navidad-trofeo" src={opcion.src} alt="" />
        ) : (
          <svg className="navidad-estrella" viewBox="0 0 24 24" width="28" height="28">
            <polygon points="12,1 15,8.5 23,9 17,14.5 19,22.5 12,18 5,22.5 7,14.5 1,9 9,8.5" fill="#FACC15" />
          </svg>
        )}
        <svg className="navidad-arbol" viewBox="0 10 48 46" width="64" height="61">
          <defs>
            <linearGradient id="nav-verde" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#34D399" />
              <stop offset="1" stopColor="#15803D" />
            </linearGradient>
          </defs>
          <rect x="21" y="44" width="6" height="9" rx="1" fill="#92400E" />
          <polygon points="24,12 38,30 10,30" fill="url(#nav-verde)" />
          <polygon points="24,20 42,40 6,40" fill="url(#nav-verde)" />
          <polygon points="24,28 46,50 2,50" fill="url(#nav-verde)" />
          <circle cx="19" cy="34" r="2" fill="#EF4444" className="navidad-bola" style={{ animationDelay: '0s' }} />
          <circle cx="30" cy="42" r="2" fill="#FACC15" className="navidad-bola" style={{ animationDelay: '.5s' }} />
          <circle cx="14" cy="46" r="2" fill="#38BDF8" className="navidad-bola" style={{ animationDelay: '1s' }} />
          <circle cx="35" cy="47" r="2" fill="#EF4444" className="navidad-bola" style={{ animationDelay: '1.5s' }} />
          <circle cx="24" cy="24" r="1.8" fill="#FACC15" className="navidad-bola" style={{ animationDelay: '.8s' }} />
        </svg>
      </div>
      {texto ? <span className="navidad-texto">{texto}</span> : null}
    </div>
  )
}

export default function AdornoNavidad() {
  return (
    <>
      <div className="navidad-guirnalda" aria-hidden="true">
        <div className="navidad-hilo" />
        <div className="navidad-luces">
          {BOMBILLAS.map(i => (
            <span
              key={i}
              className="navidad-bombilla"
              style={{
                '--c': COLORES[i % COLORES.length],
                animationDelay: `${(i % 5) * 0.4}s`,
                marginTop: i % 2 ? 4 : 0,
              }}
            />
          ))}
        </div>
      </div>

      <div className="navidad-nieve" aria-hidden="true">
        {COPOS.map((c, i) => (
          <span
            key={i}
            style={{
              left: `${c.left}%`,
              width: c.size,
              height: c.size,
              animationDuration: `${c.dur}s`,
              animationDelay: `${c.delay}s`,
              '--drift': `${c.drift}px`,
            }}
          />
        ))}
      </div>

      <style>{`
        .navidad-guirnalda { position: relative; height: 26px; overflow: hidden; pointer-events: none; }
        .navidad-hilo { position: absolute; left: 0; right: 0; top: 2px; height: 2px; background: var(--gris-700, #3a3a3a); }
        .navidad-luces { position: absolute; left: 0; right: 0; top: 2px; display: flex; justify-content: space-around; padding: 0 6px; }
        .navidad-bombilla {
          display: block; width: 9px; height: 13px; border-radius: 50% 50% 55% 55%;
          background: var(--c); box-shadow: 0 0 8px 1px var(--c);
          animation: navidad-brillo 2s ease-in-out infinite;
          flex-shrink: 0;
        }
        @media (max-width: 640px) { .navidad-bombilla:nth-child(n+15) { display: none; } }
        @keyframes navidad-brillo { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }

        /* Arbolito: centrado en la cabecera de la página, sin empujar el contenido */
        .navidad-arbol-bloque {
          position: absolute; top: 12px; left: 50%; transform: translateX(-50%);
          display: flex; align-items: center; gap: 14px; pointer-events: none; z-index: 41;
          animation: navidad-entra .5s ease-out both;
        }
        /* Al cambiar de sección el arbolito se vuelve a montar y entra de nuevo, como la página */
        @keyframes navidad-entra {
          from { opacity: 0; margin-top: -14px; }
          to { opacity: 1; margin-top: 0; }
        }
        .navidad-arbol-col { display: flex; flex-direction: column; align-items: center; }
        .navidad-trofeo { height: 42px; width: auto; max-width: 64px; object-fit: contain; margin-bottom: -8px; position: relative; z-index: 1; filter: drop-shadow(0 0 6px rgba(250, 204, 21, .5)); }
        .navidad-estrella { margin-bottom: -6px; position: relative; z-index: 1; filter: drop-shadow(0 0 5px #FACC15); animation: navidad-latido 2.4s ease-in-out infinite; }
        @keyframes navidad-latido { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
        .navidad-bola { animation: navidad-brillo 1.8s ease-in-out infinite; }
        .navidad-texto {
          width: 84px; font-family: var(--font-display, inherit); font-weight: 700; font-size: 16px; line-height: 1.15;
          color: #FDE68A; text-shadow: 0 0 12px rgba(250, 204, 21, .45);
        }
        /* Móvil: el arbolito pasa a ser una fila propia sobre el contenido (empuja un poco
           hacia abajo, pero no tapa ningún texto) */
        @media (max-width: 640px) {
          .navidad-arbol-bloque {
            position: relative; top: auto; left: auto; transform: none;
            width: max-content; margin: 0 auto 10px; gap: 10px;
          }
          .navidad-texto { width: auto; font-size: 14px; }
          .navidad-arbol { width: 44px; height: 42px; }
          .navidad-trofeo { height: 28px; max-width: 48px; }
          .navidad-estrella { width: 22px; height: 22px; }
        }

        .navidad-nieve { position: fixed; inset: 0; pointer-events: none; z-index: 40; overflow: hidden; }
        .navidad-nieve span {
          position: absolute; top: -10px; border-radius: 50%; background: #fff; opacity: .85;
          box-shadow: 0 0 4px rgba(255,255,255,.6);
          animation-name: navidad-cae; animation-timing-function: linear; animation-iteration-count: infinite;
        }
        @keyframes navidad-cae {
          from { transform: translate3d(0, 0, 0); }
          to { transform: translate3d(var(--drift), 105vh, 0); }
        }

        @media (prefers-reduced-motion: reduce) {
          .navidad-bombilla, .navidad-bola, .navidad-estrella, .navidad-arbol-bloque { animation: none; }
        }
      `}</style>
    </>
  )
}
