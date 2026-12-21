import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, MapPin, Ticket, Printer, ArrowRight } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate, formatTime, openPrintableReport } from '../../lib/utils'
import { useAuthStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import { EmptyState, Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'
import QRCodeSVG from '../../components/ui/QRCodeSVG'

export default function MemberEvents() {
  const user = useAuthStore((s) => s.user)
  const db = getDB()
  const [tab, setTab] = useState('upcoming')
  const [selectedTicket, setSelectedTicket] = useState(null)

  const upcoming = (db.events || []).filter((e) => e.status === 'Published')
  const myTickets = (db.tickets || []).filter(
    (t) =>
      t.holder?.toLowerCase() === user?.name?.toLowerCase() ||
      t.email?.toLowerCase() === user?.email?.toLowerCase(),
  )

  const printTicket = (t) => {
    openPrintableReport(
      `Event E-Ticket — ${t.number}`,
      `<p><strong>Event:</strong> ${t.event}</p>
       <p><strong>Ticket Holder:</strong> ${t.holder}</p>
       <p><strong>Category:</strong> ${t.category}</p>
       <p><strong>Ticket No:</strong> ${t.number}</p>
       <p><strong>Status:</strong> ${t.status}</p>`,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Events &amp; Tickets"
        subtitle="View upcoming choir events, attendance status and electronic QR tickets"
        actions={<Link to="/bookings" className="btn-secondary btn-sm">Submit Booking / Engagement</Link>}
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'upcoming', label: `Upcoming Events (${upcoming.length})` },
          { id: 'tickets', label: `My Tickets (${myTickets.length})` },
        ]}
      />

      {tab === 'upcoming' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((e) => {
            const hasTicket = myTickets.find((t) => t.event === e.title)
            return (
              <div key={e.id} className="card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="badge bg-brand-50 text-brand-700">{e.category}</span>
                    {hasTicket && (
                      <Badge status={hasTicket.status === 'Used' ? 'Present' : 'Confirmed'}>
                        {hasTicket.status === 'Used' ? 'Checked In' : 'Registered'}
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-2 font-bold text-ink-900">{e.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-500">{e.description}</p>
                  <div className="mt-3 space-y-1 text-xs text-ink-600">
                    <p className="flex items-center gap-1.5"><CalendarDays size={13} className="text-brand-600" /> {formatDate(e.date)} &middot; {formatTime(e.time)}</p>
                    <p className="flex items-center gap-1.5"><MapPin size={13} className="text-brand-600" /> {e.venue}</p>
                  </div>
                </div>
                <Link to={`/events/${e.id}`} className="btn-primary btn-sm mt-4 w-full">
                  {hasTicket ? 'View Event / Buy More' : 'Register / Get Tickets'} <ArrowRight size={14} />
                </Link>
              </div>
            )
          })}
        </div>
      )}

      {tab === 'tickets' && (
        myTickets.length === 0 ? (
          <EmptyState
            icon={Ticket}
            title="No tickets yet"
            message="Tickets you purchase or register for will appear here with QR codes."
            action={<Link to="/events" className="btn-primary btn-sm">Browse Events</Link>}
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {myTickets.map((t) => (
              <div key={t.id} className="card flex items-center gap-4 p-4">
                <QRCodeSVG value={t.number} size={84} className="shrink-0 border border-ink-200" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-brand-700">{t.category}</span>
                    <Badge status={t.status} />
                  </div>
                  <p className="mt-1 truncate font-bold text-ink-900">{t.event}</p>
                  <p className="text-xs text-ink-500">{t.number}</p>
                  <div className="mt-2 flex gap-2">
                    <button onClick={() => setSelectedTicket(t)} className="btn-secondary btn-sm">View QR</button>
                    <button onClick={() => printTicket(t)} className="btn-ghost btn-sm"><Printer size={13} /> Print</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <Modal open={Boolean(selectedTicket)} onClose={() => setSelectedTicket(null)} title="Electronic Event Ticket" size="sm">
        {selectedTicket && (
          <div className="flex flex-col items-center py-3 text-center">
            <QRCodeSVG value={selectedTicket.number} size={170} className="border border-ink-200" />
            <p className="mt-3 font-bold text-ink-900">{selectedTicket.event}</p>
            <p className="text-sm font-semibold text-brand-700">{selectedTicket.number}</p>
            <p className="mt-1 text-xs text-ink-500">{selectedTicket.holder} &middot; {selectedTicket.category}</p>
            <div className="mt-2"><Badge status={selectedTicket.status} /></div>
          </div>
        )}
      </Modal>
    </div>
  )
}
