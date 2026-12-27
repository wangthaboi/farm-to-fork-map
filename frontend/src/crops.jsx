import { part } from './look'

/** Decorative: always shown beside the crop's name. big: shown larger than about 120 pixels. */
export const Crop = part((design) => design.Crop)

const DRAWN = { 'Large cardamom': 'cardamom', Ginger: 'ginger', Tea: 'tea', Orange: 'orange', Turmeric: 'turmeric', Potato: 'potato', Tomato: 'tomato', Rice: 'rice', Maize: 'maize', 'French bean': 'bean', Cabbage: 'cabbage', Cauliflower: 'cauliflower' }
export const drawing = (crop) => DRAWN[crop] ?? 'sack'
