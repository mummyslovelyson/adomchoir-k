import { activityText } from '../../lib/activityText'
import { useState, useMemo } from 'react'
import { Download } from 'lucide-react'
import { useDatabaseStore } from '../../lib/db'
import { exportToCSV } from '../../lib/utils'
import { useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs, DataTable, SearchInput, SelectFilter } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function AdminAuditLogs() {
  const pushToast = useNotificationStore((s) => s.push)
  const db = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('audit')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const auditLogs = useMemo(() => db.auditLogs || [], [db.auditLogs])
  const loginLogs = db.loginActivity || []
  const categories = [...new Set(auditLogs.map((l) => l.category).filter(Boolean))]

  const filteredAudit = useMemo(
    () =>
      auditLogs.filter((l) => {
        if (category && l.category !== category) return false
        if (search) {
          const q = search.toLowerCase()
          if (!l.action.toLowerCase().includes(q) && !l.actor.toLowerCase().includes(q) && !l.target.toLowerCase().includes(q)) return false
        }
        return true
      }),
    [auditLogs, category, search],
  )

  const handleExport = () => {
    exportToCSV('adom-audit-logs.csv', filteredAudit)
    pushToast('Activity log downloaded.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Activity log"
        subtitle="See who signed in, approved a payment or changed a record."
        actions={
          <button onClick={handleExport} className="btn-secondary btn-sm"><Download size={15} /> Download CSV</button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'audit', label: `Changes (${auditLogs.length})` },
          { id: 'logins', label: `Sign-ins (${loginLogs.length})` },
        ]}
      />

      {tab === 'audit' && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search by name, action or record…" />
            </div>
            <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
          </div>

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
          />
        </div>
      )}

      {tab === 'logins' && (
        <DataTable
          columns={[
            { key: 'timestamp', label: 'Time', sortable: true, render: (l) => <span className="font-mono text-xs">{l.timestamp}</span> },
            { key: 'name', label: 'User' },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Role' },
            { key: 'device', label: 'Browser or device' },
            { key: 'status', label: 'Result', render: (l) => <Badge status={l.status === 'Success' ? 'Active' : 'Suspended'}>{l.status}</Badge> },
          ]}
          data={loginLogs}
        />
      )}
    </div>
  )
}
