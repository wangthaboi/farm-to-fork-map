/** Every move of the camera starts here, so that a second press adds to the first one instead of cutting it short. */

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

const goals = new WeakMap() // map: { to, until }, only while the camera is on its way

/** Where the camera is going, or where it is when it stands still. what: 'zoom' or 'bearing'. */
const heading = (map, what) => goals.get(map)?.to[what] ?? (what === 'zoom' ? map.getZoom() : map.getBearing())

function start(map, how, to, ms, easing) {
  const now = performance.now(), going = goals.get(map)
  const goal = { to: { ...going?.to, ...to } }
  // A short press during a long move keeps the long move's own pace.
  const duration = calm() || !ms ? 0 : Math.max(ms, going ? going.until - now : 0)
  goal.until = now + duration
  map[how]({ ...goal.to, duration, ...(easing && { easing }) })
  if (!map.isMoving()) return
  goals.set(map, goal)
  map.once('moveend', () => { if (goals.get(map) === goal) goals.delete(map) })
}

/** Goes straight there: zooming, turning, tilting. */
export const glide = (map, to, { ms = 300, easing } = {}) => start(map, 'easeTo', to, ms, easing)
/** Goes to another place, rising a little on a longer way. */
export const fly = (map, to, { ms = 500 } = {}) => start(map, 'flyTo', to, ms)
/** Shows a whole area: [[west, south], [east, north]]. */
export function show(map, box, options, how) {
  const to = map.cameraForBounds(box, options)
  if (to) fly(map, { ...to, ...('pitch' in options && { pitch: options.pitch }) }, how)
}
export const zoomBy = (map, steps, more) => glide(map, { zoom: Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), heading(map, 'zoom') + steps)), ...more })
export function turnBy(map, degrees) {
  const goal = heading(map, 'bearing')
  const ahead = ((((goal - map.getBearing() + 540) % 360) + 360) % 360) - 180
  // The map takes the shorter way round, so a goal half a turn ahead would turn it backwards.
  if (ahead + degrees < 180) glide(map, { bearing: goal + degrees }, { ms: 500 })
}
export const zoomGoal = (map) => heading(map, 'zoom')
/** Whether a move that started here is still under way. A visitor's own drag does not count. */
export const onItsWay = (map) => goals.has(map)
