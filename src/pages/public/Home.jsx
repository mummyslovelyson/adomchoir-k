import { useState, useEffect, useRef } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Ticket, Music, HeartHandshake, Newspaper, Images, Video, X } from 'lucide-react'
import { usePublicMedia } from '../../lib/usePublicMedia'
import { formatDate, formatTime, formatMoney } from '../../lib/utils'
import { images, newsImages, resolveGalleryPhotoSrc } from '../../lib/images'
import HomeHero from '../../components/public/HomeHero'
import '@fontsource-variable/manrope/index.css'
import './Home.css'
import NewsletterForm from '../../components/public/NewsletterForm'
import VideoShowcasePlayer from '../../components/public/VideoShowcasePlayer'


function RevealSection({ className, children }) {
  const reduce = useReducedMotion()
  return (
    <motion.section
      className={className}
      initial={reduce || !window.IntersectionObserver ? false : { opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.section>
  )
}

export default function Home() {
  const reduce = useReducedMotion()
  const db = usePublicMedia()
  const cms = db.cms || {}
  const [lightboxPhoto, setLightboxPhoto] = useState(null)

  const events = (db.events || []).filter((e) => e.status === 'Published').slice(0, 3)
  const news = (db.news || []).filter((n) => n.status === 'Published').slice(0, 3)
  const songs = (db.songs || []).filter((s) => s.public).slice(0, 4)
  const allDbVideos = db.videos || []
  const dbVideos = [...allDbVideos]
    .filter((v) => v.public !== false)
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
  const videos = dbVideos.slice(0, 6)

  const allDbPhotos = db.galleryPhotos || []
  const visiblePhotos = allDbPhotos.filter((p) => p.visible !== false)
  const toPhoto = (p, i) => ({
    id: p.id,
    src: resolveGalleryPhotoSrc(p, i),
    label: p.caption || 'Adom Choir Kumasi',
  })

  const managedHeroPhotos = visiblePhotos.filter((p) => p.showInHero).slice(0, 6).map(toPhoto)
  const managedAbout = visiblePhotos.filter((p) => p.showInAbout).slice(0, 4).map(toPhoto)
  const homeAboutPhotos = managedAbout
  const photos = [...visiblePhotos].sort((a, b) => Number(!!b.featured) - Number(!!a.featured)).slice(0, 8)

  return (
    <div className="choir-home">
      <HomeHero cms={cms} heroSlides={managedHeroPhotos} />

      <RevealSection className="bg-white py-16 lg:py-20">
        <div className="container-app">
          <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="choir-kicker"><span aria-hidden="true" />Our story</p>
              <h2 className="mt-4 text-3xl font-bold sm:text-4xl">{cms.aboutHeading || 'About Adom Choir Kumasi'}</h2>
              <p className="mt-4 text-lg leading-relaxed text-ink-600">{cms.aboutIntro}</p>
              <Link to="/about" className="choir-events mt-6 text-brand-700">Read our story <ArrowRight size={18} /></Link>
            </div>
            <div className="space-y-6">
              {[['Mission', cms.mission], ['Vision', cms.vision]].map(([title, text]) => text && (
                <div key={title}>
                  <h3 className="mb-2 text-lg font-bold">{title}</h3>
                  <p className="leading-relaxed text-ink-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
          {homeAboutPhotos.length > 0 && (
            <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {homeAboutPhotos.map(img => (
                <button key={img.id} className="group overflow-hidden rounded-xl"
                  onClick={() => setLightboxPhoto({ ...img, caption: img.label })}>
                  <img src={img.src} alt={img.label} loading="lazy" className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                </button>
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Upcoming Events */}
      <RevealSection className="bg-ink-900 py-16 lg:py-20">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-accent-400">Programme</p>
              <h2 className="mt-2 text-3xl font-bold text-white sm:text-4xl">Upcoming Events</h2>
            </div>
            <Link to="/events" className="btn-ghost text-accent-300 hover:bg-ink-800 hover:text-accent-200">
              All Events <ArrowRight size={16} />
            </Link>
          </div>
          {events.length === 0 ? (
            <div className="rounded-xl border border-ink-800 bg-ink-950/50 p-8 text-center text-sm text-ink-400">
              We have no dates to announce just yet. Join our mailing list to hear about the next concert.
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-3">
              {events.map((evt) => (
                <Link key={evt.id} to={`/events/${evt.id}`} className="group block overflow-hidden rounded-xl bg-ink-800 shadow-card transition-transform hover:-translate-y-1">
                  <div className="relative h-48 overflow-hidden">
                    <img
                      src={evt.poster === 'gala' ? images.gala : evt.poster === 'workshop' ? images.workshop : images.concert}
                      alt={evt.title}
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute left-3 top-3 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white">
                      {evt.category}
                    </span>
                  </div>
                  <div className="p-5">
                    <h3 className="font-semibold text-white group-hover:text-accent-300">{evt.title}</h3>
                    <div className="mt-3 space-y-1.5 text-sm text-ink-400">
                      <p className="flex items-center gap-2"><CalendarDays size={14} /> {formatDate(evt.date)} &middot; {formatTime(evt.time)}</p>
                      <p className="flex items-center gap-2"><MapPin size={14} /> {evt.venue}</p>
                    </div>
                    {evt.tickets?.length > 0 && evt.tickets[0].price > 0 && (
                      <p className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-accent-300">
                        <Ticket size={14} /> From {formatMoney(evt.tickets[0].price)}
                      </p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Featured Music */}
      <RevealSection className="py-16 lg:py-20">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Repertoire</p>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Music Library</h2>
            </div>
            <Link to="/music" className="btn-ghost">Browse our music <ArrowRight size={16} /></Link>
          </div>
          {songs.length === 0 ? (
            <div className="card p-8 text-center text-sm text-ink-500">
              Looking for a particular song? Get in touch and tell us which one.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {songs.map((song) => (
                <Link key={song.id} to="/music" className="card group flex items-center gap-4 p-4 transition-shadow hover:shadow-card-hover">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
                    <Music size={22} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold text-ink-900 group-hover:text-brand-700">{song.title}</h3>
                    <p className="truncate text-sm text-ink-500">{song.composer} &middot; {song.category}</p>
                  </div>
                  <span className="badge bg-ink-100 text-ink-600">{song.voice}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </RevealSection>

      {/* Watch the choir */}
      {videos.length > 0 && (
        <RevealSection className="border-t border-ink-200 bg-white py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Media</p>
                <h2 className="mt-2 text-3xl font-bold">Choir Song Videos</h2>
                <p className="mt-1 text-sm text-ink-500">Performances from our video library.</p>
              </div>
              <Link to="/videos" className="btn-ghost"><Video size={16} /> Video Gallery</Link>
            </div>
            <VideoShowcasePlayer videos={videos} />
          </div>
        </RevealSection>
      )}

      {/* News & Announcements */}
      {news.length > 0 && (
        <RevealSection className="border-t border-ink-200 bg-ink-50 py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Updates</p>
                <h2 className="mt-2 text-3xl font-bold">News &amp; Announcements</h2>
              </div>
              <Link to="/news" className="btn-ghost">All News <ArrowRight size={16} /></Link>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {news.map((article, i) => (
                <Link key={article.id} to={`/news/${article.id}`} className="group block overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card transition-shadow hover:shadow-card-hover">
                  <div className="h-44 overflow-hidden">
                    <img loading="lazy" decoding="async" src={newsImages[i % newsImages.length]} alt={article.title} className="h-full w-full object-cover" />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 text-xs text-ink-400">
                      <span className="badge bg-brand-50 text-brand-700">{article.category}</span>
                      <Newspaper size={12} /> {formatDate(article.date)}
                    </div>
                    <h3 className="mt-2.5 font-semibold text-ink-900 group-hover:text-brand-700">{article.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-500">{article.excerpt}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </RevealSection>
      )}

      {/* Gallery Preview */}
      {photos.length > 0 && (
        <RevealSection className="py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Photos</p>
                <h2 className="mt-2 text-3xl font-bold">Photo Gallery</h2>
              </div>
              <Link to="/gallery" className="btn-ghost"><Images size={16} /> View Full Gallery</Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {photos.map((p, i) => {
                const src = resolveGalleryPhotoSrc(p, i)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setLightboxPhoto({ src, caption: p.caption || 'Adom Choir Kumasi' })}
                    className="group relative overflow-hidden rounded-lg text-left"
                  >
                    <img
                      src={src}
                      alt={p.caption || 'Adom Choir Kumasi'}
                      loading="lazy"
                      className="aspect-square w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 flex items-end bg-black/40 p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <p className="line-clamp-2 text-xs font-medium text-white">{p.caption}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </RevealSection>
      )}

      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }} className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/90 p-4" onClick={() => setLightboxPhoto(null)}>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="absolute right-4 top-4 rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
              aria-label="Close preview"
            >
              <X size={24} />
            </button>
            <motion.div initial={{ scale: 0.96 }} animate={{ scale: 1 }} exit={{ scale: 0.98 }}
              transition={{ duration: reduce ? 0 : 0.2 }} className="max-w-4xl" onClick={(e) => e.stopPropagation()}>
              <img src={lightboxPhoto.src} alt={lightboxPhoto.caption} className="max-h-[82vh] w-auto rounded-xl object-contain shadow-card-hover" />
              <p className="mt-2.5 text-center text-sm text-ink-200">{lightboxPhoto.caption}</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Join CTA */}
      <RevealSection className="relative overflow-hidden bg-brand-700 py-16">
        <div className="container-app relative text-center">
          <div className="mx-auto max-w-2xl">
            <JoinInvitation />
            <p className="mt-2 text-sm text-ink-200">
              Tell us about your singing experience and the part you enjoy singing.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn bg-white px-6 text-brand-700 hover:bg-ink-100">Apply for Membership</Link>
              <Link to="/voice-sections" className="btn border border-white/30 px-6 text-white hover:bg-white/10">Voice Sections</Link>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* Donate + Newsletter */}
      <RevealSection className="py-16 lg:py-20">
        <div className={`container-app grid gap-6 ${cms.donationEnabled !== false ? 'lg:grid-cols-2' : 'max-w-2xl'}`}>
          {cms.donationEnabled !== false && (
            <div className="card flex flex-col justify-between p-8">
              <div>
                <HeartHandshake size={30} className="mb-3 text-brand-600" />
                <h3 className="text-2xl font-bold">Support Adom Choir Kumasi</h3>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-500">
                  Your gift helps us buy sheet music, provide robes and put on concerts.
                </p>
              </div>
              <Link to="/donate" className="btn-primary mt-6 self-start">Donate</Link>
            </div>
          )}
          <div className="card p-8">
            <NewsletterForm />
          </div>
        </div>
      </RevealSection>
    </div>
  )
}

function JoinInvitation() {
  const heading = useRef(null)
  useEffect(() => {
    const node = heading.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        node.classList.remove('waiting')
        observer.disconnect()
      }
    }, { threshold: 0.35 })
    node.classList.add('waiting')
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  return (
    <h2 ref={heading} className="choir-invitation text-3xl font-bold text-white sm:text-5xl">
      {['Sing your part.', 'Come rehearse with us.'].map((line, row) => (
        <span className="block" key={line}>
          {line.split(' ').map((word, i) => (
            <span key={word} style={{ transitionDelay: (row * 3 + i) * 80 + 'ms' }}>{word}{' '}</span>
          ))}
        </span>
      ))}
    </h2>
  )
}
