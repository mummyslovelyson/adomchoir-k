import { useState } from 'react'
import { BookOpen, AlertTriangle, CheckCircle2, XCircle, Send } from 'lucide-react'
import { getDB, setDB, logAudit } from '../../lib/db'
import { formatDate, formatMoney } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable, SelectFilter } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const BOOKING_STATUSES = ['Pending', 'Under Review', 'Awaiting Information', 'Quotation Sent', 'Accepted', 'Payment Pending', 'Confirmed', 'Completed', 'Rejected', 'Cancelled']

export default function AdminBookings() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState(null)

  const canApprove = hasPermission(user?.role, 'bookings', 'approve') || hasPermission(user?.role, 'bookings', 'edit')
  const bookings = (dbState.bookings || []).filter((b) => !statusFilter || b.status === statusFilter)

  const hasConflict = (booking) => {
    if (!booking) return false
    const sameDateBooking = (dbState.bookings || []).some((b) => b.id !== booking.id && b.date === booking.date && b.status === 'Confirmed')
    const sameDateEvent = (dbState.events || []).some((e) => e.date === booking.date && e.status === 'Published')
    return sameDateBooking || sameDateEvent
  }

  const updateBooking = (nextStatus) => {
    if (!selected) return
    if (nextStatus === 'Confirmed' && hasConflict(selected) && !['admin', 'president'].includes(user?.role)) {
      pushToast('Date conflict detected! Only President or System Admin can override.', 'error')
      return
    }
    const latestDB = getDB()
    latestDB.bookings = (latestDB.bookings || []).map((b) =>
      b.id === selected.id
        ? {
            ...b,
            status: nextStatus,
            quotationAmount: Number(selected.quotationAmount || 0),
            paymentStatus: selected.paymentStatus || 'Unpaid',
            notes: selected.notes || '',
          }
        : b,
    )
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, `BOOKING_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`, `${selected.ref || selected.id} (${selected.org})`, `Quotation: ${formatMoney(selected.quotationAmount || 0)}`, 'Bookings')
    setSelected(null)
    pushToast(`Booking updated to ${nextStatus}.`, 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Choir Bookings &amp; Engagements" subtitle="Check choir availability, issue quotations and confirm external engagements" />

      <div className="max-w-xs">
        <SelectFilter value={statusFilter} onChange={setStatusFilter} options={BOOKING_STATUSES} placeholder="All Booking Statuses" />
      </div>

      <DataTable
        columns={[
          { key: 'ref', label: 'Ref', sortable: true, render: (b) => <span className="font-mono text-xs">{b.ref || b.id}</span> },
          { key: 'org', label: 'Client / Organization', sortable: true, render: (b) => <div><p className="font-semibold text-ink-900">{b.org}</p><p className="text-xs text-ink-400">{b.requester} &middot; {b.phone}</p></div> },
          { key: 'type', label: 'Type' },
          { key: 'date', label: 'Date', sortable: true, render: (b) => formatDate(b.date) },
          { key: 'quotationAmount', label: 'Quotation', render: (b) => (b.quotationAmount ? formatMoney(b.quotationAmount) : 'Not quoted') },
          { key: 'status', label: 'Status', render: (b) => <Badge status={b.status} /> },
        ]}
        data={bookings}
        actions={(b) => (
          <button onClick={() => setSelected({ ...b })} className="btn-secondary btn-sm">
            <BookOpen size={14} /> Manage
          </button>
        )}
      />

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `Booking: ${selected.org}` : ''} size="lg">
        {selected && (
          <div className="space-y-4">
            {hasConflict(selected) && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle size={16} className="shrink-0 text-amber-600" />
                Calendar Conflict: Another confirmed booking or published event falls on {formatDate(selected.date)}.
              </div>
            )}

            <div className="grid gap-3 rounded-xl bg-ink-50 p-4 text-xs sm:grid-cols-2">
              <p><strong>Requester:</strong> {selected.requester}</p>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Phone:</strong> {selected.phone}</p>
              <p><strong>Event Type:</strong> {selected.type}</p>
              <p><strong>Date &amp; Time:</strong> {formatDate(selected.date)} {selected.time || ''}</p>
              <p><strong>Expected Audience:</strong> {selected.audience}</p>
              <p className="sm:col-span-2"><strong>Venue:</strong> {selected.venue}</p>
              <p className="sm:col-span-2"><strong>Engagement Scope:</strong> {selected.engagementNature || 'Not recorded'}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Quotation Fee (GH&#8373;)</label>
                <input type="number" min={0} value={selected.quotationAmount || 0} onChange={(e) => setSelected({ ...selected, quotationAmount: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Payment Status</label>
                <select value={selected.paymentStatus || 'Unpaid'} onChange={(e) => setSelected({ ...selected, paymentStatus: e.target.value })} className="input">
                  <option value="Unpaid">Unpaid</option>
                  <option value="Deposit Paid">Deposit Paid</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            </div>

            <div>
              <label className="label">Internal / Client Notes</label>
              <textarea rows={2} value={selected.notes || ''} onChange={(e) => setSelected({ ...selected, notes: e.target.value })} className="input" />
            </div>

            {canApprove && (
              <div className="flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                <button onClick={() => updateBooking('Quotation Sent')} className="btn-secondary btn-sm"><Send size={14} /> Send Quotation</button>
                <button onClick={() => updateBooking('Rejected')} className="btn-danger btn-sm"><XCircle size={14} /> Reject</button>
                <button onClick={() => updateBooking('Completed')} className="btn-secondary btn-sm">Mark Completed</button>
                <button onClick={() => updateBooking('Confirmed')} className="btn-primary btn-sm ml-auto"><CheckCircle2 size={14} /> Confirm Booking</button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
