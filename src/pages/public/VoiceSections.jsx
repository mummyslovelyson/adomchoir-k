import { Link } from 'react-router-dom'
import { Music, Users, ArrowRight } from 'lucide-react'
import { getDB } from '../../lib/db'

export default function VoiceSections() {
  const db = getDB()
  const configured = db.cms?.voiceSections || []
  const descMap = {}
  configured.forEach((c) => { descMap[c.name] = c.description })

  const memberVoices = [...new Set((db.members || []).map((m) => m.voice))].filter(Boolean)
  const configuredNames = configured.map((c) => c.name)
  const allSections = [
    ...new Set([...(configuredNames.length ? configuredNames : ['Soprano', 'Alto', 'Tenor', 'Bass']), ...memberVoices]),
  ]

  const counts = {}
  ;(db.members || []).forEach((m) => { counts[m.voice] = (counts[m.voice] || 0) + 1 })

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Membership</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Voice Sections</h1>
          <p className="mt-3 max-w-2xl text-ink-500">
            Listen for the four parts in a hymn. Which one do you find yourself singing?
          </p>
        </div>
      </section>

      <section className="py-14 lg:py-20">
        <div className="container-app">
          <div className="grid gap-6 sm:grid-cols-2">
            {allSections.map((section) => (
              <div key={section} className="card flex h-full flex-col p-7">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Music size={24} />
                  </div>
                  {counts[section] > 0 && <span className="badge bg-ink-100 text-ink-600">
                    <Users size={12} /> {counts[section]} {counts[section] === 1 ? 'singer' : 'singers'}
                  </span>}
                </div>
                <h3 className="mt-4 text-xl font-bold">{section}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-500">
                  {descMap[section] || `${section} section.`}
                </p>
                <Link to="/register" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800">
                  Apply for Membership <ArrowRight size={15} />
                </Link>
              </div>
            ))}
          </div>

          <div className="card mt-10 flex flex-col items-center gap-3 p-8 text-center">
            <Users size={28} className="text-brand-600" />
            <h3 className="text-lg font-semibold">Unsure which part to sing?</h3>
            <p className="max-w-lg text-sm leading-relaxed text-ink-500">
              Choose the part that feels most comfortable when you apply. Our Music Director and Membership Officer will help you find the right section after reviewing your application or hearing you sing.
            </p>
            <Link to="/register" className="btn-primary mt-2">Apply for Membership</Link>
          </div>
        </div>
      </section>
    </div>
  )
}
