import { useState } from 'react'
import { Receipt, Plus, CheckCircle2, XCircle, Download } from 'lucide-react'
import { getDB, setDB, uid, logAudit } from '../../lib/db'
import { formatDate, formatMoney, exportToCSV } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, StatCard, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const EXPENSE_CATS = ['Transport', 'Uniforms', 'Music Materials', 'Event Logistics', 'Venue', 'Refreshments', 'Welfare', 'Administration', 'Other']

export default function AdminExpenses() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [creating, setCreating] = useState(null)

  const canCreate = hasPermission(user?.role, 'expenses', 'create')
  const canApprove = hasPermission(user?.role, 'expenses', 'approve')
  const threshold = Number(dbState.settings?.highValueExpenseThreshold || 1000)

  const expenses = dbState.expenses || []
  const approvedTotal = expenses.filter((e) => e.status === 'Approved').reduce((s, e) => s + Number(e.amount || 0), 0)
  const pendingTotal = expenses.filter((e) => e.status === 'Pending').reduce((s, e) => s + Number(e.amount || 0), 0)

  const submitExpense = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const record = {
      ...creating,
      id: uid('exp'),
      amount: Number(creating.amount),
      date: creating.date || new Date().toISOString().slice(0, 10),
      status: 'Pending',
      approvedBy: '',
      receiptRef: `EXP-DOC-${Math.floor(100 + Math.random() * 900)}`,
    }
    latestDB.expenses = [record, ...(latestDB.expenses || [])]
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, 'EXPENSE_SUBMITTED', record.title, `${formatMoney(record.amount)} (${record.category})`, 'Finance')
    setCreating(null)
    pushToast('Expense submitted for approval.', 'success')
  }

  const decideExpense = (exp, nextStatus) => {
    const isHighValue = Number(exp.amount) >= threshold
    if (nextStatus === 'Approved' && isHighValue && !['admin', 'president'].includes(user?.role)) {
      pushToast(`Expenses >= ${formatMoney(threshold)} require President or System Admin authorization.`, 'error')
      return
    }
    const latestDB = getDB()
    latestDB.expenses = (latestDB.expenses || []).map((item) =>
      item.id === exp.id ? { ...item, status: nextStatus, approvedBy: user?.name || 'Approver' } : item,
    )
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, `EXPENSE_${nextStatus.toUpperCase()}`, exp.title, `${formatMoney(exp.amount)}`, 'Finance')
    pushToast(`Expense "${exp.title}" ${nextStatus.toLowerCase()}.`, 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Expense Management &amp; Approvals"
        subtitle={`High-value threshold: ${formatMoney(threshold)} requires executive approval`}
        actions={
          <>
            <button onClick={() => exportToCSV('adom-expenses.csv', expenses)} className="btn-secondary btn-sm"><Download size={15} /> CSV</button>
            {canCreate && (
              <button
                onClick={() => setCreating({ title: '', category: 'Venue', amount: '', date: new Date().toISOString().slice(0, 10), method: 'Mobile Money', description: '' })}
                className="btn-primary btn-sm"
              >
                <Plus size={15} /> Record Expense
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Receipt} label="Approved Expenses" value={formatMoney(approvedTotal)} tone="red" />
        <StatCard icon={Receipt} label="Pending Approval" value={formatMoney(pendingTotal)} tone="amber" />
        <StatCard icon={Receipt} label="Total Entries" value={expenses.length} tone="brand" />
      </div>

      <DataTable
        columns={[
          { key: 'title', label: 'Expense', sortable: true, render: (e) => <div><p className="font-semibold text-ink-900">{e.title}</p><p className="text-xs text-ink-400">{e.receiptRef} &middot; {e.description || e.category}</p></div> },
          { key: 'category', label: 'Category' },
          { key: 'amount', label: 'Amount', sortable: true, render: (e) => <span className="font-semibold">{formatMoney(e.amount)} {Number(e.amount) >= threshold && <span className="text-[10px] text-amber-700">(High)</span>}</span> },
          { key: 'method', label: 'Method' },
          { key: 'date', label: 'Date', sortable: true, render: (e) => formatDate(e.date) },
          { key: 'status', label: 'Status', render: (e) => <Badge status={e.status} /> },
        ]}
        data={expenses}
        actions={(e) =>
          e.status === 'Pending' && canApprove ? (
            <div className="inline-flex gap-1">
              <button onClick={() => decideExpense(e, 'Approved')} className="btn-ghost btn-sm text-emerald-700"><CheckCircle2 size={14} /> Approve</button>
              <button onClick={() => decideExpense(e, 'Rejected')} className="btn-ghost btn-sm text-red-600"><XCircle size={14} /> Reject</button>
            </div>
          ) : null
        }
      />

      <Modal open={Boolean(creating)} onClose={() => setCreating(null)} title="Submit New Expense" size="md">
        {creating && (
          <form onSubmit={submitExpense} className="space-y-4">
            <div>
              <label className="label">Expense Title</label>
              <input value={creating.title} onChange={(e) => setCreating({ ...creating, title: e.target.value })} className="input" required />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Category</label>
                <select value={creating.category} onChange={(e) => setCreating({ ...creating, category: e.target.value })} className="input">
                  {EXPENSE_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Amount (GH&#8373;)</label>
                <input type="number" min={1} value={creating.amount} onChange={(e) => setCreating({ ...creating, amount: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Date</label>
                <input type="date" value={creating.date} onChange={(e) => setCreating({ ...creating, date: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Payment Method</label>
                <select value={creating.method} onChange={(e) => setCreating({ ...creating, method: e.target.value })} className="input">
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Mobile Money">Mobile Money</option>
                  <option value="Cash">Cash</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Description / Justification</label>
              <textarea rows={2} value={creating.description} onChange={(e) => setCreating({ ...creating, description: e.target.value })} className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">Submit for Approval</button>
          </form>
        )}
      </Modal>
    </div>
  )
}
