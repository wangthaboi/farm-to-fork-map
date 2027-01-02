import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../i18n'
import { Icon } from '../icons'

/** A row that scrolls sideways (class "sideways"). Returns [props for the row, its two buttons]. content: changes when other things are in it, and the row starts again. */
export function useSideways(content) {
  const { t } = useI18n()
  const row = useRef(null)
  const [at, setAt] = useState('all') // all: everything fits. start, middle or end: where the row stands.
  useEffect(() => {
    const box = row.current
    const look = () => {
      const first = box.scrollLeft < 8, last = box.scrollLeft + box.clientWidth > box.scrollWidth - 8
      setAt(first && last ? 'all' : first ? 'start' : last ? 'end' : 'middle')
    }
    box.scrollLeft = 0
    look()
    const size = new ResizeObserver(look)
    size.observe(box)
    box.addEventListener('scroll', look, { passive: true })
    return () => { size.disconnect(); box.removeEventListener('scroll', look) }
  }, [content])
  const move = (way) => row.current.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const button = (way, icon, words, stop) => <button type="button" className="arrow" aria-label={t(words)} aria-disabled={at === stop} onClick={() => move(way)}><Icon name={icon} /></button>
  // A product reached with the keyboard moves to the middle. Pressed with a pointer it stays where it is, or the press would miss it.
  const onFocus = (e) => { if (e.target.matches(':focus-visible')) e.target.scrollIntoView({ inline: 'center', block: 'nearest' }) }
  return [{ ref: row, 'data-at': at, onFocus }, { before: at !== 'all' && button(-1, 'left', 'Back in the list', 'start'), after: at !== 'all' && button(1, 'right', 'Further in the list', 'end') }]
}
