import { useEffect, useState } from 'react'
import { useDatabaseStore } from './db'
import { dataApi } from './api'

// Refresh only the public display, never overwrite an officer's pending edits.
export function usePublicMedia() {
  const db = useDatabaseStore(s => s.db)
  const [media, setMedia] = useState(null)
  useEffect(() => {
    let disposed = false
    let loading = false
    async function refresh() {
      if (document.hidden || loading) return
      loading = true
      try {
        const { db: latest } = await dataApi.bootstrap()
        if (!disposed && Array.isArray(latest?.videos) && Array.isArray(latest?.galleryPhotos)) {
          setMedia({ galleryPhotos: latest.galleryPhotos, galleryAlbums: latest.galleryAlbums || [], videos: latest.videos })
        }
      } catch { /* Keep the last published gallery until the next refresh. */ }
      finally { loading = false }
    }
    const timer = setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      disposed = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return media ? { ...db, ...media } : db
}
