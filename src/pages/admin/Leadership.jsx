import { useState } from 'react'
import { Award, Plus, Edit, Trash2, Users, KeyRound, Copy, Check, Shield } from 'lucide-react'
import { getDB, setDB, getUsers, saveUsers, uid, logAudit } from '../../lib/db'
import { useAuthStore, useNotificationStore, hasPermission, getRoleLabel } from '../../lib/authStore'
import { PageHeader, DataTable, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const generatePassword = () => `Exec#${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`

export default function AdminLeadership() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [usersList, setUsersList] = useState(() => getUsers())
  const [tab, setTab] = useState('executives')
  const [editing, setEditing] = useState(null)
  const [editingCom, setEditingCom] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [credModal, setCredModal] = useState(null)
  const [createdCreds, setCreatedCreds] = useState(null)
  const [copied, setCopied] = useState(false)

  const canCreate = hasPermission(user?.role, 'leadership', 'create')
  const canEdit = hasPermission(user?.role, 'leadership', 'edit')
  const canDelete = hasPermission(user?.role, 'leadership', 'delete')

  const execRoles = (dbState.roles || []).map((r) => ({ key: r.key, name: r.name }))
  const findExecUser = (leader) =>
    usersList.find((u) => u.email?.toLowerCase() === leader.email?.toLowerCase() || u.name?.toLowerCase() === leader.name?.toLowerCase())

  const upsertExecutiveCredentials = (leader, roleKey, email, password, mfaEnabled = false) => {
    const cleanEmail = email.trim().toLowerCase()
    const list = getUsers()
    const idx = list.findIndex((u) => u.email?.toLowerCase() === cleanEmail || u.name?.toLowerCase() === leader.name?.toLowerCase())
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        name: leader.name,
        email: cleanEmail,
        role: roleKey,
        voice: leader.voice,
        status: 'active',
        mfaEnabled,
        ...(password ? { password } : {}),
      }
    } else {
      list.unshift({
        id: uid('usr'),
        name: leader.name,
        email: cleanEmail,
        phone: leader.phone || '',
        password: password || generatePassword(),
        role: roleKey,
        voice: leader.voice,
        status: 'active',
        mfaEnabled,
      })
    }
    saveUsers(list)
    setUsersList(list)
  }

  const saveLeader = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editing.id
    const createLoginNow = Boolean(editing.createLogin)
    const assignedRole = editing.assignedRole || 'president'
    const loginPassword = editing.loginPassword || generatePassword()
    const record = {
      id: editing.id || uid('ldr'),
      name: editing.name,
      position: editing.position,
      voice: editing.voice,
      term: editing.term,
      status: editing.status || 'Active',
      email: (editing.email || '').trim().toLowerCase(),
      phone: editing.phone || '',
      photo: editing.photo || '',
      showContact: editing.showContact !== false,
      bio: editing.bio,
      assignedRole: createLoginNow ? assignedRole : editing.assignedRole,
    }

    if (isNew) {
      latestDB.leadership = [record, ...(latestDB.leadership || [])]
    } else {
      latestDB.leadership = (latestDB.leadership || []).map((l) => (l.id === record.id ? record : l))
    }
    setDB(latestDB)
    setDbState(latestDB)

    if (createLoginNow && record.email) {
      upsertExecutiveCredentials(record, assignedRole, record.email, loginPassword, Boolean(editing.mfaEnabled))
      setCreatedCreds({
        name: record.name,
        position: record.position,
        role: getRoleLabel(assignedRole),
        email: record.email,
        password: loginPassword,
        loginPath: '/admin/login',
      })
      logAudit(user, 'EXECUTIVE_ROLE_CREDENTIALS_CREATED', `${record.name} (${getRoleLabel(assignedRole)})`, `Email: ${record.email}`, 'Security')
    } else {
      logAudit(user, isNew ? 'LEADERSHIP_ADDED' : 'LEADERSHIP_UPDATED', `${record.name} (${record.position})`, `Term: ${record.term}`, 'Governance')
    }

    setEditing(null)
    pushToast('Executive leadership profile saved.', 'success')
  }

  const saveExecCredsModal = (e) => {
    e.preventDefault()
    if (!credModal) return
    const { leader, roleKey, email, password, mfaEnabled } = credModal
    const cleanEmail = email.trim().toLowerCase()
    upsertExecutiveCredentials(leader, roleKey, cleanEmail, password, mfaEnabled)

    const latestDB = getDB()
    latestDB.leadership = (latestDB.leadership || []).map((l) =>
      l.id === leader.id ? { ...l, email: cleanEmail, assignedRole: roleKey } : l,
    )
    setDB(latestDB)
    setDbState(latestDB)

    logAudit(user, 'EXECUTIVE_ROLE_CREDENTIALS_CREATED', `${leader.name} (${getRoleLabel(roleKey)})`, `Email: ${cleanEmail}`, 'Security')
    setCreatedCreds({
      name: leader.name,
      position: leader.position,
      role: getRoleLabel(roleKey),
      email: cleanEmail,
      password,
      loginPath: '/admin/login',
    })
    setCredModal(null)
    pushToast(`Role & login credentials assigned to ${leader.name}.`, 'success')
  }

  const saveCommittee = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editingCom.id
    const membersList = typeof editingCom.membersText === 'string'
      ? editingCom.membersText.split(',').map((s) => s.trim()).filter(Boolean)
      : editingCom.members || []
    const record = {
      id: editingCom.id || uid('com'),
      name: editingCom.name,
      chair: editingCom.chair,
      members: membersList,
      mandate: editingCom.mandate,
    }
    if (isNew) latestDB.committees = [record, ...(latestDB.committees || [])]
    else latestDB.committees = (latestDB.committees || []).map((c) => (c.id === record.id ? record : c))
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, isNew ? 'COMMITTEE_CREATED' : 'COMMITTEE_UPDATED', record.name, `Chair: ${record.chair}`, 'Governance')
    setEditingCom(null)
    pushToast('Committee saved.', 'success')
  }

  const removeLeader = () => {
    if (!deleting) return
    const latestDB = getDB()
    if (deleting.kind === 'committee') {
      latestDB.committees = (latestDB.committees || []).filter((c) => c.id !== deleting.item.id)
      logAudit(user, 'COMMITTEE_REMOVED', deleting.item.name, '', 'Governance')
    } else {
      latestDB.leadership = (latestDB.leadership || []).filter((l) => l.id !== deleting.item.id)
      logAudit(user, 'LEADERSHIP_REMOVED', deleting.item.name, deleting.item.position, 'Governance')
    }
    setDB(latestDB)
    setDbState(latestDB)
    setDeleting(null)
    pushToast('Record removed.', 'success')
  }

  const copyCreds = () => {
    if (!createdCreds) return
    navigator.clipboard?.writeText(
      `Adom Choir Executive Login\nName: ${createdCreds.name}\nPosition: ${createdCreds.position}\nAssigned Role: ${createdCreds.role}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\nAdmin Portal: ${window.location.origin}${createdCreds.loginPath}`,
    )
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const prefillFromMember = (memberId) => {
    const m = (dbState.members || []).find((x) => x.id === memberId)
    if (!m) return
    setEditing((prev) => ({
      ...prev,
      name: m.name,
      email: m.email,
      phone: m.phone || '',
      voice: m.voice,
    }))
  }

  const handleLeaderPhoto = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => setEditing((prev) => ({ ...prev, photo: String(reader.result || '') }))
    reader.readAsDataURL(file)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Leadership, Executives &amp; Committees"
        subtitle="Assign executive positions, grant system roles and create login credentials for choir executives"
        actions={
          canCreate && (
            <>
              <button
                onClick={() => setEditingCom({ name: '', chair: '', membersText: '', mandate: '' })}
                className="btn-secondary btn-sm"
              >
                <Users size={15} /> Add Committee
              </button>
              <button
                onClick={() =>
                  setEditing({
                    name: '', position: '', voice: 'Tenor', term: '2026 — 2028', status: 'Active',
                    email: '', bio: '', createLogin: true, assignedRole: 'president', loginPassword: generatePassword(), mfaEnabled: false,
                  })
                }
                className="btn-primary btn-sm"
              >
                <Plus size={15} /> Add Executive &amp; Login
              </button>
            </>
          )
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'executives', label: `Executive Office Holders (${(dbState.leadership || []).length})` },
          { id: 'committees', label: `Committees (${(dbState.committees || []).length})` },
        ]}
      />

      {tab === 'executives' && (
        <DataTable
          columns={[
            { key: 'name', label: 'Office Holder', sortable: true, render: (l) => <div><p className="font-semibold text-ink-900">{l.name}</p><p className="text-xs text-ink-400">{l.email || '\u2014'}</p></div> },
            { key: 'position', label: 'Position', sortable: true },
            {
              key: 'role',
              label: 'Assigned Role & Login',
              render: (l) => {
                const execAcc = findExecUser(l)
                const roleKey = execAcc?.role || l.assignedRole
                return execAcc ? (
                  <div className="space-y-0.5">
                    <Badge variant="brand">{getRoleLabel(roleKey)}</Badge>
                    <p className="text-[11px] text-emerald-700">Login Active ({execAcc.email})</p>
                  </div>
                ) : (
                  <Badge variant="neutral">No Login Assigned</Badge>
                )
              },
            },
            { key: 'term', label: 'Term' },
            { key: 'status', label: 'Status', render: (l) => <Badge status={l.status || 'Active'} /> },
          ]}
          data={dbState.leadership || []}
          actions={(l) => {
            const execAcc = findExecUser(l)
            return (
              <div className="inline-flex gap-1">
                {canEdit && (
                  <>
                    <button
                      onClick={() =>
                        setCredModal({
                          leader: l,
                          roleKey: execAcc?.role || l.assignedRole || 'president',
                          email: execAcc?.email || l.email || '',
                          password: generatePassword(),
                          mfaEnabled: Boolean(execAcc?.mfaEnabled),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100"
                      title="Assign Role & Create Login Credentials"
                    >
                      <KeyRound size={13} /> {execAcc ? 'Role / Reset' : 'Create Login'}
                    </button>
                    <button onClick={() => setEditing({ ...l, createLogin: false })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit"><Edit size={15} /></button>
                  </>
                )}
                {canDelete && <button onClick={() => setDeleting({ kind: 'leader', item: l })} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" title="Remove"><Trash2 size={15} /></button>}
              </div>
            )
          }}
        />
      )}

      {tab === 'committees' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(dbState.committees || []).map((c) => (
            <div key={c.id} className="card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-ink-900">{c.name}</h3>
                  <div className="flex gap-1">
                    {canEdit && (
                      <button
                        onClick={() => setEditingCom({ ...c, membersText: (c.members || []).join(', ') })}
                        className="rounded-lg p-1 text-ink-500 hover:bg-ink-100"
                      >
                        <Edit size={14} />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => setDeleting({ kind: 'committee', item: c })} className="rounded-lg p-1 text-red-600 hover:bg-red-50">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs font-semibold text-brand-700">Chair: {c.chair}</p>
                <p className="mt-2 text-xs text-ink-600">{c.mandate}</p>
              </div>
              <div className="mt-4 border-t border-ink-100 pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Members ({(c.members || []).length})</p>
                <p className="mt-1 text-xs text-ink-700">{(c.members || []).join(' \u00B7 ') || 'None assigned'}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Executive Profile' : 'Add Choir Executive & Assign Role'} size="lg">
        {editing && (
          <form onSubmit={saveLeader} className="space-y-4">
            {!editing.id && (
              <div>
                <label className="label">Pre-fill from Existing Member (Optional)</label>
                <select onChange={(e) => prefillFromMember(e.target.value)} className="input" defaultValue="">
                  <option value="">— Select a choir member or type manually below —</option>
                  {(dbState.members || []).map((m) => (
                    <option key={m.id} value={m.id}>{m.name} ({m.voice} · {m.email})</option>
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
                <label className="label">Executive Position / Title</label>
                <input value={editing.position} onChange={(e) => setEditing({ ...editing, position: e.target.value })} className="input" placeholder="e.g. Choir President" required />
              </div>
              <div>
                <label className="label">Voice Section</label>
                <select value={editing.voice} onChange={(e) => setEditing({ ...editing, voice: e.target.value })} className="input">
                  <option value="Soprano">Soprano</option>
                  <option value="Alto">Alto</option>
                  <option value="Tenor">Tenor</option>
                  <option value="Bass">Bass</option>
                </select>
              </div>
              <div>
                <label className="label">Term of Office</label>
                <input value={editing.term} onChange={(e) => setEditing({ ...editing, term: e.target.value })} className="input" placeholder="2026 — 2028" required />
              </div>
              <div>
                <label className="label">Official Login Email</label>
                <input type="email" value={editing.email || ''} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="input" required={Boolean(editing.createLogin)} placeholder="executive@adomchoir.org" />
              </div>
              <div>
                <label className="label">Contact Phone (Optional)</label>
                <input value={editing.phone || ''} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="input" placeholder="+233 00 000 0000" />
              </div>
              <div>
                <label className="label">Status</label>
                <select value={editing.status || 'Active'} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="Active">Active</option>
                  <option value="Past">Past</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
              <div>
                <label className="label">Photograph (Upload or URL)</label>
                <input type="file" accept="image/*" onChange={handleLeaderPhoto} className="input py-1.5 text-xs" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input value={editing.photo || ''} onChange={(e) => setEditing({ ...editing, photo: e.target.value })} className="input text-xs" placeholder="Or paste photograph URL (https://...)" />
              <label className="flex items-center gap-2 text-xs font-medium text-ink-700">
                <input
                  type="checkbox"
                  checked={editing.showContact !== false}
                  onChange={(e) => setEditing({ ...editing, showContact: e.target.checked })}
                  className="rounded border-ink-300 text-brand-600"
                />
                Show email/phone publicly on Leadership page
              </label>
            </div>

            <div>
              <label className="label">Biography</label>
              <textarea rows={2} value={editing.bio} onChange={(e) => setEditing({ ...editing, bio: e.target.value })} className="input" required />
            </div>

            <div className="space-y-3 rounded-xl border border-ink-200 bg-ink-50 p-4">
              <label className="flex items-center gap-2 text-sm font-semibold text-ink-900">
                <input
                  type="checkbox"
                  checked={Boolean(editing.createLogin)}
                  onChange={(e) => setEditing({ ...editing, createLogin: e.target.checked })}
                  className="rounded border-ink-300 text-brand-600"
                />
                Assign System Role &amp; Create Admin Login Credentials
              </label>
              {editing.createLogin && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label">System Role</label>
                    <select value={editing.assignedRole || 'president'} onChange={(e) => setEditing({ ...editing, assignedRole: e.target.value })} className="input">
                      {execRoles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="label">Login Password</label>
                    <div className="flex gap-2">
                      <input
                        value={editing.loginPassword || ''}
                        onChange={(e) => setEditing({ ...editing, loginPassword: e.target.value })}
                        className="input flex-1 font-mono text-xs"
                        required
                      />
                      <button type="button" onClick={() => setEditing({ ...editing, loginPassword: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                        Generate
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button type="submit" className="btn-primary w-full"><Award size={15} /> Save Executive Profile</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(credModal)} onClose={() => setCredModal(null)} title={credModal ? `Assign Role & Login: ${credModal.leader.name}` : ''} size="md">
        {credModal && (
          <form onSubmit={saveExecCredsModal} className="space-y-4">
            <div className="rounded-lg bg-ink-50 p-3 text-xs text-ink-600">
              Office Position: <strong>{credModal.leader.position}</strong>
            </div>
            <div>
              <label className="label">Assign Executive System Role</label>
              <select value={credModal.roleKey} onChange={(e) => setCredModal({ ...credModal, roleKey: e.target.value })} className="input">
                {execRoles.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Executive Login Email</label>
              <input
                type="email"
                value={credModal.email}
                onChange={(e) => setCredModal({ ...credModal, email: e.target.value })}
                className="input"
                placeholder="executive@adomchoir.org"
                required
              />
            </div>
            <div>
              <label className="label">Initial / New Password</label>
              <div className="flex gap-2">
                <input
                  value={credModal.password}
                  onChange={(e) => setCredModal({ ...credModal, password: e.target.value })}
                  className="input flex-1 font-mono text-sm"
                  minLength={6}
                  required
                />
                <button type="button" onClick={() => setCredModal({ ...credModal, password: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                  Generate
                </button>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={Boolean(credModal.mfaEnabled)}
                onChange={(e) => setCredModal({ ...credModal, mfaEnabled: e.target.checked })}
                className="rounded border-ink-300 text-brand-600"
              />
              Require Two-Factor OTP on Admin Login
            </label>
            <button type="submit" className="btn-primary w-full"><Shield size={15} /> Save Role &amp; Issue Credentials</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(createdCreds)} onClose={() => setCreatedCreds(null)} title="Executive Login Credentials Ready" size="sm">
        {createdCreds && (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl border border-accent-200 bg-accent-50 p-4 text-xs text-ink-800">
              <p><strong>Executive:</strong> {createdCreds.name} ({createdCreds.position})</p>
              <p><strong>Assigned Role:</strong> <span className="font-semibold text-brand-700">{createdCreds.role}</span></p>
              <p><strong>Login Email:</strong> <span className="font-mono">{createdCreds.email}</span></p>
              <p><strong>Password:</strong> <span className="font-mono font-bold text-brand-700">{createdCreds.password}</span></p>
              <p><strong>Admin Login Page:</strong> <span className="font-mono">{createdCreds.loginPath}</span></p>
            </div>
            <p className="text-xs text-ink-500">
              Share these credentials securely with the executive. They can sign in immediately at <strong>/admin/login</strong>.
            </p>
            <button onClick={copyCreds} className="btn-primary w-full">
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied to Clipboard!' : 'Copy Credentials'}
            </button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(editingCom)} onClose={() => setEditingCom(null)} title={editingCom?.id ? 'Edit Committee' : 'Create Committee'}>
        {editingCom && (
          <form onSubmit={saveCommittee} className="space-y-4">
            <div>
              <label className="label">Committee Name</label>
              <input value={editingCom.name} onChange={(e) => setEditingCom({ ...editingCom, name: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="label">Committee Chairperson</label>
              <input value={editingCom.chair} onChange={(e) => setEditingCom({ ...editingCom, chair: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="label">Members (comma separated)</label>
              <input value={editingCom.membersText} onChange={(e) => setEditingCom({ ...editingCom, membersText: e.target.value })} className="input" placeholder="Kwame Asante, Akosua Mensah..." />
            </div>
            <div>
              <label className="label">Mandate / Responsibilities</label>
              <textarea rows={3} value={editingCom.mandate} onChange={(e) => setEditingCom({ ...editingCom, mandate: e.target.value })} className="input" required />
            </div>
            <button type="submit" className="btn-primary w-full">Save Committee</button>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={removeLeader}
        title="Remove Record"
        message={`Remove ${deleting?.item?.name}?`}
        confirmLabel="Remove"
      />
    </div>
  )
}
