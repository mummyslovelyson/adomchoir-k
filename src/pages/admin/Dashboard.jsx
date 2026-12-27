import { activityText } from '../../lib/activityText'
import { Link } from 'react-router-dom'
import {
  Users, UserPlus, Wallet, CalendarDays, CalendarClock, ClipboardCheck, TrendingUp,
  AlertCircle, Megaphone, Music, Image as ImageIcon, Globe, Ticket, Receipt,
  HeartHandshake, BookOpen, ShieldCheck, LogIn, AlertTriangle, UserCog,
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts'
import { getDB, useDatabaseStore } from '../../lib/db'
import { formatMoney, formatDate } from '../../lib/utils'
import { useAuthStore, hasPermission, getRoleLabel } from '../../lib/authStore'
import { StatCard } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'
import { getWorkspace, getWorkspaceBase } from '../../lib/workspaces'

const COLORS = ['#c8161d', '#c89b3c', '#403d37', '#9e1116', '#deb962']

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
    applications: () => ({ icon: UserPlus, label: 'Applications to review', value: pendingApps.length, sub: `${applications.length} received in total`, tone: 'amber', module: 'applications' }),
    attendance: () => ({ icon: ClipboardCheck, label: 'Attendance Rate', value: `${presentRate}%`, sub: `${attendanceRecords.length} ${attendanceRecords.length === 1 ? 'record' : 'records'}`, tone: 'green', module: 'attendance' }),
    collections: () => ({ icon: Wallet, label: 'Total Collections', value: formatMoney(totalCollections), sub: `${pendingPayments.length} awaiting confirmation`, tone: 'sky', module: 'finance' }),
    rehearsals: () => ({ icon: CalendarClock, label: 'Rehearsals', value: rehearsals.length, sub: 'On the calendar', tone: 'brand', module: 'rehearsals' }),
    events: () => ({ icon: CalendarDays, label: 'Published Events', value: publishedEvents.length, sub: `${events.length} in total`, tone: 'sky', module: 'events' }),
    bookings: () => ({ icon: BookOpen, label: 'Booking Requests', value: pendingBookings.length, sub: 'Awaiting review', tone: 'amber', module: 'bookings' }),
    announcements: () => ({ icon: Megaphone, label: 'Announcements', value: publishedAnnouncements.length, sub: 'Shared with members', tone: 'green', module: 'announcements' }),
    expenses: () => ({ icon: Receipt, label: 'Approved Expenses', value: formatMoney(approvedExpenses), sub: `${pendingExpenses.length} pending approval`, tone: 'amber', module: 'expenses' }),
    pendingPayments: () => ({ icon: Wallet, label: 'Pending Payments', value: pendingPayments.length, sub: 'Awaiting verification', tone: 'amber', module: 'finance' }),
    donations: () => ({ icon: HeartHandshake, label: 'Donations', value: formatMoney(donationsTotal), sub: `${donations.length} recorded`, tone: 'green', module: 'donations' }),
    songs: () => ({ icon: Music, label: 'Music Library', value: songs.length, sub: 'Songs & scores', tone: 'sky', module: 'music' }),
    media: () => ({ icon: ImageIcon, label: 'Gallery Photos', value: galleryPhotos.length, sub: 'Media library', tone: 'brand', module: 'media' }),
    cms: () => ({ icon: Globe, label: 'Website Status', value: cmsStatus, sub: 'Public website', tone: 'green', module: 'cms' }),
    tickets: () => ({ icon: Ticket, label: 'Ticket Sales', value: formatMoney(ticketTotal), sub: `${ticketOrders.length} ${ticketOrders.length === 1 ? 'order' : 'orders'}`, tone: 'brand', module: 'ticketing' }),
    users: () => ({ icon: Users, label: 'User accounts', value: allUsers.length, sub: `${allUsers.filter(u => u.status === 'active').length} active`, tone: 'brand', module: 'users' }),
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
  const chartCount = (showMembersChart ? 1 : 0) + (showFinanceChart ? 2 : 0)

  // Super Admin only: system monitoring and security overview of what every user does.
  const loginActivity = db.loginActivity || []
  const auditEvents = db.auditLogs || []
  const failedLogins = loginActivity.filter((l) => l.status !== 'Success')
  const suspendedAccounts = allUsers.filter((u) => String(u.status || '').toLowerCase() !== 'active')
  const showMonitoring = Boolean(workspace.panels?.includes('monitoring') && canAudit)

  const voiceCounts = ['Soprano', 'Alto', 'Tenor', 'Bass'].map((v) => ({
    name: v,
    count: members.filter((m) => m.voice === v).length,
  }))

  const financeMix = [
    { name: 'Dues and fees', amount: duesTotal },
    { name: 'Tickets', amount: ticketTotal },
    { name: 'Merchandise', amount: merchTotal },
    { name: 'Donations', amount: donationsTotal },
    { name: 'Expenses', amount: approvedExpenses },
  ]

  const operationItems = [
    { to: '/applications', label: 'Applications to review', value: pendingApps.length, status: 'Pending', module: 'applications' },
    { to: '/bookings', label: 'Booking Requests', value: pendingBookings.length, status: 'Under Review', module: 'bookings' },
    { to: '/expenses', label: 'Expenses awaiting approval', value: pendingExpenses.length, status: 'Pending', module: 'expenses' },
    { to: '/orders', label: 'Open orders', value: pendingOrders.length, status: 'Processing', module: 'orders' },
    { to: '/ticketing', label: 'Ticket Orders', value: ticketOrders.length, status: 'Processing', module: 'ticketing' },
  ].filter((item) => hasPermission(role, item.module))

  const sectionCount = [operationItems.length > 0, showAnnouncements, showActivity].filter(Boolean).length

  return (
    <div className="space-y-6">
      <h1 className="sr-only">{workspace.title}</h1>
      {focusItems.length > 0 && (
        <div className="overview-row overview-links gap-4">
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
        <div className="admin-metrics overview-row gap-3 sm:gap-4">
          {cards.map((spec) => (
            <StatCard key={spec.label} icon={spec.icon} label={spec.label} value={spec.value} sub={spec.sub} tone={spec.tone} />
          ))}
        </div>
      )}

      {cards.length === 0 && workspace.helper && (
        <div className="card p-5 text-sm text-ink-600">{workspace.helper}</div>
      )}

      {(showMembersChart || showFinanceChart) && (
        <div className={`grid gap-6 ${chartCount === 3 ? 'lg:grid-cols-2 2xl:grid-cols-3 lg:[&>*:last-child]:col-span-full 2xl:[&>*:last-child]:col-span-1' : chartCount === 2 ? 'lg:grid-cols-2' : ''}`}>
          {showMembersChart && (
            <div className="card min-w-0 p-3 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-ink-900">Singers by section</h2>
                <Link to={`${base}/members`} className="text-xs font-semibold text-brand-700 hover:underline">View members &rarr;</Link>
              </div>
              <div className="min-w-0 overflow-clip h-64 2xl:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={voiceCounts} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius="65%" label>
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
            <div className="card min-w-0 p-3 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-ink-900">Income and expenses (GH&#8373;)</h2>
                <Link to={`${base}/finance`} className="text-xs font-semibold text-brand-700 hover:underline">View payments &rarr;</Link>
              </div>
              <div className="min-w-0 overflow-clip h-64 2xl:h-80">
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

          {showFinanceChart && (
            <div className="card min-w-0 p-3 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-ink-900">Income mix (GH&#8373;)</h2>
                <Link to={`${base}/finance`} className="text-xs font-semibold text-brand-700 hover:underline">View payments &rarr;</Link>
              </div>
              <div className="min-w-0 overflow-clip h-64 2xl:h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={financeMix} dataKey="amount" nameKey="name" cx="50%" cy="50%" outerRadius="65%" label>
                      {financeMix.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => formatMoney(v)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      )}

      {sectionCount > 0 && (
        <div className={`grid gap-6 ${sectionCount >= 3 ? 'md:grid-cols-2 xl:grid-cols-3 md:[&>*:last-child]:col-span-full xl:[&>*:last-child]:col-span-1' : sectionCount === 2 ? 'lg:grid-cols-2' : ''}`}>
          {operationItems.length > 0 && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <AlertCircle size={16} className="text-brand-600" /> Needs attention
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
                    <Badge status={item.status}>{String(item.value)}</Badge>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {showAnnouncements && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <Megaphone size={16} className="text-brand-600" /> Latest notices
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
                  <p className="py-4 text-center text-xs text-ink-400">No notices yet.</p>
                )}
              </div>
            </div>
          )}

          {showActivity && (
            <div className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="flex items-center gap-2 font-bold text-ink-900">
                  <TrendingUp size={16} className="text-brand-600" /> Recent activity
                </h2>
                <Link to={`${base}/audit-logs`} className="text-xs font-semibold text-brand-700 hover:underline">View activity log</Link>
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
                  <p className="py-4 text-center text-xs text-ink-400">No recent activity.</p>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {showMonitoring && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-bold text-ink-900">
              <ShieldCheck size={18} className="text-brand-600" /> System monitoring &amp; security
            </h2>
            <Link to={`${base}/monitoring`} className="text-xs font-semibold text-brand-700 hover:underline">
              Open monitoring &rarr;
            </Link>
          </div>

          <div className="admin-metrics overview-row gap-3 sm:gap-4">
            <StatCard icon={LogIn} label="Sign-ins tracked" value={loginActivity.length} sub={`${loginActivity.length - failedLogins.length} successful`} />
            <StatCard icon={AlertTriangle} label="Failed sign-ins" value={failedLogins.length} sub="Needs review" />
            <StatCard icon={UserCog} label="Suspended accounts" value={suspendedAccounts.length} sub={`${allUsers.length} accounts in total`} />
            <StatCard icon={ShieldCheck} label="Recorded actions" value={auditEvents.length} sub="Audit entries" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-900">
                <LogIn size={16} className="text-brand-600" /> Recent sign-ins
              </h3>
              <div className="space-y-2">
                {loginActivity.slice(0, 6).map((l) => (
                  <div key={l.id} className="flex items-center justify-between gap-2 rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-900">{l.name || l.email}</p>
                      <p className="truncate text-ink-500">{getRoleLabel(l.role)} &middot; {l.device}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge status={l.status === 'Success' ? 'Active' : 'Suspended'}>{l.status}</Badge>
                      <p className="mt-0.5 text-[10px] text-ink-400">{l.timestamp}</p>
                    </div>
                  </div>
                ))}
                {loginActivity.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-400">No sign-ins recorded yet.</p>
                )}
              </div>
            </div>

            <div className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-900">
                <TrendingUp size={16} className="text-brand-600" /> Recent system activity
              </h3>
              <div className="space-y-2">
                {auditEvents.slice(0, 6).map((log) => (
                  <div key={log.id} className="rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <p className="font-semibold text-ink-900">{log.action?.replace(/_/g, ' ')}</p>
                    <p className="mt-0.5 truncate text-ink-500">{log.actor} &middot; {activityText(log.target)}</p>
                    <p className="mt-0.5 text-[10px] text-ink-400">{log.timestamp}</p>
                  </div>
                ))}
                {auditEvents.length === 0 && (
                  <p className="py-4 text-center text-xs text-ink-400">No activity recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
