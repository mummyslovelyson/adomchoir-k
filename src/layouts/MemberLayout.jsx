import { activityText } from '../lib/activityText'
import { useState, useEffect, useRef } from 'react'
import { Outlet, NavLink, Link, useNavigate, useLocation } from 'react-router-dom'
import { Menu, X, Bell, Search, ChevronDown, LogOut, User, Settings, Home } from 'lucide-react'
import Logo from '../components/ui/Logo'
import { useAuthStore, getRoleLabel } from '../lib/authStore'
import { api } from '../lib/api'
import { hydrateAppFromApi, useDatabaseStore } from '../lib/db'
import { getWorkspace, getWorkspaceBase } from '../lib/workspaces'
import WorkspaceSkeleton from '../components/ui/WorkspaceSkeleton'

const memberNav = [
  { to: '/member', label: 'Overview', end: true },
  { to: '/member/profile', label: 'My Profile' },
  { to: '/member/rehearsals', label: 'My Rehearsals' },
  { to: '/member/attendance', label: 'My Attendance' },
  { to: '/member/payments', label: 'My Payments' },
  { to: '/member/music', label: 'Music Library' },
  { to: '/member/events', label: 'My Events' },
  { to: '/live', label: 'Live Broadcasts' },
  { to: '/member/notifications', label: 'Notifications' },
]

function SidebarContent({ onNavigate }) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" style={{ scrollbarGutter: 'stable' }}>
      {memberNav.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
            }`
          }
        >
          <span className="truncate">{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

export default function MemberLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const dbError = useDatabaseStore(s => s.error)
  const loading = useDatabaseStore(s => s.loading)
  const hydrated = useDatabaseStore((s) => s.hydrated)
  const navigate = useNavigate()
  const location = useLocation()
  const menuRef = useRef(null)
  const notifRef = useRef(null)
  const mainRef = useRef(null)

  useEffect(() => {
    setSidebarOpen(false)
    mainRef.current?.scrollTo({ top: 0, behavior: 'auto' })
  }, [location.pathname])

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false)
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
        setMenuOpen(false)
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onClick)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const db = useDatabaseStore(s => s.db)
  useEffect(() => {
    if (!hydrated || dbError || !user?.id || user.role !== 'member') return
    let stopped = false
    let loading = false
    const refresh = async () => {
      if (loading || document.hidden) return
      loading = true
      const before = useDatabaseStore.getState().db
      try {
        const results = await Promise.all(['/notifications', '/messages?view=inbox', '/announcements'].map(path => api.get(path)))
        if (stopped) return
        const [alerts, messages, notices] = results.map(r => r.data.data)
        useDatabaseStore.setState(({ db: current }) => ({
          db: {
            ...current,
            notifications: alerts.map(n => ({
              id: n.id, userId: n.user_id, title: n.title, message: n.message, type: n.notification_type,
              audience: n.audience, read: n.is_read, date: n.created_at,
            })),
            announcements: notices.map(a => ({
              id: a.id, title: a.title, body: a.content, audience: a.audience, status: a.status,
              pinned: a.priority === 'High', date: a.published_at || a.created_at,
            })),
            messages: current.messages !== before.messages ? current.messages : messages,
          },
        }))
      } catch {
        // Keep the last inbox during temporary outages and retry on the next refresh.
      } finally {
        loading = false
      }
    }
    refresh()
    const timer = setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    return () => {
      stopped = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [hydrated, dbError, user?.id, user?.role])
  const voice = user?.voice || 'All'
  const notifications = (db.notifications || []).filter(
    (n) => (n.userId && n.userId === user?.id) || (!n.userId && (n.audience === 'All Members' || n.audience === voice)),
  )
  const unreadAlerts = notifications.filter((n) => !n.read)
  const announcements = (db.announcements || []).filter((a) => a.status === 'Published')
  const quickMatches = quickQuery.trim()
    ? memberNav.filter((n) => n.label.toLowerCase().includes(quickQuery.toLowerCase()))
    : []

  return (
    <div className="dashboard-shell flex h-screen w-full overflow-hidden bg-ink-50">
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-full w-64 max-w-full shrink-0 flex-col border-r border-ink-200 bg-white lg:visible lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-ink-200 px-4">
          <Link to="/"><Logo size="sm" /></Link>
          <button className="shrink-0 p-2 lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>
        <div className="h-0.5 shrink-0 bg-accent-500" />
        <SidebarContent onNavigate={() => setSidebarOpen(false)} />
        <div className="shrink-0 border-t border-ink-200 p-3">
          <Link to="/" className="btn-ghost btn-sm w-full justify-start"><Home size={15} /> Visit Website</Link>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-[35] bg-ink-950/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-ink-200 bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 hover:bg-ink-100 lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen}>
              <Menu size={20} />
            </button>
            <div className="relative hidden sm:block">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                className="input w-64 py-2 pl-9"
                placeholder="Find a page…"
              />
              {quickMatches.length > 0 && (
                <div className="absolute left-0 z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain mt-1.5 w-64 rounded-xl border border-ink-200 bg-white p-1.5 shadow-card-hover">
                  {quickMatches.map((m) => (
                    <button
                      key={m.to}
                      onClick={() => { navigate(m.to); setQuickQuery('') }}
                      className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink-700 hover:bg-brand-50 hover:text-brand-700"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="relative" ref={notifRef}>
              <button
                className="relative rounded-lg p-2.5 text-ink-600 hover:bg-ink-100"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications" aria-expanded={notifOpen}
              >
                <Bell size={19} />
                {unreadAlerts.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-600" />
                )}
              </button>
              {notifOpen && (
                <div className="fixed inset-x-3 top-16 z-50 max-h-[calc(100dvh-5rem)] overflow-y-auto overscroll-contain [overflow-wrap:anywhere] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 rounded-xl border border-ink-200 bg-white p-2 shadow-card-hover">
                  {notifications.length > 0 && (
                    <>
                      <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500">
                        Alerts ({unreadAlerts.length} unread)
                      </p>
                      {notifications.slice(0, 3).map((n) => (
                        <Link
                          key={n.id}
                          to="/member/notifications"
                          onClick={() => setNotifOpen(false)}
                          className={`block rounded-lg px-3 py-2 hover:bg-ink-50 ${!n.read ? 'bg-brand-50/40' : ''}`}
                        >
                          <p className="text-sm font-medium text-ink-800">{activityText(n.title)}</p>
                          <p className="line-clamp-2 text-xs text-ink-500">{activityText(n.message)}</p>
                        </Link>
                      ))}
                    </>
                  )}
                  <p className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-ink-500">Announcements</p>
                  {announcements.slice(0, 3).map((a) => (
                    <Link
                      key={a.id}
                      to="/member/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-lg px-3 py-2 hover:bg-ink-50"
                    >
                      <p className="text-sm font-medium text-ink-800">{a.title}</p>
                      <p className="text-xs text-ink-400">{a.date}</p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="relative" ref={menuRef}>
              <button
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink-100"
                aria-label="Account menu" aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">
                  {user?.name?.charAt(0) || 'M'}
                </div>
                <div className="hidden max-w-[160px] text-left md:block">
                  <p className="truncate text-sm font-semibold leading-tight text-ink-900">{user?.name}</p>
                  <p className="truncate text-xs leading-tight text-ink-500">{getRoleLabel(user?.role)}</p>
                </div>
                <ChevronDown size={15} className="shrink-0 text-ink-400" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 z-50 mt-2 max-h-[calc(100dvh-5rem)] w-52 overflow-y-auto overscroll-contain rounded-xl border border-ink-200 bg-white py-1.5 shadow-card-hover">
                  <button
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50"
                    onClick={() => { setMenuOpen(false); navigate('/member/profile') }}
                  >
                    <User size={15} /> My Profile
                  </button>
                  <button
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50"
                    onClick={() => { setMenuOpen(false); navigate('/member/profile?tab=security') }}
                  >
                    <Settings size={15} /> Security &amp; Preferences
                  </button>
                  {user?.role !== 'member' && (
                    <button
                      className="flex w-full items-center gap-2 px-4 py-2 text-sm text-brand-700 hover:bg-brand-50"
                      onClick={() => { setMenuOpen(false); navigate(getWorkspaceBase(user?.role)) }}
                    >
                      <Home size={15} /> {getWorkspace(user?.role).label}
                    </button>
                  )}
                  <div className="my-1 border-t border-ink-100" />
                  <button
                    className="flex w-full items-center gap-2 px-4 py-2 text-sm text-brand-600 hover:bg-brand-50"
                    onClick={() => { logout(); navigate('/login') }}
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main ref={mainRef} className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain p-3 sm:p-4 lg:p-5">
          {dbError ? (
            <section role="alert" className="card space-y-3 p-5">
              <h2 className="font-bold">Could not load your account</h2>
              <p>{dbError}</p>
              <button className="btn-primary" disabled={loading} onClick={() => hydrateAppFromApi()}>
                {loading ? 'Reconnecting...' : 'Retry'}
              </button>
            </section>
          ) : !hydrated ? <WorkspaceSkeleton title="Loading your account..." /> : <Outlet />}
        </main>
      </div>
    </div>
  )
}
