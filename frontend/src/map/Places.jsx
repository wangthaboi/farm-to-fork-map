import { useEffect, useMemo, useRef, useState } from 'react'
import { MapMarker, MapRoute, MarkerContent, useMap } from '@/components/ui/map'
import { useI18n } from '../i18n'
import { Icon } from '../icons'
import { TYPES } from '../options'
import { districtFile, useLoad } from '../ui'
import { useDark } from '../look'
import { onArea, onPin } from './Areas'
import { fly, show, zoomBy, zoomGoal } from './camera'
import { COLOURS, mapColours } from './style'

const NAMES_FROM = 9.5 // closer than this, pins show names
const DASHES = [0.5, 2.2]
const lit = ['coalesce', ['feature-state', 'lit'], 0]
const edges = (dark) => ['match', lit, 0, mapColours(dark).districts, COLOURS.lit]
const bounds = (feature) => {
  const points = (feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates).flatMap((p) => p[0])
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]
}

/** Like a game map: districts nobody has mapped are dark shapes from far away. Zooming in always reveals the land. */
export function Districts({ districts }) {
  const { map, isLoaded } = useMap()
  const { t } = useI18n()
  const dark = useDark()
  const { data: areas } = useLoad(districtFile)
  const [hover, setHover] = useState(null)

  useEffect(() => {
    if (!isLoaded || !areas) return
    map.addSource('districts', { type: 'geojson', data: areas, promoteId: 'id' })
    map.addLayer({ id: 'districts', type: 'fill', source: 'districts', maxzoom: 10, paint: {
      'fill-color': mapColours(dark).unmapped,
      'fill-opacity': ['interpolate', ['linear'], ['zoom'], 5, ['match', lit, 2, 0, 1, 0.12, 0.94], 8.2, ['match', lit, 2, 0, 1, 0, 0.84], 9.8, 0],
    } }, 'coast')
    map.addLayer({ id: 'district-edges', type: 'line', source: 'districts', paint: {
      'line-color': edges(dark),
      'line-width': ['interpolate', ['linear'], ['zoom'], 4, ['match', lit, 0, 0.4, 1.6], 10, ['match', lit, 0, 0.8, 2.6]],
      'line-opacity': ['interpolate', ['linear'], ['zoom'], 8, 0.9, 13, 0.25],
    } }, 'coast')
    map.addLayer({ id: 'district-glow', type: 'line', source: 'districts', maxzoom: 10, paint: { 'line-color': COLOURS.lit, 'line-width': 12, 'line-blur': 10, 'line-opacity': ['case', ['boolean', ['feature-state', 'near'], false], 0.85, 0] } }, 'coast')
    let near = null
    const glow = (id) => {
      if (near !== null) map.setFeatureState({ source: 'districts', id: near }, { near: false })
      if (id !== null) map.setFeatureState({ source: 'districts', id }, { near: true })
      near = id
    }
    const over = (e) => {
      const { id, name, state } = e.features[0].properties
      if (id === near) return
      glow(id)
      setHover({ id, name, state })
      map.getCanvas().style.cursor = 'pointer'
    }
    const out = () => { glow(null); setHover(null); map.getCanvas().style.cursor = '' }
    const click = (e) => {
      if (map.getZoom() > 9 || onPin(e) || onArea(map, e.point)) return
      const feature = areas.features.find((f) => f.properties.id === e.features[0].properties.id)
      show(map, bounds(feature), { padding: 40, pitch: 50 })
    }
    map.on('mousemove', 'districts', over)
    map.on('mouseleave', 'districts', out)
    map.on('click', 'districts', click)
    return () => {
      map.off('mousemove', 'districts', over); map.off('mouseleave', 'districts', out); map.off('click', 'districts', click)
      try { for (const id of ['districts', 'district-edges', 'district-glow']) map.removeLayer(id); map.removeSource('districts') } catch { /* the map itself is gone */ }
    }
  }, [map, isLoaded, areas])

  useEffect(() => {
    if (!isLoaded || !areas) return
    for (const d of districts) map.setFeatureState({ source: 'districts', id: d.id }, { lit: d.profiles ? 2 : 1 })
  }, [map, isLoaded, areas, districts])

  useEffect(() => {
    if (!isLoaded || !map.getLayer('districts')) return
    map.setPaintProperty('districts', 'fill-color', mapColours(dark).unmapped)
    map.setPaintProperty('district-edges', 'line-color', edges(dark))
  }, [map, isLoaded, dark])

  if (!hover) return null
  const d = districts.find((x) => x.id === hover.id)
  return <p className="district-name">{hover.name}, {hover.state}<span>{d?.profiles ? t('{n} on the map', { n: d.profiles }) : d ? t('Being mapped now') : t('Not mapped yet')}</span></p>
}

const GROUP_PX = 58
const GROUP_UNTIL = 13

/** Pins with the same position (often approximate ones) are fanned out in a small ring. */
function spread(profiles) {
  const spots = {}
  for (const p of profiles) (spots[`${p.lat},${p.lng}`] ??= []).push(p)
  return Object.values(spots).flatMap((group) => group.map((p, i) => {
    const angle = (2 * Math.PI * i) / group.length, r = group.length > 1 ? 0.004 : 0
    return { p, lng: p.lng + r * Math.cos(angle), lat: p.lat + r * Math.sin(angle) }
  }))
}

/**
 * Pins closer than a thumb's width at this zoom become one group. The map engine's own grouping counts
 * some pins twice on a tilted map, because near and far land use different zoom levels at once.
 * shortcut: compares every pin with every group, fine to a few thousand pins; use a grid beyond that.
 */
function grouped(points, zoom) {
  const scale = 512 * 2 ** zoom
  const groups = []
  for (const point of points) {
    const x = ((point.lng + 180) / 360) * scale
    const y = ((1 - Math.asinh(Math.tan((point.lat * Math.PI) / 180)) / Math.PI) / 2) * scale
    const near = zoom < GROUP_UNTIL && groups.find((g) => Math.hypot(g.x - x, g.y - y) < GROUP_PX)
    if (near) near.points.push(point)
    else groups.push({ x, y, points: [point] })
  }
  return groups
}

/** Producers, facilities and buyers. Many close together become one numbered circle that opens on click. */
export function Pins({ profiles, selected, onSelect }) {
  const { t, number } = useI18n()
  const { map } = useMap()
  const [zoom, setZoom] = useState(() => Math.round(map.getZoom() * 2) / 2)
  useEffect(() => {
    const read = () => setZoom(Math.round(map.getZoom() * 2) / 2)
    map.on('zoomend', read)
    read() // a shared link may have moved the map already
    return () => map.off('zoomend', read)
  }, [map])
  const points = useMemo(() => spread(profiles), [profiles])
  const groups = useMemo(() => grouped(points, zoom), [points, zoom])

  return groups.flatMap(({ points: list }) => {
    if (list.length > 1 && !list.some(({ p }) => p.id === selected?.id)) {
      const lng = list.reduce((sum, x) => sum + x.lng, 0) / list.length, lat = list.reduce((sum, x) => sum + x.lat, 0) / list.length
      return (
        <MapMarker key={`${list[0].p.id}-${list.length}`} longitude={lng} latitude={lat}>
          <MarkerContent><button type="button" className="pin group" style={{ '--size': `${42 + Math.min(22, list.length)}px` }} aria-label={t('{n} here. Zoom in', { n: list.length })}
            onClick={() => zoomBy(map, 1.6, { center: [lng, lat] })}>{number(list.length)}</button></MarkerContent>
        </MapMarker>
      )
    }
    return list.map(({ p, lng, lat }) => {
      const type = TYPES[p.type]
      const chosen = selected?.id === p.id
      return (
        <MapMarker key={p.id} longitude={lng} latitude={lat}>
          <MarkerContent>
            <button type="button" aria-pressed={chosen} className={`pin ${type.producer ? '' : type.buyer ? 'buyer' : 'service'} ${(zoom >= NAMES_FROM && list.length === 1) || chosen ? '' : 'small'}`} onClick={() => onSelect(p)}>
              <i><Icon name={p.type} size={17} /></i><span>{p.name}</span>
            </button>
          </MarkerContent>
        </MapMarker>
      )
    })
  })
}

/** Moves the camera to what the visitor chose, and draws the supply routes of the chosen producer. cluster: its own land is framed by Areas. ready: the page has its records. */
export function Focus({ selected, routes, area, cluster, ready }) {
  const { map, isLoaded } = useMap()
  const { data: areas } = useLoad(districtFile)
  const key = area?.join()
  const framed = useRef(false)
  const open = ready || !!key // a district in the address needs no records
  useEffect(() => {
    if (!isLoaded || !areas || !open) return
    const first = !framed.current
    framed.current = true
    if (!key || selected || cluster) return
    const boxes = areas.features.filter((f) => area.includes(f.properties.id)).map(bounds)
    if (!boxes.length) return
    const west = Math.min(...boxes.map((b) => b[0][0])), south = Math.min(...boxes.map((b) => b[0][1])), east = Math.max(...boxes.map((b) => b[1][0])), north = Math.max(...boxes.map((b) => b[1][1]))
    show(map, [[west, south], [east, north]], { padding: 40, pitch: 50 }, { ms: first ? 0 : 500 })
  }, [map, isLoaded, areas, open, key])
  useEffect(() => {
    if (isLoaded && selected) fly(map, { center: [selected.lng, selected.lat], zoom: Math.max(zoomGoal(map), 12), pitch: 58 })
  }, [map, isLoaded, selected?.id])
  return (routes ?? []).flatMap((r) => r.stops.slice(1).map((s, i) => {
    const path = s.path ?? [[r.stops[i].lat, r.stops[i].lng], [s.lat, s.lng]]
    return <MapRoute key={`${r.id}-${i}`} coordinates={path.map(([lat, lng]) => [lng, lat])} color={COLOURS.route} width={5} opacity={1} dashArray={s.path ? undefined : DASHES} beforeId="houses" />
  }))
}
