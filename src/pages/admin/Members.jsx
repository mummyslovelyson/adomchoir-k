import { useState, useMemo } from 'react'
import { UserPlus, Download, Edit, Ban, CheckCircle, Eye, Archive, KeyRound, Trash2, Copy, Check,
  User, Wallet, ClipboardCheck, Shield, Printer, Mail, Phone, MapPin, Calendar, Music,
} from 'lucide-react'
import { memberDirectory } from '../../lib/memberDirectory'
import { useDatabaseStore, getDB, setDB, getUsers, saveUsers, uid, logAudit } from '../../lib/db'
import { formatDate, formatMoney, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission, getRoleLabel } from '../../lib/authStore'
import { PageHeader, SearchInput, SelectFilter, DataTable, Pagination, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

import { isValidEmail, isValidPhone, isValidName, isStrongPassword, sanitizeInput, safeRender } from '../../lib/security'

const generatePassword = () => `Adom#${crypto.randomUUID().replaceAll('-', '')}9A`

const validateMemberData = (data) => {
  const errors = []
  if (!isValidName(data.name)) errors.push('name: Must be 2-100 chars, letters/spaces/hyphens')
  if (!isValidEmail(data.email)) errors.push('email: Valid email required')
  if (!isValidPhone(data.phone)) errors.push('phone: Valid phone required (Ghana format)')
  if (!data.voice) errors.push('voice: Select voice section')
  if (data.joined) {
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(data.joined) && Number.isFinite(Date.parse(data.joined)) && new Date(data.joined).toISOString().slice(0, 10) === data.joined
    if (!ok) errors.push('joined: Use YYYY-MM-DD')
  }
  if (data.memberNo && data.memberNo.length > 40) errors.push('memberNo: Max 40 chars')
  if (data.gender && data.gender.length > 30) errors.push('gender: Max 30 chars')
  return { errors, isValid: errors.length === 0 }
}

const saveMember = (e) => {
  e.preventDefault()
  const latestDB = { ...getDB() }
  const isNew = !editing.id
  const record = {
    ...editing,
    id: editing.id || uid('mem'),
    memberNo: editing.memberNo || `ADM-${new Date().getFullYear()}-${String((latestDB.members?.length || 0) + 1).padStart(3, '0')}`,
    joined: editing.joined || new Date().toISOString().slice(0, 10),
  }
  const validate = validateMemberData(record)
  if (!validate.isValid) {
    pushToast(validate.errors.join('. '), 'error')
    return
  }
  const createLoginNow = Boolean(record.createLogin)
  const initialPw = isStrongPassword(record.loginPassword) ? isStrongPassword(record.loginPassword) : generatePassword()
  delete record.createLogin
  delete record.loginPassword

  if (isNew) {
    latestDB.members = [record, ...(latestDB.members || [])]
  } else {
    latestDB.members = (latestDB.members || []).map((m) => (m.id === record.id ? record : m))
  }
  setDB(latestDB)
  if (viewing?.id === record.id) setViewing(record)

  if (createLoginNow || (!isNew && findAccount(record))) {
    upsertMemberLogin(record, createLoginNow ? initialPw : null)
    if (createLoginNow) {
      setCreatedCreds({ name: record.name, email: record.email.toLowerCase(), password: initialPw, role: 'Choir Member', loginPath: '/login' })
    }
  }

  logAudit(user, isNew ? 'MEMBER_CREATED' : 'MEMBER_UPDATED', `${record.name} (${record.memberNo})`, `Voice: ${record.voice}, Status: ${record.status}`, 'Membership')
  setEditing(null)
  pushToast(isNew ? 'Member added.' : 'Member details updated.', 'success')
}

const updateStatus = (member, nextStatus) => {
  const latestDB = { ...getDB() }
  latestDB.members = (latestDB.members || []).map((m) => (m.id === member.id ? { ...m, status: nextStatus } : m))
  setDB(latestDB)
  if (viewing?.id === member.id) setViewing({ ...member, status: nextStatus })
  if (findAccount(member)) {
    upsertMemberLogin({ ...member, status: nextStatus }, null)
  }
  logAudit(user, `MEMBER_${nextStatus.toUpperCase()}`, member.name, `Status changed from ${member.status} to ${nextStatus}`, 'Membership')
  pushToast(`${member.name} marked as ${nextStatus}.`, 'success')
}

const removeMember = async () => {
  if (!deleting || deleting.portalOnly) return
  try {
    await dataApi.deleteCollectionItem('members', deleting.id)
  } catch (err) {
    pushToast(getApiError(err), 'error')
    return
  }
  useDatabaseStore.setState(({ db }) => ({
    db: { ...db, members: db.members.filter(m => m.id !== deleting.id) },
  }))
  if (viewing?.id === deleting.id) setViewing(null)
  logAudit(user, 'MEMBER_DELETED', `${deleting.name} (${deleting.memberNo || deleting.id})`, '', 'Membership')
  setDeleting(null)
  pushToast('Member archived.', 'success')
}

const saveMemberCredentials = (e) => {
  e.preventDefault()
  if (!credModal) return
  upsertMemberLogin(credModal.member, isStrongPassword(credModal.password) ? isStrongPassword(credModal.password) : generatePassword())
  logAudit(user, 'MEMBER_CREDENTIALS_ISSUED', credModal.member.email, `Sign-in details created for ${credModal.member.name}`, 'Security')
  setCreatedCreds({
    name: credModal.member.name,
    email: credModal.member.email.toLowerCase(),
    password: credModal.password,
    role: 'Choir Member',
    loginPath: '/login',
  })
  pushToast(`Sign-in details saved for ${credModal.member.name}.`, 'success')
}

// Helper to sanitize any user-rendered content
const sanitizeRender = (maybeHtml) => {
  return safeRender(maybeHtml)
}

// Helper to show security error (can be customized)
const showSecurityError = (errors) => {
  pushToast(errors.join('. '), 'error')
}

// Helper to show security success (can be customized)
const showSecuritySuccess = (msg) => {
  pushToast(msg, 'success')
}

// Export security utilities for use in other components if needed
window.securityUtils = {
  sanitizeInput,
  escapeHtml: escapeHtml,
  isValidEmail,
  isValidPhone,
  isValidName,
  isStrongPassword,
  safeRender,
}