import { useEffect } from 'react'
import { create } from 'zustand'
import { dataApi, refreshSession, getApiError } from './api'

export const SYSTEM_ROLES = [
  {
    id: 'role-admin', key: 'admin', name: 'System Administrator', description: 'Full technical and administrative control.', system: true,
    permissions: {
      dashboard: ['view'], members: ['view', 'create', 'edit', 'delete', 'approve'], applications: ['view', 'approve', 'reject'],
      leadership: ['view', 'create', 'edit', 'delete'], rehearsals: ['view', 'create', 'edit', 'delete'], attendance: ['view', 'create', 'edit'],
      music: ['view', 'create', 'edit', 'delete'], events: ['view', 'create', 'edit', 'delete'], ticketing: ['view', 'create', 'edit', 'checkin'],
      finance: ['view', 'create', 'edit', 'approve'], paymentForms: ['view', 'create', 'edit', 'delete'], expenses: ['view', 'create', 'edit', 'approve'],
      donations: ['view', 'create'], merchandise: ['view', 'create', 'edit', 'delete'], orders: ['view', 'edit'],
      bookings: ['view', 'edit', 'approve'], announcements: ['view', 'create', 'edit', 'delete'], messages: ['view', 'create'],
      media: ['view', 'create', 'edit', 'delete'], reports: ['view', 'export'], users: ['view', 'create', 'edit', 'suspend'],
      roles: ['view', 'create', 'edit', 'delete'], cms: ['view', 'edit', 'publish'], settings: ['view', 'edit'], auditLogs: ['view'],
    },
  },
  {
    id: 'role-president', key: 'president', name: 'Choir President', description: 'Choir-wide oversight, approvals and executive leadership.', system: true,
    permissions: {
      dashboard: ['view'], members: ['view'], leadership: ['view', 'edit'], rehearsals: ['view'], attendance: ['view'],
      events: ['view'], finance: ['view'], expenses: ['view', 'approve'], bookings: ['view', 'approve'],
      reports: ['view', 'export'], announcements: ['view', 'create', 'edit'], music: ['view'], media: ['view'], applications: ['view'],
    },
  },
  {
    id: 'role-vp', key: 'vice-president', name: 'Vice President', description: 'Supports the President and oversees internal operations.', system: true,
    permissions: {
      dashboard: ['view'], members: ['view'], rehearsals: ['view'], attendance: ['view', 'create'],
      events: ['view'], bookings: ['view'], reports: ['view'], announcements: ['view'], music: ['view'], applications: ['view'],
    },
  },
  {
    id: 'role-secretary', key: 'secretary', name: 'General Secretary', description: 'Maintains official records, correspondence, calendar and announcements.', system: true,
    permissions: {
      dashboard: ['view'], members: ['view', 'edit'], applications: ['view', 'approve', 'reject'], leadership: ['view', 'edit'],
      rehearsals: ['view', 'create', 'edit'], announcements: ['view', 'create', 'edit', 'delete'], bookings: ['view', 'edit'],
      reports: ['view', 'export'], events: ['view', 'edit'], messages: ['view', 'create'], music: ['view'],
    },
  },
  {
    id: 'role-treasurer', key: 'treasurer', name: 'Treasurer / Financial Secretary', description: 'Manages dues, payment forms, expenses, donations and reconciliation.', system: true,
    permissions: {
      dashboard: ['view'], finance: ['view', 'create', 'edit'], paymentForms: ['view', 'create', 'edit', 'delete'],
      expenses: ['view', 'create', 'edit'], donations: ['view', 'create'], reports: ['view', 'export'],
      members: ['view'], orders: ['view', 'edit'], bookings: ['view', 'edit'],
    },
  },
  {
    id: 'role-music', key: 'music-director', name: 'Music Director', description: 'Manages music library, voice sections, assignments and rehearsals.', system: true,
    permissions: {
      dashboard: ['view'], music: ['view', 'create', 'edit', 'delete'], rehearsals: ['view', 'create', 'edit'],
      attendance: ['view', 'create'], members: ['view'], announcements: ['view', 'create'], messages: ['view', 'create'],
    },
  },
  {
    id: 'role-membership', key: 'membership-officer', name: 'Membership Officer', description: 'Reviews applications, auditions and voice section placements.', system: true,
    permissions: {
      dashboard: ['view'], applications: ['view', 'approve', 'reject'], members: ['view', 'edit', 'approve'],
      reports: ['view'], announcements: ['view', 'create'],
    },
  },
  {
    id: 'role-events', key: 'event-manager', name: 'Event Manager', description: 'Creates events, manages ticket tiers and supervises gate check-in.', system: true,
    permissions: {
      dashboard: ['view'], events: ['view', 'create', 'edit', 'delete'], ticketing: ['view', 'create', 'edit', 'checkin'],
      bookings: ['view', 'edit'], announcements: ['view', 'create'], reports: ['view'],
    },
  },
  {
    id: 'role-media', key: 'media-manager', name: 'Media Manager', description: 'Curates photos, videos, news and public CMS content.', system: true,
    permissions: {
      dashboard: ['view'], media: ['view', 'create', 'edit', 'delete'], music: ['view', 'create', 'edit'],
      announcements: ['view', 'create', 'edit'], cms: ['view', 'edit', 'publish'],
    },
  },
]

export const createEmptyDB = () => ({
  members: [],
  applications: [],
  rehearsals: [],
  events: [],
  eventCategories: [
    'Concert', 'Musical Programme', 'Church Service', 'Anniversary Celebration',
    'Retreat', 'Workshop', 'Fundraising Programme', 'Special Performance',
  ],
  songs: [],
  albums: [],
  videos: [],
  galleryAlbums: [],
  galleryPhotos: [],
  news: [],
  announcements: [],
  paymentForms: [],
  payments: [],
  receipts: [],
  paymentWebhooks: [],
  expenses: [],
  products: [],
  orders: [],
  bookings: [],
  leadership: [],
  attendance: [],
  attendanceCorrections: [],
  donations: [],
  enquiries: [],
  attendancePercent: {},
  tickets: [],
  ticketOrders: [],
  messages: [],
  notifications: [],
  roles: SYSTEM_ROLES.map((r) => ({ ...r })),
  cms: {
    heroHeadline: 'Adom Choir Kumasi',
    heroSubtitle: '',
    aboutHeading: 'About Adom Choir Kumasi',
    aboutIntro: "Adom Choir is an interdenominational choral group based in Kumasi, Ghana.",
    background: "At our fifth anniversary, we had 30 members, comprising 14 men and 16 women. Most came from Adventist churches in and around Kumasi. Our members included teachers, nurses, bankers and other professionals.",
    mission: "At Adom Choir, our mission is to bring people together through the power of music.\n\nWe welcome people from all walks of life, celebrate our differences and encourage each singer to express themselves as they develop their vocal skills and grow as artists.\n\nOur choir is a sanctuary where we lift our voices together in harmony to glorify God and God alone.",
    vision: "As we celebrated our fifth anniversary, our vision for Adom Choir became clearer than ever. We envision a future where music brings people closer and gives joy to individuals and families across Ghana and beyond.\n\nWe aspire to reach more people through performance and education, and to proclaim the grace of God to those seeking solace in His Word.",
    history: "In 2017, five choral music enthusiasts came together with a dream of starting a choir. After months of discussion and planning, Adom Choir became a reality in October 2017. Our founding members are Mr. Appau Aheng, Ernest Lucien-Marc, Adwoa Nyantakyiwaa Opoku Ellen White, Oswald Ahenkan and Enoch Nsiah.\n\nEarly challenges delayed our official inauguration until 6 April 2019. At our inaugural concert at Bantama SDA Church, we performed a mix of choral and contemporary pieces that captured the hearts of our audience.\n\nWe are grateful to Macmillan E. K. Fosu, Bro. Prince William and Eddie Gaisie for helping us establish the choir and supporting its growth.",
    musicalJourney: '',
    coreValues: [],
    objectives: [],
    achievements: [],
    otherInfo: [],
    donationEnabled: true,
    contactEmail: '',
    contactPhone: '',
    contactPhoneAlt: '',
    address: '',
    rehearsalDays: '',
    socialLinks: { facebook: '', instagram: '', twitter: '', youtube: '' },
    terms: '',
    privacy: '',
    voiceSections: [
      { name: 'Soprano', description: '' },
      { name: 'Alto', description: '' },
      { name: 'Tenor', description: '' },
      { name: 'Bass', description: '' },
    ],
    cmsStatus: 'Published',
  },
  settings: {
    choirName: 'Adom Choir Kumasi',
    tagline: 'Kumasi',
    currency: 'GHS',
    registrationOpen: true,
    mandatoryFields: { gender: true, dob: true, address: true, emergencyContact: true },
    highValueExpenseThreshold: 1000,
    paystackPublicKey: '',
    paystackMode: 'Live',
    emailProvider: 'Resend',
    smsProvider: 'SMSonlineGH',
    maintenanceMode: false,
    lastBackup: '',
    backupStatus: 'Healthy',
  },
  auditLogs: [],
  loginActivity: [],
  newsletter: [],
  committees: [],
  meetings: [],
  financialAccounts: [],
})

export const useDatabaseStore = create(() => ({
  db: createEmptyDB(),
  users: [],
  hydrated: false,
  loading: false,
  error: null,
  syncError: null,
}))

export const getUsers = () => useDatabaseStore.getState().users

export const saveUsers = (users) => {
  const nextUsers = Array.isArray(users) ? users : []
  useDatabaseStore.setState({ users: nextUsers })
  dataApi.syncUsers(nextUsers).catch(() => {})
}

export const seedUsers = () => getUsers()

// Full-state sync (PUT /state) is expensive (hundreds of sequential queries over a
// remote DB). We debounce it, coalesce rapid edits into one request, and never let
// a background hydration poll overwrite local state while a sync is pending — that
// race made freshly-added records appear to "disappear" from dashboards.
let dbSyncTimer = null
let dbSyncInFlight = false
let dbSyncQueued = false
let dbSyncRevision = 0

export const isDbSyncPending = () => dbSyncInFlight || dbSyncQueued || dbSyncTimer !== null

const flushDBSync = async () => {
  dbSyncTimer = null
  if (dbSyncInFlight) {
    dbSyncQueued = true
    return
  }
  dbSyncInFlight = true
  dbSyncQueued = false
  const rev = dbSyncRevision
  try {
    await dataApi.syncDatabase(useDatabaseStore.getState().db)
    // Only clear the error if no newer edit happened while this request was in flight.
    if (dbSyncRevision === rev) useDatabaseStore.setState({ syncError: null })
  } catch (err) {
    useDatabaseStore.setState({ syncError: getApiError(err, 'Could not save changes to the server.') })
    // Re-queue once so a transient failure (timeout / network blip) is retried.
    if (!dbSyncQueued && dbSyncRevision === rev) {
      dbSyncQueued = true
    }
  } finally {
    dbSyncInFlight = false
    if (dbSyncQueued) {
      dbSyncQueued = false
      // Small backoff before retrying/coalesced follow-up.
      dbSyncTimer = setTimeout(flushDBSync, 800)
    }
  }
}

const scheduleDBSync = () => {
  dbSyncRevision += 1
  if (dbSyncTimer) clearTimeout(dbSyncTimer)
  // Debounce to coalesce bursts of edits into a single full-state sync.
  dbSyncTimer = setTimeout(flushDBSync, 1200)
}

export const getDB = () => useDatabaseStore.getState().db

export const setDB = (db) => {
  useDatabaseStore.setState({ db, syncError: null })
  scheduleDBSync()
}

export const saveDB = (collection, item) => {
  const current = getDB()
  const list = [...(current[collection] || [])]
  const existingIdx = list.findIndex((i) => i.id === item.id)
  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...item }
  } else {
    list.unshift({ ...item, id: item.id || uid(collection.slice(0, 3)) })
  }
  const nextDb = { ...current, [collection]: list }
  useDatabaseStore.setState({ db: nextDb, syncError: null })
  dataApi.saveCollectionItem(collection, item).catch((err) => {
    // Per-item save failed; fall back to a full sync so the change is not lost.
    useDatabaseStore.setState({ syncError: getApiError(err, 'Could not save this change to the server.') })
    scheduleDBSync()
  })
  return list
}

export const deleteFromDB = (collection, id) => {
  const current = getDB()
  const filtered = (current[collection] || []).filter((i) => i.id !== id)
  useDatabaseStore.setState({ db: { ...current, [collection]: filtered }, syncError: null })
  dataApi.deleteCollectionItem(collection, id).catch((err) => {
    useDatabaseStore.setState({ syncError: getApiError(err, 'Could not delete this item on the server.') })
    scheduleDBSync()
  })
  return filtered
}

export const logAudit = (actor, action, target, details = '', category = 'System') => {
  const current = getDB()
  const entry = {
    id: uid('aud'),
    actor: actor?.name || 'System',
    actorRole: actor?.role || 'system',
    action,
    target,
    category,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16),
    ip: '',
    details,
  }
  const nextDb = { ...current, auditLogs: [entry, ...(current.auditLogs || [])].slice(0, 200) }
  useDatabaseStore.setState({ db: nextDb })
  dataApi.createAuditLog(entry).catch(() => {})
  return entry
}

export const pushSystemNotification = (title, message, type = 'info', audience = 'All Members') => {
  const current = getDB()
  const item = {
    id: uid('ntf'),
    title,
    message,
    type,
    date: new Date().toISOString().slice(0, 10),
    read: false,
    audience,
  }
  const nextDb = { ...current, notifications: [item, ...(current.notifications || [])] }
  useDatabaseStore.setState({ db: nextDb })
  dataApi.createNotification(item).catch(() => {})
  return item
}

export const uid = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

// Each hydration run gets a sequence number. A slower, older run (for example the
// anonymous bootstrap started before sign-in) must never overwrite the newer,
// authenticated payload that finished first.
let hydrationSeq = 0

export const hydrateAppFromApi = async (onUser, options = {}) => {
  const { force = false } = options
  // Never overwrite local state while a local edit is still being synced to the
  // server; the poll would re-apply the (older) server snapshot and make the
  // just-saved record look like it disappeared from the dashboard.
  if (!force && isDbSyncPending()) {
    return { ok: false, skipped: 'sync-pending' }
  }
  const run = ++hydrationSeq
  useDatabaseStore.setState({ loading: true })
  try {
    let payload = await dataApi.bootstrap()

    // Availability: attempt to restore the session from the refresh cookie when
    // the in-memory access token is gone (page reload / token expiry).
    if (payload && !payload.user) {
      try {
        const refreshedUser = await refreshSession()
        if (refreshedUser) payload = await dataApi.bootstrap()
      } catch {
        /* no valid refresh session — continue as anonymous */
      }
    }

    if (run !== hydrationSeq) return { ok: false, stale: true }
    // Re-check after the network round trip: an edit may have happened while we waited.
    if (!force && isDbSyncPending()) return { ok: false, skipped: 'sync-pending' }

    if (payload) {
      const base = createEmptyDB()
      const incoming = payload.db || payload
      const normalizedCms = incoming.cms
        ? {
            ...base.cms,
            ...incoming.cms,
            heroHeadline: incoming.cms.heroHeadline || incoming.cms.hero_headline || base.cms.heroHeadline,
            heroSubtitle: incoming.cms.heroSubtitle || incoming.cms.hero_subtitle || '',
            aboutHeading: incoming.cms.aboutHeading || incoming.cms.about_heading || base.cms.aboutHeading,
            aboutIntro: incoming.cms.aboutIntro || incoming.cms.about_intro || base.cms.aboutIntro,
            history: incoming.cms.history || base.cms.history,
            background: incoming.cms.background || base.cms.background,
            mission: incoming.cms.mission || base.cms.mission,
            vision: incoming.cms.vision || base.cms.vision,
            musicalJourney: incoming.cms.musicalJourney || incoming.cms.musical_journey || '',
            coreValues: incoming.cms.coreValues || incoming.cms.core_values || [],
            otherInfo: incoming.cms.otherInfo || incoming.cms.other_info || [],
            voiceSections: incoming.cms.voiceSections || incoming.cms.voice_sections || base.cms.voiceSections,
            contactEmail: incoming.cms.contactEmail || incoming.cms.contact_email || '',
            contactPhone: incoming.cms.contactPhone || incoming.cms.contact_phone || '',
            terms: incoming.cms.terms || incoming.cms.terms_content || '',
            privacy: incoming.cms.privacy || incoming.cms.privacy_content || '',
            donationEnabled: incoming.cms.donationEnabled ?? incoming.cms.donation_enabled ?? true,
          }
        : base.cms
      const mergedDb = { ...base, ...incoming, cms: normalizedCms }
      const users = Array.isArray(payload.users) ? payload.users : useDatabaseStore.getState().users
      onUser?.(payload.user || null)
      useDatabaseStore.setState({ db: mergedDb, users, hydrated: true, loading: false, error: null })
      return { ok: true, user: payload.user || null }
    }
  } catch (err) {
    if (run !== hydrationSeq) return { ok: false, stale: true }
    // Integrity: do not present an empty database as if it were real data.
    const message = getApiError(err, 'Could not load data from the server. Check that the backend is running.')
    useDatabaseStore.setState({ hydrated: true, loading: false, error: message })
    return { ok: false, user: null, error: message }
  }
  if (run !== hydrationSeq) return { ok: false, stale: true }
  useDatabaseStore.setState({ hydrated: true, loading: false })
  return { ok: false, user: null }
}

export const useSeededDB = () => {
  useEffect(() => {
    hydrateAppFromApi()
  }, [])
}
