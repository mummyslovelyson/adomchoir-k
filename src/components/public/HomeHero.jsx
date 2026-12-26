import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, Play, Pause } from '@phosphor-icons/react'
import './HomeHero.css'

export default function HomeHero({ cms, heroSlides }) {
  const reduced = useReducedMotion()
  const [heroIdx, setHeroIdx] = useState(0)
  const safeHeroIdx = heroIdx % (heroSlides.length || 1)
  const activeHero = heroSlides[safeHeroIdx]
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const move = delta => {
    setPaused(true)
    setHeroIdx((safeHeroIdx + delta + heroSlides.length) % heroSlides.length)
  }

  useEffect(() => {
    if (paused || heroSlides.length <= 1) return undefined
    const timer = setInterval(() => {
      setHeroIdx((prev) => (prev + 1) % heroSlides.length)
    }, 8000)
    return () => clearInterval(timer)
  }, [heroSlides.length, paused])

  return (
    <section className="home-hero" aria-label="Welcome to Adom Choir Kumasi">
      <div className="hero-background" aria-hidden="true">
        {heroSlides.map((image, i) => (
          <motion.img
            key={image.id}
            src={image.src}
            alt=""
            loading={i === 0 ? 'eager' : 'lazy'}
            initial={false}
            animate={{ opacity: i === safeHeroIdx ? 1 : 0 }}
            transition={{ duration: reduced ? 0 : 0.8, ease: 'easeInOut' }}
          />
        ))}
      </div>
      <div className="choir-copy">
        <p className="choir-kicker"><span aria-hidden="true" />Kumasi, Ghana &nbsp; &middot; &nbsp; Est. 2017</p>
        <h1>{cms.heroHeadline || 'Adom Choir Kumasi'}</h1>
        <p className="choir-lead">{cms.heroSubtitle || 'We sing hymns and choral music in Kumasi, Ghana, to glorify God.'}</p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link to="/music" className="choir-listen"><Play weight="fill" size={18} /> Hear the choir</Link>
          <Link to="/events" className="choir-events hero-events">Upcoming events <ArrowRight size={18} /></Link>
        </div>
      </div>
      {activeHero && (
        <figure className="hero-controls" aria-label="Choir photographs">
          <figcaption>
            <span className="min-w-0" aria-live={paused ? 'polite' : 'off'}>{activeHero.label}</span>
            {heroSlides.length > 1 && (
              <div className="flex shrink-0 items-center gap-2">
                <button aria-label="Previous photograph" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
                <span className="text-xs tabular-nums">{safeHeroIdx + 1} / {heroSlides.length}</span>
                <button aria-label="Next photograph" onClick={() => move(1)}><ArrowRight size={18} /></button>
                <button aria-label={paused ? 'Start slideshow' : 'Pause slideshow'} onClick={() => setPaused(!paused)}>
                  {paused ? <Play size={16} /> : <Pause size={16} />}
                </button>
              </div>
            )}
          </figcaption>
        </figure>
      )}
    </section>
  )
}
