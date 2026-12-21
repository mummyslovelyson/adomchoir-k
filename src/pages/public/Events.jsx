import { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CalendarDays, MapPin, Ticket, Star, ArrowRight } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate, formatTime, formatMoney } from '../../lib/utils'
import { posterImages } from '../../lib/images'
import { SearchInput, SelectFilter } from '../../components/ui/Table'
import { EmptyState } from '../../components/ui/Feedback'

export default function Events() {
  const db = getDB()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [featuredOnly, setFeaturedOnly] = useState(false)

  const published = (db.events || []).filter((e) => e.status === 'Published')
  const categories = [...new Set(published.map((e) => e.category))]

  const filtered = useMemo(
    () =>
      published.filter((e) => {
        if (featuredOnly && !e.featured) return false
        if (category && e.category !== category) return false
        if (search) {
          const q = search.toLowerCase()
          if (
            !e.title.toLowerCase().includes(q) &&
            !e.venue.toLowerCase().includes(q) &&
            !(e.location || '').toLowerCase().includes(q)
          ) {
            return false
          }
        }
        return true
      }),
    [published, search, category, featuredOnly],
  )

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">
            Concerts &amp; Programmes
          </p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Upcoming Events</h1>
          <p className="mt-3 max-w-2xl text-ink-500">
            Browse Adom Choir Kumasi events, view programmes and purchase electronic QR tickets.
          </p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="sm:max-w-xs sm:flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search events or venues..." />
            </div>
            <div className="sm:w-52">
              <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
            </div>
            <button
              onClick={() => setFeaturedOnly(!featuredOnly)}
              className={`btn btn-sm ${featuredOnly ? 'bg-brand-600 text-white' : 'btn-secondary'}`}
            >
              <Star size={14} /> Featured Only
            </button>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No events found" message="No published events match your filter." />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((evt, i) => {
                const visibleTickets = (evt.tickets || []).filter((t) => t.visible !== 'Hidden')
                const totalRemaining = visibleTickets.reduce((sum, t) => sum + Math.max(0, t.qty - (t.sold || 0)), 0)
                const minPrice = visibleTickets.length > 0 ? Math.min(...visibleTickets.map((t) => Number(t.price || 0))) : null
                const imgSrc = evt.posterImage || evt.coverImage || posterImages[evt.poster] || posterImages.concert
                return (
                  <motion.div
                    key={evt.id}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <Link
                      to={`/events/${evt.id}`}
                      className="card group flex h-full flex-col overflow-hidden transition-shadow hover:shadow-card-hover"
                    >
                      <div className="relative h-52 overflow-hidden">
                        <img
                          src={imgSrc}
                          alt={evt.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <span className="absolute left-3 top-3 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                          {evt.category}
                        </span>
                        {evt.featured && (
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-ink-950/75 px-2.5 py-1 text-xs font-semibold text-accent-300 backdrop-blur">
                            <Star size={11} /> Featured
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="text-lg font-semibold text-ink-900 group-hover:text-brand-700">{evt.title}</h3>
                        <p className="mt-2 line-clamp-2 text-sm text-ink-500">{evt.description}</p>
                        <div className="mt-4 space-y-1.5 text-sm text-ink-600">
                          <p className="flex items-center gap-2"><CalendarDays size={14} className="text-brand-600" /> {formatDate(evt.date)} &middot; {formatTime(evt.time)}</p>
                          <p className="flex items-center gap-2"><MapPin size={14} className="text-brand-600" /> {evt.venue}{evt.location ? `, ${evt.location}` : ''}</p>
                        </div>
                        <div className="mt-auto flex items-center justify-between border-t border-ink-100 pt-4 text-sm">
                          {evt.ticketingEnabled !== false && minPrice !== null ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                              <Ticket size={14} /> {minPrice === 0 ? 'Free Registration' : `From ${formatMoney(minPrice)}`}
                            </span>
                          ) : (
                            <span className="text-ink-400">Open Entry</span>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-500">
                            {evt.ticketingEnabled !== false ? `${totalRemaining} left` : 'Details'} <ArrowRight size={13} />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                )
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
