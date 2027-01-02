import { useRef, useState } from 'react'
import { local } from '../store'
import { api } from '../api'
import { useSideways } from '../components/Sideways'
import { PRODUCE } from '../data/crops'
import { useI18n } from '../i18n'
import { SECTORS } from '../options'
import { useLoad } from '../ui'

// What the homepage says and loads below its map. Both designs use this, so a change of words or data is made once.

/** The real counts. A count of zero is left out. */
export function useCounts() {
  const { t, number } = useI18n()
  const { data } = useLoad(() => api('/overview'))
  return data && [['{n} producers', data.producers], ['{n} businesses', data.businesses], ['{n} listings', data.listings], ['{n} open requests', data.requirements], ['{n} districts', data.districts]].filter(([, n]) => n > 0).map(([label, n]) => t(label, { n: number(n) }))
}

const SKY = [[0, 'sun', 'Clear'], [2, 'partly', 'Partly cloudy'], [3, 'cloud', 'Cloudy'], [48, 'fog', 'Fog'], [57, 'drizzle', 'Drizzle'], [67, 'rain', 'Rain'], [77, 'snow', 'Snow'], [82, 'rain', 'Rain showers'], [86, 'snow', 'Snow'], [99, 'storm', 'Thunderstorm']]
export const sky = (code) => SKY.find(([top]) => code <= top) ?? SKY[2]

/** Weather and mandi prices of the chosen district. */
export function useToday() {
  const { t, date } = useI18n()
  const { data: districts } = useLoad(() => api('/districts'))
  const [chosen, setChosen] = useState(() => Number(local.get('district')) || 309)
  const { data: day, error } = useLoad(() => api(`/districts/${chosen}/today`), [chosen])
  const choose = (e) => { local.set('district', e.target.value); setChosen(Number(e.target.value)) }
  const now = day?.id === chosen ? day.weather : null
  // Said once when every price has the same market, day and source.
  const origin = (p) => [p.place, date(p.on_date), p.source].filter(Boolean).join(' · ')
  const origins = new Set(day?.prices.map(origin))
  return {
    districts: districts ?? [{ id: 309, name: 'Darjeeling' }], chosen, choose, now, prices: day?.prices, origin, shared: origins.size === 1 && [...origins][0],
    noWeather: day?.id === chosen ? t('Weather is not available right now.') : error ? t(error) : t('Loading…'),
  }
}

/** Every product the site knows, as one row that scrolls sideways. The list is there at once, and products the team has added join it. */
export function useProduce() {
  const { t } = useI18n()
  const { data } = useLoad(() => api('/commodities'))
  const [sector, setSector] = useState('')
  const all = data?.length ? [...PRODUCE.filter((p) => data.some((c) => c.name === p.name)), ...data.filter((c) => !PRODUCE.some((p) => p.name === c.name)).map((c) => ({ name: c.name, sector: c.category }))] : PRODUCE
  const shown = all.filter((p) => !sector || p.sector === sector)
  const [row, arrows] = useSideways(`${sector} ${shown.length}`)
  return { shown, row, arrows, pick: { label: 'Sector', all: 'All sectors', value: sector, onChange: setSector, options: Object.entries(SECTORS).filter(([key]) => all.some((p) => p.sector === key)).map(([key, x]) => [key, t(x.label)]) } }
}

/** Real listings and requirements, newest first. */
export function useFresh() {
  const { data } = useLoad(() => Promise.all([api('/listings'), api('/requirements')]))
  const [listings, needs] = Array.isArray(data) ? data : [[], []]
  const safeListings = Array.isArray(listings) ? listings : []
  const safeNeeds = Array.isArray(needs) ? needs : []
  return { shown: safeListings.filter((x) => x.availability === 'available').slice(0, 4), needs: safeNeeds.slice(0, 4) }
}

export const ROLES = {
  buyers: ['Businesses', [['Find', 'Search by crop, place or quantity on the map.'], ['Ask', 'Send the quantity you need and your price.'], ['Receive', 'Our team agrees the deal with the producer and arranges transport.']]],
  farmers: ['Farmers and groups', [['Register', 'Add your farm or group, your crops and photos.'], ['Get checked', 'Our team checks your details, then puts you on the map.'], ['Sell', 'Buyers send enquiries. You choose what to accept.']]],
  consumers: ['Consumers', [['Browse', 'See who grows your food, and where.'], ['Ask', 'Tell us what you want and how much.'], ['Collect', 'Agree pickup or delivery with our team.']]],
}

/** Tabs that the arrow keys move between. */
export function useRoles() {
  const [role, setRole] = useState('buyers')
  const tabs = useRef(null)
  const keys = Object.keys(ROLES)
  const move = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!step) return
    const next = (keys.indexOf(role) + step + keys.length) % keys.length
    setRole(keys[next])
    tabs.current.children[next].focus()
  }
  return { keys, role, setRole, tabs, move }
}

export const PLACES = ['Darjeeling', 'Kalimpong', 'Kurseong', 'Mirik', 'Siliguri', 'North Bengal', 'Sikkim']
/** Where a crop on the homepage leads. */
export const cropPath = (name) => `/market?crop=${encodeURIComponent(name)}`
