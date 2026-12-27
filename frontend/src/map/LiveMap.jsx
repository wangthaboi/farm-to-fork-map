import { Component } from 'react'
import { useI18n } from '../i18n'
import Engine from './Engine'

/** Old phones without WebGL2 get a message instead of a broken page. */
class Fallback extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.message : this.props.children }
}

/**
 * The one map of the site.
 * view: { center: [lng, lat], zoom, pitch, bearing }. scroll: the wheel zooms the map instead of moving the page.
 * Children are drawn on the map and can use useMap().
 */
export default function LiveMap({ label, className = '', children, ...props }) {
  const { t } = useI18n()
  return (
    <div role="region" aria-label={label} className={`live-map ${className}`}>
      <Fallback message={<p className="live-map-message">{t('The map cannot open on this device. Everything else works.')}</p>}>
        <Engine {...props}>{children}</Engine>
      </Fallback>
    </div>
  )
}
