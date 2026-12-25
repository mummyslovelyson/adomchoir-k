import { create } from 'zustand'
import { createMemoryStore } from './storeUtils'
import { getDB, resetWorkspace, hydrateAppFromApi, useDatabaseStore } from './db'
import { authApi, getApiError } from './api'

const DEFAULT_PERMS = {
  dashboard: ['view'],
  members: ['view', 'create', 'edit', 'delete', 'approve'],
  applications: ['view', 'approve', 'reject'],
  leadership: ['view', 'create', 'edit', 'delete'],
  rehearsals: ['view', 'create', 'edit', 'delete'],
  attendance: ['view', 'create', 'edit'],
  music: ['view', 'create', 'edit', 'delete'],
  events: ['view', 'create', 'edit', 'delete'],
  ticketing: ['view', 'create', 'edit', 'checkin'],
  finance: ['view', 'create', 'edit', 'approve'],
  paymentForms: ['view', 'create', 'edit', 'delete'],
  expenses: ['view', 'create', 'edit', 'approve'],
  donations: ['view', 'create'],
  merchandise: ['view', 'create', 'edit', 'delete'],
  orders: ['view', 'edit'],
  bookings: ['view', 'edit', 'approve'],
  announcements: ['view', 'create', 'edit', 'delete'],
  messages: ['view', 'create'],
  media: ['view', 'create', 'edit', 'delete'],
  reports: ['view', 'export'],
  users: ['view', 'create', 'edit', 'suspend'],
  roles: ['view', 'create', 'edit', 'delete'],
  cms: ['view', 'edit', 'publish'],
  settings: ['view', 'edit'],
  auditLogs: ['view'],
  auditions: ['view', 'manage', 'applications', 'schedule', 'assess', 'results', 'reports', 'transfer', 'create', 'edit', 'delete', 'approve', 'export'],
}

export const ALL_MODULES = Object.keys(DEFAULT_PERMS)

// Super Admin owns the system. Admin runs day-to-day operations but must not
// reach user accounts, roles, settings or activity logs, and cannot delete records.
export const ADMIN_BLOCKED_MODULES = ['users', 'roles', 'settings', 'auditLogs']

export const stripDeleteActions = (perms) =>
  Object.fromEntries(
    Object.entries(perms).map(([mod, actions]) => [mod, actions.filter((a) => a !== 'delete')]),
  )

export const ADMIN_PERMS = stripDeleteActions(
  Object.fromEntries(Object.entries(DEFAULT_PERMS).filter(([mod]) => !ADMIN_BLOCKED_MODULES.includes(mod))),
)

export const ROLE_PERMS = {
  superadmin: { ...DEFAULT_PERMS },
  admin: { ...ADMIN_PERMS },
  president: {
    dashboard: ['view'], members: ['view'], leadership: ['view', 'edit'],
    rehearsals: ['view'], attendance: ['view'], events: ['view'], finance: ['view'],
    expenses: ['view', 'approve'], bookings: ['view', 'approve'], reports: ['view', 'export'],
    announcements: ['view', 'create', 'edit'], music: ['view'], media: ['view'], applications: ['view'],
  },
  'vice-president': {
    dashboard: ['view'], members: ['view'], rehearsals: ['view'], attendance: ['view', 'create'],
    events: ['view'], bookings: ['view'], reports: ['view'], announcements: ['view'],
    music: ['view'], applications: ['view'],
  },
  secretary: {
    dashboard: ['view'], members: ['view', 'edit'], applications: ['view', 'approve', 'reject'],
    leadership: ['view', 'edit'], rehearsals: ['view', 'create', 'edit'], announcements: ['view', 'create', 'edit', 'delete'],
    bookings: ['view', 'edit'], reports: ['view', 'export'], events: ['view', 'edit'],
    messages: ['view', 'create'], music: ['view'],
  },
  treasurer: {
    dashboard: ['view'], finance: ['view', 'create', 'edit'], paymentForms: ['view', 'create', 'edit', 'delete'],
    expenses: ['view', 'create', 'edit'], donations: ['view', 'create'], reports: ['view', 'export'],
    members: ['view'], orders: ['view', 'edit'], bookings: ['view', 'edit'],
  },
  'music-director': {
    dashboard: ['view'], music: ['view', 'create', 'edit', 'delete'], rehearsals: ['view', 'create', 'edit'],
    attendance: ['view', 'create'], members: ['view'], announcements: ['view', 'create'], messages: ['view', 'create'],
    auditions: ['view', 'assess', 'reports'],
  },
  'membership-officer': {
    dashboard: ['view'], applications: ['view', 'approve', 'reject'], members: ['view', 'edit', 'approve'],
    reports: ['view'], announcements: ['view', 'create'], auditions: ['view', 'results', 'transfer'],
  },
  'event-manager': {
    dashboard: ['view'], events: ['view', 'create', 'edit', 'delete'], ticketing: ['view', 'create', 'edit', 'checkin'],
    bookings: ['view', 'edit'], announcements: ['view', 'create'], reports: ['view'],
  },
  'media-manager': {
    dashboard: ['view'], media: ['view', 'create', 'edit', 'delete'], music: ['view', 'create', 'edit'],
    announcements: ['view', 'create', 'edit'], cms: ['view', 'edit', 'publish'],
  },
  'audition-coordinator': {
    dashboard: ['view'],
    auditions: ['view', 'manage', 'applications', 'schedule', 'assess', 'results', 'reports', 'transfer', 'create', 'edit', 'delete', 'approve', 'export'],
  },
  'audition-assessor': {
    dashboard: ['view'],
    auditions: ['view', 'assess'],
  },
  member: {},
}

export const ROLE_LABELS = {
  superadmin: 'Super Admin',
  admin: 'Admin',
  president: 'Choir President',
  'vice-president': 'Vice President',
  secretary: 'General Secretary',
  treasurer: 'Treasurer / Financial Secretary',
  'music-director': 'Music Director',
  'membership-officer': 'Membership Officer',
  'event-manager': 'Event Manager',
  'media-manager': 'Media Manager',
  'audition-coordinator': 'Audition Coordinator',
  'audition-assessor': 'Audition Panel / Assessor',
  member: 'Choir Member',
}

export const getRoleLabel = (roleKey) => {
  if (ROLE_LABELS[roleKey]) return ROLE_LABELS[roleKey]
  try {
    const db = getDB()
    const custom = (db.roles || []).find((r) => r.key === roleKey)
    if (custom) return custom.name
  } catch {
    /* ignore */
  }
  return roleKey || 'Member'
}

export const hasPermission = (role, module, action = 'view') => {
  if (!role || role === 'member') return false
  // Super Admin is unrestricted; Admin is limited to its operational permission set.
  if (role === 'superadmin') return Boolean(DEFAULT_PERMS[module]?.includes(action))
  if (role === 'admin') return Boolean(ADMIN_PERMS[module]?.includes(action))
  try {
    const db = getDB()
    const roleRecord = (db.roles || []).find((r) => r.key === role)
    if (roleRecord?.permissions) {
      return Boolean(roleRecord.permissions[module]?.includes(action))
    }
  } catch {
    /* fallback */
  }
  return Boolean(ROLE_PERMS[role]?.[module]?.includes(action))
}

export const useAuthStore = createMemoryStore((set) => ({
  user: null,
  loading: false,
  login: async (identifier, password, portal = 'member') => {
    set({ loading: true })
    try {
      const data = await authApi.login(identifier, password, portal)
      if (data?.mfaRequired) {
        set({ loading: false })
        return { ok: true, mfaRequired: true, challengeToken: data.challengeToken }
      }
      const user = data?.user || data
      if (!user || !user.role) {
        set({ loading: false })
        return { ok: false, error: 'Invalid response received from authentication server.' }
      }
      resetWorkspace(user)
      set({ user, loading: false })
      // Do not block sign-in on the full database bootstrap. Navigation happens
      // immediately into the workspace shell; a skeleton is shown until data
      // lands, then the route tree remounts with the fresh payload.
      hydrateAppFromApi().catch(() => {})
      return { ok: true, user }
    } catch (err) {
      set({ loading: false })
      return { ok: false, error: getApiError(err, 'Unable to connect to authentication server.') }
    }
  },
  verifyMfa: async (challengeToken, code) => {
    set({ loading: true })
    try {
      const data = await authApi.verifyMfa(challengeToken, code)
      const user = data?.user || data
      resetWorkspace(user)
      set({ user, loading: false })
      // Do not block sign-in on the full database bootstrap. Navigation happens
      // immediately into the workspace shell; a skeleton is shown until data
      // lands, then the route tree remounts with the fresh payload.
      hydrateAppFromApi().catch(() => {})
      return { ok: true, user }
    } catch (err) {
      set({ loading: false })
      return { ok: false, error: getApiError(err, 'Invalid verification code.') }
    }
  },
  fetchSession: async () => {
    try {
      const data = await authApi.me()
      const user = data?.user || data || null
      set({ user })
      return user
    } catch {
      return null
    }
  },
  logout: () => {
    resetWorkspace()
    authApi.logout().catch(() => {})
    set({ user: null })
  },
  updateProfile: async (updates) => {
    try {
      const data = await authApi.updateProfile(updates)
      set((state) => ({
        user: state.user ? { ...state.user, ...(data?.user || updates) } : null,
      }))
      if (data?.member) {
        const curDb = useDatabaseStore.getState().db
        const members = [...(curDb.members || [])]
        const idx = members.findIndex((m) => m.id === data.member.id || m.email?.toLowerCase() === data.member.email?.toLowerCase())
        if (idx >= 0) members[idx] = { ...members[idx], ...data.member }
        else members.unshift(data.member)
        useDatabaseStore.setState({ db: { ...curDb, members } })
      }
      return { ok: true, user: data?.user, member: data?.member }
    } catch (err) {
      return { ok: false, error: getApiError(err) }
    }
  },
}))

export const useNotificationStore = create((set) => ({
  toasts: [],
  push: (message, type = 'success') => {
    const id = Date.now() + Math.random()
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }))
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 4000)
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))

export const useCartStore = createMemoryStore((set) => ({
  items: [],
  addItem: (item) =>
    set((s) => {
      const existing = s.items.find(
        (i) => i.productId === item.productId && i.size === item.size && i.colour === item.colour,
      )
      if (existing) {
        return { items: s.items.map((i) => (i === existing ? { ...i, qty: i.qty + item.qty } : i)) }
      }
      return { items: [...s.items, item] }
    }),
  removeItem: (idx) => set((s) => ({ items: s.items.filter((_, i) => i !== idx) })),
  updateQty: (idx, qty) =>
    set((s) => ({ items: s.items.map((i, n) => (n === idx ? { ...i, qty: Math.max(1, qty) } : i)) })),
  clear: () => set({ items: [] }),
}))
