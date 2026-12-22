import { useState } from 'react'
import { UserCog, Plus, Ban, CheckCircle2, KeyRound, Edit, LogOut, Shield, ShieldOff, History, Copy, Check } from 'lucide-react'
import { getUsers, saveUsers, useDatabaseStore, uid, logAudit } from '../../lib/db'
import { useAuthStore, useNotificationStore, getRoleLabel } from '../../lib/authStore'
import { PageHeader, DataTable, SearchInput, Tabs, SelectFilter } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const generatePassword = () => `Adom#${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`

export default function AdminUsers() {
  const currentUser = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const users = useDatabaseStore(s => s.users)
  const dbState = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('users')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [editing, setEditing] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [revokeRoleTarget, setRevokeRoleTarget] = useState(null)
  const [historyUser, setHistoryUser] = useState(null)
  const [createdCreds, setCreatedCreds] = useState(null)
  const [copied, setCopied] = useState(false)

  const roleOptions = [
    ...(dbState.roles || []).map((r) => ({ key: r.key, name: r.name })),
    { key: 'member', name: 'Choir Member' },
  ]

  const filtered = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false
    if (search && !u.name.toLowerCase().includes(search.toLowerCase()) && !u.email.toLowerCase().includes(search.toLowerCase())) {
      return false
    }
    return true
  })


  const persistUsers = async list => {
    const result = await saveUsers(list)
    if (!result.ok) pushToast(result.error, 'error')
    return result.ok
  }

  const saveUser = async (e) => {
    e.preventDefault()
    const list = [...getUsers()]
    const isNew = !editing.id
    const cleanEmail = editing.email.trim().toLowerCase()
    const assignedPassword = editing.password || generatePassword()
    let afterSave

    if (isNew) {
      if (list.some((u) => u.email?.toLowerCase() === cleanEmail)) {
        pushToast('A user account with this email already exists.', 'error')
        return
      }
      const created = {
        ...editing,
        id: uid('usr'),
        email: cleanEmail,
        password: assignedPassword,
        status: editing.status || 'active',
        mfaEnabled: Boolean(editing.mfaEnabled),
      }
      list.unshift(created)
      afterSave = () => {
        logAudit(currentUser, 'USER_CREATED', created.email, `Assigned role: ${created.role}`, 'Security')
        setCreatedCreds({
          name: created.name,
          email: created.email,
          password: assignedPassword,
          role: getRoleLabel(created.role),
          loginPath: created.role === 'member' ? '/login' : '/admin/login',
        })
      }
    } else {
      const idx = list.findIndex((u) => u.id === editing.id)
      if (idx >= 0) {
        const prevRole = list[idx].role
        list[idx] = {
          ...list[idx],
          name: editing.name,
          email: cleanEmail,
          phone: editing.phone,
          role: editing.role,
          status: editing.status,
          voice: editing.voice,
          mfaEnabled: Boolean(editing.mfaEnabled),
        }
        if (prevRole !== editing.role) {
          afterSave = () => logAudit(currentUser, 'ROLE_ASSIGNED', cleanEmail, `Role changed from ${prevRole} to ${editing.role}`, 'Security')
        } else {
          afterSave = () => logAudit(currentUser, 'USER_UPDATED', cleanEmail, `Status: ${editing.status}`, 'Security')
        }
      }
    }
    if (!await persistUsers(list)) return
    afterSave?.()
    setEditing(null)
    pushToast(isNew ? 'User account created.' : 'User account updated.', 'success')
  }

  const toggleSuspend = async (u) => {
    if (u.id === currentUser?.id) {
      pushToast('You can’t suspend your own account.', 'error')
      return
    }
    const nextStatus = u.status === 'suspended' ? 'active' : 'suspended'
    const list = getUsers().map((item) =>
      item.id === u.id ? { ...item, status: nextStatus, ...(nextStatus === 'suspended' ? { sessionRevokedAt: new Date().toISOString() } : {}) } : item,
    )
    if (!await persistUsers(list)) return
    logAudit(currentUser, nextStatus === 'suspended' ? 'USER_SUSPENDED' : 'USER_REACTIVATED', u.email, `Account ${nextStatus}`, 'Security')
    pushToast(`Account ${nextStatus === 'suspended' ? 'suspended' : 'reactivated'}.`, 'success')
  }

  const confirmSecureReset = async (e) => {
    e.preventDefault()
    if (!resetTarget) return
    const { user: target, password, revokeActive, requireReset } = resetTarget
    const list = getUsers().map((item) =>
      item.id === target.id
        ? {
            ...item,
            password,
            mustChangePassword: Boolean(requireReset),
            ...(revokeActive ? { sessionRevokedAt: new Date().toISOString() } : {}),
          }
        : item,
    )
    if (!await persistUsers(list)) return
    logAudit(currentUser, 'ACCOUNT_RESET_WORKFLOW', target.email, `Sessions revoked: ${revokeActive ? 'Yes' : 'No'}`, 'Security')
    setCreatedCreds({
      name: target.name,
      email: target.email,
      password,
      role: getRoleLabel(target.role),
      loginPath: target.role === 'member' ? '/login' : '/admin/login',
    })
    setResetTarget(null)
    pushToast(`Account reset completed for ${target.name}.`, 'success')
  }

  const confirmRevokeRole = async () => {
    if (!revokeRoleTarget) return
    if (revokeRoleTarget.id === currentUser?.id) {
      pushToast('You can’t remove your own admin role.', 'error')
      setRevokeRoleTarget(null)
      return
    }
    const prevRole = revokeRoleTarget.role
    const list = getUsers().map((item) =>
      item.id === revokeRoleTarget.id
        ? { ...item, role: 'member', sessionRevokedAt: new Date().toISOString() }
        : item,
    )
    if (!await persistUsers(list)) return
    logAudit(currentUser, 'ROLE_REVOKED', revokeRoleTarget.email, `Revoked ${getRoleLabel(prevRole)}; reverted to Choir Member and revoked sessions.`, 'Security')
    setRevokeRoleTarget(null)
    pushToast(`Executive role revoked for ${revokeRoleTarget.name}.`, 'info')
  }

  const revokeSessions = async (u) => {
    const list = getUsers().map((item) => (item.id === u.id ? { ...item, sessionRevokedAt: new Date().toISOString() } : item))
    if (!await persistUsers(list)) return
    logAudit(currentUser, 'SESSIONS_REVOKED', u.email, 'Signed out on all devices.', 'Security')
    pushToast(`Signed out on all devices for ${u.name}.`, 'success')
  }

  const prefillFromPerson = (email) => {
    const person = [...(dbState.leadership || []), ...(dbState.members || [])].find((p) => p.email === email)
    if (!person) return
    setEditing((prev) => ({
      ...prev,
      name: person.name,
      email: person.email,
      phone: person.phone || prev.phone || '',
      voice: person.voice || 'Soprano',
    }))
  }

  const copyCreds = () => {
    if (!createdCreds) return
    navigator.clipboard?.writeText(
      `Adom Choir sign-in details\nName: ${createdCreds.name}\nRole: ${createdCreds.role}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\nSign in at: ${window.location.origin}${createdCreds.loginPath}`,
    )
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const loginLogs = dbState.loginActivity || []
  const userLoginHistory = historyUser
    ? loginLogs.filter((l) => l.email?.toLowerCase() === historyUser.email?.toLowerCase())
    : []

  return (
    <div className="space-y-6">
      <PageHeader
        title="User accounts"
        subtitle="Find an account, change who has access or help someone sign in."
        actions={
          <>
            <button
              onClick={() => setEditing({ name: '', email: '', phone: '', role: 'president', status: 'active', voice: 'Tenor', password: generatePassword(), mfaEnabled: false, isExecFlow: true })}
              className="btn-secondary btn-sm"
            >
              <Shield size={15} /> Assign an officer role
            </button>
            <button
              onClick={() => setEditing({ name: '', email: '', phone: '', role: 'member', status: 'active', voice: 'Soprano', password: generatePassword(), mfaEnabled: false })}
              className="btn-primary btn-sm"
            >
              <Plus size={15} /> Add account
            </button>
          </>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: `User Accounts (${users.length})` },
          { id: 'logins', label: `Login History (${loginLogs.length})` },
        ]}
      />

      {tab === 'users' && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email…" />
            </div>
            <SelectFilter
              value={roleFilter}
              onChange={setRoleFilter}
              options={roleOptions.map((r) => ({ value: r.key, label: r.name }))}
              placeholder="All Roles"
            />
          </div>

          <DataTable
            columns={[
              { key: 'name', label: 'User', sortable: true, render: (u) => <div><p className="font-semibold text-ink-900">{u.name}</p><p className="text-xs text-ink-400">{u.email}</p></div> },
              { key: 'role', label: 'Role', sortable: true, render: (u) => <Badge variant="brand">{getRoleLabel(u.role)}</Badge> },
              { key: 'mfaEnabled', label: 'Two-step sign-in', render: (u) => (u.mfaEnabled ? 'Enabled' : 'Off') },
              {
                key: 'sessionRevokedAt',
                label: 'Last forced sign-out',
                render: (u) => (
                  <span className="text-xs text-ink-500">
                    {u.sessionRevokedAt ? u.sessionRevokedAt.slice(0, 10) : 'None'}
                  </span>
                ),
              },
              { key: 'status', label: 'Status', render: (u) => <Badge status={u.status === 'active' ? 'Active' : u.status === 'suspended' ? 'Suspended' : 'Pending'} /> },
            ]}
            data={filtered}
            actions={(u) => (
              <div className="inline-flex gap-1">
                <button onClick={() => setEditing({ ...u })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit account or role"><Edit size={15} /></button>
                <button onClick={() => setHistoryUser(u)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="View Login History"><History size={15} /></button>
                <button
                  onClick={() => setResetTarget({ user: u, password: generatePassword(), revokeActive: true, requireReset: true })}
                  className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                  title="Reset account"
                >
                  <KeyRound size={15} />
                </button>
                <button onClick={() => revokeSessions(u)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Sign out on all devices"><LogOut size={15} /></button>
                {u.role !== 'member' && u.id !== currentUser?.id && (
                  <button onClick={() => setRevokeRoleTarget(u)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Remove officer role"><ShieldOff size={15} /></button>
                )}
                <button onClick={() => toggleSuspend(u)} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title={u.status === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}>
                  {u.status === 'suspended' ? <CheckCircle2 size={15} /> : <Ban size={15} />}
                </button>
              </div>
            )}
          />
        </>
      )}

      {tab === 'logins' && (
        <DataTable
          columns={[
            { key: 'timestamp', label: 'Timestamp', sortable: true, render: (l) => <span className="font-mono text-xs">{l.timestamp}</span> },
            { key: 'name', label: 'User', sortable: true },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Role', render: (l) => (l.role && l.role !== '-' ? getRoleLabel(l.role) : 'Not recorded') },
            { key: 'device', label: 'Browser or device' },
            { key: 'status', label: 'Result', render: (l) => <Badge status={l.status === 'Success' ? 'Active' : 'Suspended'}>{l.status}</Badge> },
          ]}
          data={loginLogs}
          emptyMessage="No sign-ins yet."
        />
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit account and role' : editing?.isExecFlow ? 'Set up an officer account' : 'Create account'}>
        {editing && (
          <form onSubmit={saveUser} className="space-y-4">
            {!editing.id && (
              <div>
                <label className="label">Choose a member or officer (optional)</label>
                <select onChange={(e) => prefillFromPerson(e.target.value)} className="input" defaultValue="">
                  <option value="">Select a name or fill in the details below</option>
                  {(dbState.leadership || []).filter((l) => l.email).map((l) => (
                    <option key={l.id} value={l.email}>[Executive] {l.name} | {l.position}</option>
                  ))}
                  {(dbState.members || []).map((m) => (
                    <option key={m.id} value={m.email}>[Member] {m.name} ({m.voice})</option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Full Name</label>
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Email used to sign in</label>
                <input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Assigned Role</label>
                <select value={editing.role} onChange={(e) => setEditing({ ...editing, role: e.target.value })} className="input">
                  {roleOptions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Voice Section</label>
                <select value={editing.voice || 'Soprano'} onChange={(e) => setEditing({ ...editing, voice: e.target.value })} className="input">
                  <option value="Soprano">Soprano</option>
                  <option value="Alto">Alto</option>
                  <option value="Tenor">Tenor</option>
                  <option value="Bass">Bass</option>
                </select>
              </div>
              <div>
                <label className="label">Account Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
            </div>
            {!editing.id && (
              <div>
                <label className="label">First password</label>
                <div className="flex gap-2">
                  <input value={editing.password || ''} onChange={(e) => setEditing({ ...editing, password: e.target.value })} className="input flex-1 font-mono text-sm" required />
                  <button type="button" onClick={() => setEditing({ ...editing, password: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                    Generate
                  </button>
                </div>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editing.mfaEnabled)} onChange={(e) => setEditing({ ...editing, mfaEnabled: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Require a verification code at sign-in
            </label>
            <button type="submit" className="btn-primary w-full"><UserCog size={15} /> Save account</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={resetTarget ? `Reset account: ${resetTarget.user.name}` : ''} size="sm">
        {resetTarget && (
          <form onSubmit={confirmSecureReset} className="space-y-4">
            <p className="text-xs text-ink-500">
              Account: <strong>{resetTarget.user.email}</strong>
            </p>
            <div>
              <label className="label">Temporary password</label>
              <div className="flex gap-2">
                <input
                  value={resetTarget.password}
                  onChange={(e) => setResetTarget({ ...resetTarget, password: e.target.value })}
                  className="input flex-1 font-mono text-sm"
                  minLength={6}
                  required
                />
                <button type="button" onClick={() => setResetTarget({ ...resetTarget, password: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                  Generate
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-700">
              <input
                type="checkbox"
                checked={resetTarget.revokeActive}
                onChange={(e) => setResetTarget({ ...resetTarget, revokeActive: e.target.checked })}
                className="rounded border-ink-300 text-brand-600"
              />
              Sign this person out on all devices now
            </label>
            <label className="flex items-center gap-2 text-xs text-ink-700">
              <input
                type="checkbox"
                checked={resetTarget.requireReset}
                onChange={(e) => setResetTarget({ ...resetTarget, requireReset: e.target.checked })}
                className="rounded border-ink-300 text-brand-600"
              />
              Ask for a new password at the next sign-in
            </label>
            <button type="submit" className="btn-primary w-full"><KeyRound size={15} /> Reset password</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(historyUser)} onClose={() => setHistoryUser(null)} title={historyUser ? `Login History: ${historyUser.name}` : ''} size="md">
        {historyUser && (
          <div className="space-y-2.5">
            {userLoginHistory.length === 0 ? (
              <p className="py-6 text-center text-sm text-ink-500">No sign-ins recorded for {historyUser.email}.</p>
            ) : (
              userLoginHistory.map((log) => (
                <div key={log.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-ink-900">{log.timestamp}</p>
                    <p className="text-ink-500">{log.device}</p>
                  </div>
                  <Badge status={log.status === 'Success' ? 'Active' : 'Suspended'}>{log.status}</Badge>
                </div>
              ))
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(createdCreds)} onClose={() => setCreatedCreds(null)} title="Sign-in details" size="sm">
        {createdCreds && (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl border border-accent-200 bg-accent-50 p-4 text-xs text-ink-800">
              <p><strong>Name:</strong> {createdCreds.name}</p>
              <p><strong>Assigned Role:</strong> <span className="font-semibold text-brand-700">{createdCreds.role}</span></p>
              <p><strong>Email:</strong> <span className="font-mono">{createdCreds.email}</span></p>
              <p><strong>Password:</strong> <span className="font-mono font-bold text-brand-700">{createdCreds.password}</span></p>
              <p><strong>Sign-in page:</strong> <span className="font-mono">{createdCreds.loginPath}</span></p>
            </div>
            <button onClick={copyCreds} className="btn-primary w-full">
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied!' : 'Copy sign-in details'}
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(revokeRoleTarget)}
        onClose={() => setRevokeRoleTarget(null)}
        onConfirm={confirmRevokeRole}
        title="Remove officer role"
        message={`Revoke ${getRoleLabel(revokeRoleTarget?.role)} role from ${revokeRoleTarget?.name}? They’ll keep their choir membership but lose admin access and be signed out.`}
        confirmLabel="Remove role"
      />
    </div>
  )
}
