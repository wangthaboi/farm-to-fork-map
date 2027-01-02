import { LANGUAGES, useI18n } from '../i18n'

/** Every language in its own script, so people find theirs without reading English. */
export default function Languages() {
  const { t, lang, setLang } = useI18n()
  return (
    <div className="languages" role="group" aria-label={t('Language')}>
      {Object.entries(LANGUAGES).map(([key, name]) => <button key={key} type="button" lang={key} aria-pressed={lang === key} onClick={() => setLang(key)}>{name}</button>)}
    </div>
  )
}
