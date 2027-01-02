import { useEffect, useRef } from 'react'
import { useMap } from '@/components/ui/map'
import { useDark } from '../look'
import { show } from './camera'
import { mapColours } from './style'

const PARTS = ['areas', 'areas-casing', 'areas-edge']
const flip = ([lat, lng]) => [lng, lat] // the site stores lat, lng; the map wants lng, lat
const shape = (areas) => ({
  type: 'FeatureCollection',
  features: areas.filter((a) => a.boundary.length > 2).map((a) => ({
    type: 'Feature', id: a.id, properties: { id: a.id, kind: a.kind }, geometry: { type: 'Polygon', coordinates: [[...a.boundary, a.boundary[0]].map(flip)] },
  })),
})
const colour = (dark) => ['match', ['get', 'kind'], 'processing', mapColours(dark).works, mapColours(dark).farms]

/** A press on a pin belongs to the pin, not to the land under it. */
export const onPin = (e) => !!e.originalEvent.target.closest?.('.maplibregl-marker')

/** Shaded land, such as clusters. areas: [{ id, kind, boundary: [[lat, lng]] }]. chosen: the one the camera goes to. ready: the page has its records. */
export default function Areas({ areas, chosen, onSelect, ready = true }) {
  const { map, isLoaded } = useMap()
  const dark = useDark()
  const pick = useRef(onSelect)
  pick.current = onSelect
  const key = JSON.stringify(areas.map((a) => [a.id, a.kind, a.boundary]))
  const framed = useRef(false)

  useEffect(() => {
    if (!isLoaded) return
    map.addSource('areas', { type: 'geojson', data: shape(areas) })
    map.addLayer({ id: 'areas', type: 'fill', source: 'areas', paint: { 'fill-color': colour(dark), 'fill-opacity': 0.24 } }, 'houses')
    // A pale line under the dark one, so that the edge shows on every colour of the hills.
    map.addLayer({ id: 'areas-casing', type: 'line', source: 'areas', layout: { 'line-join': 'round' }, paint: { 'line-color': mapColours(dark).halo, 'line-width': 6 } }, 'houses')
    map.addLayer({ id: 'areas-edge', type: 'line', source: 'areas', layout: { 'line-join': 'round' }, paint: { 'line-color': colour(dark), 'line-width': 2.5 } }, 'houses')
    const click = (e) => { if (!onPin(e)) pick.current?.(e.features[0].properties.id) }
    const over = () => { if (pick.current) map.getCanvas().style.cursor = 'pointer' }
    const out = () => { if (pick.current) map.getCanvas().style.cursor = '' }
    map.on('click', 'areas', click); map.on('mousemove', 'areas', over); map.on('mouseleave', 'areas', out)
    return () => {
      map.off('click', 'areas', click); map.off('mousemove', 'areas', over); map.off('mouseleave', 'areas', out)
      try { for (const id of PARTS) map.removeLayer(id); map.removeSource('areas') } catch { /* the map itself is gone */ }
    }
  }, [map, isLoaded])

  useEffect(() => { if (isLoaded) map.getSource('areas')?.setData(shape(areas)) }, [map, isLoaded, key])

  useEffect(() => {
    if (!isLoaded || !map.getLayer('areas')) return
    map.setPaintProperty('areas', 'fill-color', colour(dark))
    map.setPaintProperty('areas-edge', 'line-color', colour(dark))
    map.setPaintProperty('areas-casing', 'line-color', mapColours(dark).halo)
  }, [map, isLoaded, dark])

  useEffect(() => {
    if (!isLoaded || !ready) return
    const first = !framed.current
    framed.current = true
    if (!chosen) return
    const lats = chosen.boundary.map(([lat]) => lat), lngs = chosen.boundary.map(([, lng]) => lng)
    // A shared link opens on its cluster. Only a choice made on the page moves the map.
    show(map, [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, maxZoom: 13, pitch: 45 }, { ms: first ? 0 : 500 })
  }, [map, isLoaded, ready, chosen?.id])
  return null
}

/** Whether a press landed on a shaded area, so that what lies below it does not answer too. */
export const onArea = (map, point) => !!map.getLayer('areas') && map.queryRenderedFeatures(point, { layers: ['areas'] }).length > 0
