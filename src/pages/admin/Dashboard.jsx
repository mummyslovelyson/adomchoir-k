import { activityText } from '../../lib/activityText'
import { Link } from 'react-router-dom'
import {
  Users, UserPlus, Wallet, CalendarDays, CalendarClock, ClipboardCheck, TrendingUp,
  AlertCircle, Megaphone, Music, Image as ImageIcon, Globe, Ticket, Receipt,
  HeartHandshake, BookOpen,
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { getDB, useDatabaseStore } from '../../lib/db'
import { formatMoney, formatDate } from '../../lib/utils'
import { useAuthStore, hasPermission } from '../../lib/authStore'
import { StatCard } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'
import { getWorkspace, getWorkspaceBase } from '../../lib/workspaces'

const COLORS = ['#c8161d', '#c89b3c', '#651015', '#80591a', '#ed6870']

const ROUTE_MODULE = {
  '/users': 'users',
  '/roles': 'roles',
  '/audit-logs': 'auditLogs',
  '/settings': 'settings',
  '/reports': 'reports',
  '/expenses': 'expenses',
  '/bookings': 'bookings',
  '/applications': 'applications',
  '/rehearsals': 'rehearsals',
  '/attendance': 'attendance',
  '/events': 'events',
  '/announcements': 'announcements',
  '/members': 'members',
  '/finance': 'finance',
  '/payment-forms': 'paymentForms',
  '/donations': 'donations',
  '/music': 'music',
  '/messages': 'messages',
  '/auditions': 'auditions',
  '/ticketing': 'ticketing',
  '/cms': 'cms',
  '/media': 'media',
}

export default function AdminDashboard() {
  const user = useAuthStore((s) => s.user)
  const db = useDatabaseStore((s) => s.db) || getDB()
  const allUsers = useDatabaseStore((s) => s.users) || []
  const role = user?.role
  const workspace = getWorkspace(role)
  const base = getWorkspaceBase(role)

  const members = db.members || []
  const activeMembers = members.filter((m) => m.status === 'Active')
  const suspendedMembers = members.filter((m) => m.status === 'Suspended')
  const applications = db.applications || []
  const pendingApps = applications.filter((a) => ['Pending Review', 'Submitted', 'Awaiting Audition'].includes(a.status))

  const payments = db.payments || []
  const verifiedPayments = payments.filter((p) => p.status === 'Verified')
  const pendingPayments = payments.filter((p) => p.status === 'Pending')
  const duesTotal = verifiedPayments.reduce((s, p) => s + Number(p.amount || 0), 0)

  const donations = db.donations || []
  const donationsTotal = donations.reduce((s, d) => s + Number(d.amount || 0), 0)
  const ticketOrders = db.ticketOrders || []
  const ticketTotal = ticketOrders.reduce((s, t) => s + Number(t.total || 0), 0)
  const orders = db.orders || []
  const merchTotal = orders.filter((o) => o.status !== 'Cancelled').reduce((s, o) => s + Number(o.total || 0), 0)
  const totalCollections = duesTotal + donationsTotal + ticketTotal + merchTotal

  const expenses = db.expenses || []
  const pendingExpenses = expenses.filter((e) => e.status === 'Pending')
  const approvedExpenses = expenses
    .filter((e) => e.status === 'Approved')
    .reduce((s, e) => s + Number(e.amount || 0), 0)

  const attendanceRecords = db.attendance || []
  const presentRate = attendanceRecords.length
    ? Math.round((attendanceRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length / attendanceRecords.length) * 100)
    : 0

  const rehearsals = db.rehearsals || []
  const events = db.events || []
  const publishedEvents = events.filter((e) => e.status === 'Published')
  const bookings = db.bookings || []
  const pendingBookings = bookings.filter((b) => ['Pending', 'Under Review'].includes(b.status))
  const announcements = db.announcements || []
  const publishedAnnouncements = announcements.filter((a) => a.status === 'Published')
  const songs = db.songs || []
  const galleryPhotos = db.galleryPhotos || []
  const cmsStatus = db.cms?.cmsStatus || 'Published'
  const pendingOrders = orders.filter((o) => !['Delivered', 'Cancelled'].includes(o.status))

  const metricSpecs = {
    members: () => ({ icon: Users, label: 'Active Members', value: activeMembers.length, sub: `${members.length} total \u00B7 ${suspendedMembers.length} suspended`, tone: 'brand', module: 'members' }),
    applications: () => ({ icon: UserPlus, label: 'Applications', value: pendingApps.length, sub: `${applications.length} total \u00B7 pending review`, tone: 'amber', module: 'applications' }),
    attendance: () => ({ icon: ClipboardCheck, label: 'Attendance Rate', value: `${presentRate}%`, sub: `${attendanceRecords.length} records`, tone: 'green', module: 'attendance' }),
    collections: () => ({ icon: Wallet, label: 'Total Collections', value: formatMoney(totalCollections), sub: `${pendingPayments.length} payments pending`, tone: 'sky', module: 'finance' }),
    rehearsals: () => ({ icon: CalendarClock, label: 'Rehearsals', value: rehearsals.length, sub: 'Scheduled sessions', tone: 'brand', module: 'rehearsals' }),
    events: () => ({ icon: CalendarDays, label: 'Published Events', value: publishedEvents.length, sub: `${events.length} total programmes`, tone: 'sky', module: 'events' }),
    bookings: () => ({ icon: BookOpen, label: 'Booking Requests', value: pendingBookings.length, sub: 'Awaiting review', tone: 'amber', module: 'bookings' }),
    announcements: () => ({ icon: Megaphone, label: 'Announcements', value: publishedAnnouncements.length, sub: 'Published to members', tone: 'green', module: 'announcements' }),
    expenses: () => ({ icon: Receipt, label: 'Approved Expenses', value: formatMoney(approvedExpenses), sub: `${pendingExpenses.length} pending approval`, tone: 'amber', module: 'expenses' }),
    pendingPayments: () => ({ icon: Wallet, label: 'Pending Payments', value: pendingPayments.length, sub: 'Awaiting verification', tone: 'amber', module: 'finance' }),
    donations: () => ({ icon: HeartHandshake, label: 'Donations', value: formatMoney(donationsTotal), sub: `${donations.length} recorded`, tone: 'green', module: 'donations' }),
    songs: () => ({ icon: Music, label: 'Music Library', value: songs.length, sub: 'Songs & scores', tone: 'sky', module: 'music' }),
    media: () => ({ icon: ImageIcon, label: 'Gallery Photos', value: galleryPhotos.length, sub: 'Media library', tone: 'brand', module: 'media' }),
    cms: () => ({ icon: Globe, label: 'Website Status', value: cmsStatus, sub: 'Public website', tone: 'green', module: 'cms' }),
    tickets: () => ({ icon: Ticket, label: 'Ticket Sales', value: formatMoney(ticketTotal), sub: `${ticketOrders.length} orders`, tone: 'brand', module: 'ticketing' }),
    users: () => ({ icon: Users, label: 'User Accounts', value: allUsers.length, sub: 'Active accounts', tone: 'brand', module: 'users' }),
  }

  // Only show metrics this role is actually allowed to see.
  const cards = (workspace.kpis || [])
    .map((key) => (metricSpecs[key] ? metricSpecs[key]() : null))
    .filter((spec) => spec && hasPermission(role, spec.module))

  const canMembers = hasPermission(role, 'members')
  const canFinance = hasPermission(role, 'finance')
  const canAudit = hasPermission(role, 'auditLogs')
  const focusItems = (workspace.focus || []).filter(
    (item) => !ROUTE_MODULE[item.to] || hasPermission(role, ROUTE_MODULE[item.to]),
  )
  const showMembersChart = canMembers && workspace.panels?.includes('members')
  const showFinanceChart = canFinance && workspace.panels?.includes('finance')
  const showAnnouncements = workspace.panels?.includes('announcements') && hasPermission(role, 'announcements')
  const showActivity = workspace.panels?.includes('activity') && canAudit

  const voiceCounts = ['Soprano', 'Alto', 'Tenor', 'Bass'].map((v) => ({
    name: v,
    count: members.filter((m) => m.voice === v).length,
  }))

  const financeMix = [
    { name: 'Dues & Forms', amount: duesTotal },
    { name: 'Tickets', amount: ticketTotal },
    { name: 'Merchandise', amount: merchTotal },
    { name: 'Donations', amount: donationsTotal },
    { name: 'Expenses', amount: approvedExpenses },
  ]

  const operationItems = [
    { to: '/applications', label: 'Pending Applications', value: pendingApps.length, status: 'Pending', module: 'applications' },
    { to: '/bookings', label: 'Booking Requests', value: pendingBookings.length, status: 'Under Review', module: 'bookings' },
    { to: '/expenses', label: 'Pending Expense Approvals', value: pendingExpenses.length, status: 'Pending', module: 'expenses' },
    { to: '/orders', label: 'Active Merch Orders', value: pendingOrders.length, status: 'Processing', module: 'orders' },
    { to: '/ticketing', label: 'Ticket Orders', value: ticketOrders.length, status: 'Processing', module: 'ticketing' },
  ].filter((item) => hasPermission(role, item.module))

  const sectionCount = [operationItems.length > 0, showAnnouncements, showActivity].filter(Boolean).length

  return (
    <div className="space-y-6">
      <h1 className="sr-only">{workspace.title}</h1>
      {focusItems.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {focusItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.to}
                to={`${base}${item.to}`}
                className="card group flex items-start gap-3 p-4 transition-shadow hover:shadow-card-hover"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                  <Icon size={19} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink-900 group-hover:text-brand-700">{item.label}</span>
                  <span className="block truncate text-xs text-ink-500">{item.hint}</span>
                </span>
              </Link>
            )
          })}
        </div>
      )}

      {cards.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((spec) => (
            <StatCard key={spec.label} icon={spec.icon} label={spec.label} value={spec.value} sub={spec.sub} tone={spec.tone} />
          ))}
        </div>
      )}

      {cards.length === 0 && workspace.helper && (
        <div className="card p-5 text-sm text-ink-600">{workspace.helper}</div>
      )}

      {(showMembersChart || showFinanceChart) && (
        <div className={`grid gap-6 ${showMembersChart && showFinanceChart ? 'lg:grid-cols-2' : ''}`}>
          {showMembersChart && (
            <div className={`card min-w-0 p-5 ${!showFinanceChart ? 'mx-auto w-full max-w-3xl' : ''}`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold text-ink-900">Membership by Voice Section</h2>
                <Link to={`${base}/members`} className="text-xs font-semibold text-brand-700 hover:underline">Manage &rarr;</Link>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={voiceCounts} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                      {voiceCounts.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {showFinanceChart && (
            <div className={`card min-w-0 p-5 ${!showMembersChart ? 'mx-auto w-full max-w-3xl' : ''}`}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold text-ink-900">Financial Breakdown (GH&#8373;)</h2>
                <Link to={`${base}/finance`} className="text-xs font-semibold text-brand-700 hover:underline">Ledger &rarr;</Link>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={financeMix}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ededed" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(v) => formatMoney(v)} />
                    <Bar dataKey="amount" fill="#c8161d" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {sectionCount > 0 && (
        <div className={`grid gap-6 ${sectionCount >= 3 ? 'lg:grid-cols-3' : sectionCount === 2 ? 'lg:grid-cols-2' : ''}`}>
          {operationItems.length > 0 && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <AlertCircle size={16} className="text-brand-600" /> Operational Queue
                </h2>
              </div>
              <div className="space-y-2.5 text-sm">
                {operationItems.map((item) => (
                  <Link
                    key={item.to}
                    to={`${base}${item.to}`}
                    className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2.5 hover:bg-brand-50"
                  >
                    <span>{item.label}</span>
                    <Badge status={item.status}>{item.value}</Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {showAnnouncements && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <Megaphone size={16} className="text-brand-600" /> Latest Announcements
                </h2>
                <Link to={`${base}/announcements`} className="text-xs font-semibold text-brand-700 hover:underline">Manage</Link>
              </div>
              <div className="space-y-2.5">
                {publishedAnnouncements.slice(0, 4).map((a) => (
                  <div key={a.id} className="rounded-lg border border-ink-100 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-ink-900">{a.title}</p>
                      <span className="shrink-0 text-[11px] text-ink-400">{formatDate(a.date)}</span>
                    </div>
                    <p className="mt-1 line-clamp-1 text-xs text-ink-500">{a.body}</p>
                  </div>
                ))}
                {publishedAnnouncements.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-400">No announcements published yet.</p>
                )}
              </div>
            </div>
          )}

          {showActivity && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <TrendingUp size={16} className="text-brand-600" /> Live Activity &amp; Login Alerts
                </h2>
                <Link to={`${base}/audit-logs`} className="text-xs font-semibold text-brand-700 hover:underline">Audit &amp; Logins</Link>
              </div>
              <div className="space-y-2.5">
                {(db.notifications || []).filter((n) => n.audience === 'Administrators' || !n.userId).slice(0, 3).map((n) => (
                  <div key={n.id} className={`rounded-lg p-3 text-xs ${!n.read ? 'border border-brand-200 bg-brand-50/50' : 'bg-ink-50'}`}>
                    <p className="font-semibold text-ink-900">{activityText(n.title)}</p>
                    <p className="mt-0.5 line-clamp-2 text-ink-600">{activityText(n.message)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-400">{n.date}</p>
                  </div>
                ))}
                {(db.auditLogs || []).slice(0, 3).map((log) => (
                  <div key={log.id} className="rounded-lg bg-ink-50 p-3 text-xs">
                    <p className="font-semibold text-ink-800">{log.action.replace(/_/g, ' ')}</p>
                    <p className="mt-0.5 text-ink-500">{log.actor} &middot; {activityText(log.target)}</p>
                    <p className="mt-0.5 text-[11px] text-ink-400">{log.timestamp}</p>
                  </div>
                ))}
                {(db.notifications || []).length === 0 && (db.auditLogs || []).length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-400">No recent user or choir activity yet.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
