import { musicLink, prepareMusicFile } from '../../lib/musicFiles'
import RecordingShelf from '../../components/ui/RecordingShelf'
import { api, getApiError } from '../../lib/api'
import { useState } from 'react'
import { Music as MusicIcon, Plus, Edit, Trash2, Lock, Globe } from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'

export default function AdminMusic() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('songs')
  const [editingSong, setEditingSong] = useState(null)
  const [editingAlbum, setEditingAlbum] = useState(null)
  const [deletingSong, setDeletingSong] = useState(null)

  const canCreate = hasPermission(user?.role, 'music', 'create')
  const canEdit = hasPermission(user?.role, 'music', 'edit')
  const canDelete = hasPermission(user?.role, 'music', 'delete')

  const [uploading, setUploading] = useState('')
  const attachFile = async (input, score = false) => {
    const file = input.files?.[0]
    if (!file || uploading) return
    input.value = ''
    setUploading(score ? 'PDF score' : 'recording')
    try {
      const body = await prepareMusicFile(file, score)
      const response = await api.post(score ? '/media/upload' : '/media/recordings', body, {
        headers: { 'Content-Type': undefined },
      })
      const url = musicLink(response.data?.data?.url)
      if (!url) throw new Error('The upload did not return a file link. Try again.')
      setEditingSong(current => current && {
        ...current, ...(score ? { sheetUrl: url, sheetMusic: url } : { audioUrl: url }),
      })
      pushToast('File attached. Save the song to keep your changes.', 'success')
    } catch (error) {
      pushToast(error.isAxiosError ? getApiError(error, 'Upload failed. Try a smaller file or paste a direct link.') : error.message, 'error')
    } finally { setUploading('') }
  }

  const saveSong = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    if (uploading) return
    if (editingSong.audioUrl?.trim() && !musicLink(editingSong.audioUrl)) {
      pushToast('Enter a direct recording link beginning with https://.', 'error')
      return
    }
    const sheet = (editingSong.sheetUrl || editingSong.sheetMusic || '').trim()
    const original = latestDB.songs?.find(song => song.id === editingSong.id)
    if (sheet && !musicLink(sheet) && sheet !== (original?.sheetUrl || original?.sheetMusic)) {
      pushToast('Upload the PDF or enter a direct link to the score.', 'error')
      return
    }
    const isNew = !editingSong.id
    const assignedTo = typeof editingSong.assignedToText === 'string'
      ? editingSong.assignedToText.split(',').map((s) => s.trim()).filter(Boolean)
      : editingSong.assignedTo || ['All']

    const record = {
      ...editingSong,
      id: editingSong.id || uid('sng'),
      albumId: editingSong.albumId || null,
      sheetUrl: sheet,
      sheetMusic: sheet,
      audioUrl: editingSong.audioUrl?.trim() || '',
      assignedTo: assignedTo.length ? assignedTo : ['All'],
      practiceTracks: editingSong.practiceTracks || {},
    }
    delete record.assignedToText

    if (isNew) {
      latestDB.songs = [record, ...(latestDB.songs || [])]
    } else {
      latestDB.songs = (latestDB.songs || []).map((s) => (s.id === record.id ? record : s))
    }
    setDB(latestDB)
    logAudit(user, isNew ? 'SONG_ADDED' : 'SONG_UPDATED', record.title, `Visibility: ${record.public ? 'Public' : 'Members Only'}`, 'Music')
    setEditingSong(null)
    pushToast('Song saved.', 'success')
  }

  const removeSong = () => {
    if (!deletingSong) return
    const latestDB = getDB()
    latestDB.songs = (latestDB.songs || []).filter((s) => s.id !== deletingSong.id)
    setDB(latestDB, { songs: [deletingSong.id] })
    logAudit(user, 'SONG_DELETED', deletingSong.title, '', 'Music')
    setDeletingSong(null)
    pushToast('Song removed.', 'success')
  }

  const saveAlbum = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editingAlbum.id
    const record = { ...editingAlbum, id: editingAlbum.id || uid('alb'), tracks: Number(editingAlbum.tracks || 0), year: Number(editingAlbum.year || 2026) }
    if (isNew) latestDB.albums = [record, ...(latestDB.albums || [])]
    else latestDB.albums = (latestDB.albums || []).map((a) => (a.id === record.id ? record : a))
    setDB(latestDB)
    setEditingAlbum(null)
    pushToast('Album saved.', 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Music library"
        subtitle="Add sheet music and recordings, then choose who can see them."
        actions={
          canCreate && (
            <>
              <button onClick={() => setEditingAlbum({ title: '', year: 2026, tracks: 8, cover: 'album1' })} className="btn-secondary btn-sm">
                <Plus size={15} /> Add Album
              </button>
              <button
                onClick={() => setEditingSong({ albumId: '', title: '', composer: '', arranger: 'Adom Choir', category: 'Ghanaian Choral', voice: 'SATB', release: new Date().toISOString().slice(0, 10), public: false, description: '', lyrics: '', sheetUrl: '', sheetMusic: '', audioUrl: '', assignedEvent: '', assignedToText: 'All' })}
                className="btn-primary btn-sm"
              >
                <Plus size={15} /> Add Song
              </button>
            </>
          )
        }
      />

      <RecordingShelf editSong={canEdit ? song => setEditingSong({ ...song, assignedToText: (song.assignedTo || ['All']).join(', ') }) : null} />
      <Tabs active={tab} onChange={setTab} tabs={[{ id: 'songs', label: `Songs (${(dbState.songs || []).length})` }, { id: 'albums', label: `Albums (${(dbState.albums || []).length})` }]} />

      {tab === 'songs' && (
        <DataTable
          columns={[
            { key: 'title', label: 'Title', sortable: true, render: (s) => <div><p className="font-semibold text-ink-900">{s.title}</p><p className="text-xs text-ink-400">{s.composer} &middot; Arr. {s.arranger}</p></div> },
            { key: 'category', label: 'Category', sortable: true },
            { key: 'voice', label: 'Voicing' },
            { key: 'files', label: 'Files', render: song =>
              [song.audioUrl && 'Audio', musicLink(song.sheetUrl || song.sheetMusic) && 'PDF'].filter(Boolean).join(' / ') || 'None' },
            { key: 'assignedEvent', label: 'Assigned Event', render: (s) => <span className="text-xs">{s.assignedEvent || 'Unassigned'}</span> },
            {
              key: 'public',
              label: 'Visibility',
              render: (s) => (
                <span className={`badge ${s.public ? 'bg-accent-100 text-accent-800' : 'bg-ink-100 text-ink-700'}`}>
                  {s.public ? <Globe size={11} /> : <Lock size={11} />}
                  {s.public ? 'Public' : 'Members Only'}
                </span>
              ),
            },
          ]}
          data={dbState.songs || []}
          actions={(s) => (
            <div className="inline-flex gap-1">
              {canEdit && (
                <button
                  onClick={() => setEditingSong({ ...s, assignedToText: (s.assignedTo || ['All']).join(', ') })}
                  className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100"
                >
                  <Edit size={15} />
                </button>
              )}
              {canDelete && (
                <button onClick={() => setDeletingSong(s)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50">
                  <Trash2 size={15} />
                </button>
              )}
            </div>
          )}
        />
      )}

      {tab === 'albums' && (
        <div className="space-y-3">
          {(dbState.albums || []).map((a) => (
            <div key={a.id} className="card flex items-center justify-between p-5">
              <div>
                <h3 className="font-bold text-ink-900">{a.title}</h3>
                <p className="text-xs text-ink-500">{a.year} &middot; {a.tracks} tracks</p>
              </div>
              {canEdit && (
                <button onClick={() => setEditingAlbum({ ...a })} className="btn-ghost btn-sm"><Edit size={14} /></button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(editingSong)} onClose={() => { if (!uploading) setEditingSong(null) }} title={editingSong?.id ? 'Edit Song' : 'Add a song'} size="lg">
        {editingSong && (
          <form onSubmit={saveSong} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Song Title</label>
                <input value={editingSong.title} onChange={(e) => setEditingSong({ ...editingSong, title: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Category</label>
                <select value={editingSong.category} onChange={(e) => setEditingSong({ ...editingSong, category: e.target.value })} className="input">
                  <option value="Ghanaian Choral">Ghanaian Choral</option>
                  <option value="Classical">Classical</option>
                  <option value="Contemporary">Contemporary</option>
                  <option value="Original">Original</option>
                  <option value="Hymn">Hymn</option>
                </select>
              </div>
              <div>
                <label className="label">Composer</label>
                <input value={editingSong.composer} onChange={(e) => setEditingSong({ ...editingSong, composer: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Arranger</label>
                <input value={editingSong.arranger || ''} onChange={(e) => setEditingSong({ ...editingSong, arranger: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Voicing</label>
                <input value={editingSong.voice} onChange={(e) => setEditingSong({ ...editingSong, voice: e.target.value })} className="input" placeholder="SATB" />
              </div>
              <div>
                <label className="label">Who should practise this?</label>
                <input value={editingSong.assignedToText} onChange={(e) => setEditingSong({ ...editingSong, assignedToText: e.target.value })} className="input" placeholder="All, Soprano, Alto..." />
              </div>
              <div>
                <label className="label">Event (optional)</label>
                <input value={editingSong.assignedEvent || ''} onChange={(e) => setEditingSong({ ...editingSong, assignedEvent: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Album (Optional)</label>
                <select value={editingSong.albumId || ''} onChange={(e) => setEditingSong({ ...editingSong, albumId: e.target.value })} className="input">
                  <option value="">No Album</option>
                  {(dbState.albums || []).map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <p className="label">Practice files</p>
                <p className="mb-3 text-sm text-ink-600">Attach either file or both. Up to 10 MB each. Members can download the files after you save.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0 space-y-2">
                    <label className="label">Choir recording (MP3 or WAV)
                      <input type="file" accept=".mp3,.wav" disabled={!!uploading} className="input mt-1" onChange={e => attachFile(e.target)} />
                    </label>
                    <label className="label">Audio link
                      <input className="input mt-1" placeholder="https://.../track.mp3" disabled={!!uploading}
                        value={editingSong.audioUrl || ''} onChange={e => setEditingSong({ ...editingSong, audioUrl: e.target.value })}/>
                    </label>
                    {musicLink(editingSong.audioUrl) && <audio controls className="w-full" preload="none" src={editingSong.audioUrl}/>}
                  </div>
                  <div className="min-w-0 space-y-2">
                    <label className="label">Music score (PDF)
                      <input type="file" accept=".pdf,application/pdf" disabled={!!uploading} className="input mt-1" onChange={e => attachFile(e.target, true)} />
                    </label>
                    <label className="label">Score link
                      <input className="input mt-1" placeholder="https://.../score.pdf" disabled={!!uploading}
                        value={editingSong.sheetUrl || editingSong.sheetMusic || ''}
                        onChange={e => setEditingSong({ ...editingSong, sheetUrl: e.target.value, sheetMusic: e.target.value })}/>
                    </label>
                    {musicLink(editingSong.sheetUrl || editingSong.sheetMusic) &&
                      <a className="text-sm font-semibold text-brand-700 underline" href={musicLink(editingSong.sheetUrl || editingSong.sheetMusic)} target="_blank" rel="noopener noreferrer">Preview PDF</a>}
                  </div>
                </div>
                {uploading && <p role="status">Uploading {uploading}...</p>}
              </div>
            </div>
            <div>
              <label className="label">Description</label>
              <input value={editingSong.description || ''} onChange={(e) => setEditingSong({ ...editingSong, description: e.target.value })} className="input" />
            </div>
            <div>
              <p className="label">Practice recordings by voice section (optional)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {['Soprano', 'Alto', 'Tenor', 'Bass'].map(part => (
                  <label key={part} className="label">
                    {part}
                    <input
                      type="url"
                      placeholder="https://.../track.mp3"
                      value={typeof editingSong.practiceTracks?.[part] === 'string' ? editingSong.practiceTracks[part] : ''}
                      onChange={e => setEditingSong({
                        ...editingSong,
                        practiceTracks: { ...editingSong.practiceTracks, [part]: e.target.value },
                      })}
                      className="input mt-1"
                    />
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Lyrics</label>
              <textarea rows={4} value={editingSong.lyrics || ''} onChange={(e) => setEditingSong({ ...editingSong, lyrics: e.target.value })} className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={Boolean(editingSong.public)} onChange={(e) => setEditingSong({ ...editingSong, public: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Share on the public website. Leave unticked for members only.
            </label>
            <button type="submit" disabled={!!uploading} className="btn-primary w-full"><MusicIcon size={15} /> Save Song</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editingAlbum)} onClose={() => setEditingAlbum(null)} title="Album Details" size="sm">
        {editingAlbum && (
          <form onSubmit={saveAlbum} className="space-y-4">
            <div>
              <label className="label">Album Title</label>
              <input value={editingAlbum.title} onChange={(e) => setEditingAlbum({ ...editingAlbum, title: e.target.value })} className="input" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Release Year</label>
                <input type="number" value={editingAlbum.year} onChange={(e) => setEditingAlbum({ ...editingAlbum, year: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Tracks</label>
                <input type="number" value={editingAlbum.tracks} onChange={(e) => setEditingAlbum({ ...editingAlbum, tracks: e.target.value })} className="input" required />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">Save Album</button>
          </form>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deletingSong)} onClose={() => setDeletingSong(null)} onConfirm={removeSong} title="Delete Song" message={`Delete "${deletingSong?.title}" from the library?`} confirmLabel="Delete" />
    </div>
  )
}
