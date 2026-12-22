import { useState, useMemo, useCallback } from 'react'
import { BarChart3, Download, Printer } from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { logAudit, useDatabaseStore } from '../../lib/db'
import { formatMoney, formatDate, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, StatCard, Tabs, DataTable } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function AdminReports() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const db = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('financial')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const inRange = useCallback((dateStr) => {
    if (!dateStr) return true
    if (fromDate && dateStr < fromDate) return false
    if (toDate && dateStr > toDate) return false
    return true
  }, [fromDate, toDate])

  const payments = useMemo(() => (db.payments || []).filter((p) => inRange(p.date)), [db.payments, inRange])
  const donations = useMemo(() => (db.donations || []).filter((d) => inRange(d.date)), [db.donations, inRange])
  const ticketOrders = useMemo(() => (db.ticketOrders || []).filter((t) => inRange(t.date)), [db.ticketOrders, inRange])
  const orders = useMemo(() => (db.orders || []).filter((o) => inRange(o.date)), [db.orders, inRange])
  const expenses = useMemo(() => (db.expenses || []).filter((e) => inRange(e.date)), [db.expenses, inRange])
  const bookings = useMemo(() => (db.bookings || []).filter((b) => inRange(b.date)), [db.bookings, inRange])
  const attendance = useMemo(() => (db.attendance || []).filter((a) => inRange(a.date)), [db.attendance, inRange])

  const duesTotal = payments.filter((p) => p.status === 'Verified').reduce((s, p) => s + Number(p.amount || 0), 0)
  const donationsTotal = donations.reduce((s, d) => s + Number(d.amount || 0), 0)
  const ticketTotal = ticketOrders.reduce((s, t) => s + Number(t.total || 0), 0)
  const merchTotal = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + Number(o.total || 0), 0)
  const bookingTotal = bookings.filter((b) => b.paymentStatus === 'Paid').reduce((s, b) => s + Number(b.quotationAmount || 0), 0)
  const expensesTotal = expenses.filter((e) => e.status === 'Approved').reduce((s, e) => s + Number(e.amount || 0), 0)
  const totalIncome = duesTotal + donationsTotal + ticketTotal + merchTotal + bookingTotal

  const chartData = [
    { label: 'Dues', value: duesTotal },
    { label: 'Tickets', value: ticketTotal },
    { label: 'Merch', value: merchTotal },
    { label: 'Donations', value: donationsTotal },
    { label: 'Bookings', value: bookingTotal },
    { label: 'Expenses', value: expensesTotal },
  ]

  const exportCurrentCSV = () => {
    const map = {
      financial: { file: 'adom-financial-report.csv', rows: payments },
      membership: { file: 'adom-membership-report.csv', rows: db.members || [] },
      attendance: { file: 'adom-attendance-report.csv', rows: attendance },
      events: { file: 'adom-ticket-orders-report.csv', rows: ticketOrders },
      bookings: { file: 'adom-bookings-report.csv', rows: bookings },
      merchandise: { file: 'adom-merch-orders-report.csv', rows: orders },
    }
    const target = map[tab]
    exportToCSV(target.file, target.rows)
    logAudit(user, 'REPORT_EXPORTED', target.file, `${target.rows.length} rows exported`, 'Data Export')
    pushToast(`Exported ${target.file}.`, 'success')
  }

  const printExecutiveSummary = () => {
    openPrintableReport(
      'Choir report',
      `<p><strong>Date Filter:</strong> ${fromDate || 'Start'} to ${toDate || 'Present'}</p>
       <p><strong>Active Members:</strong> ${(db.members || []).filter((m) => m.status === 'Active').length} / ${(db.members || []).length}</p>
       <p><strong>Pending Applications:</strong> ${(db.applications || []).filter((a) => a.status === 'Pending Review').length}</p>
       <p><strong>Total Verified Income:</strong> ${formatMoney(totalIncome)}</p>
       <p><strong>Approved Expenses:</strong> ${formatMoney(expensesTotal)}</p>
       <p><strong>Net Balance:</strong> ${formatMoney(totalIncome - expensesTotal)}</p>
       <p><strong>Confirmed Bookings:</strong> ${bookings.filter((b) => b.status === 'Confirmed').length}</p>`,
    )
    logAudit(user, 'EXECUTIVE_REPORT_PRINTED', 'All sections', '', 'Data Export')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Choose a date range to review membership, attendance and choir finances."
        actions={
          <>
            <button onClick={exportCurrentCSV} className="btn-secondary btn-sm"><Download size={15} /> Export CSV</button>
            <button onClick={printExecutiveSummary} className="btn-primary btn-sm"><Printer size={15} /> Print or save as PDF</button>
          </>
        }
      />

      <div className="card flex flex-wrap items-end gap-3 p-4">
        <div>
          <label className="label text-xs">From Date</label>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input py-1.5 text-xs" />
        </div>
        <div>
          <label className="label text-xs">To Date</label>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input py-1.5 text-xs" />
        </div>
        {(fromDate || toDate) && (
          <button onClick={() => { setFromDate(''); setToDate('') }} className="btn-ghost btn-sm">Clear Dates</button>
        )}
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'financial', label: 'Financial' },
          { id: 'membership', label: 'Membership' },
          { id: 'attendance', label: 'Attendance' },
          { id: 'events', label: 'Events & Tickets' },
          { id: 'bookings', label: 'Bookings' },
          { id: 'merchandise', label: 'Merchandise' },
        ]}
      />

      <div className="admin-metrics grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={BarChart3} label="Income for this period" value={formatMoney(totalIncome)} tone="green" />
        <StatCard icon={BarChart3} label="Expenses for this period" value={formatMoney(expensesTotal)} tone="red" />
        <StatCard icon={BarChart3} label="Active Members" value={(db.members || []).filter((m) => m.status === 'Active').length} tone="brand" />
        <StatCard icon={BarChart3} label="Ticket Orders" value={ticketOrders.length} tone="sky" />
      </div>

      {tab === 'financial' && (
        <div className="card min-w-0 p-6">
          <h3 className="mb-4 font-bold text-ink-900">Income and expenses (GH&#8373;)</h3>
          <div className="min-w-0 overflow-clip h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ededed" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip formatter={(v) => formatMoney(v)} />
                <Bar dataKey="value" fill="#c8161d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === 'membership' && (
        <DataTable
          columns={[
            { key: 'memberNo', label: 'ID' },
            { key: 'name', label: 'Name' },
            { key: 'voice', label: 'Voice' },
            { key: 'joined', label: 'Joined', render: (m) => formatDate(m.joined) },
            { key: 'status', label: 'Status', render: (m) => <Badge status={m.status} /> },
          ]}
          data={db.members || []}
        />
      )}

      {tab === 'attendance' && (
        <DataTable
          columns={[
            { key: 'rehearsal', label: 'Session' },
            { key: 'member', label: 'Member' },
            { key: 'voice', label: 'Voice' },
            { key: 'date', label: 'Date', render: (a) => formatDate(a.date) },
            { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
          ]}
          data={attendance}
        />
      )}

      {tab === 'events' && (
        <DataTable
          columns={[
            { key: 'ref', label: 'Order Ref' },
            { key: 'event', label: 'Event' },
            { key: 'buyer', label: 'Buyer' },
            { key: 'qty', label: 'Qty' },
            { key: 'total', label: 'Total', render: (t) => formatMoney(t.total) },
          ]}
          data={ticketOrders}
        />
      )}

      {tab === 'bookings' && (
        <DataTable
          columns={[
            { key: 'ref', label: 'Ref' },
            { key: 'org', label: 'Organization' },
            { key: 'type', label: 'Type' },
            { key: 'date', label: 'Date', render: (b) => formatDate(b.date) },
            { key: 'status', label: 'Status', render: (b) => <Badge status={b.status} /> },
          ]}
          data={bookings}
        />
      )}

      {tab === 'merchandise' && (
        <DataTable
          columns={[
            { key: 'ref', label: 'Order Ref' },
            { key: 'customer', label: 'Customer' },
            { key: 'items', label: 'Items' },
            { key: 'total', label: 'Total', render: (o) => formatMoney(o.total) },
            { key: 'status', label: 'Status', render: (o) => <Badge status={o.status} /> },
          ]}
          data={orders}
        />
      )}
    </div>
  )
}
