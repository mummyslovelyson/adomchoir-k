import RecordingShelf from '../../components/ui/RecordingShelf'
import { useSearchParams } from 'react-router-dom'
import { useState } from 'react'
import {
  Plus, Trash2, Eye, EyeOff, Star, Newspaper, Video, Image as ImageIcon,
  Pencil, Play, FolderOpen, Upload, Sparkles, BookOpen,
} from 'lucide-react'
import { getDB, setDB, uid, logAudit, useDatabaseStore } from '../../lib/db'
import { galleryImages, resolveGalleryPhotoSrc } from '../../lib/images'
import { formatDate, getEmbedUrl, getYouTubeThumb, isDirectVideoUrl } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const blankPhoto = (albumId = '') => ({
  id: null,
  albumId,
  caption: '',
  imageUrl: '',
  imageIndex: 0,
  downloadAllowed: true,
  visible: true,
  showInHero: false,
  showInAbout: false,
})

const blankVideo = () => ({
  id: null,
  title: '',
  category: 'Music Videos',
  description: '',
  url: '',
  thumbnailUrl: '',
  public: true,
  featured: true,
})

const blankArticle = () => ({
  id: null,
  title: '',
  category: 'Events',
  excerpt: '',
  status: 'Published',
})

export default function AdminMedia() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [params, setParams] = useSearchParams()
  const tab = ['photos','videos','albums','news'].includes(params.get('tab')) ? params.get('tab') : 'photos'
  const setTab = tab => setParams({ tab }, { replace: true })
  const [albumFilter, setAlbumFilter] = useState('')
  const [placementFilter, setPlacementFilter] = useState('all')

  const [photoModal, setPhotoModal] = useState(false)
  const [videoModal, setVideoModal] = useState(false)
  const [previewVideo, setPreviewVideo] = useState(null)
  const [newsModal, setNewsModal] = useState(false)
  const [albumModal, setAlbumModal] = useState(false)

  const [photoForm, setPhotoForm] = useState(() => blankPhoto(dbState.galleryAlbums?.[0]?.id || ''))
  const [videoForm, setVideoForm] = useState(() => blankVideo())
  const [newsForm, setNewsForm] = useState(() => blankArticle())
  const [albumForm, setAlbumForm] = useState({ id: null, title: '' })

  const persistDB = (updater, toastMsg, removals) => {
    const latestDB = getDB()
    updater(latestDB)
    setDB(latestDB, removals)
    if (toastMsg) pushToast(toastMsg, 'success')
    return latestDB
  }

  const handleImageFile = (file, onLoad) => {
    if (!file) return
    if (file.size > 3 * 1024 * 1024) {
      pushToast('Choose an image smaller than 3 MB.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => onLoad(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  const handleVideoFile = (file, onLoad) => {
    if (!file) return
    if (file.size > 8 * 1024 * 1024) {
      pushToast('Choose a video smaller than 8 MB or paste a link to it.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () => onLoad(String(reader.result || ''))
    reader.readAsDataURL(file)
  }

  // --- Photos ---
  const openCreatePhoto = () => {
    setPhotoForm(blankPhoto(dbState.galleryAlbums?.[0]?.id || ''))
    setPhotoModal(true)
  }

  const openEditPhoto = (p) => {
    const raw = String(p.imageUrl || '')
    const isAssetRef = raw.startsWith('asset:')
    const parsedIdx = isAssetRef ? Number.parseInt(raw.slice(6), 10) : (p.imageIndex ?? 0)
    setPhotoForm({
      id: p.id,
      albumId: p.albumId || '',
      caption: p.caption || '',
      imageUrl: isAssetRef ? '' : raw,
      imageIndex: Number.isNaN(parsedIdx) ? 0 : parsedIdx,
      downloadAllowed: p.downloadAllowed !== false,
      visible: p.visible !== false,
      showInHero: !!p.showInHero,
      showInAbout: !!p.showInAbout,
    })
    setPhotoModal(true)
  }

  const savePhoto = (e) => {
    e.preventDefault()
    const resolvedImageUrl = photoForm.imageUrl.trim() || `asset:${Number(photoForm.imageIndex ?? 0)}`
    if (photoForm.id) {
      persistDB((db) => {
        db.galleryPhotos = (db.galleryPhotos || []).map((item) =>
          item.id === photoForm.id
            ? {
                ...item,
                albumId: photoForm.albumId,
                caption: photoForm.caption.trim(),
                imageUrl: resolvedImageUrl,
                imageIndex: Number(photoForm.imageIndex ?? 0),
                downloadAllowed: photoForm.downloadAllowed,
                visible: photoForm.visible,
                showInHero: photoForm.showInHero,
                showInAbout: photoForm.showInAbout,
              }
            : item,
        )
      }, 'Photo updated.')
      logAudit(user, 'PHOTO_UPDATED', photoForm.caption, `Album: ${photoForm.albumId || 'None'}`, 'Media')
    } else {
      const entry = {
        id: uid('pho'),
        albumId: photoForm.albumId,
        caption: photoForm.caption.trim(),
        imageUrl: resolvedImageUrl,
        imageIndex: Number(photoForm.imageIndex ?? 0),
        featured: true,
        showInHero: photoForm.showInHero,
        showInAbout: photoForm.showInAbout,
        downloadAllowed: photoForm.downloadAllowed,
        visible: photoForm.visible,
      }
      persistDB((db) => {
        db.galleryPhotos = [entry, ...(db.galleryPhotos || [])]
      }, 'Photo added to gallery.')
      logAudit(user, 'PHOTO_ADDED', entry.caption, `Album: ${entry.albumId || 'None'}`, 'Media')
    }
    setPhotoModal(false)
  }

  const togglePhotoField = (p, field, label) => {
    persistDB((db) => {
      db.galleryPhotos = (db.galleryPhotos || []).map((item) => {
        if (item.id !== p.id) return item
        if (field === 'visible') return { ...item, visible: item.visible === false }
        return { ...item, [field]: !item[field] }
      })
    }, `${label} updated.`)
  }

  // --- Albums ---
  const saveAlbum = (e) => {
    e.preventDefault()
    if (!albumForm.title.trim()) return
    if (albumForm.id) {
      persistDB((db) => {
        db.galleryAlbums = (db.galleryAlbums || []).map((a) =>
          a.id === albumForm.id ? { ...a, title: albumForm.title.trim() } : a,
        )
      }, 'Album updated.')
    } else {
      persistDB((db) => {
        db.galleryAlbums = [...(db.galleryAlbums || []), { id: uid('alb'), title: albumForm.title.trim() }]
      }, 'Album created.')
    }
    setAlbumModal(false)
    setAlbumForm({ id: null, title: '' })
  }

  const deleteAlbum = (alb) => {
    persistDB((db) => {
      db.galleryAlbums = (db.galleryAlbums || []).filter((a) => a.id !== alb.id)
      db.galleryPhotos = (db.galleryPhotos || []).map((p) => (p.albumId === alb.id ? { ...p, albumId: '' } : p))
    }, 'Album deleted.', { galleryAlbums: [alb.id] })
  }

  // --- Videos ---
  const openCreateVideo = () => {
    setVideoForm(blankVideo())
    setVideoModal(true)
  }

  const openEditVideo = (v) => {
    setVideoForm({
      id: v.id,
      title: v.title || '',
      category: v.category || 'Music Videos',
      description: v.description || '',
      url: v.url || '',
      thumbnailUrl: v.thumbnailUrl || '',
      public: v.public !== false,
      featured: !!v.featured,
    })
    setVideoModal(true)
  }

  const saveVideo = (e) => {
    e.preventDefault()
    if (videoForm.id) {
      persistDB((db) => {
        db.videos = (db.videos || []).map((item) =>
          item.id === videoForm.id
            ? {
                ...item,
                title: videoForm.title.trim(),
                category: videoForm.category,
                description: videoForm.description.trim(),
                url: videoForm.url.trim(),
                thumbnailUrl: videoForm.thumbnailUrl.trim() || undefined,
                public: videoForm.public,
                featured: videoForm.featured,
              }
            : item,
        )
      }, 'Video updated.')
      logAudit(user, 'VIDEO_UPDATED', videoForm.title, videoForm.category, 'Media')
    } else {
      const entry = {
        ...videoForm,
        id: uid('vid'),
        title: videoForm.title.trim(),
        description: videoForm.description.trim(),
        url: videoForm.url.trim(),
        thumbnailUrl: videoForm.thumbnailUrl.trim() || undefined,
        thumb: Math.floor(Math.random() * galleryImages.length),
        date: new Date().toISOString().slice(0, 10),
      }
      persistDB((db) => {
        db.videos = [entry, ...(db.videos || [])]
      }, 'Video added.')
      logAudit(user, 'VIDEO_ADDED', entry.title, entry.category, 'Media')
    }
    setVideoModal(false)
  }

  const toggleVideoField = (v, field, label) => {
    persistDB((db) => {
      db.videos = (db.videos || []).map((item) => {
        if (item.id !== v.id) return item
        if (field === 'public') return { ...item, public: item.public === false }
        return { ...item, [field]: !item[field] }
      })
    }, `${label} updated.`)
  }

  // --- News ---
  const openCreateArticle = () => {
    setNewsForm(blankArticle())
    setNewsModal(true)
  }

  const openEditArticle = (n) => {
    setNewsForm({
      id: n.id,
      title: n.title || '',
      category: n.category || 'Events',
      excerpt: n.excerpt || '',
      status: n.status || 'Published',
    })
    setNewsModal(true)
  }

  const saveArticle = (e) => {
    e.preventDefault()
    if (newsForm.id) {
      persistDB((db) => {
        db.news = (db.news || []).map((item) =>
          item.id === newsForm.id ? { ...item, ...newsForm, title: newsForm.title.trim(), excerpt: newsForm.excerpt.trim() } : item,
        )
      }, 'News article updated.')
      logAudit(user, 'NEWS_UPDATED', newsForm.title, newsForm.status, 'Media')
    } else {
      const entry = {
        ...newsForm,
        id: uid('nws'),
        title: newsForm.title.trim(),
        excerpt: newsForm.excerpt.trim(),
        date: new Date().toISOString().slice(0, 10),
      }
      persistDB((db) => {
        db.news = [entry, ...(db.news || [])]
      }, 'News article saved.')
      logAudit(user, 'NEWS_CREATED', entry.title, entry.status, 'Media')
    }
    setNewsModal(false)
  }

  const deleteItem = (collection, id) => {
    persistDB((db) => {
      db[collection] = (db[collection] || []).filter((x) => x.id !== id)
    }, 'Item deleted.', { [collection]: [id] })
    logAudit(user, 'MEDIA_DELETED', `${collection}:${id}`, 'Removed media entry', 'Media')
  }

  const albums = dbState.galleryAlbums || []
  const allPhotos = dbState.galleryPhotos || []
  const heroPhotosCount = allPhotos.filter((p) => p.showInHero).length
  const aboutPhotosCount = allPhotos.filter((p) => p.showInAbout).length
  const filteredPhotos = allPhotos.filter((p) => {
    if (albumFilter && p.albumId !== albumFilter) return false
    if (placementFilter === 'hero' && !p.showInHero) return false
    if (placementFilter === 'about' && !p.showInAbout) return false
    return true
  })
  const albumTitleMap = Object.fromEntries(albums.map((a) => [a.id, a.title]))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media library"
        subtitle="Choose photos for the website, share videos and publish choir news."
        actions={
          <>
            <button onClick={openCreatePhoto} className="btn-secondary btn-sm"><ImageIcon size={14} /> Add Photo</button>
            <button onClick={openCreateVideo} className="btn-secondary btn-sm"><Video size={14} /> Add Video</button>
            <button onClick={openCreateArticle} className="btn-primary btn-sm"><Newspaper size={14} /> Publish News</button>
          </>
        }
      />

      <RecordingShelf editVideo={openEditVideo} />
      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'photos', label: `Photo Gallery (${allPhotos.length})` },
          { id: 'albums', label: `Albums (${albums.length})` },
          { id: 'videos', label: `Videos (${(dbState.videos || []).length})` },
          { id: 'news', label: `News Articles (${(dbState.news || []).length})` },
        ]}
      />

      {/* Photos Management Tab */}
      {tab === 'photos' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setAlbumFilter('')}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${albumFilter === '' ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
              >
                All ({allPhotos.length})
              </button>
              {albums.map((a) => (
                <button
                  key={a.id}
                  onClick={() => setAlbumFilter(a.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${albumFilter === a.id ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
                >
                  {a.title}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all', label: 'All photos' },
                { id: 'hero', label: `Homepage slideshow (${heroPhotosCount})` },
                { id: 'about', label: `About the choir (${aboutPhotosCount})` },
              ].map((pf) => (
                <button
                  key={pf.id}
                  onClick={() => setPlacementFilter(pf.id)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${placementFilter === pf.id ? 'bg-ink-900 text-white' : 'bg-ink-100 text-ink-600 hover:bg-ink-200'}`}
                >
                  {pf.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPhotos.map((p, i) => (
              <div key={p.id} className="card overflow-hidden">
                <div className="relative h-48 overflow-hidden bg-ink-100">
                  <img
                    src={resolveGalleryPhotoSrc(p, i)}
                    alt={p.caption}
                    className="h-full w-full object-cover object-top"
                  />
                  <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                    {p.showInHero && (
                      <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">Slideshow</span>
                    )}
                    {p.showInAbout && (
                      <span className="rounded-full bg-accent-600 px-2 py-0.5 text-[10px] font-semibold text-white">About</span>
                    )}
                    {p.visible === false && (
                      <span className="rounded-full bg-ink-900/80 px-2 py-0.5 text-[10px] font-semibold text-white">Hidden</span>
                    )}
                  </div>
                </div>
                <div className="space-y-3 p-4">
                  <div>
                    <p className="truncate text-sm font-semibold text-ink-900">{p.caption}</p>
                    <p className="text-xs text-ink-400">
                      {albumTitleMap[p.albumId] || 'No album'} &middot; {p.downloadAllowed ? 'Downloadable' : 'Protected'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-1 border-t border-ink-100 pt-2.5">
                    <div className="flex flex-wrap gap-1">
                      <button
                        onClick={() => togglePhotoField(p, 'showInHero', 'Homepage slideshow')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${p.showInHero ? 'bg-brand-50 text-brand-700' : 'bg-ink-100 text-ink-500 hover:bg-ink-200'}`}
                        title="Include in the homepage slideshow"
                      >
                        <Sparkles size={11} className="mr-1 inline" />Slideshow
                      </button>
                      <button
                        onClick={() => togglePhotoField(p, 'showInAbout', 'About the choir')}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${p.showInAbout ? 'bg-accent-50 text-accent-700' : 'bg-ink-100 text-ink-500 hover:bg-ink-200'}`}
                        title="Show on the About page and homepage"
                      >
                        <BookOpen size={11} className="mr-1 inline" />About
                      </button>
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button onClick={() => openEditPhoto(p)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit photo">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => togglePhotoField(p, 'visible', 'Photo visibility')} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Show or hide photo">
                        {p.visible !== false ? <Eye size={15} /> : <EyeOff size={15} />}
                      </button>
                      <button onClick={() => deleteItem('galleryPhotos', p.id)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Delete photo">
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Albums Tab */}
      {tab === 'albums' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button onClick={() => { setAlbumForm({ id: null, title: '' }); setAlbumModal(true) }} className="btn-primary btn-sm">
              <Plus size={14} /> New Album
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {albums.map((a) => {
              const count = allPhotos.filter((p) => p.albumId === a.id).length
              return (
                <div key={a.id} className="card flex items-center justify-between gap-3 p-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                      <FolderOpen size={18} />
                    </div>
                    <div>
                      <p className="font-semibold text-ink-900">{a.title}</p>
                      <p className="text-xs text-ink-500">{count} {count === 1 ? 'photo' : 'photos'}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setAlbumForm({ id: a.id, title: a.title }); setAlbumModal(true) }} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Rename album">
                      <Pencil size={15} />
                    </button>
                    <button onClick={() => deleteAlbum(a)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Delete album">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Videos Management Tab */}
      {tab === 'videos' && (
        <div className="space-y-4">
          <p className="text-sm text-ink-500">
            Paste a YouTube link when you add a video. Choose whether visitors can watch it or only signed-in members.
          </p>
          <DataTable
            columns={[
              {
                key: 'title',
                label: 'Video',
                sortable: true,
                render: (v, i) => {
                  const fallbackThumb = galleryImages[(v.thumb ?? i) % galleryImages.length]
                  return (
                    <div className="flex items-center gap-3">
                      <img
                        src={v.thumbnailUrl || getYouTubeThumb(v.url) || fallbackThumb}
                        alt={v.title}
                        onError={(e) => { e.currentTarget.src = fallbackThumb }}
                        className="h-10 w-16 shrink-0 rounded object-cover"
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-ink-900">{v.title}</p>
                        <p className="max-w-xs truncate text-xs text-ink-400">{v.url}</p>
                      </div>
                    </div>
                  )
                },
              },
              { key: 'category', label: 'Category' },
              { key: 'public', label: 'Visibility', render: (v) => <Badge status={v.public !== false ? 'Published' : 'Draft'}>{v.public !== false ? 'Public' : 'Members Only'}</Badge> },
              { key: 'featured', label: 'Featured', render: (v) => (v.featured ? <Star size={15} className="fill-accent-400 text-accent-700" /> : '') },
            ]}
            data={dbState.videos || []}
            actions={(v) => (
              <div className="inline-flex items-center gap-1">
                <button onClick={() => setPreviewVideo(v)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Watch video here">
                  <Play size={15} />
                </button>
                <button onClick={() => openEditVideo(v)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit video">
                  <Pencil size={15} />
                </button>
                <button onClick={() => toggleVideoField(v, 'public', 'Video visibility')} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Show or hide video">
                  {v.public !== false ? <Eye size={15} /> : <EyeOff size={15} />}
                </button>
                <button onClick={() => toggleVideoField(v, 'featured', 'Featured status')} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title="Change featured video">
                  <Star size={15} className={v.featured ? 'fill-accent-400' : ''} />
                </button>
                <button onClick={() => deleteItem('videos', v.id)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Delete video">
                  <Trash2 size={15} />
                </button>
              </div>
            )}
          />
        </div>
      )}

      {/* News Management Tab */}
      {tab === 'news' && (
        <DataTable
          columns={[
            { key: 'title', label: 'Headline', sortable: true },
            { key: 'category', label: 'Category' },
            { key: 'date', label: 'Date', render: (n) => formatDate(n.date) },
            { key: 'status', label: 'Status', render: (n) => <Badge status={n.status} /> },
          ]}
          data={dbState.news || []}
          actions={(n) => (
            <div className="inline-flex gap-1">
              <button onClick={() => openEditArticle(n)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit article">
                <Pencil size={15} />
              </button>
              <button onClick={() => deleteItem('news', n.id)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Delete article">
                <Trash2 size={15} />
              </button>
            </div>
          )}
        />
      )}

      {/* Add / Edit Photo Modal */}
      <Modal open={photoModal} onClose={() => setPhotoModal(false)} title={photoForm.id ? 'Edit Photo' : 'Add Photo to Gallery'} size="md">
        <form onSubmit={savePhoto} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Album</label>
              <select value={photoForm.albumId} onChange={(e) => setPhotoForm({ ...photoForm, albumId: e.target.value })} className="input">
                <option value="">Unassigned</option>
                {albums.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Upload a photo</label>
              <label className="btn-secondary w-full cursor-pointer justify-center text-xs">
                <Upload size={14} /> Choose Image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFile(e.target.files?.[0], (url) => setPhotoForm((f) => ({ ...f, imageUrl: url })))}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="label">Caption</label>
            <input value={photoForm.caption} onChange={(e) => setPhotoForm({ ...photoForm, caption: e.target.value })} className="input" required />
          </div>

          <div>
            <label className="label">Or paste a photo link</label>
            <input value={photoForm.imageUrl} onChange={(e) => setPhotoForm({ ...photoForm, imageUrl: e.target.value })} className="input" placeholder="https://…" />
          </div>

          {!photoForm.imageUrl && (
            <div>
              <label className="label">Or choose a choir photo</label>
              <div className="grid grid-cols-7 gap-1.5">
                {galleryImages.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPhotoForm({ ...photoForm, imageIndex: idx })}
                    className={`overflow-hidden rounded border-2 ${Number(photoForm.imageIndex) === idx ? 'border-brand-600' : 'border-transparent opacity-70 hover:opacity-100'}`}
                  >
                    <img src={src} alt={`Choir photo ${idx + 1}`} className="aspect-square w-full object-cover object-top" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={photoForm.visible} onChange={(e) => setPhotoForm({ ...photoForm, visible: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Visible on public website
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={photoForm.downloadAllowed} onChange={(e) => setPhotoForm({ ...photoForm, downloadAllowed: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Allow public download
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={photoForm.showInHero} onChange={(e) => setPhotoForm({ ...photoForm, showInHero: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Include in the homepage slideshow (up to six photos)
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={photoForm.showInAbout} onChange={(e) => setPhotoForm({ ...photoForm, showInAbout: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Show beside the choir’s story
            </label>
          </div>

          <button type="submit" className="btn-primary w-full"><Plus size={15} /> {photoForm.id ? 'Update Photo' : 'Add Photo'}</button>
        </form>
      </Modal>

      {/* Add / Edit Video Modal */}
      <Modal open={videoModal} onClose={() => setVideoModal(false)} title={videoForm.id ? 'Edit Video' : 'Add Video'} size="sm">
        <form onSubmit={saveVideo} className="space-y-4">
          <div>
            <label className="label">Video Title</label>
            <input value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} className="input" required />
          </div>
          <div>
            <label className="label">Category</label>
            <select value={videoForm.category} onChange={(e) => setVideoForm({ ...videoForm, category: e.target.value })} className="input">
              <option value="Music Videos">Music Videos</option>
              <option value="Performances">Performances</option>
              <option value="Rehearsals">Rehearsals</option>
              <option value="Documentaries">Documentaries</option>
            </select>
          </div>
          <div>
            <label className="label">YouTube or video link</label>
            <input value={videoForm.url} onChange={(e) => setVideoForm({ ...videoForm, url: e.target.value })} className="input" placeholder="https://youtu.be/... or https://.../video.mp4" required />
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="text-[11px] text-ink-400">You can use a YouTube link or a link to an MP4 or WebM file.</p>
              <label className="btn-secondary btn-sm shrink-0 cursor-pointer text-[11px]">
                <Upload size={12} /> Upload Video
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  className="hidden"
                  onChange={(e) => handleVideoFile(e.target.files?.[0], (url) => setVideoForm((f) => ({ ...f, url })))}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="label">Video cover image (optional)</label>
            <div className="flex gap-2">
              <input value={videoForm.thumbnailUrl} onChange={(e) => setVideoForm({ ...videoForm, thumbnailUrl: e.target.value })} className="input flex-1" placeholder="Leave blank to use the YouTube image" />
              <label className="btn-secondary btn-sm shrink-0 cursor-pointer text-xs">
                <Upload size={13} /> Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageFile(e.target.files?.[0], (url) => setVideoForm((f) => ({ ...f, thumbnailUrl: url })))}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="label">Description</label>
            <textarea rows={2} value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} className="input" />
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={videoForm.public} onChange={(e) => setVideoForm({ ...videoForm, public: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Show on the homepage and in the gallery
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={videoForm.featured} onChange={(e) => setVideoForm({ ...videoForm, featured: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
              Play this video first on the homepage
            </label>
          </div>
          <button type="submit" className="btn-primary w-full">{videoForm.id ? 'Update Video' : 'Save Video'}</button>
        </form>
      </Modal>

      {/* Admin Video Preview Modal */}
      <Modal open={!!previewVideo} onClose={() => setPreviewVideo(null)} title={previewVideo?.title || 'Video Preview'} size="lg">
        {previewVideo && (
          <div className="space-y-3">
            <div className="aspect-video w-full overflow-hidden rounded-xl bg-ink-950">
              {isDirectVideoUrl(previewVideo.url) ? (
                <video
                  src={previewVideo.url}
                  controls
                  autoPlay
                  className="h-full w-full object-contain"
                />
              ) : (
                <iframe
                  src={getEmbedUrl(previewVideo.url, true)}
                  title={previewVideo.title}
                  className="h-full w-full"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              )}
            </div>
            <p className="text-sm text-ink-600">{previewVideo.description}</p>
          </div>
        )}
      </Modal>

      {/* Album Create / Edit Modal */}
      <Modal open={albumModal} onClose={() => setAlbumModal(false)} title={albumForm.id ? 'Rename Album' : 'Create Photo Album'} size="sm">
        <form onSubmit={saveAlbum} className="space-y-4">
          <div>
            <label className="label">Album Title</label>
            <input value={albumForm.title} onChange={(e) => setAlbumForm({ ...albumForm, title: e.target.value })} className="input" required />
          </div>
          <button type="submit" className="btn-primary w-full">{albumForm.id ? 'Update Album' : 'Create Album'}</button>
        </form>
      </Modal>

      {/* Add / Edit News Modal */}
      <Modal open={newsModal} onClose={() => setNewsModal(false)} title={newsForm.id ? 'Edit News Article' : 'Publish News Article'} size="md">
        <form onSubmit={saveArticle} className="space-y-4">
          <div>
            <label className="label">Headline</label>
            <input value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} className="input" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Category</label>
              <select value={newsForm.category} onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })} className="input">
                <option value="Events">Events</option>
                <option value="Membership">Membership</option>
                <option value="Music">Music</option>
                <option value="Achievements">Achievements</option>
              </select>
            </div>
            <div>
              <label className="label">Status</label>
              <select value={newsForm.status} onChange={(e) => setNewsForm({ ...newsForm, status: e.target.value })} className="input">
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Short summary</label>
            <textarea rows={3} value={newsForm.excerpt} onChange={(e) => setNewsForm({ ...newsForm, excerpt: e.target.value })} className="input" required />
          </div>
          <button type="submit" className="btn-primary w-full">{newsForm.id ? 'Update Article' : 'Save Article'}</button>
        </form>
      </Modal>
    </div>
  )
}
