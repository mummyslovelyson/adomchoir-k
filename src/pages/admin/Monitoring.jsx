import { useMemo, useState } from 'react'
import { Download, LogIn, AlertTriangle, UserCog, Activity } from 'lucide-react'
import { useDatabaseStore } from '../../lib/db'
import { useNotificationStore, getRoleLabel } from '../../lib/authStore'
import { exportToCSV } from '../../lib/utils'
import { activityText } from '../../lib/activityText'
import { PageHeader, Tabs, DataTable, SearchInput, SelectFilter, StatCard } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

const RESULT_OPTIONS = [
  { value: '', label: 'All results' },
  { value: 'Success', label: 'Successful' },
  { value: 'Failed', label: 'Failed' },
]

export default function AdminMonitoring() {
  const db = useDatabaseStore((s) => s.db)
  const users = useDatabaseStore((s) => s.users)
  const pushToast = useNotificationStore((s) => s.push)

  const [tab, setTab] = useState('logins')
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('')
  const [resultFilter, setResultFilter] = useState('')
  const [category, setCategory] = useState('')

  const loginLogs = useMemo(() => db.loginActivity || [], [db.loginActivity])
  const auditLogs = useMemo(() => db.auditLogs || [], [db.auditLogs])
  const accounts = users || []

  const roles = useMemo(() => [...new Set(loginLogs.map((l) => l.role).filter(Boolean))], [loginLogs])
  const categories = useMemo(() => [...new Set(auditLogs.map((l) => l.category).filter(Boolean))], [auditLogs])

  const failedLogins = loginLogs.filter((l) => l.status !== 'Success')
  const suspendedAccounts = accounts.filter((u) => String(u.status || '').toLowerCase() !== 'active')

  const filteredLogins = useMemo(
    () =>
      loginLogs.filter((l) => {
        if (roleFilter && l.role !== roleFilter) return false
        if (resultFilter && l.status !== resultFilter) return false
        if (search) {
          const q = search.toLowerCase()
          const hay = `${l.name || ''} ${l.email || ''} ${l.device || ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      }),
    [loginLogs, roleFilter, resultFilter, search],
  )

  const filteredAudit = useMemo(
    () =>
      auditLogs.filter((l) => {
        if (category && l.category !== category) return false
        if (search) {
          const q = search.toLowerCase()
          const hay = `${l.action || ''} ${l.actor || ''} ${l.target || ''}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      }),
    [auditLogs, category, search],
  )

  const handleExport = () => {
    if (tab === 'logins') {
      exportToCSV('adom-sign-ins.csv', filteredLogins, [
        { key: 'timestamp', label: 'Time' },
        { key: 'name', label: 'User' },
        { key: 'email', label: 'Email' },
        { key: 'role', label: 'Role' },
        { key: 'device', label: 'Device' },
        { key: 'status', label: 'Result' },
        { key: 'ip', label: 'IP' },
      ])
    } else {
      exportToCSV('adom-activity.csv', filteredAudit, [
        { key: 'timestamp', label: 'Time' },
        { key: 'actor', label: 'Who' },
        { key: 'actorRole', label: 'Role' },
        { key: 'action', label: 'Action' },
        { key: 'target', label: 'Record' },
        { key: 'category', label: 'Category' },
        { key: 'ip', label: 'IP' },
      ])
    }
    pushToast('Monitoring data downloaded.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="System monitoring & security"
        subtitle="Every sign-in and record change across the Choir, in one place."
        actions={
          <button onClick={handleExport} className="btn-secondary btn-sm"><Download size={15} /> Download CSV</button>
        }
      />

      <div className="admin-metrics grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={LogIn} label="Sign-ins tracked" value={loginLogs.length} sub={`${loginLogs.length - failedLogins.length} successful`} />
        <StatCard icon={AlertTriangle} label="Failed sign-ins" value={failedLogins.length} sub="Needs review" />
        <StatCard icon={UserCog} label="Suspended accounts" value={suspendedAccounts.length} sub={`${accounts.length} accounts in total`} />
        <StatCard icon={Activity} label="Recorded actions" value={auditLogs.length} sub="Audit entries" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'logins', label: `Sign-ins (${loginLogs.length})` },
          { id: 'audit', label: `Activity (${auditLogs.length})` },
        ]}
      />

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder={tab === 'logins' ? 'Search by name, email or device…' : 'Search by action, person or record…'}
            />
          </div>
          {tab === 'logins' ? (
            <SelectFilter
              value={roleFilter}
              onChange={setRoleFilter}
              options={roles.map((r) => ({ value: r, label: getRoleLabel(r) }))}
              placeholder="All roles"
            />
          ) : (
            <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All categories" />
          )}
        </div>

        {tab === 'logins' ? (
          <>
            <div className="flex flex-wrap gap-2">
              {RESULT_OPTIONS.map((opt) => (
                <button
                  key={opt.value || 'all'}
                  onClick={() => setResultFilter(opt.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${resultFilter === opt.value
                    ? 'bg-brand-600 text-white'
                    : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <DataTable
              columns={[
                { key: 'timestamp', label: 'Time', sortable: true, render: (l) => <span className="font-mono text-xs">{l.timestamp}</span> },
                { key: 'name', label: 'User', sortable: true, render: (l) => <div><p className="font-semibold text-ink-900">{l.name || '—'}</p><p className="text-xs text-ink-400">{l.email}</p></div> },
                { key: 'role', label: 'Role', render: (l) => <Badge variant="brand">{getRoleLabel(l.role)}</Badge> },
                { key: 'device', label: 'Browser or device' },
                { key: 'status', label: 'Result', render: (l) => <Badge status={l.status === 'Success' ? 'Active' : 'Suspended'}>{l.status}</Badge> },
                { key: 'ip', label: 'IP', render: (l) => <span className="font-mono text-xs text-ink-400">{l.ip}</span> },
              ]}
              data={filteredLogins}
              emptyMessage="No sign-ins match your filters."
            />
          </>
        ) : (
          <DataTable
            columns={[
              { key: 'timestamp', label: 'Date and time', sortable: true, render: (l) => <span className="font-mono text-xs">{l.timestamp}</span> },
              { key: 'actor', label: 'Who', sortable: true, render: (l) => <div><p className="font-semibold text-ink-900">{l.actor}</p><p className="text-xs text-ink-400">{l.actorRole}</p></div> },
              { key: 'action', label: 'Action', render: (l) => <Badge variant="brand">{l.action}</Badge> },
              { key: 'target', label: 'Record' },
              { key: 'details', label: 'Metadata', render: (l) => <span className="text-xs text-ink-500">{activityText(l.details)}</span> },
              { key: 'ip', label: 'IP', render: (l) => <span className="font-mono text-xs text-ink-400">{l.ip}</span> },
            ]}
            data={filteredAudit}
            emptyMessage="No activity matches your filters."
          />
        )}
      </div>
    </div>
  )
}
