import chains from './chains.json'

// The crops the homepage leads with. left: the stop whose name goes on the left, so names never cover each other.
// Each has an example route on real roads; the places are illustrations, not registered producers.
export const CROPS = {
  cardamom: { label: 'Large cardamom', left: 1, stops: [['Farm', 'Algarah'], ['Collection centre', 'Kalimpong'], ['Wholesale market', 'Siliguri']] },
  ginger: { label: 'Ginger', left: 0, stops: [['Farm', 'Namchi'], ['Collection centre', 'Melli'], ['Wholesale market', 'Siliguri']] },
  // camera: [tilt, turn, closeness] on wide screens, for the roads that ridges hide from the usual angle.
  tea: { label: 'Tea', camera: [62, 15], stops: [['Tea garden', 'Darjeeling'], ['Tea factory', 'Kurseong'], ['Auction and buyers', 'Siliguri']] },
  orange: { label: 'Orange', camera: [60, -8, 0.5], left: 0, stops: [['Orchard', 'Sittong'], ['Collection centre', 'Sevoke'], ['Wholesale market', 'Siliguri']] },
  turmeric: { label: 'Turmeric' },
  vegetables: { label: 'Vegetables' },
}
for (const key of Object.keys(chains)) Object.assign(CROPS[key], chains[key])
export const EXAMPLES = Object.keys(chains)
