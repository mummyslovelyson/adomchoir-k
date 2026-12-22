import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarDays, MapPin, Ticket, Music, Users, PlayCircle, HeartHandshake, Newspaper, Images, ChevronRight, Video, X } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate, formatTime, formatMoney } from '../../lib/utils'
import { images, heroImages, aboutImages, galleryAssetCatalog, choirVideos, newsImages, resolveGalleryPhotoSrc } from '../../lib/images'
import { motion } from 'framer-motion'
import NewsletterForm from '../../components/public/NewsletterForm'
import VideoShowcasePlayer from '../../components/public/VideoShowcasePlayer'

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.55, ease: 'easeOut' },
}

export default function Home() {
  const db = getDB()
  const cms = db.cms || {}
  const [heroIdx, setHeroIdx] = useState(0)
  const [lightboxPhoto, setLightboxPhoto] = useState(null)

  const events = (db.events || []).filter((e) => e.status === 'Published').slice(0, 3)
  const news = (db.news || []).filter((n) => n.status === 'Published').slice(0, 3)
  const songs = (db.songs || []).filter((s) => s.public).slice(0, 4)
  const allDbVideos = db.videos || []
  const dbVideos = [...allDbVideos]
    .filter((v) => v.public !== false)
    .sort((a, b) => Number(!!b.featured) - Number(!!a.featured))
  const videos = (allDbVideos.length > 0 ? dbVideos : choirVideos).slice(0, 6)

  const allDbPhotos = db.galleryPhotos || []
  const hasManagedPhotos = allDbPhotos.length > 0
  const visiblePhotos = allDbPhotos.filter((p) => p.visible !== false)
  const toPhoto = (p, i) => ({
    id: p.id,
    src: resolveGalleryPhotoSrc(p, i),
    label: p.caption || 'Adom Choir Kumasi',
  })

  const managedHeroPhotos = visiblePhotos.filter((p) => p.showInHero).slice(0, 6).map(toPhoto)
  const heroSlides = hasManagedPhotos
    ? (managedHeroPhotos.length > 0 ? managedHeroPhotos : heroImages.slice(0, 1))
    : heroImages
  const safeHeroIdx = heroIdx % heroSlides.length
  const activeHero = heroSlides[safeHeroIdx] || heroSlides[0]

  const managedAbout = visiblePhotos.filter((p) => p.showInAbout).slice(0, 4).map(toPhoto)
  const homeAboutPhotos = hasManagedPhotos
    ? managedAbout
    : aboutImages.map((img, i) => ({ id: `about-asset-${i}`, src: img.src, label: img.caption }))

  const photos = (
    hasManagedPhotos
      ? visiblePhotos
      : galleryAssetCatalog.map((item, i) => ({
          id: `asset-photo-${i}`,
          caption: item.caption,
          imageIndex: item.index,
        }))
  ).slice(0, 8)

  useEffect(() => {
    if (heroSlides.length <= 1) return undefined
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [heroSlides.length])

  return (
    <div>
      {/* Hero */}
      <section className="relative flex min-h-[82vh] items-center overflow-hidden bg-ink-950">
        {heroSlides.map((img, i) => (
          <img
            key={img.id}
            src={img.src}
            alt={img.label}
            className={`absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-1000 ${
              i === safeHeroIdx ? 'opacity-45' : 'opacity-0'
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/90 via-ink-950/75 to-ink-950/90" />
        <div className="container-app relative py-16 sm:py-20">
          <div className="mx-auto max-w-3xl text-center">
            <motion.h1
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
              className="font-display text-4xl font-bold leading-[1.1] text-white sm:text-5xl lg:text-6xl"
            >
              {cms.heroHeadline || 'Adom Choir Kumasi'}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.16 }}
              className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink-200 sm:text-lg"
            >
              {cms.heroSubtitle || 'We’re an interdenominational choir in Kumasi, Ghana. We sing for the joy of it and to glorify God.'}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.24 }}
              className="mt-8 flex flex-wrap justify-center gap-3"
            >
              <Link to="/events" className="btn-primary">See upcoming events <ArrowRight size={16} /></Link>
              <Link to="/register" className="btn bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur hover:bg-white/20">
                Join the choir
              </Link>
              <Link to="/music" className="btn bg-transparent px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10">
                <PlayCircle size={17} /> Music Library
              </Link>
            </motion.div>
          </div>

          {/* Admin-Managed Hero Choir Photographs */}
          {managedHeroPhotos.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, delay: 0.3 }}
              className="mx-auto mt-12 max-w-4xl"
            >
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {managedHeroPhotos.map((img, i) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setHeroIdx(i)}
                    title={img.label}
                    className={`group relative overflow-hidden rounded-lg border transition-all duration-300 ${
                      i === safeHeroIdx
                        ? 'scale-[1.03] border-accent-400 ring-2 ring-accent-400/70 shadow-lg'
                        : 'border-white/20 opacity-80 hover:border-white/50 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={img.src}
                      alt={img.label}
                      className="aspect-[4/3] w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className={`absolute inset-x-0 bottom-0 h-1 transition-colors ${i === safeHeroIdx ? 'bg-brand-600' : 'bg-transparent'}`} />
                  </button>
                ))}
              </div>
              <p className="mt-2.5 text-center text-xs text-ink-300">{activeHero.label}</p>
            </motion.div>
          )}
        </div>
      </section>

      {/* About / Mission & Vision */}
      <section className="py-16 lg:py-20">
        <div className="container-app">
          <motion.div {...fadeUp} className="mx-auto mb-10 max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">About</p>
            <h2 className="mt-2 text-3xl font-bold sm:text-4xl">{cms.aboutHeading || 'About Adom Choir Kumasi'}</h2>
            <p className="mt-3 text-ink-500">{cms.aboutIntro}</p>
          </motion.div>
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">Mission</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{cms.mission}</p>
            </div>
            <div className="card p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent-700">Vision</p>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{cms.vision}</p>
            </div>
          </div>
          {homeAboutPhotos.length > 0 && (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {homeAboutPhotos.map((img) => (
                <div key={img.id} className="group overflow-hidden rounded-xl border border-ink-200 bg-white shadow-card">
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={img.src}
                      alt={img.label}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                  <p className="truncate px-3 py-2 text-xs font-medium text-ink-600">{img.label}</p>
                </div>
              ))}
            </div>
          )}
          <div className="mt-8 text-center">
            <Link to="/about" className="btn-secondary">About Adom Choir Kumasi <ChevronRight size={16} /></Link>
          </div>
        </div>
      </section>

      {/* Upcoming Events */}
      <section className="bg-ink-900 py-16 lg:py-20">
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
      </section>

      {/* Featured Music */}
      <section className="py-16 lg:py-20">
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
      </section>

      {/* Choir Song Videos */}
      {videos.length > 0 && (
        <section className="border-t border-ink-200 bg-white py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex items-end justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Media</p>
                <h2 className="mt-2 text-3xl font-bold">Choir Song Videos</h2>
                <p className="mt-1 text-sm text-ink-500">Watch the choir in concert.</p>
              </div>
              <Link to="/videos" className="btn-ghost"><Video size={16} /> Video Gallery</Link>
            </div>
            <VideoShowcasePlayer videos={videos} />
          </div>
        </section>
      )}

      {/* News & Announcements */}
      {news.length > 0 && (
        <section className="border-t border-ink-200 bg-ink-50 py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex items-end justify-between">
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
        </section>
      )}

      {/* Gallery Preview */}
      {photos.length > 0 && (
        <section className="py-16 lg:py-20">
          <div className="container-app">
            <div className="mb-8 flex items-end justify-between">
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
                    <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink-950/70 via-transparent to-transparent p-2.5 opacity-0 transition-opacity group-hover:opacity-100">
                      <p className="line-clamp-2 text-xs font-medium text-white">{p.caption}</p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </section>
      )}

      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/90 p-4" onClick={() => setLightboxPhoto(null)}>
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            className="absolute right-4 top-4 rounded-lg p-2 text-white/80 hover:bg-white/10 hover:text-white"
            aria-label="Close preview"
          >
            <X size={24} />
          </button>
          <div className="max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxPhoto.src} alt={lightboxPhoto.caption} className="max-h-[82vh] w-auto rounded-xl object-contain shadow-card-hover" />
            <p className="mt-2.5 text-center text-sm text-ink-200">{lightboxPhoto.caption}</p>
          </div>
        </div>
      )}

      {/* Join CTA */}
      <section className="relative overflow-hidden bg-brand-950 py-16">
        <div className="container-app relative text-center">
          <div className="mx-auto max-w-2xl">
            <Users size={36} className="mx-auto mb-3 text-accent-400" />
            <h2 className="text-3xl font-bold text-white">Join Adom Choir Kumasi</h2>
            <p className="mt-2 text-sm text-ink-200">
              Tell us about your singing experience and the part you enjoy singing.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/register" className="btn bg-white px-6 text-brand-700 hover:bg-ink-100">Apply for Membership</Link>
              <Link to="/voice-sections" className="btn border border-white/30 px-6 text-white hover:bg-white/10">Voice Sections</Link>
            </div>
          </div>
        </div>
      </section>

      {/* Donate + Newsletter */}
      <section className="py-16 lg:py-20">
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
      </section>
    </div>
  )
}
