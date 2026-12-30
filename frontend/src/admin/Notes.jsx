// What the assistant may quote. English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { bring, Fields, Notice, useAction, useForm, useLoad } from '../ui'
import { AssistantUsage } from './AssistantUsage'

const STATUS = { unchecked: { label: 'Not checked' }, checked: { label: 'Checked' }, hidden: { label: 'Hidden' } }
const FIELDS = [
  { key: 'title', label: 'Title', required: true, wide: true, hint: 'The question or topic this answers' }, { key: 'content', label: 'Text', type: 'textarea', required: true },
  { key: 'source', label: 'Source', hint: 'Shown under the answer' }, { key: 'status', label: 'Status', type: 'select', options: STATUS, required: true },
]

export function Notes() {
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/knowledge'), api('/admin/connections')]))
  const [show, setShow] = useState('unchecked')
  const [form, setForm, open] = useForm(null)
  const [words, setWords] = useState('')
  const { run, busy, error: failed, done } = useAction()
  if (!data) return <Notice error={error} />
  const [notes, connections] = data
  const save = (note, said) => run(async () => { await api(note.id ? `/admin/knowledge/${note.id}` : '/admin/knowledge', { method: note.id ? 'PUT' : 'POST', body: note }); open(null); reload() }, said)
  const list = notes.filter((n) => n.status === show && `${n.title} ${n.content}`.toLowerCase().includes(words.toLowerCase()))
  const count = (status) => notes.filter((n) => n.status === status).length
  if (form) {
    return (
      <form ref={bring} className="card max-w-3xl scroll-mt-24 space-y-6" onSubmit={(e) => { e.preventDefault(); save(form, 'Saved') }}>
        <h2 className="outline-none">{form.id ? 'Edit the note' : 'Add a note'}</h2>
        <Fields fields={FIELDS} value={form} onChange={setForm} />
        <Notice error={failed} />
        <div className="flex gap-3"><button className="btn" disabled={busy}>Save</button><button type="button" className="btn-quiet" onClick={() => open(null)}>Cancel</button></div>
      </form>
    )
  }
  return (
    <div className="space-y-6">
      <p className="max-w-2xl">The assistant answers farming questions only from these notes. Until a note is checked, its answer carries a warning. Hidden notes are never used.</p>
      <p className="font-medium">{connections.assistant.provider === 'ask_kisan' ? `Answers by Ask Kisan AI are on. Used today: ${connections.assistant.used} of ${connections.assistant.limit}.` : connections.assistant.provider === 'openai' ? `Answers by OpenAI are on. Used today: ${connections.assistant.used} of ${connections.assistant.limit}.` : 'Answers are off: set ASK_KISAN_API_URL or OPENAI_API_KEY in the settings file. The assistant still finds listings, people and prices.'}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={() => open({ status: 'checked' })}>Add a note</button>
        {!notes.some((n) => n.source_table !== 'team') && <button type="button" className="btn-quiet" disabled={busy} onClick={() => run(async () => { await api('/admin/knowledge/load', { method: 'POST' }); reload() }, 'Added. Please check them.')}>Load the 160 notes of Ask Kisan AI</button>}
      </div>
      <Notice error={failed} done={done} />
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(STATUS).map(([key, { label }]) => <button key={key} type="button" className={`tab ${show === key ? 'on' : ''}`} aria-pressed={show === key} onClick={() => setShow(key)}>{label} ({count(key)})</button>)}
        <input className="input ml-auto !w-64" type="search" aria-label="Search the notes" placeholder="Search the notes" value={words} onChange={(e) => setWords(e.target.value)} />
      </div>
      {list.length === 0 && <p>No notes here.</p>}
      <ul className="rows">{list.map((n) => (
        <li key={n.id} className="flex-wrap">
          <span className="min-w-0 flex-1 basis-96"><b>{n.title}</b><span className="mt-1 block whitespace-pre-line text-[.9375rem]">{n.content}</span><span className="muted mt-1 block">{n.source ?? 'No source'}</span></span>
          <span className="acts">
            {n.status !== 'checked' && <button type="button" className="link" disabled={busy} onClick={() => save({ ...n, status: 'checked' })}>Mark as checked</button>}
            <button type="button" className="link" onClick={() => open(n)}>Edit</button>
            {n.status !== 'hidden' && <button type="button" className="link !text-bad" disabled={busy} onClick={() => save({ ...n, status: 'hidden' })}>Hide</button>}
          </span>
        </li>
      ))}</ul>
    </div>
  )
}

export function AssistantAdmin() {
  const [sub, setSub] = useState('usage')
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Assistant sections">
        <button type="button" role="tab" aria-selected={sub === 'usage'} className={`tab ${sub === 'usage' ? 'on' : ''}`} onClick={() => setSub('usage')}>Usage</button>
        <button type="button" role="tab" aria-selected={sub === 'notes'} className={`tab ${sub === 'notes' ? 'on' : ''}`} onClick={() => setSub('notes')}>Notes</button>
      </div>
      {sub === 'usage' ? <AssistantUsage /> : <Notes />}
    </div>
  )
}
