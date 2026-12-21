import { useState } from 'react'
import { Play } from 'lucide-react'
import { galleryImages } from '../../lib/images'
import { getEmbedUrl, getYouTubeThumb, isDirectVideoUrl } from '../../lib/utils'

/**
 * Shared inline embedded video player + selectable playlist cards for public pages.
 */
export default function VideoShowcasePlayer({ videos }) {
  const [activeVideoId, setActiveVideoId] = useState(null)
  const [playVideoNow, setPlayVideoNow] = useState(false)

  if (!videos || videos.length === 0) return null
  const selectedVideo = videos.find((v) => v.id === activeVideoId) || videos[0]
  if (!selectedVideo) return null

  return (
    <div>
      {/* Inline Embedded Player — Plays Directly Within Website */}
      <div className="overflow-hidden rounded-2xl border border-ink-200 bg-ink-950 shadow-card">
        <div className="aspect-video w-full">
          {isDirectVideoUrl(selectedVideo.url) ? (
            <video
              key={`${selectedVideo.id}-${playVideoNow ? 'play' : 'idle'}`}
              src={selectedVideo.url}
              controls
              autoPlay={playVideoNow}
              className="h-full w-full object-contain"
            />
          ) : (
            <iframe
              key={`${selectedVideo.id}-${playVideoNow ? 'play' : 'idle'}`}
              src={getEmbedUrl(selectedVideo.url, playVideoNow)}
              title={selectedVideo.title}
              className="h-full w-full"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 bg-ink-900 px-5 py-3.5 text-white">
          <div>
            <h3 className="text-sm font-semibold sm:text-base">{selectedVideo.title}</h3>
            <p className="text-xs text-ink-300">{selectedVideo.description}</p>
          </div>
          <span className="badge bg-brand-600 text-white">{selectedVideo.category}</span>
        </div>
      </div>

      {/* Selectable Video Playlist Cards */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v, i) => {
          const isSelected = selectedVideo.id === v.id
          const fallbackThumb = galleryImages[(v.thumb ?? i) % galleryImages.length]
          const thumbSrc = v.thumbnailUrl || getYouTubeThumb(v.url) || fallbackThumb
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                setActiveVideoId(v.id)
                setPlayVideoNow(true)
              }}
              className={`group overflow-hidden rounded-xl border bg-white text-left shadow-card transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
                isSelected ? 'border-brand-600 ring-2 ring-brand-600/30' : 'border-ink-200'
              }`}
            >
              <div className="relative aspect-video overflow-hidden bg-ink-900">
                <img
                  src={thumbSrc}
                  alt={v.title}
                  onError={(e) => {
                    e.currentTarget.src = fallbackThumb
                  }}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-ink-950/35 transition-colors group-hover:bg-ink-950/50">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform group-hover:scale-110 ${
                    isSelected ? 'bg-brand-600 text-white' : 'bg-white/95 text-brand-700'
                  }`}>
                    <Play size={19} className="ml-0.5" />
                  </span>
                </div>
                {isSelected && (
                  <span className="absolute left-3 top-3 rounded-full bg-brand-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                    Playing Here
                  </span>
                )}
              </div>
              <div className="p-4">
                <span className="badge bg-brand-50 text-brand-700">{v.category}</span>
                <h3 className="mt-2 line-clamp-1 font-semibold text-ink-900 group-hover:text-brand-700">{v.title}</h3>
                <p className="mt-1 line-clamp-1 text-xs text-ink-500">{v.description}</p>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
