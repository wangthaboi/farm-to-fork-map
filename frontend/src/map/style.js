// One map for every zoom level: hills painted by height from far away, streets and buildings close up.
// No border lines come from the street data. India's official outline is drawn from our own file.
const TILES = 'https://tiles.openfreemap.org'
// Mapterhorn's tiles, made smaller by our own server.
const DEM = { type: 'raster-dem', tiles: [`${window.location.origin}/api/hills/{z}/{x}/{y}.webp`], encoding: 'terrarium', tileSize: 512, maxzoom: 11, bounds: [60, 0, 105, 42] }
const CREDIT = '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
const HILLS_CREDIT = '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>'
const BORDER_CREDIT = 'Boundaries: LGD / NIC Bharatmaps (CC BY 4.0)'

/** The route and the edge of the chosen district look the same by day and in the evening. */
export const COLOURS = { route: '#ef7a1a', lit: '#f6d25b' }
const DAY = {
  paper: '#f1f5ea', ink: '#10291f', forest: '#0f4a33', water: '#8cc9dc', halo: 'rgba(255,255,255,.85)',
  heights: [0, '#fbeeb4', 110, '#f3eaa0', 260, '#d7e68c', 600, '#a9da7c', 1200, '#68bd6c', 1900, '#33985d', 2700, '#1f774f', 3400, '#76865a', 4100, '#bba67d', 4800, '#eee7d8', 5600, '#ffffff'],
  sky: '#d9efdf', horizon: '#ffffff', fog: '#f7faf2', woods: '#4f9d5f', built: '#fffdf6', grounds: '#f6d9b8', path: '#a48a63', rail: '#6d7a72', edge: '96,82,56', lane: '#ffffff', road: '#fffaf0', highway: '#ffe3a3',
  shadow: '#0f4a35', light: '#fffef2', accent: '#2a6a4a', house: ['#fbf3e2', '#f0dcb8'], place: '#5b4a2e', roadName: '#4b4334', waterName: '#1f6a80',
  casing: '#ffffff', unmapped: '#0b3324', districts: '#3d7a5b', farms: '#0f4a33', works: '#6b4a2f',
}
/** The same hills after sunset, for dark mode. */
const EVENING = {
  paper: '#16291f', ink: '#edf4e6', forest: '#86b58f', water: '#2f6478', halo: 'rgba(9,24,18,.85)',
  heights: [0, '#5b5a30', 110, '#53592f', 260, '#465a2f', 600, '#35582f', 1200, '#23543a', 1900, '#184836', 2700, '#133a2e', 3400, '#3f4b3a', 4100, '#6b6553', 4800, '#a29c90', 5600, '#c9ccd0'],
  sky: '#2c4a54', horizon: '#8a6a4c', fog: '#2a3f35', woods: '#1d4a30', built: '#4a5243', grounds: '#5c4d36', path: '#8d7a58', rail: '#8a968e', edge: '8,18,13', lane: '#4d5b4c', road: '#626c5a', highway: '#8a8c70',
  shadow: '#04120d', light: '#a8b98a', accent: '#0c241a', house: ['#5b6252', '#77725a'], place: '#dccfaf', roadName: '#d8d3bd', waterName: '#a5d4e4',
  casing: '#0b1c15', unmapped: '#07140f', districts: '#34614b', farms: '#a8de94', works: '#e0b989',
}
export const mapColours = (dark) => (dark ? EVENING : DAY)
export const TERRAIN = { source: 'ground', exaggeration: 1.35 }

// Names in the street data that are not states or territories of India.
const NOT_STATES = ['Gilgit-Baltistan', 'Azad Kashmir', 'Azad Jammu and Kashmir']

const zoom = (...stops) => ['interpolate', ['exponential', 1.4], ['zoom'], ...stops]
const kind = (...names) => ['match', ['get', 'class'], names, true, false]
const line = (id, layer, filter, color, width, more = {}) => ({
  id, type: 'line', source: 'streets', 'source-layer': layer, filter, minzoom: more.minzoom ?? 0,
  layout: { 'line-cap': more.cap ?? 'round', 'line-join': 'round' },
  paint: { 'line-color': color, 'line-width': width, ...more.paint },
})
const labels = (c) => (id, layer, filter, minzoom, size, more = {}) => ({
  id, type: 'symbol', source: 'streets', 'source-layer': layer, filter, minzoom, maxzoom: more.maxzoom ?? 24,
  layout: {
    // shortcut: the map engine cannot join Devanagari or Bengali letters correctly, so its own labels stay in English.
    'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']],
    'text-font': [more.bold ? 'Noto Sans Bold' : 'Noto Sans Regular'], 'text-size': size, 'text-max-width': 8, 'text-padding': 6, ...more.layout,
  },
  paint: { 'text-color': more.color ?? c.ink, 'text-halo-color': c.halo, 'text-halo-width': 1.4, ...more.paint },
})

/** Where today's street tiles are. Null when the service is down: the rest of the map still works. */
export const findStreets = () => fetch(`${TILES}/planet`, { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null)

/** outline: India's official shape, as a list of polygons. streets: from findStreets(). */
export function mapStyle(outline, terrain, streets, dark) {
  const c = mapColours(dark), label = labels(c)
  const inIndia = ['within', { type: 'MultiPolygon', coordinates: outline }]
  const minor = kind('minor', 'service', 'track')
  return {
    version: 8,
    transition: { duration: 0 }, // a fade would be saved half-way in the pictures the engine keeps of distant hills
    glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
    sources: {
      // Without the service, a level nobody can reach: nothing is asked for and nothing fails.
      streets: { type: 'vector', attribution: CREDIT, ...(streets ? { tiles: streets.tiles, maxzoom: streets.maxzoom } : { tiles: [`${TILES}/{z}/{x}/{y}.pbf`], minzoom: 22, maxzoom: 22 }) },
      ground: { ...DEM, attribution: HILLS_CREDIT },
      // The same tiles again: shading looks coarse when it shares a source with the 3D surface.
      shade: DEM,
      // One or two small tiles that arrive first, so the land has its colours before the detail lands on top.
      far: { ...DEM, maxzoom: 6 },
      abroad: { type: 'geojson', attribution: BORDER_CREDIT, data: { type: 'Polygon', coordinates: [[[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]], ...outline.map((p) => p[0])] } },
    },
    ...(terrain && { terrain: TERRAIN }),
    sky: { 'sky-color': c.sky, 'horizon-color': c.horizon, 'fog-color': c.fog, 'sky-horizon-blend': 0.7, 'horizon-fog-blend': 0.6, 'fog-ground-blend': 0.75 },
    light: { anchor: 'viewport', position: [1.2, 220, 40], intensity: 0.35 },
    layers: [
      { id: 'paper', type: 'background', paint: { 'background-color': c.paper } },
      ...['far', 'shade'].map((source) => ({ id: `heights-${source}`, type: 'color-relief', source, paint: { 'color-relief-color': ['interpolate', ['linear'], ['elevation'], ...c.heights], 'color-relief-opacity': zoom(5, 1, 12, 0.9, 15, 0.4) } })),
      { id: 'woods', type: 'fill', source: 'streets', 'source-layer': 'landcover', minzoom: 11, filter: kind('wood'), paint: { 'fill-color': c.woods, 'fill-opacity': 0.18 } },
      { id: 'built', type: 'fill', source: 'streets', 'source-layer': 'landuse', minzoom: 10, filter: kind('residential', 'commercial', 'industrial', 'retail'), paint: { 'fill-color': c.built, 'fill-opacity': zoom(10, 0.35, 14, 0.7) } },
      { id: 'grounds', type: 'fill', source: 'streets', 'source-layer': 'landuse', minzoom: 13, filter: kind('school', 'hospital', 'college', 'university'), paint: { 'fill-color': c.grounds, 'fill-opacity': 0.6 } },
      line('rivers', 'waterway', kind('river'), c.water, zoom(6, 0.8, 10, 2, 16, 9)),
      line('streams', 'waterway', kind('stream', 'canal'), c.water, zoom(11, 0.4, 16, 3), { minzoom: 11 }),
      { id: 'water', type: 'fill', source: 'streets', 'source-layer': 'water', paint: { 'fill-color': c.water } },
      line('paths', 'transportation', kind('path'), c.path, zoom(13, 0.7, 18, 2.5), { minzoom: 13, cap: 'butt', paint: { 'line-dasharray': [2, 1.5] } }),
      line('rail', 'transportation', kind('rail'), c.rail, zoom(9, 0.6, 16, 2.4), { minzoom: 9, cap: 'butt', paint: { 'line-dasharray': [4, 2] } }),
      line('lane-edge', 'transportation', minor, `rgba(${c.edge},.35)`, zoom(12, 0.8, 18, 13), { minzoom: 12 }),
      line('road-edge', 'transportation', kind('primary', 'secondary', 'tertiary'), `rgba(${c.edge},.4)`, zoom(8, 1, 18, 19), { minzoom: 8 }),
      line('highway-edge', 'transportation', kind('motorway', 'trunk'), `rgba(${c.edge},.5)`, zoom(6, 1.2, 18, 24), { minzoom: 6 }),
      line('lane', 'transportation', minor, c.lane, zoom(12, 0.4, 18, 10), { minzoom: 12 }),
      line('road', 'transportation', kind('primary', 'secondary', 'tertiary'), c.road, zoom(8, 0.5, 18, 15), { minzoom: 8 }),
      line('highway', 'transportation', kind('motorway', 'trunk'), c.highway, zoom(6, 0.6, 18, 19), { minzoom: 6 }),
      { id: 'hills', type: 'hillshade', source: 'shade', paint: { 'hillshade-method': 'standard', 'hillshade-illumination-direction': 315, 'hillshade-exaggeration': zoom(4, 0.3, 9, 0.38, 13, 0.28, 16, 0.12), 'hillshade-shadow-color': c.shadow, 'hillshade-highlight-color': c.light, 'hillshade-accent-color': c.accent } },
      { id: 'abroad', type: 'fill', source: 'abroad', paint: { 'fill-color': c.paper, 'fill-opacity': 0.8 } },
      { id: 'coast', type: 'line', source: 'abroad', paint: { 'line-color': c.forest, 'line-width': zoom(3, 0.8, 10, 2), 'line-opacity': 0.55 } },
      { id: 'houses', type: 'fill-extrusion', source: 'streets', 'source-layer': 'building', minzoom: 14, paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 4], 0, c.house[0], 20, c.house[1]], 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 4], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': zoom(14, 0, 15, 0.92) } },
      label('house-numbers', 'poi', ['all', inIndia, ['>', ['get', 'rank'], 14]], 16.5, 11, { color: c.place }),
      label('places-of-use', 'poi', ['all', inIndia, ['<=', ['get', 'rank'], 14]], 14.5, 12, { color: c.place, bold: true }),
      label('road-names', 'transportation_name', ['literal', true], 13, 11.5, { layout: { 'symbol-placement': 'line', 'text-max-width': 40 }, color: c.roadName }),
      label('water-names', 'water_name', inIndia, 9, 12, { color: c.waterName }),
      label('villages', 'place', ['all', inIndia, kind('village', 'hamlet', 'suburb', 'neighbourhood', 'quarter')], 11, zoom(11, 11, 16, 15)),
      label('towns', 'place', ['all', inIndia, kind('town')], 8.6, zoom(8, 11.5, 14, 18), { bold: true }),
      label('cities', 'place', ['all', inIndia, kind('city')], 5, zoom(5, 12, 12, 21), { bold: true }),
      // Seen only from far away, on the dark shapes of districts nobody has mapped yet.
      label('states', 'place', ['all', inIndia, kind('state'), ['!', ['in', ['get', 'name:en'], ['literal', NOT_STATES]]]], 3.5, 12.5, { maxzoom: 6, color: '#d5ebc6', paint: { 'text-halo-color': '#0b3324' } }),
    // Streets wait until the hills, routes and pins are on screen (see Streets in Engine.jsx).
    ].map((layer) => (layer.source === 'streets' ? { ...layer, layout: { ...layer.layout, visibility: 'none' } } : layer)),
  }
}

/** Evening or day on a map that is already open: only its colours change, so nothing loads again and the view stays. */
export function recolour(map, dark) {
  const { layers, sky } = mapStyle([], false, null, dark)
  for (const { id, paint } of layers) if (map.getLayer(id)) for (const key in paint) map.setPaintProperty(id, key, paint[key])
  map.setSky(sky)
}
