// The same types as the server's list, in the order the pages show them. "producer" types are the ones buyers come to find.
export const TYPES = {
  fpo: { label: 'FPO / FPC', producer: true },
  shg: { label: 'Self-help group', producer: true },
  farmer: { label: 'Farmer', producer: true },
  pacs: { label: 'PACS', producer: true },
  cooperative: { label: 'Co-operative', producer: true },
  dairy: { label: 'Dairy', producer: true },
  cluster: { label: 'Production cluster', producer: true },
  processing: { label: 'Processing unit', buyer: true },
  cold_storage: { label: 'Cold storage' },
  collection: { label: 'Collection / segregation centre' },
  testing: { label: 'Testing centre' },
  soil_testing: { label: 'Soil testing' },
  mandi: { label: 'Mandi' },
  transport: { label: 'Transport provider' },
  credit: { label: 'Credit provider' },
  aggregator: { label: 'Aggregator' },
  trader: { label: 'Trader', buyer: true },
  wholesaler: { label: 'Wholesaler', buyer: true },
  retailer: { label: 'Retailer', buyer: true },
  exporter: { label: 'Exporter', buyer: true },
  input_supplier: { label: 'Input supplier' },
  hotel: { label: 'Hotel or restaurant', buyer: true },
  institution: { label: 'Institution', buyer: true },
  veterinary: { label: 'Veterinary centre' },
  nursery: { label: 'Tree nursery' },
}
// The producer types that have members.
export const GROUPS = ['fpo', 'shg', 'pacs', 'cooperative', 'dairy', 'cluster']
// What a product belongs to, in the order the pages show it.
export const SECTORS = {
  spice: { label: 'Spices' }, fruit: { label: 'Fruit' }, vegetable: { label: 'Vegetables' }, grain: { label: 'Grain' }, tea: { label: 'Tea' },
  dairy: { label: 'Dairy' }, livestock: { label: 'Animal husbandry' }, agroforestry: { label: 'Agroforestry' }, other: { label: 'Other produce' },
}
export const ANIMALS = {
  cow: { label: 'Cow', milk: true }, buffalo: { label: 'Buffalo', milk: true }, yak: { label: 'Yak', milk: true }, goat: { label: 'Goat', milk: true }, sheep: { label: 'Sheep' },
  pig: { label: 'Pig' }, poultry: { label: 'Poultry' }, bees: { label: 'Honey bees' }, other: { label: 'Other animals' },
}
// The same kinds and units as the server's FACILITY_UNITS.
export const FACILITIES = {
  cold_storage: { label: 'Cold storage', measure: 'In tonnes' }, godown: { label: 'Godown', measure: 'In tonnes' }, milk_chilling: { label: 'Milk chilling', measure: 'In litres' },
  processing: { label: 'Processing', measure: 'In kg a day' }, drying: { label: 'Drying', measure: 'In kg a day' }, grading: { label: 'Grading and packing', measure: 'In kg a day' },
  machine_hire: { label: 'Machines for hire', measure: 'How many machines' },
}
export const CLUSTERS = { production: { label: 'Farm cluster', icon: 'cluster' }, processing: { label: 'Processing cluster', icon: 'processing' } }
export const LEVELS = {
  production: { label: 'Production cost' }, farm_gate: { label: 'Farm gate' }, collection: { label: 'Collection centre' },
  mandi: { label: 'Mandi' }, wholesale: { label: 'Wholesale' }, processor: { label: 'Processor' }, retail: { label: 'Retail' },
}
export const STOPS = {
  harvest: { label: 'Harvest' }, collection: { label: 'Collection' }, storage: { label: 'Storage' }, processing: { label: 'Processing' },
  testing: { label: 'Testing' }, mandi: { label: 'Mandi' }, buyer: { label: 'Buyer' },
}
export const MODES = {
  truck: { label: 'Truck' }, refrigerated: { label: 'Refrigerated truck' }, pickup: { label: 'Pickup' }, tractor: { label: 'Tractor' },
  two_wheeler: { label: 'Two-wheeler' }, porter: { label: 'Porter / on foot' }, ropeway: { label: 'Ropeway' }, rail: { label: 'Rail' },
}
export const DEAL_STATUS = {
  new: { label: 'New' }, contacted: { label: 'Contacted' }, agreed: { label: 'Agreed' }, delivered: { label: 'Delivered' }, cancelled: { label: 'Cancelled' },
}
// What buyers and producers read. DEAL_STATUS holds the team's words.
export const ORDER_STEPS = { new: 'Enquiry sent', contacted: 'Team in touch', agreed: 'Order agreed', delivered: 'Delivered', cancelled: 'Cancelled' }
export const SALES = { both: { label: 'Any amount' }, retail: { label: 'Small amounts' }, bulk: { label: 'Bulk only' } }
export const AVAILABILITY = { available: { label: 'Available now' }, upcoming: { label: 'Coming at harvest' }, sold_out: { label: 'Sold out' } }
export const FREQUENCY = { once: { label: 'Once' }, weekly: { label: 'Every week' }, monthly: { label: 'Every month' }, season: { label: 'Through the season' } }
export const REASONS = {
  wrong_details: { label: 'Details are wrong' }, not_available: { label: 'Not really available' }, fraud: { label: 'It looks like fraud' }, offensive: { label: 'Offensive' }, other: { label: 'Something else' },
}
/** A list of { id, name } as the choices of a select. */
export const asOptions = (list) => Object.fromEntries((list ?? []).map((x) => [x.id, { label: x.name }]))
export const ROLES = {
  producer: { label: 'Producer' }, business: { label: 'Business / MSME' }, consumer: { label: 'Consumer' },
  admin: { label: 'Administrator' },
}
export const UNITS = { kg: { label: 'kg' }, litre: { label: 'litre' }, piece: { label: 'piece' } }
export const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
