import { useState } from 'react'
import { Shield, Plus, Trash2, Save, Edit } from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { ALL_MODULES, useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const ACTIONS = ['view', 'create', 'edit', 'delete', 'approve', 'export']

export default function AdminRoles() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const roles = dbState.roles || []
  const [tab, setTab] = useState('matrix')
  const [selectedId, setSelectedId] = useState(roles[0]?.id || '')
  const [creating, setCreating] = useState(false)
  const [editingRole, setEditingRole] = useState(null)
  const [newRole, setNewRole] = useState({ name: '', key: '', description: '' })

  const activeRole = roles.find((r) => r.id === selectedId) || roles[0]
  const usersList = useDatabaseStore(s => s.users)
  const assignedCount = (roleKey) => usersList.filter((u) => u.role === roleKey).length

  const togglePerm = (module, action) => {
    if (!activeRole) return
    if (activeRole.key === 'superadmin') {
      pushToast('The Super Admin role always has full access.', 'info')
      return
    }
    if (activeRole.key === 'admin') {
      pushToast('The Admin role uses a fixed operational permission set.', 'info')
      return
    }
    const latestDB = getDB()
    latestDB.roles = (latestDB.roles || []).map((r) => {
      if (r.id !== activeRole.id) return r
      const current = r.permissions?.[module] || []
      const next = current.includes(action) ? current.filter((a) => a !== action) : [...current, action]
      return { ...r, permissions: { ...r.permissions, [module]: next } }
    })
    setDB(latestDB)
  }

  const savePermissions = () => {
    if (!activeRole) return
    logAudit(user, 'ROLE_PERMISSIONS_UPDATED', activeRole.name, `Updated module permissions for ${activeRole.key}`, 'Security')
    pushToast(`Permissions saved for ${activeRole.name}.`, 'success')
  }

  const createRole = (e) => {
    e.preventDefault()
    const key = (newRole.key || newRole.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const latestDB = getDB()
    if (!key || (latestDB.roles || []).some((r) => r.key === key)) {
      pushToast('Enter a short name that no other role uses.', 'error')
      return
    }
    const record = {
      id: uid('role'),
      key,
      name: newRole.name,
      description: newRole.description,
      system: false,
      permissions: { dashboard: ['view'] },
    }
    latestDB.roles = [...(latestDB.roles || []), record]
    setDB(latestDB)
    logAudit(user, 'ROLE_CREATED', record.name, `Key: ${record.key}`, 'Security')
    setSelectedId(record.id)
    setCreating(false)
    setNewRole({ name: '', key: '', description: '' })
    pushToast(`Role "${record.name}" created.`, 'success')
  }

  const saveRoleMeta = (e) => {
    e.preventDefault()
    if (!editingRole) return
    const latestDB = getDB()
    latestDB.roles = (latestDB.roles || []).map((r) =>
      r.id === editingRole.id ? { ...r, name: editingRole.name, description: editingRole.description } : r,
    )
    setDB(latestDB)
    logAudit(user, 'ROLE_UPDATED', editingRole.name, editingRole.description, 'Security')
    setEditingRole(null)
    pushToast('Role details updated.', 'success')
  }

  const deleteRole = (role) => {
    if (role.system) {
      pushToast('Built-in choir roles cannot be deleted.', 'error')
      return
    }
    const inUse = assignedCount(role.key)
    if (inUse > 0) {
      pushToast(`Cannot delete "${role.name}": currently assigned to ${inUse} user(s).`, 'error')
      return
    }
    const latestDB = getDB()
    latestDB.roles = (latestDB.roles || []).filter((r) => r.id !== role.id)
    setDB(latestDB, { roles: [role.id] })
    logAudit(user, 'ROLE_DELETED', role.name, `Deleted unused role (${role.key})`, 'Security')
    const refreshed = getDB()
    setSelectedId(refreshed.roles[0]?.id || '')
    pushToast('Role deleted.', 'success')
  }

  const roleHistory = (dbState.auditLogs || []).filter((l) => l.action.startsWith('ROLE_'))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Roles and permissions"
        subtitle="Choose what each officer can see and change."
        actions={
          <button onClick={() => setCreating(true)} className="btn-primary btn-sm">
            <Plus size={15} /> Create Role
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'matrix', label: `Roles & Permissions (${roles.length})` },
          { id: 'changes', label: `Role changes (${roleHistory.length})` },
        ]}
      />

      {tab === 'matrix' && (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-2">
            {roles.map((r) => {
              const count = assignedCount(r.key)
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    activeRole?.id === r.id ? 'border-brand-600 bg-brand-50' : 'border-ink-200 bg-white hover:bg-ink-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-ink-900">{r.name}</p>
                    <Badge variant="neutral">{count} user{count === 1 ? '' : 's'}</Badge>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-xs text-ink-500">{r.description}</p>
                </button>
              )
            })}
          </div>

          <div className="card min-w-0 p-5 lg:col-span-3">
            {activeRole && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 pb-4">
                  <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                      <Shield size={18} className="text-brand-600" /> {activeRole.name}
                    </h2>
                    <p className="text-xs text-ink-500">{activeRole.description}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => setEditingRole({ ...activeRole })} className="btn-secondary btn-sm">
                      <Edit size={14} /> Edit Role
                    </button>
                    {!activeRole.system && (
                      <button onClick={() => deleteRole(activeRole)} className="btn-danger btn-sm">
                        <Trash2 size={14} /> Delete role
                      </button>
                    )}
                    <button onClick={savePermissions} className="btn-primary btn-sm">
                      <Save size={14} /> Save Permissions
                    </button>
                  </div>
                </div>

                <div className="records-table overflow-x-auto">
                  <table className="table-base">
                    <thead>
                      <tr>
                        <th>Module</th>
                        {ACTIONS.map((a) => <th key={a} className="text-center">{a}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {ALL_MODULES.map((mod) => (
                        <tr key={mod}>
                          <td className="font-medium capitalize text-ink-900">{mod.replace(/([A-Z])/g, ' $1')}</td>
                          {ACTIONS.map((act) => {
                            const checked = Boolean(activeRole.permissions?.[mod]?.includes(act))
                            return (
                              <td key={act} data-field={act} className="text-center">
                                <input
                                  type="checkbox"
                                  aria-label={mod + ' ' + act}
                                  checked={checked}
                                  disabled={['superadmin', 'admin'].includes(activeRole.key)}
                                  onChange={() => togglePerm(mod, act)}
                                  className="rounded border-ink-300 text-brand-600 focus:ring-brand-500"
                                />
                              </td>
                            )
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'changes' && (
        <DataTable
          columns={[
            { key: 'timestamp', label: 'Timestamp', sortable: true, render: (l) => <span className="font-mono text-xs">{l.timestamp}</span> },
            { key: 'actor', label: 'Changed By', sortable: true },
            { key: 'action', label: 'Change Type', render: (l) => <Badge variant="brand">{l.action}</Badge> },
            { key: 'target', label: 'Role / Account' },
            { key: 'details', label: 'Details', render: (l) => <span className="text-xs text-ink-600">{l.details}</span> },
          ]}
          data={roleHistory}
          emptyMessage="No role changes recorded yet."
        />
      )}

      <Modal open={creating} onClose={() => setCreating(false)} title="Add role" size="sm">
        <form onSubmit={createRole} className="space-y-4">
          <div>
            <label className="label">Role Display Name</label>
            <input value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} className="input" placeholder="e.g. Welfare Officer" required />
          </div>
          <div>
            <label className="label">Role Key (Slug)</label>
            <input value={newRole.key} onChange={(e) => setNewRole({ ...newRole, key: e.target.value })} className="input" placeholder="e.g. welfare-officer" />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea rows={2} value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} className="input" required />
          </div>
          <button type="submit" className="btn-primary w-full">Create Role</button>
        </form>
      </Modal>

      <Modal open={Boolean(editingRole)} onClose={() => setEditingRole(null)} title="Edit role" size="sm">
        {editingRole && (
          <form onSubmit={saveRoleMeta} className="space-y-4">
            <div>
              <label className="label">Role Display Name</label>
              <input value={editingRole.name} onChange={(e) => setEditingRole({ ...editingRole, name: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="label">Description</label>
              <textarea rows={3} value={editingRole.description} onChange={(e) => setEditingRole({ ...editingRole, description: e.target.value })} className="input" required />
            </div>
            <button type="submit" className="btn-primary w-full">Save Role</button>
          </form>
        )}
      </Modal>
    </div>
  )
}
