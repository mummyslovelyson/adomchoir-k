import { useEffect } from 'react'
import { create } from 'zustand'
import { dataApi, refreshSession, getApiError } from './api'

export const SYSTEM_ROLES = [
  {
    id: 'role-superadmin', key: 'superadmin', name: 'Super Admin', description: 'Overall owner of the system. Full unrestricted control.', system: true,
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
    id: 'role-admin', key: 'admin', name: 'Admin', description: 'Day-to-day administration without user, role, settings, audit or delete access.', system: true,
    permissions: {
      dashboard: ['view'], members: ['view', 'create', 'edit', 'approve'], applications: ['view', 'approve', 'reject'],
      leadership: ['view', 'create', 'edit'], rehearsals: ['view', 'create', 'edit'], attendance: ['view', 'create', 'edit'],
      music: ['view', 'create', 'edit'], events: ['view', 'create', 'edit'], ticketing: ['view', 'create', 'edit', 'checkin'],
      finance: ['view', 'create', 'edit', 'approve'], paymentForms: ['view', 'create', 'edit'], expenses: ['view', 'create', 'edit', 'approve'],
      donations: ['view', 'create'], merchandise: ['view', 'create', 'edit'], orders: ['view', 'edit'],
      bookings: ['view', 'edit', 'approve'], announcements: ['view', 'create', 'edit'], messages: ['view', 'create'],
      media: ['view', 'create', 'edit'], reports: ['view', 'export'], cms: ['view', 'edit', 'publish'],
      auditions: ['view', 'manage', 'applications', 'schedule', 'assess', 'results', 'reports', 'transfer', 'approve', 'export'],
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
    heroSubtitle: "We’re an interdenominational choir in Kumasi, Ghana. We sing for the joy of it and to glorify God.",
    aboutHeading: "How Adom Choir began",
    aboutIntro: "Adom Choir began in Kumasi in October 2017 with five people who loved choral music.",
    background: "By our fifth anniversary, 30 of us were singing together, 14 men and 16 women. Most of us came from Adventist churches in and around Kumasi. Among us were teachers, nurses and bankers.",
    mission: "We sing to glorify God and God alone. We welcome singers from different churches and backgrounds, and we help one another learn our parts, listen closely and grow in confidence.",
    vision: "We want families in Ghana and beyond to know the joy of singing together. Through concerts and teaching, we hope to share the grace of God with those who seek comfort in His Word.",
    history: "The idea took shape over several months of conversation and planning. Our five founding members were Mr. Appau Aheng, Ernest Lucien-Marc, Adwoa Nyantakyiwaa Opoku Ellen White, Oswald Ahenkan and Enoch Nsiah.\n\nAfter a few early setbacks, we held our inaugural concert at Bantama SDA Church on 6 April 2019. We are grateful to Macmillan E. K. Fosu, Bro. Prince William and Eddie Gaisie for helping us get started and for standing by the choir as it grew.",
    musicalJourney: "Our first concert programme brought choral and contemporary pieces together. In a four-part song, try following the altos or tenors for a verse. You may hear a second tune tucked inside a hymn you know well.",
    coreValues: [],
    objectives: [],
    achievements: [
      {"year":"October 2017","title":"Adom Choir begins","text":"Five founding members formed the choir in Kumasi."},
      {"year":"6 April 2019","title":"Inaugural concert","text":"We sang at Bantama SDA Church."},
      {"year":"Fifth anniversary","title":"Thirty voices","text":"Our choir had grown to 14 men and 16 women."},
    ],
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
      {"name":"Soprano","description":"Sopranos sing the highest part. In many hymns, theirs is the tune you find yourself singing along to."},
      {"name":"Alto","description":"Altos sing just below the sopranos. Listen for the moments when the tune stays on one note and the alto line moves underneath it, changing the chord."},
      {"name":"Tenor","description":"Tenors sing above the basses. Sometimes they carry the tune, and sometimes you can hear them answering a phrase the sopranos have just sung."},
      {"name":"Bass","description":"Basses sing the lowest part. Follow their notes at the end of a hymn and listen for the moment the music comes to rest."},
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

let userWrites = 0
let userRevision = 0
export const saveUsers = async (users) => {
  const version = workspaceVersion
  const next = [...users]
  const previous = new Map(getUsers().map(u => [u.id, u]))
  const changes = next.filter(u => previous.get(u.id) !== u)
  if (!changes.length) return { ok: true }
  userWrites += 1
  userRevision += 1
  try {
    await dataApi.syncUsers(changes)
    if (version !== workspaceVersion) return { ok: false, error: 'Session changed.' }
    const updated = new Map(changes.map(account => {
      const clean = { ...account }
      delete clean.password
      return [clean.id, clean]
    }))
    const current = getUsers()
    const ids = new Set(current.map(u => u.id))
    useDatabaseStore.setState({
      users: [...updated.values()].filter(u => !ids.has(u.id)).concat(current.map(u => updated.get(u.id) || u)),
      userSaveError: null,
    })
    return { ok: true }
  } catch (err) {
    const error = getApiError(err, 'Could not save user changes.')
    if (version === workspaceVersion) useDatabaseStore.setState({ userSaveError: error })
    return { ok: false, error }
  } finally {
    userWrites -= 1
  }
}

export const seedUsers = () => getUsers()

// Full-state sync (PUT /state) is expensive (hundreds of sequential queries over a
// remote DB). We debounce it, coalesce rapid edits into one request, and never let
// a background hydration poll overwrite local state while a sync is pending. That
// race made freshly-added records appear to "disappear" from dashboards.
let dbSyncTimer = null
let dbSyncInFlight = false
let dbSyncFailed = false
let dbSyncRevision = 0
let workspaceVersion = 0
let pendingRemovals = []

export const isDbSyncPending = () => userWrites > 0 || dbSyncInFlight || dbSyncFailed || dbSyncTimer !== null

const flushDBSync = async () => {
  dbSyncTimer = null
  if (dbSyncInFlight) return
  dbSyncInFlight = true
  const rev = dbSyncRevision
  const version = workspaceVersion
  const batch = pendingRemovals.slice()
  const removals = {}
  for (const [key, id] of batch) (removals[key] ??= []).push(id)
  try {
    await dataApi.syncDatabase(useDatabaseStore.getState().db, removals)
    if (version !== workspaceVersion) return
    pendingRemovals.splice(0, batch.length)
    dbSyncFailed = false
    if (dbSyncRevision === rev) useDatabaseStore.setState({ syncError: null })
  } catch (err) {
    if (version !== workspaceVersion) return
    // Keep unsaved edits in memory and block background hydration until a manual retry.
    dbSyncFailed = true
    if (dbSyncTimer) clearTimeout(dbSyncTimer)
    dbSyncTimer = null
    useDatabaseStore.setState({ syncError: getApiError(err, 'Could not save changes to the server.') })
  } finally {
    dbSyncInFlight = false
    userWrites = Math.max(0, userWrites - 1)
    if (!dbSyncFailed && rev !== dbSyncRevision && dbSyncTimer === null) {
      dbSyncTimer = setTimeout(flushDBSync, 800)
    }
  }
}

export const retryDBSync = () => {
  if (!dbSyncFailed || dbSyncInFlight || dbSyncTimer !== null) return
  return flushDBSync()
}

const scheduleDBSync = () => {
  dbSyncRevision += 1
  if (dbSyncTimer) clearTimeout(dbSyncTimer)
  // Debounce to coalesce bursts of edits into a single full-state sync.
  dbSyncTimer = setTimeout(flushDBSync, 1200)
}

export const getDB = () => useDatabaseStore.getState().db

export const setDB = (db, removals = {}) => {
  for (const [key, ids] of Object.entries(removals)) {
    for (const id of ids) if (id) pendingRemovals.push([key, id])
  }
  userWrites += 1
  useDatabaseStore.setState({ db: { ...db }, syncError: null })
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

export const uid = (prefix = '') => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}${crypto.randomUUID()}`
  }
  // Fallback: best-effort RFC4122 v4 without Math.random predictability.
  const buf = new Uint8Array(16)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(buf)
  }
  return `${prefix}${[...buf].map((b) => b.toString(16).padStart(2, '0')).join('')}`
}

// Each hydration run gets a sequence number. A slower, older run (for example the
// anonymous bootstrap started before sign-in) must never overwrite the newer,
// authenticated payload that finished first.
let hydrationSeq = 0

export const resetWorkspace = (user = null) => {
  hydrationSeq += 1
  workspaceVersion += 1
  pendingRemovals = []
  clearTimeout(dbSyncTimer)
  dbSyncTimer = null
  dbSyncFailed = false
  useDatabaseStore.setState({
    sessionUser: user, db: createEmptyDB(), users: [], loading: false, hydrated: !user,
    error: null, syncError: null, userSaveError: null, maintenance: false,
  })
}

export const hydrateAppFromApi = async (onUser, options = {}) => {
  const { force = false, expectedUser = useDatabaseStore.getState().sessionUser } = options
  // Never overwrite local state while a local edit is still being synced to the
  // server; the poll would re-apply the (older) server snapshot and make the
  // just-saved record look like it disappeared from the dashboard.
  if (!force && isDbSyncPending()) {
    return { ok: false, skipped: 'sync-pending' }
  }
  const run = ++hydrationSeq
  const usersAtStart = userRevision
  const dbAtStart = dbSyncRevision
  useDatabaseStore.setState({ loading: true })
  try {
    let payload = await dataApi.bootstrap()
    if (run !== hydrationSeq) return { ok: false, stale: true }

    // Availability: attempt to restore the session from the refresh cookie when
    // the in-memory access token is gone (page reload / token expiry).
    if (payload && !payload.user && payload.hasRefreshCookie !== false) {
      let restored = false
      try {
        await refreshSession()
        restored = true
      } catch (error) {
        // Only a rejected cookie means the visitor is signed out.
        if (error?.response?.status !== 401) throw error
      }
      if (run !== hydrationSeq) return { ok: false, stale: true }
      if (restored) payload = await dataApi.bootstrap()
    }

    if (run !== hydrationSeq) return { ok: false, stale: true }
    // Re-check after the network round trip: an edit may have happened while we waited.
    if (isDbSyncPending() || userRevision !== usersAtStart || dbAtStart !== dbSyncRevision) {
      useDatabaseStore.setState({ loading: false })
      return { ok: false, skipped: 'sync-pending' }
    }

    if (!payload || typeof payload !== 'object' || !payload.db || Array.isArray(payload.db) || typeof payload.db !== 'object') {
      throw new Error('The server returned incomplete dashboard data. Please retry.')
    }
    if (expectedUser && payload?.user?.id !== expectedUser.id) {
      throw new Error('Your session could not be restored. Please sign in again.')
    }
    if (['admin', 'superadmin'].includes(payload?.user?.role) && (
      !Array.isArray(payload.users) || !payload.users.some(account => account.id === payload.user.id) ||
      !Array.isArray(payload.db?.members) || !Array.isArray(payload.db?.payments)
    )) {
      throw new Error('The administrator data is incomplete. Retry loading before making changes.')
    }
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
      const users = Array.isArray(payload.users) ? payload.users : []
      onUser?.(payload.user || null)
      useDatabaseStore.setState({ db: mergedDb, users, sessionUser: payload.user || null, hydrated: true, loading: false, error: null, maintenance: false })
      return { ok: true, user: payload.user || null }
    }
  } catch (err) {
    if (run !== hydrationSeq) return { ok: false, stale: true }
    // Integrity: do not present an empty database as if it were real data.
    const message = getApiError(err, 'We couldn’t load the choir records. Please try again.')
    useDatabaseStore.setState({
      hydrated: true, loading: false, error: message,
      maintenance: err?.response?.data?.code === 'MAINTENANCE_MODE',
    })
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
