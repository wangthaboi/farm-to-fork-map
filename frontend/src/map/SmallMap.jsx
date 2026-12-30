import { useEffect, useMemo, useRef } from 'react'
import { MapMarker, MapRoute, MarkerContent, useMap } from '@/components/ui/map'
import { Icon } from '../icons'
import Areas from './Areas'
import { calm } from './Engine'
import LiveMap from './LiveMap'
import { COLOURS } from './style'

const TOOLS = ['zoom', '3d']
const VIEW = { center: [88.35, 26.95], zoom: 8 }
const ROOM = { top: 50, right: 80, bottom: 50, left: 50 }
const DASHES = [0.5, 2.2]
const flip = ([lat, lng]) => [lng, lat] // the site stores lat, lng; the map wants lng, lat

function Drawn({ markers, lines, areas, onPick, closest }) {
  const { map, isLoaded } = useMap()
  const pick = useRef(onPick)
  pick.current = onPick
  const fitted = useRef(false)
  const key = JSON.stringify([markers, lines, areas])
  const paths = useMemo(() => lines.map(({ path }) => path.map(flip)), [key])

  useEffect(() => {
    const click = ({ lngLat }) => pick.current?.(Number(lngLat.lat.toFixed(5)), Number(lngLat.lng.toFixed(5)))
    map.on('click', click)
    return () => map.off('click', click)
  }, [map])

  const picking = !!onPick
  useEffect(() => { map.getCanvas().style.cursor = picking ? 'crosshair' : '' }, [map, picking])

  useEffect(() => {
    const points = [...markers.map(({ at }) => flip(at)), ...paths.flat(), ...areas.flatMap((a) => a.boundary.map(flip))]
    if (!isLoaded || !points.length) return
    const xs = points.map(([x]) => x)
    const ys = points.map(([, y]) => y)
    map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], {
      padding: ROOM, maxZoom: Math.max(closest, pick.current ? map.getZoom() : 0), duration: fitted.current && !calm() ? 300 : 0,
    })
    fitted.current = true
  }, [map, isLoaded, key])

  return (
    <>
      {areas.length > 0 && <Areas areas={areas} />}
      {paths.map((path, i) => <MapRoute key={i} coordinates={path} color={COLOURS.route} width={5} opacity={1} dashArray={lines[i].dashed ? DASHES : undefined} beforeId="houses" />)}
      {markers.map(({ at, icon = 'pin', title }, i) => (
        <MapMarker key={i} longitude={at[1]} latitude={at[0]}>
          <MarkerContent className="cursor-[inherit]"><div className="pin small" title={title}><i><Icon name={icon} size={17} /></i></div></MarkerContent>
        </MapMarker>
      ))}
    </>
  )
}

/** Routes, GPS trips, areas and choosing a location. markers: [{at, icon, title}], lines: [{path, dashed}], areas: [{id, kind, boundary}]. closest: how far it zooms in on a single place. */
export default function SmallMap({ markers = [], lines = [], areas = [], onPick, label, closest = 12 }) {
  return (
    <LiveMap label={label} className="h-80 rounded-2xl" view={VIEW} tools={TOOLS} terrain={false}>
      <Drawn markers={markers} lines={lines} areas={areas} onPick={onPick} closest={closest} />
    </LiveMap>
  )
}
