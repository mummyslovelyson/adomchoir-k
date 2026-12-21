import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { X, ChevronLeft, ChevronRight, Images, Download, Video } from 'lucide-react'
import { galleryAssetCatalog, choirVideos, resolveGalleryPhotoSrc } from '../../lib/images'
import { getDB } from '../../lib/db'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { EmptyState } from '../../components/ui/Feedback'
import VideoShowcasePlayer from '../../components/public/VideoShowcasePlayer'

export default function Gallery() {
  const db = getDB()
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [lightbox, setLightbox] = useState(null)
  const [album, setAlbum] = useState('')
  const [mediaView, setMediaView] = useState('all')

  const albums = db.galleryAlbums || []
  const sourcePhotos = (db.galleryPhotos || []).length > 0
    ? db.galleryPhotos
    : galleryAssetCatalog.map((item, idx) => ({
        id: `asset-${idx + 1}`,
        albumId: '',
        caption: item.caption,
        imageIndex: item.index,
        downloadAllowed: true,
        visible: true,
      }))

  const photos = sourcePhotos
    .filter((p) => p.visible !== false && (!album || p.albumId === album))
    .map((p, i) => ({
      ...p,
      src: resolveGalleryPhotoSrc(p, i),
    }))

  const hasManagedVideos = (db.videos || []).length > 0
  const dbVideos = (db.videos || []).filter((v) => user || v.public !== false)
  const videos = hasManagedVideos ? dbVideos : choirVideos

  const next = useCallback(() => setLightbox((l) => (l === null ? null : (l + 1) % photos.length)), [photos.length])
  const prev = useCallback(() => setLightbox((l) => (l === null ? null : (l - 1 + photos.length) % photos.length)), [photos.length])

  const handleDownload = (photo) => {
    if (!photo.downloadAllowed) {
      pushToast('Downloads are restricted for this photograph.', 'info')
      return
    }
    const link = document.createElement('a')
    link.href = photo.src
    link.target = '_blank'
    link.download = `${photo.caption || 'adom-choir-photo'}.jpg`
    link.click()
    pushToast('Opening image for download.', 'success')
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Gallery</motion.p>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">Photos &amp; Song Videos</motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
              Choir photographs, stage ministrations, and music videos playable directly on the website.
            </motion.p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All Media' },
              { id: 'videos', label: `Videos (${videos.length})` },
              { id: 'photos', label: `Photos (${photos.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMediaView(tab.id)}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  mediaView === tab.id ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Videos Section Inside Gallery */}
      {(mediaView === 'all' || mediaView === 'videos') && videos.length > 0 && (
        <section className="border-b border-ink-200 bg-ink-50 py-12 lg:py-16">
          <div className="container-app">
            <div className="mb-6 flex items-center gap-2 text-brand-600">
              <Video size={20} />
              <h2 className="text-2xl font-bold text-ink-900">Choir Song Videos</h2>
            </div>
            <VideoShowcasePlayer videos={videos} />
          </div>
        </section>
      )}

      {/* Photos Section Inside Gallery */}
      {(mediaView === 'all' || mediaView === 'photos') && (
        <section className="py-12 lg:py-16">
          <div className="container-app">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-brand-600">
                <Images size={20} />
                <h2 className="text-2xl font-bold text-ink-900">Photo Moments</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setAlbum('')}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${album === '' ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
                >
                  All Photos
                </button>
                {albums.map((a) => (
                  <button
                    key={a.id}
                    onClick={() => setAlbum(a.id)}
                    className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${album === a.id ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
                  >
                    {a.title}
                  </button>
                ))}
              </div>
            </div>

            {photos.length === 0 ? (
              <EmptyState icon={Images} title="No photos in this album" message="Photos added by the Media Manager will appear here." />
            ) : (
              <div className="columns-2 gap-3 sm:columns-3 lg:columns-4">
                {photos.map((photo, i) => (
                  <motion.button
                    key={photo.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    viewport={{ once: true }}
                    transition={{ delay: (i % 8) * 0.04 }}
                    onClick={() => setLightbox(i)}
                    className="group relative mb-3 block w-full overflow-hidden rounded-lg text-left"
                  >
                    <img
                      src={photo.src}
                      alt={photo.caption || `Adom Choir photo ${i + 1}`}
                      loading="lazy"
                      className={`w-full object-cover object-top transition-transform duration-500 group-hover:scale-105 ${i % 3 === 0 ? 'aspect-[3/4]' : i % 3 === 1 ? 'aspect-square' : 'aspect-[4/3]'}`}
                    />
                    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-ink-950/70 via-transparent to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100">
                      <p className="text-xs font-medium text-white">{photo.caption}</p>
                    </div>
                  </motion.button>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {lightbox !== null && photos[lightbox] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/95 p-4" onClick={() => setLightbox(null)}>
          <button className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" onClick={(e) => { e.stopPropagation(); prev() }} aria-label="Previous">
            <ChevronLeft size={24} />
          </button>
          <button className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white hover:bg-white/20" onClick={(e) => { e.stopPropagation(); next() }} aria-label="Next">
            <ChevronRight size={24} />
          </button>
          <button className="absolute right-4 top-4 rounded-lg p-2 text-white/70 hover:bg-white/10 hover:text-white" onClick={() => setLightbox(null)} aria-label="Close">
            <X size={24} />
          </button>
          <div className="max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <img src={photos[lightbox].src} alt={photos[lightbox].caption} className="max-h-[78vh] w-auto rounded-xl object-contain shadow-card-hover" />
            <div className="mt-3 flex items-center justify-between gap-4 text-sm text-ink-300">
              <span>{photos[lightbox].caption} ({lightbox + 1} of {photos.length})</span>
              {photos[lightbox].downloadAllowed && (
                <button onClick={() => handleDownload(photos[lightbox])} className="btn-secondary btn-sm">
                  <Download size={14} /> Download
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
