import InstallApp from '../../components/InstallApp.jsx'
import { Link } from 'react-router-dom'
import { Mail, Phone, MapPin } from 'lucide-react'
import Logo from '../ui/Logo'
import { getDB } from '../../lib/db'

const columns = [
  {
    title: 'Explore',
    links: [
      { to: '/about', label: 'About Adom Choir' },
      { to: '/leadership', label: 'Leadership' },
      { to: '/voice-sections', label: 'Voice Sections' },
      { to: '/news', label: 'News & Announcements' },
    ],
  },
  {
    title: 'Media',
    links: [
      { to: '/music', label: 'Music Library' },
      { to: '/videos', label: 'Videos' },
      { to: '/gallery', label: 'Photo Gallery' },
      { to: '/merchandise', label: 'Choir Store' },
    ],
  },
  {
    title: 'Get Involved',
    links: [
      { to: '/register', label: 'Join the Choir' },
      { to: '/events', label: 'Attend Events' },
      { to: '/bookings', label: 'Book the Choir' },
      { to: '/donate', label: 'Support Us' },
      { to: '/contact', label: 'Contact Us' },
    ],
  },
]

const socialIcons = [
  {
    key: 'facebook',
    label: 'Facebook',
    path: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z',
  },
  {
    key: 'instagram',
    label: 'Instagram',
    path: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm5 5a5 5 0 1 0 0 10 5 5 0 0 0 0-10zm5.5-.5h.01',
  },
  {
    key: 'twitter',
    label: 'X / Twitter',
    path: 'M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    path: 'M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33zM9.75 15.02V8.48l5.75 3.27-5.75 3.27z',
  },
]

export default function Footer() {
  const cms = getDB().cms || {}

  return (
    <footer className="bg-ink-950 text-ink-300">
      <div className="container-app grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Logo light />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-400">
            An interdenominational choir in Kumasi, Ghana, singing together since 2017.
          </p>
          <div className="mt-5 flex gap-2">
            {socialIcons.map((s) => (
              <a
                key={s.key}
                href={cms.socialLinks?.[s.key] || '#'}
                target={cms.socialLinks?.[s.key] ? '_blank' : undefined}
                rel="noreferrer"
                aria-label={s.label}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-ink-800 text-ink-300 transition-colors hover:bg-brand-600 hover:text-white"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                  <path d={s.path} />
                </svg>
              </a>
            ))}
          </div>
        </div>

        {columns.map((col) => (
          <div key={col.title}>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">{col.title}</h4>
            <ul className="space-y-2.5">
              {col.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-sm text-ink-400 transition-colors hover:text-brand-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-ink-800">
        <div className="container-app flex flex-col gap-3 py-5 text-xs text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-4">
            <p>&copy; {new Date().getFullYear()} Adom Choir. All rights reserved.</p>
            <InstallApp className="text-brand-300" />
            <Link to="/security" className="hover:text-brand-300">Security policy</Link>
            <Link to="/terms" className="hover:text-brand-300">Terms &amp; Conditions</Link>
            <Link to="/privacy" className="hover:text-brand-300">Privacy Policy</Link>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1"><Mail size={12} /> {cms.contactEmail || 'info@adomchoir.org'}</span>
            <span className="inline-flex items-center gap-1"><Phone size={12} /> {cms.contactPhone || '+233 00 000 0000'}</span>
            <span className="inline-flex items-center gap-1"><MapPin size={12} /> {cms.address || 'Kumasi, Ghana'}</span>
          </div>
        </div>
      </div>
    </footer>
  )
}
