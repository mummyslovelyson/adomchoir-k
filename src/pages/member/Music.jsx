import { audioTracks } from '../../lib/audioTracks'
import { useState, useMemo, useRef, useEffect } from 'react'
import { Play, Pause, FileText, Download, Music as MusicIcon } from 'lucide-react'
import { getDB } from '../../lib/db'
import { openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, SearchInput, SelectFilter, Tabs } from '../../components/ui/Table'
import { EmptyState, Modal } from '../../components/ui/Feedback'

export default function MemberMusic() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const db = getDB()

  const memberRecord = (db.members || []).find(
    (m) => m.id === user?.memberId || m.email?.toLowerCase() === user?.email?.toLowerCase(),
  )
  const voice = memberRecord?.voice || user?.voice || 'Soprano'

  const [tab, setTab] = useState('assigned')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [activeTrack, setActiveTrack] = useState(null) // { songId, part }
  const [lyricsSong, setLyricsSong] = useState(null)
  const audioRef = useRef(null)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (activeTrack) audio.play().catch(() => {
      if (audio.getAttribute('src') === activeTrack.url) {
        setActiveTrack(null)
        pushToast('Could not play this recording. Check the audio link.', 'error')
      }
    })
    else audio.pause()
  }, [activeTrack, pushToast])

  const songs = useMemo(() => {
    return (db.songs || []).filter((s) => {
      if (tab === 'assigned') {
        const assigned = s.assignedTo?.includes('All') || s.assignedTo?.includes(voice)
        if (!assigned) return false
      }
      if (category && s.category !== category) return false
      if (search && !s.title.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [db.songs, tab, voice, category, search])

  const categories = [...new Set((db.songs || []).map((s) => s.category))]

  const togglePlay = (songId, part, url) => {
    if (activeTrack?.songId === songId && activeTrack?.part === part) {
      setActiveTrack(null)
    } else {
      setActiveTrack({ songId, part, url })
    }
  }

  const downloadSheet = (song) => {
    openPrintableReport(
      `${song.title} practice score`,
      `<p><strong>Composer:</strong> ${song.composer} &middot; <strong>Arranger:</strong> ${song.arranger || 'Adom Choir'} &middot; <strong>Sheet File:</strong> ${song.sheetMusic || 'SATB_Score.pdf'}</p>
       <pre style="white-space:pre-wrap;font-family:Georgia,serif;font-size:15px;margin-top:20px;line-height:1.8">${song.lyrics || song.description}</pre>`,
    )
    pushToast(`Downloaded practice sheet for ${song.title}.`, 'success')
  }

  return (
    <div className="space-y-6">
      <audio
        ref={audioRef}
        src={activeTrack?.url}
        preload="none"
        onEnded={() => setActiveTrack(null)}
      />

      <PageHeader title="Practice music" subtitle={`Practise your ${voice.toLowerCase()} part with recordings, lyrics and sheet music.`} />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'assigned', label: `Assigned to ${voice}` },
          { id: 'all', label: 'Full Choir Repertoire' },
        ]}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="sm:max-w-xs sm:flex-1">
          <SearchInput value={search} onChange={setSearch} placeholder="Search repertoire..." />
        </div>
        <div className="sm:w-52">
          <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Categories" />
        </div>
      </div>

      {songs.length === 0 ? (
        <EmptyState icon={MusicIcon} title="No songs match your filters" message="Try switching tabs or clearing your search." />
      ) : (
        <div className="space-y-4">
          {songs.map((song) => {
            const parts = audioTracks(song)
            return (
              <div key={song.id} className="card p-5">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-bold text-ink-900">{song.title}</h3>
                      <span className="badge bg-ink-100 text-ink-600">{song.category}</span>
                      {song.assignedEvent && <span className="badge bg-brand-50 text-brand-700">{song.assignedEvent}</span>}
                    </div>
                    <p className="mt-1 text-sm text-ink-500">
                      {song.composer}{song.arranger ? ` \u00B7 Arr. ${song.arranger}` : ''} &middot; {song.voice}
                    </p>
                    <p className="mt-1 text-xs text-ink-500">{song.description}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button onClick={() => setLyricsSong(song)} className="btn-secondary btn-sm">
                      <FileText size={14} /> Lyrics
                    </button>
                    <button onClick={() => downloadSheet(song)} className="btn-secondary btn-sm">
                      <Download size={14} /> Sheet Music
                    </button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
                  {!parts.length && <span className="text-sm text-ink-500">No recording available.</span>}
                  {parts.map(({part, url}) => {
                    const isCurrent = activeTrack?.songId === song.id && activeTrack?.part === part
                    const isMyVoice = part === voice
                    return (
                      <button
                        key={part}
                        onClick={() => togglePlay(song.id, part, url)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          isCurrent
                            ? 'bg-brand-700 text-white'
                            : isMyVoice
                              ? 'bg-brand-50 text-brand-800 ring-1 ring-brand-300 hover:bg-brand-100'
                              : 'bg-ink-100 text-ink-700 hover:bg-ink-200'
                        }`}
                      >
                        {isCurrent ? <Pause size={13} /> : <Play size={13} />}
                        {part} Practice
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={Boolean(lyricsSong)} onClose={() => setLyricsSong(null)} title={lyricsSong ? `${lyricsSong.title} lyrics` : ''}>
        {lyricsSong && (
          <pre className="whitespace-pre-wrap rounded-xl bg-ink-50 p-4 font-sans text-sm leading-relaxed text-ink-800">
            {lyricsSong.lyrics || 'No lyrics attached yet.'}
          </pre>
        )}
      </Modal>
    </div>
  )
}
