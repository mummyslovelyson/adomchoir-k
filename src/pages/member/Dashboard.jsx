import { Link } from 'react-router-dom'
import { CalendarClock, ClipboardCheck, Wallet, Music, Megaphone, CalendarDays, ArrowRight } from 'lucide-react'
import { useAuthStore } from '../../lib/authStore'
import { useDatabaseStore } from '../../lib/db'
import { formatDate, formatTime, formatMoney } from '../../lib/utils'
import { StatCard, PageHeader } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function MemberDashboard() {
  const user = useAuthStore((s) => s.user)
  const db = useDatabaseStore(s => s.db)

  const memberRecord = (db.members || []).find(
    (m) => m.id === user?.memberId || m.email?.toLowerCase() === user?.email?.toLowerCase(),
  )
  const memberNo = memberRecord?.memberNo || user?.memberNo || 'ADM-MEMBER'
  const voice = memberRecord?.voice || user?.voice || 'Unassigned'
  const status = memberRecord?.status || 'Active'

  const myAttendance = (db.attendance || []).filter(
    (a) => a.member?.toLowerCase() === user?.name?.toLowerCase(),
  )
  const pct = db.attendancePercent?.[user?.name] ?? (
    myAttendance.length > 0
      ? Math.round((myAttendance.filter((a) => a.status === 'Present' || a.status === 'Late').length / myAttendance.length) * 100)
      : 0
  )

  const myPayments = (db.payments || []).filter((p) => p.member?.toLowerCase() === user?.name?.toLowerCase())
  const paidFormTitles = new Set(myPayments.filter((p) => p.status === 'Verified').map((p) => p.form))
  const openForms = (db.paymentForms || []).filter(
    (f) => f.status === 'Published' && !paidFormTitles.has(f.title),
  )
  const outstandingTotal = openForms.reduce((sum, f) => sum + Number(f.amount || 0), 0)

  const upcomingRehearsals = (db.rehearsals || []).filter(
    (r) => r.sections?.includes('All') || r.sections?.includes(voice),
  )
  const announcements = (db.announcements || []).filter(
    (a) => a.status === 'Published' && (a.audience === 'All Members' || a.audience === voice),
  )
  const assignedSongs = (db.songs || []).filter(
    (s) => s.assignedTo?.includes('All') || s.assignedTo?.includes(voice) || s.public,
  )
  const upcomingEvents = (db.events || []).filter((e) => e.status === 'Published').slice(0, 3)

  return (
    <div className="min-w-0 space-y-4 [overflow-wrap:anywhere] sm:space-y-6">
      <PageHeader
        title={`Welcome, ${user?.name || 'Member'}`}
        subtitle={`${memberNo} \u00B7 ${voice} Section`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={status} />
            <Link to="/member/payments" className="btn-primary btn-sm">Pay Dues</Link>
          </div>
        }
      />

      <div className="member-metrics grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Attendance Rate" value={`${pct}%`} sub="Rehearsal & event record" tone="green" />
        <StatCard icon={CalendarClock} label="Upcoming Rehearsals" value={upcomingRehearsals.length} sub="Scheduled for your section" tone="brand" />
        <StatCard icon={Wallet} label="Outstanding Dues" value={formatMoney(outstandingTotal)} sub={`${openForms.length} open ${openForms.length === 1 ? 'payment form' : 'payment forms'}`} tone={outstandingTotal > 0 ? 'amber' : 'green'} />
        <StatCard icon={Music} label="Music Library" value={assignedSongs.length} sub="Practice tracks & scores" tone="sky" />
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2 lg:gap-6">
        <div className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold">Upcoming Rehearsals</h2>
            <Link to="/member/rehearsals" className="text-xs font-semibold text-brand-700 hover:underline">View all &rarr;</Link>
          </div>
          <div className="space-y-3">
            {upcomingRehearsals.slice(0, 3).map((r) => (
              <div key={r.id} className="rounded-xl border border-ink-100 bg-ink-50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink-900">{r.title}</p>
                  <Badge status="Published">{r.category}</Badge>
                </div>
                <p className="mt-1 text-xs text-ink-500">
                  {formatDate(r.date)} &middot; {formatTime(r.start)} to {formatTime(r.end)} &middot; {r.venue}
                </p>
                {r.songs?.length > 0 && (
                  <p className="mt-1.5 text-xs text-brand-700">Songs: {r.songs.join(', ')}</p>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold">Recent Announcements</h2>
            <Link to="/member/notifications" className="text-xs font-semibold text-brand-700 hover:underline">Notification centre &rarr;</Link>
          </div>
          <div className="space-y-3">
            {announcements.slice(0, 3).map((a) => (
              <div key={a.id} className="rounded-xl border border-ink-100 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 font-semibold text-ink-900">
                    <Megaphone size={14} className="text-brand-600" /> {a.title}
                  </p>
                  <span className="text-xs text-ink-400">{formatDate(a.date)}</span>
                </div>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-600">{a.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold">Music to practise</h2>
            <Link to="/member/music" className="text-xs font-semibold text-brand-700 hover:underline">Open library &rarr;</Link>
          </div>
          <div className="divide-y divide-ink-100">
            {assignedSongs.slice(0, 4).map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="text-sm font-semibold text-ink-900">{s.title}</p>
                  <p className="text-xs text-ink-500">{s.composer} &middot; {s.category}</p>
                </div>
                <Link to="/member/music" className="btn-ghost btn-sm shrink-0 text-brand-700">
                  Practice <ArrowRight size={13} />
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="card min-w-0 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <h2 className="text-lg font-bold">Events and recent payments</h2>
            <Link to="/member/events" className="text-xs font-semibold text-brand-700 hover:underline">My Events &rarr;</Link>
          </div>
          <div className="space-y-3">
            {upcomingEvents.map((e) => (
              <Link key={e.id} to={`/events/${e.id}`} className="flex items-center justify-between rounded-xl border border-ink-100 p-3 hover:bg-ink-50">
                <div className="flex min-w-0 items-center gap-3">
                  <CalendarDays size={18} className="text-brand-600" />
                  <div>
                    <p className="text-sm font-semibold text-ink-900">{e.title}</p>
                    <p className="text-xs text-ink-500">{formatDate(e.date)} &middot; {e.venue}</p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-ink-400" />
              </Link>
            ))}
            {myPayments.slice(0, 2).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50 px-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-ink-800">{p.form}</p>
                  <p className="text-ink-500">{p.ref} &middot; {formatDate(p.date)}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-ink-900">{formatMoney(p.amount)}</p>
                  <Badge status={p.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
