import img43 from '../assets/WhatsApp Image 2026-12-06 at 03.16.43.jpeg'
import img43_1 from '../assets/WhatsApp Image 2026-12-06 at 03.16.43 (1).jpeg'
import img43_2 from '../assets/WhatsApp Image 2026-12-06 at 03.16.43 (2).jpeg'
import img43_3 from '../assets/WhatsApp Image 2026-12-06 at 03.16.43 (3).jpeg'
import img44 from '../assets/WhatsApp Image 2026-12-06 at 03.16.44.jpeg'
import img44_1 from '../assets/WhatsApp Image 2026-12-06 at 03.16.44 (1).jpeg'
import img44_2 from '../assets/WhatsApp Image 2026-12-06 at 03.16.44 (2).jpeg'
import img44_3 from '../assets/WhatsApp Image 2026-12-06 at 03.16.44 (3).jpeg'
import img45 from '../assets/WhatsApp Image 2026-12-06 at 03.16.45.jpeg'
import img45_1 from '../assets/WhatsApp Image 2026-12-06 at 03.16.45 (1).jpeg'
import img45_3 from '../assets/WhatsApp Image 2026-12-06 at 03.16.45 (3).jpeg'
import img45_4 from '../assets/WhatsApp Image 2026-12-06 at 03.16.45 (4).jpeg'
import img46 from '../assets/WhatsApp Image 2026-12-06 at 03.16.46.jpeg'
import img46_1 from '../assets/WhatsApp Image 2026-12-06 at 03.16.46 (1).jpeg'

// All 14 local Adom Choir Kumasi asset photographs mapped for system-wide use
export const galleryAssetCatalog = [
  {
    index: 0,
    albumId: 'alb-stage',
    caption: 'Adom Choir Kumasi full ensemble concert ministration',
    src: img43_1,
  },
  {
    index: 1,
    albumId: 'alb-stage',
    caption: 'Choir choristers singing Twi hymn from musical scores',
    src: img44_1,
  },
  {
    index: 2,
    albumId: 'alb-stage',
    caption: 'Adom Choir Kumasi live stage performance under the director',
    src: img45_1,
  },
  {
    index: 3,
    albumId: 'alb-fellowship',
    caption: 'Outdoor ministration in matching traditional choir cloth',
    src: img46_1,
  },
  {
    index: 4,
    albumId: 'alb-fellowship',
    caption: 'Soprano and alto choristers leading praise in traditional print attire',
    src: img43,
  },
  {
    index: 5,
    albumId: 'alb-instrumental',
    caption: 'Organist accompanying live choral harmony on Yamaha keyboard',
    src: img43_3,
  },
  {
    index: 6,
    albumId: 'alb-stage',
    caption: 'Tenor and bass vocalists reading scores in crimson blazers',
    src: img43_2,
  },
  {
    index: 7,
    albumId: 'alb-instrumental',
    caption: 'Keyboardist supporting choral performance on stage',
    src: img44,
  },
  {
    index: 8,
    albumId: 'alb-stage',
    caption: 'Featured male soloist presenting repertoire piece',
    src: img44_2,
  },
  {
    index: 9,
    albumId: 'alb-instrumental',
    caption: 'Live keyboard accompaniment during evening concert',
    src: img44_3,
  },
  {
    index: 10,
    albumId: 'alb-instrumental',
    caption: 'Saxophone solo alongside vocal lead ministration',
    src: img45,
  },
  {
    index: 11,
    albumId: 'alb-instrumental',
    caption: 'Music director leading choir dynamics with accompanist',
    src: img45_3,
  },
  {
    index: 12,
    albumId: 'alb-instrumental',
    caption: 'Choir conductor cueing vocal entrances in performance',
    src: img45_4,
  },
  {
    index: 13,
    albumId: 'alb-fellowship',
    caption: 'Choir members gathered at auditorium programme in Kumasi',
    src: img46,
  },
]

// 6 curated local photographs for the Homepage Hero section
export const heroImages = [
  { id: 'hero-1', src: img43_1, label: 'Stage Concert Ministration' },
  { id: 'hero-2', src: img44_1, label: 'Choral Hymn Worship' },
  { id: 'hero-3', src: img45_1, label: 'Full Choir Ensemble' },
  { id: 'hero-4', src: img46_1, label: 'Kumasi Outdoor Outreach' },
  { id: 'hero-5', src: img43, label: 'Traditional Print Ensemble' },
  { id: 'hero-6', src: img43_3, label: 'Live Instrumental Accompaniment' },
]

// Curated local photographs for the About Adom Choir page
export const aboutImages = [
  { src: img46_1, caption: 'Community outreach and fellowship in matching choir attire' },
  { src: img43_1, caption: 'Full choir ensemble concert ministration' },
  { src: img43, caption: 'Soprano and alto sections in traditional cloth' },
  { src: img45_3, caption: 'Choir director and accompanist in live performance' },
]

export const choirVideos = [
  {
    id: 'choir-vid-1',
    title: 'Adom Choir Kumasi — Song Video 1',
    category: 'Music Videos',
    description: 'Choral music video presentation by Adom Choir Kumasi.',
    url: 'https://youtu.be/JRs1LYkeuiw?si=dYClkfGMhjorVIE4',
    thumb: 0,
    public: true,
    featured: true,
  },
  {
    id: 'choir-vid-2',
    title: 'Adom Choir Kumasi — Song Video 2',
    category: 'Music Videos',
    description: 'Choral ministration and harmony presentation.',
    url: 'https://youtu.be/91dnAM3GNQA?si=Etv3L2hctCSVn4YN',
    thumb: 1,
    public: true,
    featured: true,
  },
  {
    id: 'choir-vid-3',
    title: 'Adom Choir Kumasi — Song Video 3',
    category: 'Music Videos',
    description: 'Official choir song video ministration.',
    url: 'https://youtu.be/YErOT51cs4w?si=ui5hoR6Ikpm54qj-',
    thumb: 2,
    public: true,
    featured: true,
  },
]

const images = {
  hero: img43_1,
  hero2: img45_1,
  about: img46_1,
  concert: img43_1,
  gala: img45_1,
  workshop: img46_1,
  album1: img44_1,
  album2: img43,
  join: img46_1,
  donate: img45_1,
  news1: img44_1,
  news2: img45,
  news3: img46,
  avatar1: img44_2,
  avatar2: img43_2,
  avatar3: img43_3,
  avatar4: img44,
  avatar5: img45_4,
  gallery1: img43_1,
  gallery2: img44_1,
  gallery3: img45_1,
  gallery4: img46_1,
  gallery5: img43,
  gallery6: img43_3,
  gallery7: img43_2,
  gallery8: img44,
  gallery9: img44_2,
}

export const posterImages = {
  concert: images.concert,
  gala: images.gala,
  workshop: images.workshop,
  album1: images.album1,
  album2: images.album2,
}

export const avatarImages = [images.avatar1, images.avatar2, images.avatar3, images.avatar4, images.avatar5]

export const galleryImages = galleryAssetCatalog.map((item) => item.src)

export const resolveGalleryPhotoSrc = (photo, fallbackIndex = 0) => {
  const raw = String(photo?.imageUrl || '').trim()
  if (raw.startsWith('asset:')) {
    const idx = Number.parseInt(raw.slice(6), 10)
    return galleryImages[(Number.isNaN(idx) ? fallbackIndex : idx) % galleryImages.length]
  }
  if (raw) return raw
  const idx = Number(photo?.imageIndex ?? fallbackIndex)
  return galleryImages[(Number.isNaN(idx) ? fallbackIndex : idx) % galleryImages.length]
}

export const aboutImage = images.about
export const joinImage = images.join
export const donateImage = images.donate
export const newsImages = [images.news1, images.news2, images.news3]
export { images }
export default images
