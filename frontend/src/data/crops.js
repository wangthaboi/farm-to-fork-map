import chains from './chains.json'

// Four example routes on real roads. The places are illustrations, not registered producers.
// left: the stop whose name goes on the left, so names never cover each other.
// camera: [tilt, turn, closeness] on wide screens, for the roads that ridges hide from the usual angle.
const ROADS = {
  cardamom: { left: 1, places: ['Algarah', 'Kalimpong', 'Siliguri'] },
  ginger: { left: 0, places: ['Namchi', 'Melli', 'Siliguri'] },
  tea: { camera: [62, 15], places: ['Darjeeling', 'Kurseong', 'Siliguri'] },
  orange: { camera: [60, -8, 0.5], left: 0, places: ['Sittong', 'Sevoke', 'Siliguri'] },
}
const SOLD = 'Wholesale market', HUB = 'Collection centre'

// Everything the homepage shows, in this order: each product of the map's filter, its sector, its example road and what happens at the three stops.
// A product that the team adds in Admin later joins the end of the list by itself, without an example route.
const LIST = [
  ['Large cardamom', 'spice', 'cardamom', 'Farm', HUB, SOLD], ['Ginger', 'spice', 'ginger', 'Farm', HUB, SOLD],
  ['Tea', 'tea', 'tea', 'Tea garden', 'Tea factory', 'Auction and buyers'], ['Orange', 'fruit', 'orange', 'Orchard', HUB, SOLD],
  ['Turmeric', 'spice', 'ginger', 'Farm', 'Drying', SOLD], ['Honey', 'livestock', 'cardamom', 'Bee farm', 'Grading and packing', 'Shops'],
  ['Milk', 'dairy', 'tea', 'Dairy farm', 'Milk chilling', 'Dairy'], ['Tomato', 'vegetable', 'cardamom', 'Farm', HUB, SOLD],
  ['Potato', 'vegetable', 'tea', 'Farm', 'Cold storage', SOLD], ['Rice', 'grain', 'orange', 'Farm', 'Processing', SOLD],
  ['Maize', 'grain', 'ginger', 'Farm', 'Drying', SOLD], ['French bean', 'vegetable', 'cardamom', 'Farm', HUB, SOLD],
  ['Cabbage', 'vegetable', 'tea', 'Farm', HUB, SOLD], ['Cauliflower', 'vegetable', 'tea', 'Farm', HUB, SOLD],
  ['Ghee', 'dairy', 'orange', 'Dairy farm', 'Dairy', 'Shops'], ['Paneer', 'dairy', 'tea', 'Dairy farm', 'Dairy', 'Shops'],
  ['Chhurpi', 'dairy', 'cardamom', 'Dairy farm', 'Drying', 'Shops'], ['Egg', 'livestock', 'orange', 'Poultry farm', HUB, SOLD],
  ['Chicken', 'livestock', 'orange', 'Poultry farm', HUB, SOLD], ['Goat', 'livestock', 'ginger', 'Livestock farm', HUB, 'Livestock market'],
  ['Pig', 'livestock', 'ginger', 'Livestock farm', HUB, 'Livestock market'], ['Broom grass', 'agroforestry', 'cardamom', 'Farm', 'Grading and packing', SOLD],
  ['Bamboo', 'agroforestry', 'orange', 'Farm', 'Processing', SOLD], ['Chiraito', 'agroforestry', 'ginger', 'Farm', 'Drying', SOLD],
]
/** name, sector, and chain: what the map on the homepage draws. */
export const PRODUCE = LIST.map(([name, sector, road, ...steps]) => {
  const { places, ...view } = ROADS[road]
  return { name, sector, chain: { ...view, ...chains[road], stops: steps.map((what, i) => [what, places[i]]) } }
})
