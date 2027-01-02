import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MapMarker, MapRoute, MarkerContent, RouteProgress, useMap } from '@/components/ui/map'
import { useI18n } from '../i18n'
import { useDark } from '../look'
import { COLOURS, mapColours } from './style'
import { calm, glide } from './camera'
import { useHills } from './Engine'

const DRAW_MS = 2600
const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2)

/** The hills hide a road on their far side. A dotted line shows it through them, from any angle. */
function Hidden({ path, progress }) {
  const { map } = useMap()
  const line = useRef(null)
  const drawn = useRef(progress)
  drawn.current = progress
  useEffect(() => {
    const step = Math.max(1, Math.floor(path.length / 250))
    const points = path.filter((_, i) => i % step === 0 || i === path.length - 1)
    const draw = () => {
      const shown = points.slice(0, Math.round(points.length * drawn.current))
      line.current?.setAttribute('points', shown.map((p) => { const { x, y } = map.project(p); return `${x.toFixed(1)},${y.toFixed(1)}` }).join(' '))
    }
    draw()
    map.on('render', draw)
    return () => map.off('render', draw)
  }, [map, path])
  return createPortal(<svg className="route-hidden" aria-hidden="true"><polyline ref={line} stroke={COLOURS.route} /></svg>, map.getCanvasContainer())
}

/** The page's one big moment: the camera glides to a crop's route and the route draws itself from farm to market. */
export default function ChainOnMap({ chain, room }) {
  const { t, number } = useI18n()
  const dark = useDark()
  const { map } = useMap()
  const waiting = useHills() === 'waiting'
  const [progress, setProgress] = useState(0)
  const { path, middle, stops, left } = chain
  const opened = useRef(false)
  // A new crop starts from nothing in its very first picture. Reset any later, its whole route and all its names would flash up first.
  const [shown, setShown] = useState(chain)
  if (shown !== chain) { setShown(chain); setProgress(calm() && !waiting ? 1 : 0) }
  const spots = useMemo(() => {
    const steps = path.slice(1).map((p, i) => Math.hypot((p[0] - path[i][0]) * 0.89, p[1] - path[i][1]))
    const total = steps.reduce((a, b) => a + b, 0)
    let far = 0
    const mid = path.findIndex((_, i) => { far += i ? steps[i - 1] : 0; return far / total >= middle })
    return [[path[0], 0], [path[mid], middle], [path.at(-1), 1]]
  }, [chain])

  useEffect(() => {
    const xs = path.map((p) => p[0]), ys = path.map((p) => p[1])
    const box = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]
    const frame = (ms) => {
      const { pitch, bearing, zoom, ...padding } = room(map.getContainer(), chain)
      // The padding stays on the map, so turning it spins the hills around the route and not around the middle of the page.
      const camera = map.cameraForBounds(box, { padding, bearing, pitch, absolutePadding: true })
      if (camera) glide(map, { center: [(box[0][0] + box[1][0]) / 2, (box[0][1] + box[1][1]) / 2], padding, zoom: camera.zoom + zoom, pitch, bearing }, { ms, easing: inOut })
    }
    frame(calm() || !opened.current ? 0 : 1600)
    // A phone turned sideways, or a resized window, needs the route framed again.
    let width = map.getContainer().clientWidth
    const resized = () => { const now = map.getContainer().clientWidth; if (now && now !== width) { width = now; frame(0) } }
    map.on('resize', resized)
    return () => map.off('resize', resized)
  }, [map, chain])

  useEffect(() => {
    if (waiting) return
    if (calm()) { setProgress(1); return }
    let frame, start
    const tick = (now) => {
      start ??= now
      const x = Math.min(1, (now - start) / DRAW_MS)
      setProgress(inOut(x))
      if (x < 1) frame = requestAnimationFrame(tick)
    }
    const wait = setTimeout(() => { frame = requestAnimationFrame(tick) }, 700)
    opened.current = true
    return () => { clearTimeout(wait); cancelAnimationFrame(frame) }
  }, [waiting, chain])

  return (
    <>
      <MapRoute coordinates={path} progress={progress} color={mapColours(dark).casing} width={9} opacity={0.75} beforeId="houses">
        <RouteProgress color={COLOURS.route} width={5} opacity={1} />
      </MapRoute>
      <Hidden path={path} progress={progress} />
      {/* No pins on an empty field: they arrive with the hills, once the camera is on the route. */}
      {!waiting && stops.map(([what, where], i) => (
        <MapMarker key={`${where}-${what}-${i === left}`} longitude={spots[i][0][0]} latitude={spots[i][0][1]} anchor={i === left ? 'right' : 'left'} offset={[i === left ? 15 : -15, 0]}>
          <MarkerContent className="cursor-default">
            <div className={`route-stop ${i === left ? 'flex-row-reverse' : ''}`} data-reached={progress >= spots[i][1] - 0.001}>
              <span className="route-number">{number(i + 1)}</span>
              <span className="route-name">{t(where)}</span>
            </div>
          </MarkerContent>
        </MapMarker>
      ))}
    </>
  )
}
