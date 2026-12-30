import { api } from '../api'
import { photoUrl } from './Market'
import { useI18n } from '../i18n'
import { Notice, useAction } from '../ui'

/** Photos of a producer or a listing. path: where they are added. */
export default function Photos({ photos, path, onChange }) {
  const { t } = useI18n()
  const { run, busy, error } = useAction()
  const add = (e) => {
    const [file] = e.target.files
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    run(async () => { await api(`${path}/photos`, { method: 'POST', body }); await onChange() })
    e.target.value = ''
  }
  return (
    <fieldset className="card space-y-3">
      <legend className="sr-only">{t('Photos')}</legend>
      <h2>{t('Photos')}</h2>
      <ul className="flex flex-wrap gap-3">
        {photos.map((p) => (
          <li key={p.id} className="space-y-1">
            <img src={photoUrl(p)} alt="" className="h-24 w-32 rounded-lg object-cover" />
            {!p.approved && <span className="tag">{t('Waiting for approval')}</span>}
            <button type="button" className="link block text-sm" disabled={busy} onClick={() => run(async () => { await api(`/photos/${p.id}`, { method: 'DELETE' }); await onChange() })}>{t('Remove')}</button>
          </li>
        ))}
      </ul>
      <Notice error={error} />
      {photos.length < 8 && <label className="block text-sm">{t('Add a photo (up to 8, JPEG, PNG or WebP)')}<input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block" disabled={busy} onChange={add} /></label>}
    </fieldset>
  )
}
