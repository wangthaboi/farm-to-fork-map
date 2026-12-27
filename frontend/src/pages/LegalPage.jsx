import { useI18n } from '../i18n'

/** Placeholder for the terms, the privacy policy and data retention. Once a text is written, add its address to PAGES in backend/app/main.py. */
export default function LegalPage({ title }) {
  const { t } = useI18n()
  return (
    <div className="page max-w-4xl">
      <h1>{t(title)}</h1>
      <p className="text-lg">{t('This page is not written yet. The full text will appear here.')}</p>
    </div>
  )
}
