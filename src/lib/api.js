import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1'

let inMemoryAccessToken = null
let sessionVersion = 0
let refreshPromise = null

export const setMemoryAccessToken = (token) => {
  sessionVersion += 1
  refreshPromise = null
  inMemoryAccessToken = token || null
}

const readCookie = (name) => {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

const isUnsafeMethod = (method = 'get') => !['get', 'head', 'options'].includes(String(method).toLowerCase())

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 120000,
  headers: {
    'Content-Type': 'application/json',
  },
})

let csrfRequest = null
api.interceptors.request.use(async (config) => {
  config.sessionVersion = sessionVersion
  if (inMemoryAccessToken) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`
  }
  // Integrity: echo the double-submit CSRF token so cookie-authenticated
  // state-changing requests cannot be forged by another site.
  if (isUnsafeMethod(config.method)) {
    let csrfToken = readCookie('csrfToken')
    if (!csrfToken) {
      // The API cookie is not visible to JS on a different origin.
      csrfRequest ??= api.get('/auth/csrf-token').finally(() => { csrfRequest = null })
      csrfToken = (await csrfRequest).data.csrfToken
    }
    if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err?.config
    if (
      err?.response?.status === 401 &&
      original &&
      !original._retry &&
      original.sessionVersion === sessionVersion &&
      !String(original.url || '').includes('/auth/csrf-token') &&
      !String(original.url || '').includes('/auth/logout') &&
      !String(original.url || '').includes('/auth/login') &&
      !String(original.url || '').includes('/auth/admin/login') &&
      !String(original.url || '').includes('/auth/refresh-token')
    ) {
      original._retry = true
      try {
        if (!inMemoryAccessToken || original.headers?.Authorization === `Bearer ${inMemoryAccessToken}`) await refreshSession()
        return api(original)
      } catch (refreshError) {
        if (refreshError?.response?.status !== 401) throw refreshError
      }
    }
    return Promise.reject(err)
  },
)

const unwrap = (res) => {
  const body = res?.data
  if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
    return body.data
  }
  return body
}

const isGatewayError = (err) =>
  !['MAINTENANCE_MODE', 'SIGN_IN_DELIVERY_FAILED'].includes(err?.response?.data?.code) && [502, 503, 504].includes(err?.response?.status)
const isTransportFailure = err => !err?.response &&
  ['ERR_NETWORK', 'ECONNABORTED', 'ETIMEDOUT', 'ECONNRESET'].includes(err?.code)
let lastReady = 0

// Retry only read-only requests. Never replay login or payment submissions.
async function readWhenReady(url) {
  const version = sessionVersion
  const delays = [0, 1000, 3000, 7000]
  for (const delay of delays) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
    try {
      if (sessionVersion !== version) throw new axios.CanceledError('Session changed')
      const response = await api.get(url)
      lastReady = Date.now()
      return response
    } catch (err) {
      if ((!isGatewayError(err) && !isTransportFailure(err)) || delay === delays.at(-1) ||
          globalThis.navigator?.onLine === false || ['ECONNABORTED', 'ETIMEDOUT'].includes(err.code)) throw err
    }
  }
}

export const getApiError = (err, fallback = 'We couldn’t complete your request. Please try again.') =>
  isTransportFailure(err)
    ? (globalThis.navigator?.onLine === false
      ? 'You are offline. Reconnect to the internet and try again.'
      : 'The connection to the server was interrupted. Check your connection and try again.')
    : isGatewayError(err)
      ? 'The server is temporarily unavailable. Please try again in a moment.'
      : err?.response?.data?.message || err?.response?.data?.error || err?.message || fallback

// Availability: the access token only lives in memory, so a page reload (or the
// 15-minute token expiry) leaves authenticated requests tokenless. The 7-day
// refresh cookie can still be valid, so try to exchange it for a fresh token.
export function refreshSession() {
  if (refreshPromise) return refreshPromise
  const version = sessionVersion
  const pending = api.post('/auth/refresh-token').then(res => {
    if (version !== sessionVersion) throw new axios.CanceledError('Session changed')
    const payload = unwrap(res)
    const token = payload?.accessToken || res?.data?.accessToken
    if (!token) throw new Error('The server did not return a session. Please sign in again.')
    inMemoryAccessToken = token
    return payload?.user || null
  }).catch(err => {
    if (version === sessionVersion && err?.response?.status === 401) setMemoryAccessToken(null)
    throw err
  }).finally(() => {
    if (refreshPromise === pending) refreshPromise = null
  })
  refreshPromise = pending
  return pending
}

export const authApi = {
  login: async (identifier, password, portal = 'member') => {
    if (Date.now() - lastReady > 60000 && API_BASE_URL === '/api/v1') {
      await readWhenReady('/health')
    }
    const res = await api.post(portal === 'admin' ? '/auth/admin/login' : '/auth/login', {
      identifier,
      password,
    })
    const payload = unwrap(res)
    if (payload?.accessToken) setMemoryAccessToken(payload.accessToken)
    return payload
  },
  verifyMfa: async (challengeToken, code) => {
    const res = await api.post('/auth/verify-mfa', { challengeToken, code })
    const payload = unwrap(res)
    if (payload?.accessToken) setMemoryAccessToken(payload.accessToken)
    return payload
  },
  deleteAccount: async (currentPassword, confirmation) => {
    await api.delete('/auth/account', { data: { currentPassword, confirmation } })
    setMemoryAccessToken(null)
  },
  logout: async () => {
    setMemoryAccessToken(null)
    await api.post('/auth/logout')
  },
  me: async () => unwrap(await api.get('/auth/me')),
  updateProfile: async (updates) => unwrap(await api.patch('/auth/profile', updates)),
  sendOtp: async (email, purpose = 'registration', phone, name) =>
    unwrap(await api.post('/auth/otp/send', { email: email || undefined, phone: phone || undefined, name: name || undefined, purpose })),
  registerApplication: async (payload, otpCode) =>
    unwrap(await api.post('/membership-applications', { ...payload, otpCode })),
  requestApplicationCode: async (email, action) =>
    unwrap(await api.post('/membership-applications/status/code', { email, action })),
  lookupApplication: async (email, action, code) =>
    unwrap(await api.post('/membership-applications/status', { email, action, code })),
  requestPasswordReset: async (identifier) => unwrap(await api.post('/auth/password/forgot', { identifier })),
  resetPassword: async (identifier, code, newPassword) =>
    unwrap(await api.post('/auth/password/reset', { identifier, code, newPassword })),
  changePassword: async (currentPassword, newPassword) =>
    unwrap(await api.post('/auth/change-password', { currentPassword, newPassword })),
}

export const dataApi = {
  bootstrap: async () => unwrap(await readWhenReady('/bootstrap')),
  fetchUsers: async () => unwrap(await api.get('/users')),
  backups: async () => unwrap(await api.get('/admin/settings/backups')),
  updateBackupPolicy: async changes => unwrap(await api.patch('/admin/settings/backups', changes)),
  queueBackup: async () => unwrap(await api.post('/admin/settings/backups', {})),
  readSettings: async () => unwrap(await api.get('/admin/settings')),
  saveSettings: async (changes) => unwrap(await api.patch('/admin/settings', changes)),
  testMaintenanceAlert: async (payload) => unwrap(await api.post('/admin/settings/maintenance/test-alert', payload)),
  syncDatabase: async (db, removals = {}) => {
    // Configuration has its own authenticated endpoint. Never replay stale settings.
    const snapshot = { ...db }
    delete snapshot.settings
    return unwrap(await api.put('/state', { db: snapshot, ...(Object.keys(removals).length ? { removals } : {}) }))
  },
  syncUsers: async (users) => unwrap(await api.put('/users/sync', { users })),
  saveCollectionItem: async (collection, item) => unwrap(await api.post(`/${collection}`, item)),
  deleteCollectionItem: async (collection, id) => unwrap(await api.delete(`/${collection}/${id}`)),
  createAuditLog: async (entry) => unwrap(await api.post('/audit-logs', entry)),
  createNotification: async (item) => unwrap(await api.post('/notifications', item)),
}

export const publicApi = {
  subscribeNewsletter: async (email) => unwrap(await api.post('/contact/newsletter', { email })),
  sendEnquiry: async (payload) => unwrap(await api.post('/contact/enquiries', payload)),
  submitBooking: async (payload) => unwrap(await api.post('/bookings', payload)),
  submitDonation: async (payload) => unwrap(await api.post('/donations', payload)),
  placeOrder: async (payload) => unwrap(await api.post('/orders', payload)),
}

export const memberApi = {
  importMembers: async payload => unwrap(await api.post('/members/import', payload, { timeout: 60000 })),
  requestAttendanceCorrection: async (payload) => unwrap(await api.post('/attendance/corrections', payload)),
  markNotificationRead: async (id) => unwrap(await api.patch(`/notifications/${encodeURIComponent(id)}/read`)),
  markAllNotificationsRead: async () => unwrap(await api.post('/notifications/read-all')),
  sendMessage: async (payload) => unwrap(await api.post('/messages', payload)),
}

export const paymentsApi = {
  initiatePayment: async (payload) => unwrap(await api.post('/payments/initialize', payload)),
  verifyPayment: async (reference) => unwrap(await api.post('/payments/verify', { reference })),
  checkoutTickets: async (payload) => unwrap(await api.post('/tickets/orders', payload)),
  checkinTicket: async (payload) => unwrap(await api.post('/tickets/check-in', payload)),
  refundPayment: async (paymentIdOrReference, reason) =>
    unwrap(await api.post(`/payments/${encodeURIComponent(paymentIdOrReference)}/refund`, { reason })),
  refundTicket: async (ticketId, reason) => unwrap(await api.post('/tickets/refund', { ticketId, reason })),
  refundOrder: async (orderId, reason) => unwrap(await api.post(`/orders/${encodeURIComponent(orderId)}/refund`, { reason })),
}

export const auditionsApi = {
  // Public & Shared
  listVoiceSections: async () => unwrap(await api.get('/auditions/voice-sections')),
  listProgrammes: async (params) => unwrap(await api.get('/auditions/programmes', { params })),
  getProgramme: async (id) => unwrap(await api.get(`/auditions/programmes/${encodeURIComponent(id)}`)),
  submitApplication: async (payload) => unwrap(await api.post('/auditions/applications', payload)),
  uploadDocument: async (appId, payloadOrFormData) => {
    const isForm = typeof FormData !== 'undefined' && payloadOrFormData instanceof FormData
    const res = await api.post(`/auditions/applications/${encodeURIComponent(appId)}/documents`, payloadOrFormData, {
      headers: isForm ? { 'Content-Type': 'multipart/form-data' } : undefined,
    })
    return unwrap(res)
  },
  trackApplication: async (reference, email) =>
    unwrap(await api.get('/auditions/applications/track', { params: { reference, email } })),
  withdrawApplication: async (id, payload) =>
    unwrap(await api.post(`/auditions/applications/${encodeURIComponent(id)}/withdraw`, payload)),
  getMyResult: async (id, params) =>
    unwrap(await api.get(`/auditions/applications/${encodeURIComponent(id)}/my-result`, { params })),

  // Dashboard & Reports
  getOverview: async (params) => unwrap(await api.get('/auditions/dashboard/overview', { params })),
  getStatistics: async (params) => unwrap(await api.get('/auditions/dashboard/statistics', { params })),
  exportReportCsv: async (params) => {
    const res = await api.get('/auditions/reports/export', { params, responseType: 'blob' })
    return res.data
  },

  // Programmes Management
  createProgramme: async (payload) => unwrap(await api.post('/auditions/programmes', payload)),
  updateProgramme: async (id, payload) => unwrap(await api.patch(`/auditions/programmes/${encodeURIComponent(id)}`, payload)),
  publishProgramme: async (id) => unwrap(await api.post(`/auditions/programmes/${encodeURIComponent(id)}/publish`)),
  closeProgramme: async (id) => unwrap(await api.post(`/auditions/programmes/${encodeURIComponent(id)}/close`)),
  cancelProgramme: async (id) => unwrap(await api.post(`/auditions/programmes/${encodeURIComponent(id)}/cancel`)),
  archiveProgramme: async (id) => unwrap(await api.delete(`/auditions/programmes/${encodeURIComponent(id)}`)),

  // Application Review
  listApplications: async (params) => unwrap(await api.get('/auditions/applications', { params })),
  getApplication: async (id) => unwrap(await api.get(`/auditions/applications/${encodeURIComponent(id)}`)),
  updateApplication: async (id, payload) => unwrap(await api.patch(`/auditions/applications/${encodeURIComponent(id)}`, payload)),
  shortlistApplication: async (id, notes) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(id)}/shortlist`, { notes })),
  declineApplication: async (id, notes) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(id)}/decline`, { notes })),
  requestInformation: async (id, message) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(id)}/request-information`, { message })),

  // Scheduling & Panels
  listSlots: async (params) => unwrap(await api.get('/auditions/slots', { params })),
  createSlot: async (payload) => unwrap(await api.post('/auditions/slots', payload)),
  updateSlot: async (id, payload) => unwrap(await api.patch(`/auditions/slots/${encodeURIComponent(id)}`, payload)),
  deleteSlot: async (id) => unwrap(await api.delete(`/auditions/slots/${encodeURIComponent(id)}`)),
  listSchedules: async (params) => unwrap(await api.get('/auditions/schedules', { params })),
  listAssessors: async () => unwrap(await api.get('/auditions/assessors')),
  scheduleCandidate: async (appId, payload) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(appId)}/schedule`, payload)),
  bulkSchedule: async (payload) => unwrap(await api.post('/auditions/schedules/bulk', payload)),
  reschedule: async (id, payload) => unwrap(await api.patch(`/auditions/schedules/${encodeURIComponent(id)}`, payload)),
  cancelSchedule: async (id, reason) => unwrap(await api.post(`/auditions/schedules/${encodeURIComponent(id)}/cancel`, { reason })),

  // Criteria & Assessments
  listCriteria: async (params) => unwrap(await api.get('/auditions/criteria', { params })),
  createCriterion: async (payload) => unwrap(await api.post('/auditions/criteria', payload)),
  updateCriterion: async (id, payload) => unwrap(await api.patch(`/auditions/criteria/${encodeURIComponent(id)}`, payload)),
  deleteCriterion: async (id) => unwrap(await api.delete(`/auditions/criteria/${encodeURIComponent(id)}`)),
  listAssessments: async (params) => unwrap(await api.get('/auditions/assessments', { params })),
  getCandidateAssessments: async (appId) => unwrap(await api.get(`/auditions/applications/${encodeURIComponent(appId)}/assessment`)),
  submitAssessment: async (appId, payload) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(appId)}/assessments`, payload)),
  updateAssessment: async (id, payload) => unwrap(await api.patch(`/auditions/assessments/${encodeURIComponent(id)}`, payload)),

  // Results & Membership Transfer
  listResults: async (params) => unwrap(await api.get('/auditions/results', { params })),
  recordDecision: async (appId, payload) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(appId)}/result`, payload)),
  publishResult: async (id) => unwrap(await api.post(`/auditions/results/${encodeURIComponent(id)}/publish`)),
  publishBatchResults: async (resultIds) => unwrap(await api.post('/auditions/results/publish-batch', { resultIds })),
  transferToMembership: async (appId) => unwrap(await api.post(`/auditions/applications/${encodeURIComponent(appId)}/transfer-membership`)),
}
