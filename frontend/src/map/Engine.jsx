import { useEffect, useMemo, useRef, useState } from 'react'
import { Map, useMap } from '@/components/ui/map'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { useDark } from '../look'
import { mapFile, useLoad } from '../ui'
import { findStreets, mapStyle, recolour, TERRAIN } from './style'

const INDIA = [[68, 6.5], [97.6, 37.3]]
// Small or old phones start flat: the 3D surface costs them battery and data. One tap turns it on.
const LIGHT_DEVICE = typeof navigator !== 'undefined' && (navigator.connection?.saveData || (navigator.deviceMemory ?? 8) < 4)
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** turntable: dragging turns and tilts the hills like a model on a table, and the page still scrolls normally over it. */
const TURNTABLE = { dragPan: false, scrollZoom: false, touchPitch: false }

export default function Engine({ view, scroll = false, turntable = false, tools = ['zoom', 'turn', '3d', 'near', 'india'], terrain = !LIGHT_DEVICE, children }) {
  const { data: parts, error } = useLoad(() => Promise.all([mapFile('outline'), findStreets()]))
  const { t } = useI18n()
  const dark = useDark()
  const styles = useMemo(() => {
    if (!parts) return null
    const [outline, streets] = parts
    const style = mapStyle(outline.geometries.flatMap((g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates)), terrain, streets, dark)
    return { style, drawn: dark }
  }, [parts]) // not on dark: a new style would load the whole map again, so Evening changes its colours instead
  if (error) throw new Error(error)
  if (!styles) return turntable ? <div className="poster" /> : null
  return (
    <Map style={styles.style} minZoom={3.4} maxZoom={19} maxPitch={75} maxBounds={[[45, -8], [120, 48]]}
      locale={{ 'Map.Title': t('Map'), 'AttributionControl.ToggleAttribution': t('Map sources'), 'CooperativeGesturesHandler.WindowsHelpText': t('Hold Ctrl and scroll to zoom the map'), 'CooperativeGesturesHandler.MacHelpText': t('Hold ⌘ and scroll to zoom the map'), 'CooperativeGesturesHandler.MobileHelpText': t('Use two fingers to move the map') }}
      cooperativeGestures={!scroll && !turntable} {...(turntable && TURNTABLE)} {...view}>
      <Evening dark={dark} drawn={styles.drawn} />
      <Streets quiet={turntable} />
      {turntable && <Turntable />}
      {turntable && <Poster />}
      {!parts[1] && <p className="map-note" role="status">{t('Street details are not available right now.')}</p>}
      <Controls startIn3D={terrain} home={view} tools={tools} />
      {children}
    </Map>
  )
}

/** drawn: the colours the map was made with. The visitor may switch while it is still loading. */
function Evening({ dark, drawn }) {
  const { map, isLoaded } = useMap()
  const shown = useRef(drawn)
  useEffect(() => {
    if (!isLoaded || shown.current === dark) return
    shown.current = dark
    recolour(map, dark)
  }, [map, isLoaded, dark])
  return null
}

const HILLS = ['far', 'shade', 'ground']
const PATIENCE = 9000

/** Whether the hills are really on screen: 'waiting', then 'ready', or 'late' when they are slow or their service is down. */
export function useHills() {
  const { map, isLoaded } = useMap()
  const [state, setState] = useState('waiting')
  useEffect(() => {
    if (!isLoaded) return
    let failed = false
    const failure = ({ sourceId }) => { if (HILLS.includes(sourceId)) { failed = true; setState('late') } }
    const check = () => {
      if (failed || !HILLS.every((id) => !map.getSource(id) || map.isSourceLoaded(id))) return
      map.off('render', check)
      setState('ready')
    }
    const timer = setTimeout(() => setState((s) => (s === 'waiting' ? 'late' : s)), PATIENCE)
    map.on('error', failure)
    map.on('render', check)
    map.triggerRepaint()
    return () => { clearTimeout(timer); map.off('error', failure); map.off('render', check) }
  }, [map, isLoaded])
  return state
}

/** Street details are the heaviest part, so they are asked for last. Where a route names its own stops, printed town names wait until you zoom in. */
function Streets({ quiet }) {
  const { map } = useMap()
  const hills = useHills()
  useEffect(() => {
    if (hills === 'waiting') return
    for (const { id, source } of map.getStyle().layers) if (source === 'streets') map.setLayoutProperty(id, 'visibility', 'visible')
    if (quiet) for (const id of ['cities', 'towns', 'villages', 'water-names']) if (map.getLayer(id)) map.setLayerZoomRange(id, 11, 24)
  }, [map, hills])
  return null
}

/** A soft picture of the hills until the real ones arrive. */
function Poster() {
  return <div className="poster" data-gone={useHills() === 'ready'} />
}

function Turntable() {
  const { map } = useMap()
  useEffect(() => {
    const canvas = map.getCanvasContainer()
    let from = null, goal = null, frame = 0
    // Follows the hand with a little weight, and settles after it lets go.
    const follow = () => {
      const bearing = map.getBearing(), pitch = map.getPitch()
      const left = ((goal.bearing - bearing + 540) % 360) - 180, up = goal.pitch - pitch
      if (Math.abs(left) < 0.05 && Math.abs(up) < 0.05) { frame = 0; return }
      map.jumpTo({ bearing: bearing + left * 0.16, pitch: pitch + up * 0.16 })
      frame = requestAnimationFrame(follow)
    }
    const down = (e) => {
      if (e.button || !e.isPrimary || e.target.closest('button, a')) return
      map.stop()
      from = { x: e.clientX, y: e.clientY, bearing: map.getBearing(), pitch: map.getPitch(), touch: e.pointerType === 'touch' }
      canvas.setPointerCapture(e.pointerId)
      canvas.classList.add('turning')
    }
    const move = (e) => {
      if (!from || !e.isPrimary) return
      goal = { bearing: from.bearing - (e.clientX - from.x) * 0.28, pitch: from.touch ? from.pitch : Math.min(72, Math.max(20, from.pitch - (e.clientY - from.y) * 0.18)) }
      if (calm()) map.jumpTo(goal)
      else if (!frame) frame = requestAnimationFrame(follow)
    }
    const up = () => { from = null; canvas.classList.remove('turning') }
    canvas.classList.add('turntable')
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up)
    }
  }, [map])
  return null
}

function Controls({ startIn3D, home, tools }) {
  const { t } = useI18n()
  const { map } = useMap()
  const [solid, setSolid] = useState(startIn3D)
  const [away, setAway] = useState(false)
  const [note, setNote] = useState('')
  useEffect(() => {
    if (import.meta.env.DEV) window.map = map // for checking in the browser's console
    const moved = (e) => e.originalEvent && setAway(true)
    map.on('moveend', moved)
    // The credits open first, then fold into their (i) button so they do not cover a small map.
    const fold = setTimeout(() => map.getContainer().querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'), 6000)
    return () => { map.off('moveend', moved); clearTimeout(fold) }
  }, [map])
  const move = (options) => map.easeTo({ duration: calm() ? 0 : 500, ...options })
  const flip = () => {
    map.setTerrain(solid ? null : TERRAIN)
    move({ pitch: solid ? 0 : 62 })
    setSolid(!solid)
  }
  const nearMe = () => {
    setNote('')
    navigator.geolocation?.getCurrentPosition(
      ({ coords }) => { setAway(true); map.flyTo({ center: [coords.longitude, coords.latitude], zoom: 13, ...(calm() && { duration: 0 }) }) },
      () => setNote(t('Your phone did not share its location.')), { timeout: 10000 },
    )
  }
  const button = (name, label, onClick, pressed) => (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick}><Icon name={name} /></button>
  )
  const has = (name) => tools.includes(name)
  return (
    <div className="map-controls" role="group" aria-label={t('Map tools')}>
      {has('zoom') && button('plus', t('Zoom in'), () => move({ zoom: map.getZoom() + 1 }))}
      {has('zoom') && button('minus', t('Zoom out'), () => move({ zoom: map.getZoom() - 1 }))}
      {has('turn') && button('turn', t('Turn the map'), () => { setAway(true); move({ bearing: map.getBearing() + 45, duration: calm() ? 0 : 900 }) })}
      {has('3d') && <button type="button" aria-pressed={solid} onClick={flip} title={t('Turn 3D hills on or off')} aria-label={t('Turn 3D hills on or off')}>3D</button>}
      {has('near') && button('locate', t('Near me'), nearMe)}
      {has('india') && button('india', t('Show all of India'), () => { setAway(true); map.fitBounds(INDIA, { pitch: 0, bearing: 0, padding: 20, ...(calm() && { duration: 0 }) }) })}
      {away && home?.center && button('undo', t('Back to the start'), () => { setAway(false); map.flyTo({ ...home, ...(calm() && { duration: 0 }) }) })}
      {note && <p role="status">{note}</p>}
    </div>
  )
}
