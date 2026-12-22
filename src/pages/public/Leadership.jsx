import { Mail, Phone, Award, User } from 'lucide-react'
import { getDB } from '../../lib/db'
import { EmptyState } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function Leadership() {
  const db = getDB()
  const cms = db.cms || {}
  const leaders = (db.leadership || []).filter((l) => l.status !== 'Archived')

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Governance</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Choir Leadership</h1>
          <p className="mt-3 max-w-2xl text-ink-500">
            Meet the people who lead rehearsals and look after the day-to-day work of the choir.
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="container-app">
          {leaders.length === 0 ? (
            <EmptyState icon={Award} title="Looking for a choir officer?" message="Send us a message through the contact page and we’ll put you in touch." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {leaders.map((leader) => (
                <div key={leader.id} className="card flex h-full flex-col overflow-hidden transition-shadow hover:shadow-card-hover">
                  <div className="relative h-56 overflow-hidden bg-ink-100">
                    {leader.photo ? (
                      <img src={leader.photo} alt={leader.name} className="h-full w-full object-cover object-top" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-ink-900 text-accent-300">
                        <div className="text-center">
                          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-600 text-2xl font-bold text-white">
                            {leader.name?.charAt(0) || <User size={28} />}
                          </div>
                        </div>
                      </div>
                    )}
                    {leader.voice && (
                      <span className="absolute bottom-3 left-3 rounded-full bg-ink-950/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                        {leader.voice}
                      </span>
                    )}
                    <span className="absolute right-3 top-3">
                      <Badge status={leader.status || 'Active'} />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-lg font-semibold text-ink-900">{leader.name}</h3>
                    <p className="text-sm font-medium text-brand-700">{leader.position}</p>
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-500">{leader.bio}</p>

                    {leader.showContact !== false && (leader.email || leader.phone) && (
                      <div className="mt-3 space-y-1 text-xs text-ink-600">
                        {leader.email && <p className="flex items-center gap-1.5"><Mail size={12} className="text-brand-600" /> {leader.email}</p>}
                        {leader.phone && <p className="flex items-center gap-1.5"><Phone size={12} className="text-brand-600" /> {leader.phone}</p>}
                      </div>
                    )}

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-ink-100 pt-3 text-xs text-ink-400">
                      <span className="inline-flex items-center gap-1.5"><Award size={13} /> Term: {leader.term}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="card mt-10 flex flex-col items-center gap-3 p-8 text-center">
            <Award size={28} className="text-brand-600" />
            <h3 className="text-lg font-semibold">Secretariat Contact</h3>
            <div className="flex flex-wrap justify-center gap-4 text-sm text-ink-600">
              <span className="inline-flex items-center gap-1.5"><Mail size={15} /> {cms.contactEmail || 'info@adomchoir.org'}</span>
              <span className="inline-flex items-center gap-1.5"><Phone size={15} /> {cms.contactPhone || '+233 00 000 0000'}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
