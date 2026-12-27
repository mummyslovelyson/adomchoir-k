import { useState, useEffect } from 'react'
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom'
import { Menu, X, LogIn, UserPlus, LayoutDashboard, ShoppingCart } from 'lucide-react'
import Logo from '../components/ui/Logo'
import { useAuthStore, useCartStore } from '../lib/authStore'
import { getWorkspaceBase } from '../lib/workspaces'
import Footer from '../components/public/Footer'
import { useDatabaseStore } from '../lib/db'

const nav = [
  { to: '/', label: 'Home' },
  { to: '/about', label: 'About' },
  { to: '/music', label: 'Music' },
  { to: '/events', label: 'Events' },
  { to: '/live', label: 'Live' },
  { to: '/auditions', label: 'Auditions' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/news', label: 'News' },
  { to: '/merchandise', label: 'Store' },
  { to: '/bookings', label: 'Book Us' },
  { to: '/contact', label: 'Contact' },
]

export default function PublicLayout() {
  const maintenanceMessage = useDatabaseStore((s) => s.maintenance && s.error)
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const user = useAuthStore((s) => s.user)
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.qty, 0))
  const location = useLocation()
  const showMaintenance = maintenanceMessage && !['/payment/return', '/security', '/privacy', '/terms'].includes(location.pathname.replace(/\/$/, ''))

  useEffect(() => {
    setOpen(false)
    window.scrollTo(0, 0)
  }, [location.pathname])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <div className={location.pathname === '/' ? 'choir-front flex min-h-screen flex-col' : 'flex min-h-screen flex-col'}>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          scrolled ? 'bg-white/95 shadow-card backdrop-blur' : 'bg-white'
        }`}
      >
        <div className="h-1 w-full bg-accent-500" />
        <div className="container-app flex h-16 items-center justify-between gap-4 lg:h-[72px]">
          <Link to="/" aria-label="Adom Choir home">
            <Logo />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-100 hover:text-ink-900'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            {cartCount > 0 && (
              <Link to="/merchandise" className="btn-ghost btn-sm relative" aria-label="Shopping cart">
                <ShoppingCart size={16} />
                <span className="rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{cartCount}</span>
              </Link>
            )}
            {user ? (
              <Link to={user.role === 'member' ? '/member' : getWorkspaceBase(user.role)} className="btn-primary btn-sm">
                <LayoutDashboard size={15} /> My Dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary btn-sm">
                  <LogIn size={15} /> Login
                </Link>
                <Link to="/register" className="btn-primary btn-sm">
                  <UserPlus size={15} /> Join the Choir
                </Link>
              </>
            )}
          </div>

          <button
            className="rounded-lg p-2 text-ink-700 hover:bg-ink-100 lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu" aria-expanded={open}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {open && (
          <div className="border-t border-ink-200 bg-white px-4 pb-4 pt-2 lg:hidden">
            <nav className="flex flex-col">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `rounded-lg px-3 py-2.5 text-sm font-medium ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-ink-600 hover:bg-ink-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="mt-3 flex gap-2 border-t border-ink-200 pt-3">
                {user ? (
                  <Link to={user.role === 'member' ? '/member' : getWorkspaceBase(user.role)} className="btn-primary btn-sm flex-1">
                    My Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className="btn-secondary btn-sm flex-1">Login</Link>
                    <Link to="/register" className="btn-primary btn-sm flex-1">Join the Choir</Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        {showMaintenance ? (
          <section role="status" className="mx-auto max-w-xl px-6 py-32 text-center">
            <h1 className="text-3xl font-bold">Scheduled maintenance</h1>
            <p className="my-5">{maintenanceMessage}</p>
            <p className="mb-6 text-sm leading-relaxed text-ink-600">We will send a reopening notice by email and SMS where available. If a payment is pending, keep the reference and wait for confirmation before trying again.</p>
            <Link className="mr-4 text-sm font-semibold text-brand-700" to="/security">Payment safety</Link>
            <button className="rounded-lg bg-brand-700 px-5 py-3 text-white" onClick={() => window.location.reload()}>Try again</button>
          </section>
        ) : <Outlet />}
      </main>

      <Footer />
    </div>
  )
}
