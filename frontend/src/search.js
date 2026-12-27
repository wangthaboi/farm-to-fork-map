import { useEffect, useState } from 'react'
import { api } from './api'

/** What a typed search means: { crop, place, kilos, purpose, text }. Null while it is being read. */
export function useMeaning(asked) {
  const [state, setState] = useState({ asked: '', read: {} })
  useEffect(() => {
    if (!asked) return
    let current = true
    api(`/understand?q=${encodeURIComponent(asked)}`).then((read) => {
      if (!current) return
      setState({ asked, read })
      // Counted without any identity, to show which products nobody supplies yet.
      if (read.crop) api('/searches', { method: 'POST', body: { term: read.crop } }).catch(() => {})
    }, () => current && setState({ asked, read: { text: asked } }))
    return () => { current = false }
  }, [asked])
  if (!asked) return {}
  return state.asked === asked ? state.read : null
}

/** Filters live in the address, so a filtered page can be shared and the back button works. Beside a typed search an empty filter stays there too: "All places" then wins over the place in the search. */
export const withParam = (params, key, value) => {
  const next = new URLSearchParams(params)
  if (value || next.has('q')) next.set(key, value)
  else next.delete(key)
  return next
}

/** Where a homepage search leads. */
export function pathFor(read, asked) {
  const q = `?q=${encodeURIComponent(asked)}`
  if (read?.purpose === 'price') return `/prices${read.crop ? `?crop=${encodeURIComponent(read.crop)}` : ''}`
  if (read?.purpose === 'sell') return '/dashboard?tab=listings'
  if (read?.purpose === 'buyers') return `/buyers${q}`
  if (read?.purpose === 'producers') return `/producers${q}`
  // Only a place, or a name: show who is there.
  if (read && !read.crop) return `/explore${q}`
  return `/market${q}`
}
