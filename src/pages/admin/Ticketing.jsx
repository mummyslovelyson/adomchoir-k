import { useState } from 'react'
import { QrCode, Ticket, CheckCircle2, AlertTriangle, RotateCcw, Plus, Printer, Download } from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatMoney, formatDate, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs, DataTable, StatCard, SearchInput } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function AdminTicketing() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('checkin')
  const [scanCode, setScanCode] = useState('')
  const [scanResult, setScanResult] = useState(null)
  const [ticketFilter, setTicketFilter] = useState('')
  const [compOpen, setCompOpen] = useState(false)
  const [compForm, setCompForm] = useState({ eventId: dbState.events?.[0]?.id || '', holder: '', email: '', category: 'Complimentary' })

  const tickets = dbState.tickets || []
  const orders = dbState.ticketOrders || []
  const checkedInCount = tickets.filter((t) => t.status === 'Used').length
  const refundedCount = tickets.filter((t) => t.status === 'Refunded').length
  const unusedCount = tickets.filter((t) => t.status === 'Valid').length
  const totalRevenue = orders.filter((o) => o.status !== 'Refunded').reduce((s, o) => s + Number(o.total || 0), 0)

  const validateTicket = async (e) => {
    e.preventDefault()
    const raw = scanCode.trim().toUpperCase()
    if (!raw) return
    const code = raw.startsWith('ADOM-TKT:') ? raw.replace('ADOM-TKT:', '').split(':')[0] : raw

    try {
      const result = await paymentsApi.checkinTicket({ code, checkedInBy: user?.name || 'Gate Attendant' })
      const ticket = result?.ticket
      if (!result?.ok || !ticket) {
        setScanResult({
          ok: false,
          tone: result?.tone || 'danger',
          title: result?.title || 'Invalid Ticket',
          message: result?.message || `We couldn’t confirm ticket ${code}. Check the number and try again.`,
          ticket,
        })
        return
      }
      const latestDB = getDB()
      const idx = (latestDB.tickets || []).findIndex((t) => t.id === ticket.id || t.number.toUpperCase() === code)
      if (idx >= 0) latestDB.tickets[idx] = ticket
      else latestDB.tickets = [ticket, ...(latestDB.tickets || [])]
      setDB(latestDB)
      logAudit(user, 'TICKET_CHECKED_IN', ticket.number, `${ticket.holder} (${ticket.category}) | ${ticket.event}`, 'Ticketing')
      setScanResult({ ok: true, tone: 'success', title: 'Checked in', message: `${ticket.holder} admitted (${ticket.category}).`, ticket })
      setScanCode('')
      pushToast(`Ticket ${ticket.number} checked in!`, 'success')
    } catch (err) {
      setScanResult({
        ok: false,
        tone: 'danger',
        title: 'Couldn’t check this ticket',
        message: getApiError(err, 'Check your connection and try again before admitting this guest.'),
      })
    }
  }

  const refundTicket = async (ticket) => {
    try {
      // Send the ticket price back to the buyer through Paystack.
      await paymentsApi.refundTicket(ticket.id, `Refund for ticket ${ticket.number}`)
      const latestDB = getDB()
      latestDB.tickets = (latestDB.tickets || []).map((t) => (t.id === ticket.id ? { ...t, status: 'Refunded' } : t))
      const ev = (latestDB.events || []).find((e) => e.id === ticket.eventId || e.title === ticket.event)
      const tier = ev?.tickets?.find((tr) => tr.name === ticket.category)
      if (tier && (tier.sold || 0) > 0) tier.sold -= 1
      setDB(latestDB)
      logAudit(user, 'TICKET_REFUNDED', ticket.number, `Refunded via Paystack - holder: ${ticket.holder}`, 'Ticketing')
      pushToast(`Refund sent via Paystack. Ticket ${ticket.number} refunded.`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Could not refund this ticket through Paystack.'), 'error')
    }
  }

  const issueComplimentary = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const evt = (latestDB.events || []).find((x) => x.id === compForm.eventId)
    if (!evt) {
      pushToast('Add an event before issuing tickets.', 'error')
      return
    }
    const num = `ACH-CMP-${String(Date.now()).slice(-5)}`
    const ticket = {
      id: uid('tkt'),
      orderId: 'COMPLIMENTARY',
      orderRef: 'COMPLIMENTARY',
      eventId: evt.id,
      event: evt.title,
      holder: compForm.holder,
      email: compForm.email || 'guest@adomchoir.org',
      category: compForm.category || 'Complimentary',
      number: num,
      price: 0,
      status: 'Valid',
      checkedInAt: null,
      checkedInBy: null,
    }
    latestDB.tickets = [ticket, ...(latestDB.tickets || [])]
    setDB(latestDB)
    logAudit(user, 'COMPLIMENTARY_TICKET_ISSUED', num, `${compForm.holder} | ${evt.title}`, 'Ticketing')
    setCompOpen(false)
    setCompForm({ eventId: latestDB.events?.[0]?.id || '', holder: '', email: '', category: 'Complimentary' })
    pushToast(`Complimentary ticket ${num} issued!`, 'success')
  }

  const printEventReport = (ev) => {
    const evTickets = tickets.filter((t) => t.eventId === ev.id || t.event === ev.title)
    const evOrders = orders.filter((o) => o.eventId === ev.id || o.event === ev.title)
    const avail = (ev.tickets || []).reduce((s, t) => s + Number(t.qty || 0), 0)
    const sold = (ev.tickets || []).reduce((s, t) => s + Number(t.sold || 0), 0)
    const checked = evTickets.filter((t) => t.status === 'Used').length
    const unused = evTickets.filter((t) => t.status === 'Valid').length
    const refunded = evTickets.filter((t) => t.status === 'Refunded').length
    const rev = evOrders.reduce((s, o) => s + Number(o.total || 0), 0)
    openPrintableReport(
      `Performance report for ${ev.title}`,
      `<p><strong>Date:</strong> ${formatDate(ev.date)} &middot; <strong>Venue:</strong> ${ev.venue}</p>
       <table>
         <tr><th>Metric</th><th>Value</th></tr>
         <tr><td>Total Tickets Available</td><td>${avail}</td></tr>
         <tr><td>Tickets Sold</td><td>${sold}</td></tr>
         <tr><td>Tickets Remaining</td><td>${Math.max(0, avail - sold)}</td></tr>
         <tr><td>Online Registrations / Orders</td><td>${evOrders.length}</td></tr>
         <tr><td>Checked-In Attendees</td><td>${checked}</td></tr>
         <tr><td>Unused Valid Tickets</td><td>${unused}</td></tr>
         <tr><td>Refunded Tickets</td><td>${refunded}</td></tr>
         <tr><td><strong>Total Revenue</strong></td><td><strong>${formatMoney(rev)}</strong></td></tr>
       </table>`,
    )
  }

  const filteredTickets = tickets.filter(
    (t) => !ticketFilter || t.number.toLowerCase().includes(ticketFilter.toLowerCase()) || t.holder.toLowerCase().includes(ticketFilter.toLowerCase()),
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tickets and check-in"
        subtitle="Check tickets at the door and review sales and refunds."
        actions={
          <>
            <button onClick={() => exportToCSV('adom-tickets.csv', tickets)} className="btn-secondary btn-sm">
              <Download size={15} /> Export Tickets
            </button>
            <button onClick={() => setCompOpen(true)} className="btn-primary btn-sm">
              <Plus size={15} /> Issue Complimentary Ticket
            </button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard icon={Ticket} label="Issued Tickets" value={tickets.length} tone="brand" />
        <StatCard icon={CheckCircle2} label="Checked In" value={checkedInCount} tone="green" />
        <StatCard icon={Ticket} label="Unused Valid" value={unusedCount} tone="sky" />
        <StatCard icon={RotateCcw} label="Refunds" value={refundedCount} tone="amber" />
        <StatCard icon={Ticket} label="Revenue" value={formatMoney(totalRevenue)} tone="gold" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'checkin', label: 'Check in guests' },
          { id: 'tickets', label: `Tickets issued (${tickets.length})` },
          { id: 'orders', label: `Online orders (${orders.length})` },
          { id: 'analytics', label: 'Sales by event' },
        ]}
      />

      {tab === 'checkin' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card p-6">
            <div className="flex items-center gap-2">
              <QrCode size={20} className="text-brand-600" />
              <h2 className="text-lg font-bold">Check a ticket</h2>
            </div>
            <p className="mt-1 text-xs text-ink-500">
              Scan the QR code or enter the ticket number printed on the ticket.
            </p>
            <form onSubmit={validateTicket} className="mt-4 flex gap-2">
              <input
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                className="input flex-1 font-mono uppercase"
                placeholder="Ticket number"
              />
              <button type="submit" className="btn-primary">Check ticket and admit guest</button>
            </form>

            {scanResult && (
              <div className={`mt-5 rounded-xl border p-4 ${
                scanResult.tone === 'success'
                  ? 'border-accent-200 bg-accent-50 text-accent-900'
                  : scanResult.tone === 'warning'
                    ? 'border-accent-200 bg-accent-50 text-accent-900'
                    : 'border-brand-200 bg-brand-50 text-brand-900'
              }`}>
                <div className="flex items-center gap-2 font-bold">
                  {scanResult.ok ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
                  {scanResult.title}
                </div>
                <p className="mt-1 text-sm">{scanResult.message}</p>
                {scanResult.ticket && (
                  <p className="mt-2 text-xs opacity-80">
                    Event: {scanResult.ticket.event} &middot; Category: {scanResult.ticket.category} &middot; Ref: {scanResult.ticket.orderRef || scanResult.ticket.orderId}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="card p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-ink-900">Recent tickets</h3>
              {tickets.length > 6 && <button className="text-sm font-semibold text-brand-700" onClick={() => setTab('tickets')}>View all {tickets.length} tickets</button>}
            </div>
            <div className="space-y-2.5">
              {tickets.length === 0 ? (
                <p className="text-sm text-ink-400">No tickets issued yet.</p>
              ) : (
                tickets.slice(0, 6).map((t) => (
                  <div key={t.id} className="flex items-center justify-between rounded-xl bg-ink-50 px-4 py-2.5 text-sm">
                    <div>
                      <p className="font-mono text-xs font-bold text-ink-900">{t.number}</p>
                      <p className="text-xs text-ink-500">{t.holder} &middot; {t.category}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge status={t.status} />
                      {t.status === 'Valid' && (
                        <button onClick={() => setScanCode(t.number)} className="text-xs font-semibold text-brand-700 hover:underline">
                          Scan
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'tickets' && (
        <div className="space-y-4">
          <div className="w-full">
            <SearchInput value={ticketFilter} onChange={setTicketFilter} placeholder="Search ticket number or holder..." />
          </div>
          <DataTable
            columns={[
              { key: 'number', label: 'Ticket No.', sortable: true, render: (t) => <span className="font-mono text-xs font-semibold">{t.number}</span> },
              { key: 'event', label: 'Event', sortable: true },
              { key: 'holder', label: 'Holder', sortable: true },
              { key: 'category', label: 'Category' },
              { key: 'orderRef', label: 'Purchase Ref', render: (t) => <span className="font-mono text-xs">{t.orderRef || t.orderId}</span> },
              { key: 'status', label: 'Status', render: (t) => <Badge status={t.status} /> },
              { key: 'checkedInAt', label: 'Check-In', render: (t) => t.checkedInAt || 'Not checked in' },
            ]}
            data={filteredTickets}
            actions={(t) =>
              t.status === 'Valid' ? (
                <button onClick={() => refundTicket(t)} className="btn-ghost btn-sm text-brand-600"><RotateCcw size={13} /> Refund</button>
              ) : null
            }
          />
        </div>
      )}

      {tab === 'orders' && (
        <DataTable
          columns={[
            { key: 'ref', label: 'Order Ref', sortable: true, render: (o) => <span className="font-mono text-xs font-semibold">{o.ref}</span> },
            { key: 'buyer', label: 'Purchaser', sortable: true },
            { key: 'event', label: 'Event', sortable: true },
            { key: 'category', label: 'Tier' },
            { key: 'qty', label: 'Qty' },
            { key: 'total', label: 'Total', render: (o) => formatMoney(o.total) },
            { key: 'date', label: 'Date', render: (o) => formatDate(o.date) },
            { key: 'status', label: 'Status', render: (o) => <Badge status={o.status} /> },
          ]}
          data={orders}
        />
      )}

      {tab === 'analytics' && (
        <div className="space-y-4">
          {(dbState.events || []).length === 0 ? (
            <div className="card p-8 text-center text-sm text-ink-500">Add an event to start tracking ticket sales.</div>
          ) : (
            (dbState.events || []).map((ev) => {
              const evTickets = tickets.filter((t) => t.eventId === ev.id || t.event === ev.title)
              const evOrders = orders.filter((o) => o.eventId === ev.id || o.event === ev.title)
              const avail = (ev.tickets || []).reduce((s, t) => s + Number(t.qty || 0), 0)
              const sold = (ev.tickets || []).reduce((s, t) => s + Number(t.sold || 0), 0)
              const remaining = Math.max(0, avail - sold)
              const checked = evTickets.filter((t) => t.status === 'Used').length
              const unused = evTickets.filter((t) => t.status === 'Valid').length
              const refunded = evTickets.filter((t) => t.status === 'Refunded').length
              const rev = evOrders.reduce((s, o) => s + Number(o.total || 0), 0)
              return (
                <div key={ev.id} className="card space-y-4 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-ink-900">{ev.title}</h3>
                      <p className="text-xs text-ink-500">{formatDate(ev.date)} &middot; {ev.venue}</p>
                    </div>
                    <button onClick={() => printEventReport(ev)} className="btn-secondary btn-sm">
                      <Printer size={14} /> Performance Report
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4 lg:grid-cols-8">
                    <div className="rounded-lg bg-ink-50 p-2.5"><p className="text-ink-400">Available</p><p className="text-base font-bold">{avail}</p></div>
                    <div className="rounded-lg bg-ink-50 p-2.5"><p className="text-ink-400">Sold</p><p className="text-base font-bold">{sold}</p></div>
                    <div className="rounded-lg bg-ink-50 p-2.5"><p className="text-ink-400">Remaining</p><p className="text-base font-bold">{remaining}</p></div>
                    <div className="rounded-lg bg-ink-50 p-2.5"><p className="text-ink-400">Registrations</p><p className="text-base font-bold">{evOrders.length}</p></div>
                    <div className="rounded-lg bg-accent-50 p-2.5"><p className="text-accent-700">Checked In</p><p className="text-base font-bold text-accent-900">{checked}</p></div>
                    <div className="rounded-lg bg-ink-50 p-2.5"><p className="text-ink-700">Unused</p><p className="text-base font-bold text-ink-900">{unused}</p></div>
                    <div className="rounded-lg bg-accent-50 p-2.5"><p className="text-accent-700">Refunds</p><p className="text-base font-bold text-accent-900">{refunded}</p></div>
                    <div className="rounded-lg bg-brand-50 p-2.5"><p className="text-brand-700">Revenue</p><p className="text-sm font-bold text-brand-900">{formatMoney(rev)}</p></div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    {(ev.tickets || []).map((tier) => (
                      <div key={tier.id} className="rounded-lg border border-ink-100 p-2.5 text-xs">
                        <p className="font-semibold text-ink-900">{tier.name} ({formatMoney(tier.price)})</p>
                        <p className="text-ink-500">
                          {tier.sold || 0} sold &middot; {Math.max(0, tier.qty - (tier.sold || 0))} left &middot; Revenue: {formatMoney((tier.sold || 0) * Number(tier.price || 0))}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      <Modal open={compOpen} onClose={() => setCompOpen(false)} title="Issue Complimentary Ticket" size="sm">
        <form onSubmit={issueComplimentary} className="space-y-4">
          <div>
            <label className="label">Event</label>
            <select value={compForm.eventId} onChange={(e) => setCompForm({ ...compForm, eventId: e.target.value })} className="input" required>
              {(dbState.events || []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Guest name</label>
            <input value={compForm.holder} onChange={(e) => setCompForm({ ...compForm, holder: e.target.value })} className="input" required />
          </div>
          <div>
            <label className="label">Guest Email</label>
            <input type="email" value={compForm.email} onChange={(e) => setCompForm({ ...compForm, email: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Ticket Category</label>
            <input value={compForm.category} onChange={(e) => setCompForm({ ...compForm, category: e.target.value })} className="input" />
          </div>
          <button type="submit" className="btn-primary w-full">Issue a complimentary ticket</button>
        </form>
      </Modal>
    </div>
  )
}
