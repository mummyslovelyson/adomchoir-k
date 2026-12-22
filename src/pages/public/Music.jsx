import { audioTracks } from '../../lib/audioTracks'
import { useState, useMemo, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Play, Pause, FileText, Download, Music as MusicIcon } from 'lucide-react'
import { getDB } from '../../lib/db'
import { posterImages } from '../../lib/images'
import { SearchInput, SelectFilter } from '../../components/ui/Table'
import { EmptyState, Modal } from '../../components/ui/Feedback'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { openPrintableReport } from '../../lib/utils'
import { Link } from 'react-router-dom'

function AudioPlayerItem({ song, isPlaying, onPlay, onViewLyrics, onDownloadScore }) {
  const recording = audioTracks(song).find(track => track.part === 'Full')
  const audioRef = useRef(null)
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const onTime = () => setProgress((audio.currentTime / (audio.duration || 1)) * 100)
    audio.addEventListener('timeupdate', onTime)
    return () => audio.removeEventListener('timeupdate', onTime)
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (isPlaying) audio.play().catch(() => onPlay(null))
    else audio.pause()
  }, [isPlaying, onPlay])

  const toggle = () => {
    if (isPlaying) {
      audioRef.current?.pause()
      onPlay(null)
    } else {
      onPlay(song.id)
    }
  }

  return (
    <div className="card flex items-center gap-4 p-4 transition-shadow hover:shadow-card-hover">
      <audio ref={audioRef} src={recording?.url} preload="none" onEnded={() => onPlay(null)} />
      <button
        disabled={!recording}
        title={recording ? song.title : "No recording available"}
        onClick={toggle}
        className={`flex disabled:opacity-40 h-12 w-12 shrink-0 items-center justify-center rounded-full text-white transition-colors ${
          isPlaying ? 'bg-brand-800' : 'bg-brand-600 hover:bg-brand-700'
        }`}
        aria-label={isPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
      >
        {isPlaying ? <Pause size={20} /> : <Play size={20} className="ml-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <h3 className="truncate font-semibold text-ink-900">{song.title}</h3>
          <span className="badge shrink-0 bg-ink-100 text-ink-600">{song.category}</span>
        </div>
        <p className="truncate text-sm text-ink-500">
          Composed by {song.composer}{song.arranger ? ` \u00B7 Arr. ${song.arranger}` : ''} \u00B7 {song.voice}
        </p>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-ink-100">
          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${isPlaying ? progress : 0}%` }} />
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <button onClick={() => onViewLyrics(song)} className="rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="View lyrics" title="View Lyrics">
          <FileText size={17} />
        </button>
        <button onClick={() => onDownloadScore(song)} className="rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Download sheet music" title="Sheet Music">
          <Download size={17} />
        </button>
      </div>
    </div>
  )
}

export default function Music() {
  const db = getDB()
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [playing, setPlaying] = useState(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [lyricsSong, setLyricsSong] = useState(null)

  const filtered = useMemo(() => {
    return db.songs.filter((s) => {
      if (!user && !s.public) return false
      if (category && s.category !== category) return false
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [db.songs, user, search, category])

  const categories = [...new Set(db.songs.map((s) => s.category))]

  const handleDownloadScore = (song) => {
    if (!user && !song.public) {
      pushToast('Please sign in to download member-only sheet music.', 'info')
      return
    }
    openPrintableReport(
      `${song.title} lyrics and score`,
      `<p><strong>Composer:</strong> ${song.composer} &middot; <strong>Arranger:</strong> ${song.arranger || 'Adom Choir'} &middot; <strong>Voicing:</strong> ${song.voice}</p>
       <pre style="white-space:pre-wrap;font-family:Georgia,serif;font-size:15px;margin-top:20px;line-height:1.8">${song.lyrics || song.description}</pre>`,
    )
    pushToast(`Prepared printable sheet for ${song.title}.`, 'success')
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Listen</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">Music Library</motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
            Choose a song to listen to, or browse our albums.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          <div className="mb-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {db.albums.map((album) => (
              <motion.div
                key={album.id}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                className="card group overflow-hidden"
              >
                <div className="relative h-52 overflow-hidden">
                  <img src={posterImages[album.cover] || posterImages.album1} alt={album.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                  <div className="absolute inset-0 flex items-end bg-gradient-to-t from-ink-950/80 to-transparent p-4">
                    <div>
                      <h3 className="text-lg font-bold text-white">{album.title}</h3>
                      <p className="text-xs text-ink-300">{album.year} &middot; {album.tracks} tracks</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <div className="sm:max-w-xs sm:flex-1">
              <SearchInput value={search} onChange={setSearch} placeholder="Search songs..." />
            </div>
            <div className="sm:w-52">
              <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
            </div>
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={MusicIcon} title="No songs found" message="Try adjusting your search or filters." />
          ) : (
            <div className="space-y-3">
              {filtered.map((song) => (
                <AudioPlayerItem
                  key={song.id}
                  song={song}
                  isPlaying={playing === song.id}
                  onPlay={setPlaying}
                  onViewLyrics={setLyricsSong}
                  onDownloadScore={handleDownloadScore}
                />
              ))}
            </div>
          )}

          {!user && (
            <div className="card mt-10 flex flex-col items-center gap-3 p-8 text-center">
              <MusicIcon size={28} className="text-brand-600" />
              <h3 className="text-lg font-semibold">Practising for rehearsal?</h3>
              <p className="max-w-md text-sm text-ink-500">
                Sign in for sheet music, lyrics and recordings of your voice part.
              </p>
              <Link to="/login" className="btn-primary mt-2">Member Login</Link>
            </div>
          )}
        </div>
      </section>

      <Modal open={Boolean(lyricsSong)} onClose={() => setLyricsSong(null)} title={lyricsSong ? `${lyricsSong.title} lyrics` : ''}>
        {lyricsSong && (
          <div className="space-y-4">
            <div className="text-xs text-ink-500">
              Composer: <strong>{lyricsSong.composer}</strong> &middot; Arranger: <strong>{lyricsSong.arranger || 'Adom Choir'}</strong> &middot; Voicing: <strong>{lyricsSong.voice}</strong>
            </div>
            <p className="text-sm text-ink-600">{lyricsSong.description}</p>
            <pre className="whitespace-pre-wrap rounded-xl bg-ink-50 p-4 font-sans text-sm leading-relaxed text-ink-800">
              {lyricsSong.lyrics || 'Lyrics aren’t available for this song yet.'}
            </pre>
          </div>
        )}
      </Modal>
    </div>
  )
}
