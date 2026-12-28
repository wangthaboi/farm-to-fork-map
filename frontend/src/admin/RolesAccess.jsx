// Admin > Roles & access (FGAC editor). English only, like the rest of the admin area.
import { useState } from 'react'
import { api } from '../api'
import { Notice, useAction, useLoad } from '../ui'

const ACTIONS = [
  ['can_view', 'View'],
  ['can_create', 'Create'],
  ['can_edit', 'Edit'],
  ['can_delete', 'Delete'],
]
const SCOPES = ['none', 'own', 'all']

function RolesSkeleton() {
  return (
    <div className="card space-y-4" role="status">
      <span className="sr-only">Loading roles…</span>
      <div className="flex gap-2">
        <span className="chat-skeleton-line !h-9 w-28" />
        <span className="chat-skeleton-line !h-9 w-32" />
        <span className="chat-skeleton-line !h-9 w-28" />
      </div>
      {[1, 2, 3, 4, 5].map((row) => (
        <span key={row} className="chat-skeleton-line !h-7 w-full" />
      ))}
    </div>
  )
}

export function RolesAccess() {
  const { data, error, reload } = useLoad(() => api('/admin/roles'))
  const [selected, setSelected] = useState('producer')
  const [drafts, setDrafts] = useState({})
  const { run, busy, error: failed, done } = useAction()

  if (!data && !error) return <RolesSkeleton />
  if (!data) return <Notice error={error} />

  const editableRoles = data.filter((r) => r.slug !== 'admin')
  const role = editableRoles.find((r) => r.slug === selected) ?? editableRoles[0]
  const rows = drafts[role.slug] ?? role.permissions

  const patch = (resource, change) => {
    setDrafts((all) => ({
      ...all,
      [role.slug]: (all[role.slug] ?? role.permissions).map((p) => (p.resource === resource ? { ...p, ...change } : p)),
    }))
  }

  const save = () => run(async () => {
    const body = {
      permissions: rows.map(({ resource, can_view, can_create, can_edit, can_delete, scope }) => ({
        resource, can_view, can_create, can_edit, can_delete, scope,
      })),
    }
    await api(`/admin/roles/${role.slug}/permissions`, { method: 'PUT', body })
    setDrafts((all) => {
      const next = { ...all }
      delete next[role.slug]
      return next
    })
    reload()
  }, `Saved access for ${role.label}`)

  return (
    <div className="space-y-5">
      <p className="max-w-2xl text-sm">
        Control what each non-admin role can view, create, edit, and delete. <b>Administrator</b> always has full access and cannot self-register (create admins in Supabase Auth with <code>app_metadata</code> set to <code>&#123;&quot;role&quot;: &quot;admin&quot;&#125;</code>).
      </p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Roles">
        {editableRoles.map((r) => (
          <button
            key={r.slug}
            type="button"
            role="tab"
            aria-selected={role.slug === r.slug}
            className={`tab ${role.slug === r.slug ? 'on' : ''}`}
            onClick={() => setSelected(r.slug)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="card space-y-4 overflow-x-auto">
        <Notice error={failed} done={done} />
        <table className="table">
          <thead>
            <tr>
              <th>Resource</th>
              {ACTIONS.map(([key, label]) => <th key={key}>{label}</th>)}
              <th>Scope</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.resource}>
                <td className="font-medium capitalize">{p.resource.replaceAll('_', ' ')}</td>
                {ACTIONS.map(([key, label]) => (
                  <td key={key}>
                    <input
                      type="checkbox"
                      aria-label={`${role.label} ${p.resource} ${label}`}
                      checked={!!p[key]}
                      onChange={(e) => patch(p.resource, { [key]: e.target.checked })}
                    />
                  </td>
                ))}
                <td>
                  <select
                    className="input !py-1.5"
                    aria-label={`${role.label} ${p.resource} scope`}
                    value={p.scope}
                    onChange={(e) => patch(p.resource, { scope: e.target.value })}
                  >
                    {SCOPES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center gap-3">
          <button type="button" className="btn" disabled={busy} onClick={save}>Save permissions</button>
          <span className="muted text-xs">Ownership checks still apply whenever scope is set to own.</span>
        </div>
      </div>
    </div>
  )
}
