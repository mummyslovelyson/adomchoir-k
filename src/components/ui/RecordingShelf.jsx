import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDatabaseStore } from '../../lib/db'
import { getWorkspaceBase } from '../../lib/workspaces'
import { useAuthStore, hasPermission } from '../../lib/authStore'
import { getEmbedUrl, getYouTubeThumb, isDirectVideoUrl } from '../../lib/utils'
import { Modal } from './Feedback'
import { audioTracks } from '../../lib/audioTracks'

export default function RecordingShelf({ editSong, editVideo }) {
  const role = useAuthStore(s => s.user?.role)
  const base = getWorkspaceBase(role)
  const videos = useDatabaseStore(s => s.db.videos) || []
  const songs = useDatabaseStore(s => s.db.songs) || []
  const [playing, setPlaying] = useState(null)
  const tracks = songs.flatMap(song => audioTracks(song).map(track => ({ ...track, song })))
  return (
    <section aria-label="Recordings" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Videos ({videos.length})</h2>
        {!editVideo && hasPermission(role, 'media') &&
          <Link className="btn-secondary btn-sm" to={base + '/media?tab=videos'}>Manage videos</Link>}
      </div>
      {videos.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {videos.map(video => (
          <article className="card overflow-hidden" key={video.id}>
            <button type="button" onClick={() => setPlaying(video)} className="block w-full text-left">
              <img className="aspect-video w-full bg-ink-100 object-cover" alt="" loading="lazy"
                src={video.thumbnailUrl || getYouTubeThumb(video.url) || '/logo.svg'}
                onError={e => { if (e.currentTarget.getAttribute('src') !== '/logo.svg') e.currentTarget.src = '/logo.svg' }} />
              <span className="block px-4 pt-3 font-semibold">{video.title}</span>
            </button>
            <div className="flex flex-wrap items-center gap-3 px-4 pb-3 text-sm">
              <span className="mr-auto text-ink-600">{video.public === false ? 'Members only' : 'Public'}</span>
              <button className="btn-ghost btn-sm" onClick={() => setPlaying(video)}>Play</button>
              {editVideo && <button className="btn-secondary btn-sm" onClick={() => editVideo(video)}>Edit</button>}
            </div>
          </article>
        ))}
      </div> : <p>No videos have been added.</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Audio recordings ({tracks.length})</h2>
        {!editSong && hasPermission(role, 'music') &&
          <Link className="btn-secondary btn-sm" to={base + '/music'}>Manage recordings</Link>}
      </div>
      {tracks.length ? <div className="grid gap-3 xl:grid-cols-2">
        {tracks.map(({song,part,url}) => (
          <div className="card space-y-2 p-4" key={song.id + ':' + part}>
            <div className="flex items-center justify-between gap-2">
              <p className="font-semibold">{song.title} ({part})</p>
              {editSong && <button className="btn-secondary btn-sm" onClick={() => editSong(song)}>Edit</button>}
            </div>
            <audio controls preload="none" className="w-full" src={url} aria-label={song.title + ' ' + part} />
          </div>
        ))}
      </div> : <p className="text-sm text-ink-600">No recordings yet. In Music library, choose Add song and attach a recording or paste a direct audio link.</p>}
      <Modal open={!!playing} onClose={() => setPlaying(null)} title={playing?.title || 'Video'} size="lg">
        {playing && (isDirectVideoUrl(playing.url)
          ? <video controls autoPlay src={playing.url} className="aspect-video w-full" />
          : <iframe title={playing.title} src={getEmbedUrl(playing.url,true)} className="aspect-video w-full" allow="autoplay; fullscreen" allowFullScreen />)}
      </Modal>
    </section>
  )
}
