import { activityText } from '../lib/activityText'
import { useState, useEffect, useRef } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import {
  Menu, X, Bell, Search, ChevronDown, LogOut, User, LayoutDashboard, Users, UserPlus,
  Award, CalendarClock, ClipboardCheck, Music, CalendarDays, Ticket, Wallet, FileText,
  Receipt, HeartHandshake, ShoppingBag, Package, BookOpen, Megaphone, MessageSquare,
  Image, BarChart3, UserCog, Shield, Globe, Settings, ScrollText, CheckCheck, Mic2, ShieldCheck, Radio,
} from 'lucide-react'
import Logo from '../components/ui/Logo'
import { useAuthStore, useNotificationStore, getRoleLabel, hasPermission } from '../lib/authStore'
import { retryDBSync, hydrateAppFromApi, isDbSyncPending, useDatabaseStore } from '../lib/db'
import { memberApi } from '../lib/api'
import { getWorkspace, getWorkspaceBase } from '../lib/workspaces'
import WorkspaceSkeleton from '../components/ui/WorkspaceSkeleton'

const NAV = [
  { to: '', label: 'Overview', icon: LayoutDashboard, module: 'dashboard', end: true, group: 'Main' },
  { to: '/members', label: 'Members', icon: Users, module: 'members', group: 'Membership' },
  { to: '/applications', label: 'Applications', icon: UserPlus, module: 'applications', group: 'Membership' },
  { to: '/auditions', label: 'Auditions', icon: Mic2, module: 'auditions', group: 'Membership' },
  { to: '/leadership', label: 'Leadership', icon: Award, module: 'leadership', group: 'Membership' },
  { to: '/rehearsals', label: 'Rehearsals', icon: CalendarClock, module: 'rehearsals', group: 'Programme' },
  { to: '/attendance', label: 'Attendance', icon: ClipboardCheck, module: 'attendance', group: 'Programme' },
  { to: '/music', label: 'Music library', icon: Music, module: 'music', group: 'Programme' },
  { to: '/events', label: 'Events', icon: CalendarDays, module: 'events', group: 'Programme' },
  { to: '/live', label: 'Live studio', icon: Radio, module: 'events', group: 'Programme' },
  { to: '/ticketing', label: 'Ticketing', icon: Ticket, module: 'ticketing', group: 'Programme' },
  { to: '/finance', label: 'Finance', icon: Wallet, module: 'finance', group: 'Finance' },
  { to: '/payment-forms', label: 'Payment forms', icon: FileText, module: 'paymentForms', group: 'Finance' },
  { to: '/expenses', label: 'Expenses', icon: Receipt, module: 'expenses', group: 'Finance' },
  { to: '/donations', label: 'Donations', icon: HeartHandshake, module: 'donations', group: 'Finance' },
  { to: '/merchandise', label: 'Merchandise', icon: ShoppingBag, module: 'merchandise', group: 'Commerce' },
  { to: '/orders', label: 'Orders', icon: Package, module: 'orders', group: 'Commerce' },
  { to: '/bookings', label: 'Bookings', icon: BookOpen, module: 'bookings', group: 'Commerce' },
  { to: '/announcements', label: 'Announcements', icon: Megaphone, module: 'announcements', group: 'Communication' },
  { to: '/messages', label: 'Messages', icon: MessageSquare, module: 'messages', group: 'Communication' },
  { to: '/media', label: 'Media library', icon: Image, module: 'media', group: 'Communication' },
  { to: '/reports', label: 'Reports', icon: BarChart3, module: 'reports', group: 'System' },
  { to: '/users', label: 'User accounts', icon: UserCog, module: 'users', group: 'System' },
  { to: '/roles', label: 'Roles and permissions', icon: Shield, module: 'roles', group: 'System' },
  { to: '/cms', label: 'Website content', icon: Globe, module: 'cms', group: 'System' },
  { to: '/settings', label: 'Settings', icon: Settings, module: 'settings', group: 'System' },
  { to: '/audit-logs', label: 'Activity log', icon: ScrollText, module: 'auditLogs', group: 'System' },
  { to: '/monitoring', label: 'System monitoring', icon: ShieldCheck, module: 'auditLogs', group: 'System', superAdminOnly: true },
]

export default function AdminLayout() {
  const [desktopMenu, setDesktopMenu] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [quickSearch, setQuickSearch] = useState('')
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const pushToast = useNotificationStore((s) => s.push)
  const workspace = getWorkspace(user?.role)
  const base = getWorkspaceBase(user?.role)
  const db = useDatabaseStore((s) => s.db)
  const userSaveError = useDatabaseStore(s => s.userSaveError)
  const syncError = useDatabaseStore((s) => s.syncError)
  const dbError = useDatabaseStore((s) => s.error)
  const hydrated = useDatabaseStore((s) => s.hydrated)
  const navigate = useNavigate()
  const location = useLocation()
  const menuRef = useRef(null)
  const notifRef = useRef(null)
  const mainRef = useRef(null)
  const seenAlertIdsRef = useRef(new Set())
  const pollInitializedRef = useRef(false)

  useEffect(() => {
    setSidebarOpen(false)
    setDesktopMenu(false)
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  // Initialize seen alert IDs once, then poll the server and raise live toast alerts.
  // The poll never overwrites local state while a local edit is still syncing to the
  // server (see isDbSyncPending in db.js). That race made new records "disappear".
  useEffect(() => {
    const initialNotifs = (useDatabaseStore.getState().db?.notifications || [])
    initialNotifs.forEach((n) => seenAlertIdsRef.current.add(n.id))
    pollInitializedRef.current = true

    const timer = setInterval(async () => {
      if (isDbSyncPending() || useDatabaseStore.getState().maintenance) return
      const res = await hydrateAppFromApi()
      if (!res?.ok) return
      const freshNotifs = (useDatabaseStore.getState().db?.notifications || []).filter(
        (n) => (n.audience === 'Administrators' || !n.userId) && !n.read,
      )
      if (pollInitializedRef.current) {
        freshNotifs.forEach((n) => {
          if (!seenAlertIdsRef.current.has(n.id)) {
            seenAlertIdsRef.current.add(n.id)
            pushToast(`${activityText(n.title)}: ${activityText(n.message)}`, n.type === 'warning' || n.type === 'error' ? 'error' : 'info')
          }
        })
      }
    }, 20000)

    return () => clearInterval(timer)
  }, [pushToast])

  const allowed = NAV.filter((item) => (!item.superAdminOnly || user?.role === 'superadmin') && hasPermission(user?.role, item.module))
    .map((item) => ({ ...item, to: `${base}${item.to}` }))

  // Restricted pages stay unreachable for roles that cannot view them, so an
  // Admin typing /admin/users (or opening a stale link) is sent to the workspace home.
  const pathKey = location.pathname.slice(base.length)
  const subpage = pathKey.split('/').some(Boolean)
  const currentNavItem = NAV.find((item) => item.to === pathKey)
  useEffect(() => {
    if (!user || !currentNavItem) return
    const blocked =
      !hasPermission(user.role, currentNavItem.module) ||
      (currentNavItem.superAdminOnly && user.role !== 'superadmin')
    if (blocked) navigate(base, { replace: true })
  }, [user, currentNavItem, base, navigate])

  const breadcrumbs = location.pathname.split('/').filter(Boolean)

  const actionItems = [
    ...(db.applications || []).filter((a) => a.status === 'Pending Review').map((a) => ({ label: `New application: ${a.name}`, to: `${base}/applications` })),
    ...(db.bookings || []).filter((b) => b.status === 'Pending').map((b) => ({ label: `Booking request: ${b.org || b.requester}`, to: `${base}/bookings` })),
    ...(db.expenses || []).filter((e) => e.status === 'Pending').map((e) => ({ label: `Pending expense: ${e.title}`, to: `${base}/expenses` })),
    ...(db.enquiries || []).filter((q) => q.status === 'New').map((q) => ({ label: `Contact enquiry: ${q.subject}`, to: `${base}/messages` })),
  ].slice(0, 6)

  const resolveAlertLink = (n) => {
    const t = `${n.title || ''} ${n.message || ''}`.toLowerCase()
    if (t.includes('application')) return `${base}/applications`
    if (t.includes('payment') || t.includes('expense') || t.includes('donation')) return `${base}/finance`
    if (t.includes('booking')) return `${base}/bookings`
    if (t.includes('order')) return `${base}/orders`
    if (t.includes('enquiry') || t.includes('subscriber')) return `${base}/messages`
    if (t.includes('account') || t.includes('user issued')) return `${base}/users`
    return `${base}/audit-logs`
  }

  const activityAlerts = (db.notifications || [])
    .filter((n) => n.audience === 'Administrators' || !n.userId)
    .slice(0, 12)
  const unreadAlerts = activityAlerts.filter((n) => !n.read)
  const totalBadgeCount = actionItems.length + unreadAlerts.length

  const markAlertRead = (alertId) => {
    const cur = useDatabaseStore.getState().db
    useDatabaseStore.setState({
      db: {
        ...cur,
        notifications: (cur.notifications || []).map((n) => (n.id === alertId ? { ...n, read: true } : n)),
      },
    })
    memberApi.markNotificationRead(alertId).catch(() => {})
  }

  const markAllRead = () => {
    const cur = useDatabaseStore.getState().db
    useDatabaseStore.setState({
      db: {
        ...cur,
        notifications: (cur.notifications || []).map((n) => ({ ...n, read: true })),
      },
    })
    memberApi.markAllNotificationsRead().catch(() => {})
  }

  const searchMatches = quickSearch.trim()
    ? allowed.filter((item) => item.label.toLowerCase().includes(quickSearch.toLowerCase()))
    : []

  return (
    <div className="dashboard-shell admin-shell flex h-screen w-full overflow-hidden bg-ink-50">
      <aside id="workspace-menu"
        className={`fixed inset-y-0 left-0 z-40 flex h-full w-64 max-w-full shrink-0 flex-col border-r border-ink-800 bg-ink-950 transition-transform ${subpage && !desktopMenu ? 'lg:hidden' : 'lg:visible lg:static lg:translate-x-0'} ${sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'
          }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-800 px-4">
          <Link to={base} className="min-w-0">
            <Logo size="sm" light />
            <span className="mt-0.5 block truncate text-[10px] font-semibold uppercase tracking-wider text-ink-400">
              {workspace.label}
            </span>
          </Link>
          <button className="text-ink-400 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <div className="h-0.5 shrink-0 bg-accent-500" />
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" style={{ scrollbarGutter: 'stable' }}>
          {allowed.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-ink-300 hover:bg-ink-800 hover:text-white'
                }`
              }
            >
              <item.icon size={16} className="shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-[35] bg-ink-950/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button className="rounded-lg p-2 hover:bg-ink-100 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen}>
              <Menu size={20} />
            </button>
            {subpage && (
              <button className="hidden items-center gap-2 rounded-lg border border-ink-200 px-3 py-2 text-sm font-semibold lg:flex"
                aria-controls="workspace-menu" aria-expanded={desktopMenu} onClick={() => setDesktopMenu(open => !open)}>
                <Menu size={18}/> {desktopMenu ? 'Hide menu' : 'Menu'}
              </button>
            )}
            <nav className="hidden min-w-0 items-center gap-1.5 truncate text-sm text-ink-400 md:flex" aria-label="Breadcrumb">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1.5">
                  {i > 0 && <span>/</span>}
                  <span className={i === breadcrumbs.length - 1 ? 'font-medium text-ink-700' : ''}>
                    {i === 0
                      ? workspace.label
                      : crumb.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </span>
                </span>
              ))}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="relative hidden sm:block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                className="input w-56 py-2 pl-9"
                placeholder="Find a page…"
              />
              {searchMatches.length > 0 && (
                <div className="absolute right-0 z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain mt-1.5 w-60 rounded-xl border border-ink-200 bg-white p-1.5 shadow-card-hover">
                  {searchMatches.slice(0, 7).map((item) => (
                    <button
                      key={item.to}
                      onClick={() => { navigate(item.to); setQuickSearch('') }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-ink-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      <item.icon size={14} className="text-brand-600" />
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative rounded-lg p-2 text-ink-600 hover:bg-ink-100"
                aria-label="Notifications"
              >
                <Bell size={19} />
                {totalBadgeCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                    {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-3 top-16 z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-96 rounded-xl border border-ink-200 bg-white shadow-card-hover">
                  <div className="flex items-center justify-between border-b border-ink-100 px-3.5 py-2.5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-600">
                      Notifications ({totalBadgeCount})
                    </p>
                    {unreadAlerts.length > 0 && (
                      <button
                        onClick={markAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
                      >
                        <CheckCheck size={13} /> Mark all as read
                      </button>
                    )}
                  </div>
                  <div className="max-h-96 overflow-y-auto p-2 space-y-1">
                    {actionItems.length > 0 && (
                      <div className="mb-1 pb-1 border-b border-ink-100">
                        <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-accent-700">Needs attention ({actionItems.length})</p>
                        {actionItems.map((a, idx) => (
                          <Link
                            key={idx}
                            to={a.to}
                            onClick={() => setNotifOpen(false)}
                            className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-800 hover:bg-accent-50"
                          >
                            {a.label}
                          </Link>
                        ))}
                      </div>
                    )}

                    <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-400">
                      Recent activity
                    </p>
                    {activityAlerts.length === 0 && actionItems.length === 0 ? (
                      <p className="px-3 py-5 text-center text-xs text-ink-400">No new alerts.</p>
                    ) : (
                      activityAlerts.map((n) => (
                        <Link
                          key={n.id}
                          to={resolveAlertLink(n)}
                          onClick={() => {
                            if (!n.read) markAlertRead(n.id)
                            setNotifOpen(false)
                          }}
                          className={`block rounded-lg px-2.5 py-2 text-xs transition-colors hover:bg-ink-50 ${!n.read ? 'bg-brand-50/50' : ''}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className={`font-semibold ${n.type === 'warning' || n.type === 'error' ? 'text-accent-800' : 'text-ink-900'}`}>
                              {activityText(n.title)}
                            </span>
                            {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-ink-600">{activityText(n.message)}</p>
                          <p className="mt-0.5 text-[10px] text-ink-400">{n.date}</p>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={menuRef}>
              <button aria-label="Account menu" aria-expanded={menuOpen} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink-100" onClick={() => setMenuOpen(!menuOpen)}>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                  {user?.name?.charAt(0) || 'A'}
                </div>
                <div className="hidden max-w-[160px] text-left sm:block">
                  <p className="truncate text-sm font-semibold leading-tight text-ink-900">{user?.name}</p>
                  <p className="truncate text-xs leading-tight text-ink-500">{getRoleLabel(user?.role)}</p>
                </div>
                <ChevronDown size={15} className="shrink-0 text-ink-400" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-50 mt-2 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain w-52 rounded-xl border border-ink-200 bg-white py-1.5 shadow-card-hover">
                  {hasPermission(user?.role, 'settings') && (
                    <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50" onClick={() => { setMenuOpen(false); navigate(`${base}/settings`) }}>
                      <Settings size={15} /> Choir settings
                    </button>
                  )}
                  <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50" onClick={() => { setMenuOpen(false); navigate('/member') }}>
                    <User size={15} /> Member view
                  </button>
                  <div className="my-1 border-t border-ink-100" />
                  <button className="flex w-full items-center gap-2 px-4 py-2 text-sm text-brand-600 hover:bg-brand-50" onClick={() => { logout(); navigate('/admin/login') }}>
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main ref={mainRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 lg:p-5">
          {userSaveError && <div role="alert" className="mb-4 rounded-xl bg-brand-50 p-4 text-brand-900">User changes were not saved. {userSaveError}</div>}
          {syncError && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-brand-300 bg-brand-50 p-4 text-sm text-brand-900">
              <span><strong>Your changes haven’t been saved.</strong> {syncError} Keep this tab open and try saving again.</span>
              <button type="button" onClick={retryDBSync} className="btn-secondary btn-sm">Retry save</button>
            </div>
          )}
          {dbError && !syncError && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-300 bg-accent-50 px-4 py-3 text-sm text-accent-900">
              <span>
                <strong>We couldn’t load the latest records.</strong> {dbError}
              </span>
              <button
                type="button"
                onClick={() => hydrateAppFromApi(undefined, { force: true })}
                className="rounded-lg border border-accent-400 bg-white px-3 py-1.5 text-xs font-semibold text-accent-900 hover:bg-accent-100"
              >
                Retry
              </button>
            </div>
          )}
          {dbError && !location.pathname.endsWith('/settings') ? (
            <p className="p-4 text-sm">Try again before making changes. If the problem continues, sign out and sign back in.</p>
          ) : !hydrated && !dbError ? (
            <WorkspaceSkeleton title={`Loading ${workspace.label}`} />
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  )
}
