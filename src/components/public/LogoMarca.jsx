// Logo de la web. El logo por defecto está pensado para fondo oscuro y se
// pinta tal cual. Un logo personalizado (subido en Admin → Icono de la
// página) puede ser oscuro y con fondo transparente, y sobre el negro del
// menú no se vería: se avivan sus colores (sin blanco) y se le da un brillo
// verde suave. Sirve para cualquier logo que se suba, claro u oscuro.
const CONTORNO = [
  'brightness(1.6)',
  'saturate(1.4)',
  'drop-shadow(0 0 10px rgba(34,197,94,0.45))', // brillo verde de marca; quita esta línea para un logo sin brillo
].join(' ')

// Logo por defecto: se pinta EXACTAMENTE como siempre (className / height originales).
// Logo personalizado: usa `alturaPersonalizada` (más grande, porque suelen traer margen).
export default function LogoMarca({ personalizado, src, alt = 'Unicaja', height, className, alturaPersonalizada, style }) {
  if (!personalizado) {
    return (
      <img
        src={src}
        alt={alt}
        className={className}
        style={{ ...(height ? { height } : null), ...style }}
        onError={(e) => (e.target.style.display = 'none')}
      />
    )
  }
  return (
    <img
      src={src}
      alt={alt}
      style={{ height: alturaPersonalizada ?? height ?? 40, width: 'auto', filter: CONTORNO, ...style }}
      onError={(e) => (e.target.style.display = 'none')}
    />
  )
}
