import sizes from './sizes.json'

// A phone never needs the largest one, and its owner may pay for the data.
const WIDTHS = window.matchMedia('(max-width: 767px)').matches ? [360, 640] : [360, 640, 1000]
const from = (file, widths) => widths.map((w) => `/art/${file}-${w}.webp ${w}w`).join(', ')

/** A pencil drawing. The browser picks the size it needs. auto = the size it really has on the page, where the browser knows that. */
export const Drawing = ({ name, fallback = '(min-width: 1024px) 26rem, 60vw', className }) => {
  const [width, height] = sizes[name]
  return <img src={`/art/${name}-640.webp`} srcSet={from(name, WIDTHS)} sizes={`auto, ${fallback}`} width={width} height={height} alt="" loading="lazy" decoding="async" className={className} />
}

/** Rows and buttons get a simpler drawing, which stays clear at the size of a thumbnail. */
export const Crop = ({ name, className = '', big }) => big
  ? <Drawing name={`crops/${name}`} className={`crop-art ${className}`} />
  : <img src={`/art/crops/${name}-small-96.webp`} srcSet={from(`crops/${name}-small`, [96, 192])} sizes="auto, 4.5rem" width="96" height="96" alt="" loading="lazy" decoding="async" className={`crop-art ${className}`} />
