import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, Award, Music, Images, ArrowRight } from 'lucide-react'
import { resolveGalleryPhotoSrc } from '../../lib/images'
import { usePublicMedia } from '../../lib/usePublicMedia'

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45, ease: 'easeOut' },
}

export default function About() {
  const db = usePublicMedia()
  const cms = db.cms || {}
  const leadership = (db.leadership || []).filter((l) => l.status !== 'Archived')
  const coreValues = cms.coreValues || []
  const objectives = (cms.objectives || []).filter(Boolean)
  const achievements = cms.achievements || []
  const otherInfo = cms.otherInfo || []
  const dbAboutPhotos = (db.galleryPhotos || [])
    .filter((p) => p.visible !== false && p.showInAbout)
    .slice(0, 4)
    .map((p, i) => ({
      src: resolveGalleryPhotoSrc(p, i),
      caption: p.caption || 'Adom Choir Kumasi',
    }))
  const managedAboutPhotos = dbAboutPhotos

  return (
    <div>
      <section className="bg-white py-12 lg:py-16">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">About Us</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Adom Choir</h1>
          <div className="mt-8 grid gap-10 leading-7 text-ink-700 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-5">
              <p className="text-lg font-medium text-ink-900">{cms.aboutIntro}</p>
              <p className="whitespace-pre-line">{cms.history}</p>
              <p className="whitespace-pre-line">{cms.background}</p>
            </div>
            <div className="space-y-8 lg:border-l lg:border-accent-300 lg:pl-12">
              <div>
                <h2 className="text-2xl font-bold text-brand-700">Our Mission</h2>
                <p className="mt-3 whitespace-pre-line">{cms.mission}</p>
              </div>
              <div>
                <h2 className="text-2xl font-bold text-accent-700">Our Vision</h2>
                <p className="mt-3 whitespace-pre-line">{cms.vision}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Choir in Pictures */}
      {managedAboutPhotos.length > 0 && (
        <section className="border-y border-ink-200 bg-ink-50 py-12 lg:py-16">
          <div className="container-app">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">In Pictures</p>
                <h2 className="mt-1 text-2xl font-bold sm:text-3xl">Adom Choir Kumasi</h2>
              </div>
              <Link to="/gallery" className="btn-ghost self-start sm:self-auto">
                <Images size={16} /> See more photos <ArrowRight size={15} />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {managedAboutPhotos.map((item, idx) => (
                <motion.div key={idx} {...fadeUp} className="group relative rounded-xl border border-ink-200 bg-white shadow-card overflow-hidden transition-all duration-500 hover:translate-y-1 hover:shadow-lg group-hover:scale-101">
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={item.src}
                      alt={item.caption}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  </div>
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                    <p className="p-3 text-xs font-medium text-white">{item.caption}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Core Values & Objectives */}
      {(coreValues.length > 0 || objectives.length > 0) && (
        <section className="py-14 lg:py-20">
          <div className="container-app space-y-12">
            {coreValues.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold sm:text-3xl">Core Values</h2>
                <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {coreValues.map((v, i) => (
                    <div key={i} className="card p-6">
                      <span className="font-display text-2xl font-bold text-brand-300">{String(i + 1).padStart(2, '0')}</span>
                      <h3 className="mt-2 font-semibold text-ink-900">{v.title}</h3>
                      <p className="mt-1.5 text-sm text-ink-500">{v.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {objectives.length > 0 && (
              <div className="card p-8">
                <h2 className="text-2xl font-bold">Objectives</h2>
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {objectives.map((obj, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-ink-700">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-brand-600" />
                      <span>{obj}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Our music & Achievements */}
      <section className="bg-white py-14 lg:py-20">
        <div className="container-app grid gap-10 lg:grid-cols-2">
          <div className="card p-8">
            <div className="flex items-center gap-2 text-brand-600">
              <Music size={20} />
              <h2 className="text-xl font-bold">Our music</h2>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-600">
              {cms.musicalJourney || 'We sing choral and contemporary music.'}
            </p>
          </div>

          <div className="card p-8">
            <div className="flex items-center gap-2 text-accent-700">
              <Award size={20} />
              <h2 className="text-xl font-bold">Milestones</h2>
            </div>
            {achievements.length === 0 ? (
              <p className="mt-3 text-sm text-ink-500">Adom Choir began in Kumasi in October 2017.</p>
            ) : (
              <div className="mt-4 space-y-4 border-l-2 border-brand-200 pl-4">
                {achievements.map((a, i) => (
                  <div key={i}>
                    <p className="text-xs font-bold uppercase tracking-wider text-brand-700">{a.year} {a.title ? `· ${a.title}` : ''}</p>
                    <p className="mt-0.5 text-sm text-ink-600">{a.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Other Relevant Information */}
      {otherInfo.length > 0 && (
        <section className="py-14">
          <div className="container-app grid gap-6 md:grid-cols-2">
            {otherInfo.map((sec, i) => (
              <div key={i} className="card p-7">
                <h3 className="text-lg font-bold text-ink-900">{sec.title}</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-600">{sec.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Leadership Summary */}
      <section className="bg-ink-900 py-14 lg:py-20">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent-400">Our people</p>
          <h2 className="mt-2 text-3xl font-bold text-white">Choir Leadership</h2>
          {leadership.length === 0 ? (
            <p className="mt-4 text-sm text-ink-400">
              If you would like to speak with a choir leader, please contact our secretary.
            </p>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {leadership.map((l) => (
                <div key={l.id} className="rounded-xl bg-ink-800 p-4">
                  <p className="font-semibold text-white">{l.name}</p>
                  <p className="text-sm text-accent-300">{l.position}</p>
                  <p className="mt-1 text-xs text-ink-400">{l.term}</p>
                </div>
              ))}
            </div>
          )}
          <Link to="/leadership" className="btn mt-6 border border-ink-700 text-ink-200 hover:bg-ink-800">
            Meet the choir leaders
          </Link>
        </div>
      </section>
    </div>
  )
}
