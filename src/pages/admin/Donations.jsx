import { useState } from 'react'
import { HeartHandshake, Plus, Printer, Download } from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { formatDate, formatMoney, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, StatCard, DataTable, Pagination } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'

export default function AdminDonations() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [openAdd, setOpenAdd] = useState(false)
  const [form, setForm] = useState({ donor: '', email: '', amount: 500, campaign: 'General Support', method: 'Bank Transfer', anonymous: false })
  const [page, setPage] = useState(1)

  const donations = dbState.donations || []
  const total = donations.filter(d => d.status === 'Verified').reduce((s, d) => s + Number(d.amount || 0), 0)

  const pageSize = 8
  const totalPages = Math.max(1, Math.ceil(donations.length / pageSize))
  const start = (page - 1) * pageSize
  const end = start + pageSize
  const paginatedDonations = donations.slice(start, end)

  const recordDonation = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const entry = {
      id: uid('don'),
      ref: `DON-${uid().slice(0, 10)}`,
      donor: form.anonymous ? 'Anonymous' : form.donor,
      email: form.email || 'donor@adomchoir.org',
      amount: Number(form.amount),
      campaign: form.campaign,
      method: form.method,
      anonymous: form.anonymous,
      date: new Date().toISOString().slice(0, 10),
    }
    latestDB.donations = [entry, ...(latestDB.donations || [])]
    setDB(latestDB)
    logAudit(user, 'DONATION_RECORDED', `${entry.donor} (${entry.campaign})`, formatMoney(entry.amount), 'Finance')
    setOpenAdd(false)
    pushToast('Donation recorded.', 'success')
  }

  const printReceipt = (d) => {
    openPrintableReport(
      `Donation Receipt ${d.ref || d.id}`,
      `<p><strong>Donor:</strong> ${d.donor}</p>
       <p><strong>Campaign:</strong> ${d.campaign}</p>
       <p><strong>Amount:</strong> ${formatMoney(d.amount)}</p>
       <p><strong>Method:</strong> ${d.method}</p>
       <p><strong>Date:</strong> ${formatDate(d.date)}</p>`,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Donations"
        subtitle="Record gifts and issue receipts to donors."
        actions={
          <>
            <button onClick={() => exportToCSV('adom-donations.csv', donations)} className="btn-secondary btn-sm"><Download size={15} /> CSV</button>
            <button onClick={() => setOpenAdd(true)} className="btn-primary btn-sm"><Plus size={15} /> Record Donation</button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={HeartHandshake} label="Total Donations" value={formatMoney(total)} tone="green" />
        <StatCard icon={HeartHandshake} label="Gifts Received" value={donations.length} tone="brand" />
        <StatCard icon={HeartHandshake} label="Average Gift" value={formatMoney(donations.length ? total / donations.length : 0)} tone="gold" />
      </div>

      <DataTable
        columns={[
          { key: 'donor', label: 'Donor', sortable: true },
          { key: 'campaign', label: 'Campaign', sortable: true },
          { key: 'status', label: 'Payment', render: d => d.status || 'Pending' },
          { key: 'amount', label: 'Amount', sortable: true, render: (d) => <span className="font-semibold text-accent-700">{formatMoney(d.amount)}</span> },
          { key: 'method', label: 'Method' },
          { key: 'date', label: 'Date', sortable: true, render: (d) => formatDate(d.date) },
        ]}
        data={paginatedDonations}
        actions={(d) => (
          <button onClick={() => printReceipt(d)} className="btn-ghost btn-sm text-brand-700"><Printer size={14} /> Receipt</button>
        )}
      />
      <Pagination
        page={page}
        totalPages={totalPages}
        onPage={(p) => setPage(p)}
      />

      <Modal open={openAdd} onClose={() => setOpenAdd(false)} title="Record a gift received in person" size="sm">
        <form onSubmit={recordDonation} className="space-y-4">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.anonymous} onChange={(e) => setForm({ ...form, anonymous: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
            Anonymous donor
          </label>
          {!form.anonymous && (
            <div>
              <label className="label">Donor Name</label>
              <input value={form.donor} onChange={(e) => setForm({ ...form, donor: e.target.value })} className="input" required />
            </div>
          )}
          <div>
            <label className="label">Campaign</label>
            <select value={form.campaign} onChange={(e) => setForm({ ...form, campaign: e.target.value })} className="input">
              <option value="General Support">General Support</option>
              <option value="Youth Scholarship">Youth Scholarship</option>
              <option value="Christmas Concert Fund">Christmas Concert Fund</option>
            </select>
          </div>
          <div>
            <label className="label">Amount (GH&#8373;)</label>
            <input type="number" min={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="input" required />
          </div>
          <div>
            <label className="label">Payment Method</label>
            <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="input">
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Mobile Money">Mobile Money</option>
              <option value="Cash">Cash</option>
            </select>
          </div>
          <button type="submit" className="btn-primary w-full">Save Donation</button>
        </form>
      </Modal>
    </div>
  )
}
