import { useState, useMemo } from 'react'
import { motion } from 'framer-motion'
import { Play, X, Video, Star } from 'lucide-react'
import { getDB } from '../../lib/db'
import { getEmbedUrl, getYouTubeThumb, isDirectVideoUrl } from '../../lib/utils'
import { SearchInput, SelectFilter } from '../../components/ui/Table'
import { EmptyState } from '../../components/ui/Feedback'
import { galleryImages, choirVideos } from '../../lib/images'
import { useAuthStore } from '../../lib/authStore'

export default function Videos() {
  const db = getDB()
  const user = useAuthStore((s) => s.user)
  const [active, setActive] = useState(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')

  const hasManagedVideos = (db.videos || []).length > 0
  const dbVideos = (db.videos || []).filter((v) => user || v.public !== false)
  const allVideos = hasManagedVideos ? dbVideos : choirVideos
  const categories = [...new Set(allVideos.map((v) => v.category))]
  const filtered = useMemo(
    () =>
      allVideos.filter((v) => {
        if (category && v.category !== category) return false
        if (search && !v.title.toLowerCase().includes(search.toLowerCase())) return false
        return true
      }),
    [allVideos, search, category],
  )

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Watch</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">Video Gallery</motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
            Performances, music videos and stories from the choir — straight from the stage.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row">
            <div className="sm:max-w-xs sm:flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search videos..." />
            </div>
            <div className="sm:w-52">
              <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={Video} title="No videos found" message="Try adjusting your search or filters." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((video, i) => {
                const fallbackThumb = galleryImages[(video.thumb ?? i) % galleryImages.length]
                const thumbSrc = video.thumbnailUrl || getYouTubeThumb(video.url) || fallbackThumb
                return (
                <motion.button
                  key={video.id}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06 }}
                  onClick={() => setActive(video)}
                  className="group text-left"
                >
                  <div className="relative overflow-hidden rounded-xl shadow-card transition-shadow hover:shadow-card-hover">
                    <img
                      src={thumbSrc}
                      alt={video.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackThumb
                      }}
                      className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-ink-950/30 transition-colors group-hover:bg-ink-950/50">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/90 text-brand-800 shadow-lg transition-transform group-hover:scale-110">
                        <Play size={24} className="ml-1" />
                      </div>
                    </div>
                    <span className="absolute left-3 top-3 rounded-full bg-ink-950/70 px-3 py-1 text-xs font-semibold text-white backdrop-blur">
                      {video.category}
                    </span>
                    {video.featured && (
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                        <Star size={11} /> Featured
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-semibold text-ink-900 group-hover:text-brand-700">{video.title}</h3>
                  <p className="text-sm text-ink-500">{video.description}</p>
                </motion.button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setActive(null)}>
          <div className="absolute inset-0 bg-ink-950/85 animate-fade-in-slow" />
          <div className="relative w-full max-w-4xl animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{active.title}</h3>
                <p className="text-sm text-ink-400">{active.description}</p>
              </div>
              <button onClick={() => setActive(null)} className="rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close">
                <X size={22} />
              </button>
            </div>
            <div className="flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-ink-900">
              {isDirectVideoUrl(active.url) ? (
                <video src={active.url} controls autoPlay className="h-full w-full object-contain" />
              ) : getEmbedUrl(active.url, true) ? (
                <iframe
                  src={getEmbedUrl(active.url, true)}
                  title={active.title}
                  className="h-full w-full"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="p-6 text-center">
                  <Play size={48} className="mx-auto text-brand-400" />
                  <p className="mt-3 text-sm text-ink-300">{active.title}</p>
                  <p className="mt-1 text-xs text-ink-500">External video stream ready — configure Cloudinary or YouTube embed URL in Media Manager.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
