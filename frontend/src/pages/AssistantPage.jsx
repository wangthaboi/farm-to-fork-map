import { useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Chat } from '../components/Assistant'
import { useI18n } from '../i18n'

export default function AssistantPage({ chat, foot }) {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const asked = params.get('q')
  const sent = useRef(null)
  useEffect(() => {
    if (!asked || sent.current === asked) return
    sent.current = asked
    setParams({}, { replace: true })
    chat.ask(asked)
  }, [asked])
  return (
    <div className="assistant-page">
      <div className="flex flex-wrap items-center gap-4"><h1 className="mr-auto">Ask Kisan AI</h1>{chat.talk.length > 0 && <button type="button" className="link" onClick={chat.clear}>{t('Start again')}</button>}</div>
      <Chat chat={chat} />
      {foot}
    </div>
  )
}
