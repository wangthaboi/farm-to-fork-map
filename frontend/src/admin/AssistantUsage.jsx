// Admin > Assistant > Usage. English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { ROLES } from '../options'
import { Notice, useLoad } from '../ui'

const RANGES = [
  [7, '7 days'],
  [30, '30 days'],
  [90, '90 days'],
  [0, 'All time'],
]

const LANG_LABEL = { en: 'English', hi: 'Hindi', ne: 'Nepali', bn: 'Bengali' }

function formatTime(iso) {
  if (!iso) return '–'
  const date = new Date(iso.endsWith('Z') ? iso : `${iso}Z`)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function UsageSkeleton() {
  return (
    <div className="space-y-6" role="status">
      <span className="sr-only">Loading assistant usage…</span>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((card) => (
          <div key={card} className="card space-y-3">
            <span className="chat-skeleton-line !h-4 w-2/3" />
            <span className="chat-skeleton-line !h-8 w-1/3" />
          </div>
        ))}
      </div>
      {[1, 2].map((block) => (
        <div key={block} className="card space-y-3">
          <span className="chat-skeleton-line !h-5 w-40" />
          <span className="chat-skeleton-line !h-7 w-full" />
          <span className="chat-skeleton-line !h-7 w-full" />
          <span className="chat-skeleton-line !h-7 w-5/6" />
        </div>
      ))}
    </div>
  )
}

export function AssistantUsage() {
  const [days, setDays] = useState(30)
  const { data, error } = useLoad(() => api(`/admin/assistant/usage?days=${days}`), [days])
  const loading = !error && (!data || data.days !== days)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <p className="muted mr-auto max-w-2xl text-sm">
          Anonymous visitors are counted with a hashed cookie, only when they allow statistics in the cookie notice. Everyone else counts together as one visitor, “no-cookie”. No IP addresses, raw GPS coordinates, or chat messages are stored here.
        </p>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Date range">
          {RANGES.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={days === value}
              className={`tab ${days === value ? 'on' : ''}`}
              onClick={() => setDays(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <Notice error={error} />
      {loading ? <UsageSkeleton /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card">
              <p className="muted text-sm">Unique anonymous visitors</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{data.summary.unique_anonymous_visitors}</p>
            </div>
            <div className="card">
              <p className="muted text-sm">Unique logged-in users</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{data.summary.unique_logged_in_users}</p>
            </div>
            <div className="card">
              <p className="muted text-sm">Total queries</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{data.summary.total_queries}</p>
            </div>
            <div className="card">
              <p className="muted text-sm">Queries with location</p>
              <p className="mt-1 text-3xl font-bold tabular-nums">{data.summary.queries_with_location}</p>
              <p className="muted mt-1 text-xs">{data.summary.queries_declined_location} declined location prompt</p>
            </div>
          </div>

          <section className="card space-y-3 overflow-x-auto">
            <h2>Top locations shared</h2>
            {data.locations.length === 0 ? <p className="muted text-sm">No locations shared in this period.</p> : (
              <table className="table">
                <thead>
                  <tr><th>Location</th><th>Queries</th><th>Unique users</th></tr>
                </thead>
                <tbody>
                  {data.locations.map((row) => (
                    <tr key={row.location}>
                      <td>{row.location}</td>
                      <td className="tabular-nums">{row.queries}</td>
                      <td className="tabular-nums">{row.unique_users}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card space-y-3 overflow-x-auto">
            <h2>Logged-in users</h2>
            {data.logged_in_users.length === 0 ? <p className="muted text-sm">No logged-in users have used the chatbot in this period.</p> : (
              <table className="table">
                <thead>
                  <tr><th>User</th><th>Role</th><th>Location</th><th>Queries</th><th>Last seen</th></tr>
                </thead>
                <tbody>
                  {data.logged_in_users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}<span className="muted block text-xs">{u.email}</span></td>
                      <td>{ROLES[u.role]?.label ?? u.role}</td>
                      <td>{u.location ?? '–'}</td>
                      <td className="tabular-nums">{u.queries}</td>
                      <td className="whitespace-nowrap">{formatTime(u.last_seen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card space-y-3 overflow-x-auto">
            <h2>Anonymous visitors</h2>
            {data.anonymous_visitors.length === 0 ? <p className="muted text-sm">No anonymous visitors have used the chatbot in this period.</p> : (
              <table className="table">
                <thead>
                  <tr><th>Visitor ID</th><th>Locations shared</th><th>Language</th><th>Queries</th><th>Last seen</th></tr>
                </thead>
                <tbody>
                  {data.anonymous_visitors.map((v) => (
                    <tr key={v.visitor_id}>
                      <td><code className="text-xs">{v.visitor_id}</code></td>
                      <td>{v.locations.length ? v.locations.join(', ') : '–'}</td>
                      <td>{LANG_LABEL[v.language] ?? v.language}</td>
                      <td className="tabular-nums">{v.queries}</td>
                      <td className="whitespace-nowrap">{formatTime(v.last_seen)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </>
      )}
    </div>
  )
}
