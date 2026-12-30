// The site works out facts from every record; the AI ranks and explains them. English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { moment, useI18n } from '../i18n'
import { Icon } from '../icons'
import { asOptions } from '../options'
import { bring, Fields, Notice, useAction, useLoad } from '../ui'

const TOPICS = { transport: ['Vehicles and routes', 'transport'], storage: ['Storage', 'storage'], area: ['Areas and gaps', 'pin'], market: ['Market and clusters', 'market'], data: ['Missing records', 'search'] }
const WHY = {
  off: 'The AI is not connected yet, so these are the facts without its advice.',
  empty: 'There are no facts to work with yet. Add profiles, facilities, prices or journeys first.',
  limit: 'The AI has reached today’s limit. The facts below are up to date; the advice comes back tomorrow.',
  error: 'The AI did not answer. The facts below are complete. Try again in a few minutes.',
}
const about = (r) => [r.district?.name, r.commodity?.name].filter(Boolean).join(', ') || 'Everything'

function Finding({ x, run, open }) {
  const cited = run.facts.filter((f) => x.facts.includes(f.id))
  const [topic, icon] = TOPICS[x.topic] ?? TOPICS.data
  // Nothing goes on the website here: it opens as a draft in Opportunities, which the team edits and publishes.
  const write = () => open('Opportunities', { published: false, commodity_id: run.commodity?.id ?? null, district_id: run.district?.id ?? null, gap: x.title.slice(0, 300), evidence: cited.map((f) => f.text).join('\n').slice(0, 2000), stakeholders: x.who.slice(0, 1000), intervention: x.action.slice(0, 1000) })
  return (
    <li className="grid gap-x-12 gap-y-4 py-7 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-2">
        <h3 className="text-xl leading-snug">{x.title}</h3>
        <p className="muted flex items-center gap-2"><Icon name={icon} size={17} />{topic}</p>
        <p>{x.finding}</p>
        <p><b>Next step:</b> {x.action}</p>
        <p><b>Who could act:</b> {x.who}</p>
        <button type="button" className="btn-quiet !mt-4" onClick={write}>Write it up</button>
      </div>
      <div><h4 className="text-sm font-semibold">The facts behind it</h4><ul className="mt-2 space-y-2 text-sm">{cited.map((f) => <li key={f.id}>{f.text}</li>)}</ul></div>
    </li>
  )
}

function Result({ run, open }) {
  const { number } = useI18n()
  const { findings = [], dropped = 0, answer, answer_facts: used = [] } = run.result ?? {}
  return (
    <div ref={bring} className="scroll-mt-24 space-y-10 outline-none">
      <div><h2 className="text-2xl outline-none">{about(run)}</h2><p className="muted mt-1">{moment(run.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}{run.model && `, written by ${run.model}`}</p></div>
      {run.why && <p className="flex max-w-3xl gap-2 rounded-xl bg-muted px-4 py-3 font-medium"><Icon name="alert" size={20} className="mt-0.5" />{WHY[run.why]}</p>}
      {run.question && !run.why && <section className="max-w-3xl space-y-2"><h3 className="text-lg">{run.question}</h3>{answer ? <><p>{answer}</p><ul className="space-y-1 text-sm">{run.facts.filter((f) => used.includes(f.id)).map((f) => <li key={f.id} className="text-muted-foreground">{f.text}</li>)}</ul></> : <p>Your records do not answer this yet.</p>}</section>}
      {run.result && (
        <section><h2>What matters most</h2><p className="muted mt-1 max-w-2xl">Written by AI from the facts beside each point. Check it before you act on it or publish it.{dropped > 0 && ` ${number(dropped)} ${dropped === 1 ? 'point was' : 'points were'} left out because the facts did not support ${dropped === 1 ? 'it' : 'them'}.`}</p>
          {findings.length === 0 ? <p className="mt-3">Nothing the facts support.</p> : <ol className="divide-y divide-border">{findings.map((x, i) => <Finding key={i} x={x} run={run} open={open} />)}</ol>}</section>
      )}
      {run.facts.length > 0 && (
        <section><h2>All facts from your records</h2><p className="muted mt-1">Worked out by the site itself, without AI.</p>
          <div className="mt-5 grid gap-x-16 gap-y-8 md:grid-cols-2">{Object.entries(TOPICS).map(([key, [title, icon]]) => [key, title, icon, run.facts.filter((f) => f.topic === key)]).filter(([, , , list]) => list.length).map(([key, title, icon, list]) => (
            <section key={key}><h3 className="flex items-center gap-2 text-lg"><Icon name={icon} className="text-forest" />{title}</h3><ul className="mt-2 divide-y divide-border">{list.map((f) => <li key={f.id} className="py-2.5">{f.text}</li>)}</ul></section>
          ))}</div></section>
      )}
    </div>
  )
}

export function AnalysisAdmin({ open }) {
  const { number } = useI18n()
  const { data, error, reload } = useLoad(() => Promise.all([api('/admin/analysis'), api('/admin/commodities')]))
  const [form, setForm] = useState({ question: null, commodity_id: null, district_id: null })
  const [run, setRun] = useState(null)
  const ask = useAction()
  if (!data) return <Notice error={error} />
  const [{ on, used, limit, roads, runs, missing }, crops] = data
  const analyse = (e) => { e.preventDefault(); ask.run(async () => { setRun(await api('/admin/analysis', { method: 'POST', body: form })); reload() }) }
  const look = (id) => ask.run(async () => setRun(await api(`/admin/analysis/${id}`)))
  return (
    <div className="space-y-12">
      <form className="card max-w-4xl space-y-5" onSubmit={analyse}>
        <div><h2>Analyse all records</h2><p className="mt-1 max-w-2xl">Finds free space in vehicles, storage against the coming harvest, gaps and half-empty facilities in each area. Leave everything empty to look at the whole site.</p></div>
        <Fields value={form} onChange={setForm} fields={[
          { key: 'district_id', label: 'Only one district', type: 'district' }, { key: 'commodity_id', label: 'Only one product', type: 'select', options: asOptions(crops), numeric: true },
          { key: 'question', label: 'Your own question', type: 'textarea', hint: 'For example: where should a new cold store go? Leave out names and phone numbers.' },
        ]} />
        <Notice error={ask.error} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><button className="btn" disabled={ask.busy}>{ask.busy ? 'Reading your records…' : 'Analyse now'}</button>
          <p className="muted" aria-live="polite">{ask.busy ? 'This can take up to a minute.' : on ? `AI connected. ${number(used)} of ${number(limit)} runs used today.` : <>AI not connected. Add <code>OPENAI_API_KEY</code> to <code>backend/.env</code> and restart. The facts work without it.</>}</p></div>
        {!roads && <p className="muted">Distances are straight lines, which are shorter than hill roads. Add <code>ORS_API_KEY</code> to <code>backend/.env</code> for real road distances on saved routes.</p>}
      </form>
      {run && <Result key={run.id} run={run} open={open} />}
      {runs.length > 0 && (
        <section><h2>Earlier runs</h2><div className="mt-3 overflow-x-auto"><table className="table"><thead><tr><th>When</th><th>About</th><th>Question</th><th>Result</th></tr></thead>
          <tbody>{runs.map((r) => <tr key={r.id}><td className="whitespace-nowrap"><button type="button" className="link min-h-[2.75rem]" disabled={ask.busy} onClick={() => look(r.id)}>{moment(r.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</button></td><td>{about(r)}</td><td className="break-words">{r.question ?? '–'}</td><td>{r.why ? 'Facts only' : `${number(r.count)} ${r.count === 1 ? 'finding' : 'findings'}`}</td></tr>)}</tbody></table></div></section>
      )}
      <section><h2>What to collect next</h2><p className="muted mt-1 max-w-2xl">Each of these makes another part of the analysis better.</p>
        {missing.length === 0 ? <p className="mt-3">Nothing is missing from the records you have.</p> : (
          <ul className="rows">{missing.map((x) => <li key={x.key} className="flex-wrap !py-4"><b className="w-12 text-2xl tabular-nums">{number(x.count)}</b><span className="min-w-0 flex-1 basis-60"><b>{x.what}</b><span className="block text-sm">{x.examples.map((p, i) => <span key={p.id}>{i > 0 && ', '}<button type="button" className="link !min-h-0" onClick={() => open('Profiles', p.id)}>{p.name}</button></span>)}{x.count > x.examples.length && ` and ${number(x.count - x.examples.length)} more`}</span></span></li>)}</ul>
        )}</section>
      <section><h2>Data sets</h2><p className="muted mt-1 max-w-2xl">One table joins harvest, stock, demand, price and free cold storage by district, product and month. It holds no names or phone numbers. Every other table is under Reports.</p>
        <p className="mt-4 flex flex-wrap gap-3"><a className="btn-quiet" href="/api/admin/export/combined.csv" download>Combined table</a><a className="btn-quiet" href="/api/admin/export/facility_use.csv" download>Facility use over time</a><button type="button" className="btn-quiet" onClick={() => open('Reports')}>All downloads</button></p></section>
    </div>
  )
}
