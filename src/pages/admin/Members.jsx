import MemberImport from '../../components/MemberImport'
import { columns, saveWorkbook } from '../../lib/memberFiles'
import { activityText } from '../../lib/activityText'
import { dataApi, getApiError } from '../../lib/api'
import { useState, useMemo } from 'react'
import {
  UserPlus, Download, Edit, Ban, CheckCircle, Eye, Archive, KeyRound, Trash2, Copy, Check,
  User, Wallet, ClipboardCheck, Shield, Printer, Mail, Phone, MapPin, Calendar, Music,
} from 'lucide-react'
import { memberDirectory } from '../../lib/memberDirectory'
import { useDatabaseStore, getDB, setDB, getUsers, saveUsers, uid, logAudit } from '../../lib/db'
import { formatDate, formatMoney, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission, getRoleLabel } from '../../lib/authStore'
import { PageHeader, SearchInput, SelectFilter, DataTable, Pagination, Tabs } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const DEFAULT_VOICES = ['Soprano', 'Alto', 'Tenor', 'Bass']
const STATUSES = ['Active', 'Suspended', 'Archived']

const generatePassword = () => `Adom#${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`

export default function AdminMembers() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const usersList = useDatabaseStore(s => s.users)
  const [portalAccount, setPortalAccount] = useState(null)
  const [search, setSearch] = useState('')
  const [sort,setSort] = useState({key:'name',dir:'asc'})
  const [genderFilter,setGenderFilter] = useState('')
  const [voiceFilter, setVoiceFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [profileTab, setProfileTab] = useState('overview')
  const [deleting, setDeleting] = useState(null)
  const [credModal, setCredModal] = useState(null)
  const [createdCreds, setCreatedCreds] = useState(null)
  const [copied, setCopied] = useState(false)

  const canCreate = hasPermission(user?.role, 'members', 'create')
  const canEdit = hasPermission(user?.role, 'members', 'edit')
  const canDelete = hasPermission(user?.role, 'members', 'delete')
  const configuredVoices = (dbState.cms?.voiceSections || []).map((v) => v.name)
  const VOICES = configuredVoices.length ? configuredVoices : DEFAULT_VOICES

  const findAccount = (member) =>
    usersList.find(
      (u) =>
        (member.userId && u.id === member.userId) ||
        u.memberId === member.id ||
        (u.email && member.email && u.email.toLowerCase() === member.email.toLowerCase()),
    )

  const openProfile = (member) => {
    setProfileTab('overview')
    if (member.portalOnly) return setPortalAccount(member)
    setViewing(member)
  }

  const profileData = useMemo(() => {
    if (!viewing) return null
    const emailLower = (viewing.email || '').toLowerCase()
    const nameLower = (viewing.name || '').toLowerCase()
    const account = usersList.find(
      (u) =>
        (viewing.userId && u.id === viewing.userId) ||
        u.memberId === viewing.id ||
        (u.email && emailLower && u.email.toLowerCase() === emailLower),
    )

    const application = (dbState.applications || []).find(
      (a) =>
        (viewing.userId && a.userId === viewing.userId) ||
        (a.email && a.email.toLowerCase() === emailLower),
    )

    const payments = (dbState.payments || []).filter(
      (p) =>
        (p.memberEmail && p.memberEmail.toLowerCase() === emailLower) ||
        (p.member && p.member.toLowerCase() === nameLower),
    )
    const paymentRefs = new Set(payments.map((p) => p.ref))
    const receipts = (dbState.receipts || []).filter(
      (r) => paymentRefs.has(r.ref) || (r.member && r.member.toLowerCase() === nameLower),
    )
    const totalPaid = payments.filter((p) => p.status === 'Verified').reduce((s, p) => s + Number(p.amount || 0), 0)
    const pendingPaid = payments.filter((p) => p.status === 'Pending').reduce((s, p) => s + Number(p.amount || 0), 0)

    const eligibleForms = (dbState.paymentForms || []).filter(
      (f) => f.status === 'Published' && (f.eligible === 'All Members' || f.eligible === viewing.voice || (f.eligibleMemberIds || []).includes(viewing.id)),
    )
    const paidFormIds = new Set(payments.filter((p) => p.status === 'Verified' && p.formId).map((p) => p.formId))
    const outstandingForms = eligibleForms.filter((f) => !paidFormIds.has(f.id))

    const attendance = (dbState.attendance || []).filter(
      (a) => a.memberId === viewing.id || (a.member && a.member.toLowerCase() === nameLower),
    )
    const corrections = (dbState.attendanceCorrections || []).filter(
      (c) => c.memberId === viewing.id || (c.member && c.member.toLowerCase() === nameLower),
    )
    const presentCount = attendance.filter((a) => a.status === 'Present' || a.status === 'Late').length
    const attendanceRate = attendance.length ? Math.round((presentCount / attendance.length) * 100) : 0

    const logins = (dbState.loginActivity || []).filter(
      (l) => l.email && l.email.toLowerCase() === emailLower,
    )
    const audits = (dbState.auditLogs || []).filter(
      (l) =>
        (l.actor && l.actor.toLowerCase() === nameLower) ||
        (l.target && (l.target.toLowerCase().includes(emailLower) || l.target.toLowerCase().includes(nameLower))),
    )

    return {
      account,
      application,
      payments,
      receipts,
      totalPaid,
      pendingPaid,
      outstandingForms,
      attendance,
      corrections,
      presentCount,
      attendanceRate,
      logins,
      audits,
    }
  }, [viewing, dbState, usersList])

  const printFullMemberProfile = () => {
    if (!viewing || !profileData) return
    const acc = profileData.account
    openPrintableReport(
      `Member profile for ${viewing.name} (${viewing.memberNo || viewing.id})`,
      `<h3>Member details</h3>
       <table>
         <tr><th>Full Name</th><td>${viewing.name}</td><th>Member No.</th><td>${viewing.memberNo || 'Not assigned'}</td></tr>
         <tr><th>Voice Section</th><td>${viewing.voice}</td><th>Status</th><td>${viewing.status}</td></tr>
         <tr><th>Email</th><td>${viewing.email}</td><th>Phone</th><td>${viewing.phone || 'Not recorded'}</td></tr>
         <tr><th>Gender</th><td>${viewing.gender || 'Not recorded'}</td><th>Date of Birth</th><td>${viewing.dob ? formatDate(viewing.dob) : 'Not recorded'}</td></tr>
         <tr><th>Joined Date</th><td>${formatDate(viewing.joined)}</td><th>Instruments</th><td>${viewing.instruments || 'None'}</td></tr>
         <tr><th>Address</th><td colspan="3">${viewing.address || 'Not recorded'}</td></tr>
         <tr><th>Emergency Contact</th><td colspan="3">${viewing.emergencyContact || 'Not recorded'}</td></tr>
       </table>
       <h3>Account and payments</h3>
       <table>
         <tr><th>Account</th><td>${acc ? `${getRoleLabel(acc.role)} (${acc.status})` : 'No sign-in account'}</td><th>Last sign-in</th><td>${acc?.lastLogin || 'Never'}</td></tr>
         <tr><th>Confirmed payments</th><td>${formatMoney(profileData.totalPaid)}</td><th>Pending Payments</th><td>${formatMoney(profileData.pendingPaid)}</td></tr>
         <tr><th>Attendance Rate</th><td>${profileData.attendanceRate}% (${profileData.presentCount}/${profileData.attendance.length})</td><th>Unpaid requests</th><td>${profileData.outstandingForms.length}</td></tr>
       </table>`,
    )
  }

  const resetFilters = () => {
    setSearch(''); setVoiceFilter(''); setStatusFilter(''); setGenderFilter(''); setPage(1)
  }
  const filtered = useMemo(() => {
    return memberDirectory(dbState.members, usersList).filter((m) => {
      if (genderFilter && m.gender !== genderFilter) return false
      if (voiceFilter && m.voice !== voiceFilter) return false
      if (statusFilter && m.status !== statusFilter) return false
      if (search) {
        const q = search.trim().toLowerCase()
        if (![m.name,m.email,m.memberNo,m.phone].some(value => String(value || '').toLowerCase().includes(q))) return false
      }
      return true
    }).sort((a,b) => (sort.dir === 'desc' ? -1 : 1) * String(a[sort.key] || '').localeCompare(String(b[sort.key] || ''),'en',{numeric:true,sensitivity:'base'}))
  }, [dbState.members, usersList, search, voiceFilter, statusFilter, genderFilter, sort])

  const pageSize = 8
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize)

  const upsertMemberLogin = (member, password, role = 'member') => {
    const list = [...getUsers()]
    const idx = list.findIndex((u) => u.memberId === member.id || u.email?.toLowerCase() === member.email?.toLowerCase())
    const userStatus = member.status === 'Active' ? 'active' : 'suspended'
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        name: member.name,
        email: member.email.toLowerCase(),
        phone: member.phone,
        voice: member.voice,
        memberId: member.id,
        memberNo: member.memberNo,
        status: userStatus,
        ...(password ? { password } : {}),
      }
    } else {
      list.unshift({
        id: uid('usr'),
        memberId: member.id,
        memberNo: member.memberNo,
        name: member.name,
        email: member.email.toLowerCase(),
        phone: member.phone,
        password: password || generatePassword(),
        role,
        status: userStatus,
        voice: member.voice,
        mfaEnabled: false,
      })
    }
    saveUsers(list)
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
    const createLoginNow = Boolean(record.createLogin)
    const initialPw = record.loginPassword || generatePassword()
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
    upsertMemberLogin(credModal.member, credModal.password)
    logAudit(user, 'MEMBER_CREDENTIALS_ISSUED', credModal.member.email, `Sign-in details created for ${credModal.member.name}`, 'Security')
    setCreatedCreds({
      name: credModal.member.name,
      email: credModal.member.email.toLowerCase(),
      password: credModal.password,
      role: 'Choir Member',
      loginPath: '/login',
    })
    setCredModal(null)
    pushToast(`Sign-in details saved for ${credModal.member.name}.`, 'success')
  }

  const exportExcel = async () => {
    try {
      await saveWorkbook(filtered)
      logAudit(user, 'MEMBERS_EXPORTED', filtered.length+' records', 'Member directory Excel export', 'Data Export')
      pushToast('Excel file prepared.', 'success')
    } catch { pushToast('Excel export failed.', 'error') }
  }
  const handleExport = () => {
    exportToCSV('adom-choir-members.csv', filtered, [
      { key: 'memberNo', label: 'Member No' },
      { key: 'name', label: 'Full Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'voice', label: 'Voice Section' },
      { key: 'gender', label: 'Gender' },
      { key: 'joined', label: 'Joined Date' },
      { key: 'status', label: 'Status' },
    ])
    logAudit(user, 'MEMBERS_EXPORTED', `${filtered.length} records`, 'Exported member directory CSV.', 'Data Export')
    pushToast('Member list exported to CSV.', 'success')
  }

  const copyCreds = () => {
    if (!createdCreds) return
    navigator.clipboard?.writeText(`Adom Choir sign-in details\nName: ${createdCreds.name}\nRole: ${createdCreds.role}\nEmail: ${createdCreds.email}\nPassword: ${createdCreds.password}\nSign in at: ${window.location.origin}${createdCreds.loginPath}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Member directory"
        subtitle="Find a singer, update their details or change their voice section."
        actions={
          <>
            <MemberImport onComplete={resetFilters} />
            <button disabled={!filtered.length} onClick={exportExcel} className="btn-secondary btn-sm"><Download size={15} /> Export Excel ({filtered.length})</button>
            <button disabled={!filtered.length} onClick={handleExport} className="btn-secondary btn-sm"><Download size={15} /> Export CSV</button>
            {canCreate && (
              <button
                onClick={() => setEditing({ name: '', email: '', phone: '', voice: 'Soprano', gender: 'Female', dob: '', emergencyContact: '', status: 'Active', address: '', instruments: '', photo: '', createLogin: true, loginPassword: generatePassword() })}
                className="btn-primary btn-sm"
              >
                <UserPlus size={15} /> Add Member
              </button>
            )}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Name, email, phone or member number" />
        </div>
        <SelectFilter value={voiceFilter} onChange={(v) => { setVoiceFilter(v); setPage(1) }} options={VOICES} placeholder="All Voice Sections" />
        <SelectFilter value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(1) }} options={[...new Set([...STATUSES,'Inactive','Alumni'])]} placeholder="All Statuses" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="max-w-full"><SelectFilter value={genderFilter} onChange={v=>{setGenderFilter(v);setPage(1)}} options={[...new Set((dbState.members||[]).map(m=>m.gender).filter(Boolean))]} placeholder="All genders"/></div>
        <label className="flex items-center gap-2 text-sm">Sort
          <select className="input" value={sort.key} onChange={e=>{setSort({...sort,key:e.target.value});setPage(1)}}>
            {Object.entries(columns).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <button className="btn-secondary btn-sm" onClick={()=>{setSort({...sort,dir:sort.dir==='asc'?'desc':'asc'});setPage(1)}}>{sort.dir==='asc'?'Ascending':'Descending'}</button>
        <button className="btn-ghost btn-sm" onClick={resetFilters}>Clear filters</button>
        <span className="text-sm text-ink-500">{filtered.length} results</span>
      </div>
      <DataTable sort={sort} onSort={value=>{setSort(value);setPage(1)}}
        columns={[
          { key: 'memberNo', label: 'ID No.', sortable: true, render: (m) => <span className="font-mono text-xs">{m.portalOnly ? 'Account only' : m.memberNo || m.id}</span> },
          {
            key: 'name',
            label: 'Name',
            sortable: true,
            render: (m) => (
              <button onClick={() => openProfile(m)} className="flex items-center gap-2.5 text-left hover:opacity-80">
                {m.photo ? (
                  <img src={m.photo} alt={m.name} className="h-8 w-8 rounded-full object-cover" />
                ) : (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
                    {m.name?.charAt(0) || 'M'}
                  </div>
                )}
                <div>
                  <p className="font-semibold text-ink-900">{m.name}</p>
                  <p className="text-xs text-ink-400">{m.email}</p>
                </div>
              </button>
            ),
          },
          { key: 'voice', label: 'Voice', sortable: true, render: (m) => <Badge variant="brand">{m.voice || 'Unassigned'}</Badge> },
          {
            key: 'login',
            label: 'Member login',
            render: (m) => {
              const acc = findAccount(m)
              return acc ? <Badge status={acc.status === 'active' ? 'Active' : 'Suspended'}>{acc.status === 'active' ? 'Can sign in' : 'Suspended'}</Badge> : <Badge variant="neutral">No account</Badge>
            },
          },
          { key: 'joined', label: 'Joined', sortable: true, render: (m) => formatDate(m.joined) || 'Not recorded' },
          { key: 'status', label: 'Status', render: (m) => <Badge status={m.status} /> },
        ]}
        data={paged}
        actions={(m) => (
          <div className="inline-flex items-center gap-1">
            <button onClick={() => openProfile(m)} className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50" title="View profile"><Eye size={15} /></button>
            {canEdit && !m.portalOnly && (
              <>
                <button
                  onClick={() => setCredModal({ member: m, password: generatePassword() })}
                  className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                  title="Set up or reset sign-in"
                >
                  <KeyRound size={15} />
                </button>
                <button onClick={() => setEditing({ ...m })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit"><Edit size={15} /></button>
                {m.status === 'Active' ? (
                  <button onClick={() => updateStatus(m, 'Suspended')} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title="Suspend"><Ban size={15} /></button>
                ) : (
                  <button onClick={() => updateStatus(m, 'Active')} className="rounded-lg p-1.5 text-accent-700 hover:bg-accent-50" title="Reactivate"><CheckCircle size={15} /></button>
                )}
                {m.status !== 'Archived' && (
                  <button onClick={() => updateStatus(m, 'Archived')} className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100" title="Archive"><Archive size={15} /></button>
                )}
              </>
            )}
            {canDelete && !m.portalOnly && (
              <button onClick={() => setDeleting(m)} className="rounded-lg p-1.5 text-brand-600 hover:bg-brand-50" title="Archive member"><Trash2 size={15} /></button>
            )}
          </div>
        )}
      />

      <Pagination page={page} totalPages={totalPages} onPage={setPage} />

      <Modal open={Boolean(portalAccount)} onClose={() => setPortalAccount(null)} title="Member account">
        {portalAccount && (
          <div className="space-y-3 text-sm text-ink-700">
            <h3 className="text-xl font-bold">{portalAccount.name}</h3>
            <p>This person can sign in, but there’s no matching profile in the member directory.</p>
            <p><strong>Email</strong> {portalAccount.email}</p>
            <p><strong>Phone</strong> {portalAccount.phone || 'Not provided'}</p>
            <p><strong>Last login</strong> {portalAccount.lastLogin || 'Not recorded'}</p>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title="Member profile" size="xl">
        {viewing && profileData && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-ink-200 bg-ink-50 p-4">
              <div className="flex items-center gap-3.5">
                {viewing.photo ? (
                  <img src={viewing.photo} alt={viewing.name} className="h-16 w-16 shrink-0 rounded-full border-2 border-white object-cover shadow" />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-600 text-2xl font-bold text-white shadow">
                    {viewing.name?.charAt(0) || 'M'}
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-ink-900">{viewing.name}</h3>
                    <Badge variant="brand">{viewing.voice}</Badge>
                    <Badge status={viewing.status} />
                    {profileData.account && (
                      <Badge status={profileData.account.status === 'active' ? 'Active' : 'Suspended'}>
                        {getRoleLabel(profileData.account.role)}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-xs text-ink-500">{viewing.memberNo || viewing.id}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button onClick={printFullMemberProfile} className="btn-secondary btn-sm"><Printer size={14} /> Print profile</button>
                {canEdit && (
                  <>
                    <button onClick={() => { const m = viewing; setViewing(null); setEditing({ ...m }) }} className="btn-secondary btn-sm"><Edit size={14} /> Edit</button>
                    <button onClick={() => setCredModal({ member: viewing, password: generatePassword() })} className="btn-primary btn-sm"><KeyRound size={14} /> Member login</button>
                  </>
                )}
              </div>
            </div>

            <Tabs
              active={profileTab}
              onChange={setProfileTab}
              tabs={[
                { id: 'overview', label: 'Profile and application' },
                { id: 'payments', label: `Payments & Dues (${profileData.payments.length})` },
                { id: 'attendance', label: `Attendance (${profileData.attendance.length})` },
                { id: 'activity', label: `Sign-ins and changes (${profileData.logins.length + profileData.audits.length})` },
              ]}
            />

            {profileTab === 'overview' && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-3 rounded-xl border border-ink-200 p-4 text-sm">
                  <h4 className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink-900"><User size={15} className="text-brand-600" /> Member details</h4>
                  <div className="grid sm:grid-cols-2 gap-y-2 gap-x-3">
                    <p className="flex flex-wrap items-center gap-1.5 sm:col-span-2"><Mail size={13} className="text-ink-400" /> <strong>Email:</strong> {viewing.email}</p>
                    <p className="flex flex-wrap items-center gap-1.5"><Phone size={13} className="text-ink-400" /> <strong>Phone:</strong> {viewing.phone || 'Not recorded'}</p>
                    <p><strong>Gender:</strong> {viewing.gender || 'Not recorded'}</p>
                    <p className="flex flex-wrap items-center gap-1.5"><Calendar size={13} className="text-ink-400" /> <strong>DOB:</strong> {viewing.dob ? formatDate(viewing.dob) : 'Not recorded'}</p>
                    <p><strong>Joined:</strong> {formatDate(viewing.joined)}</p>
                    <p className="flex flex-wrap items-center gap-1.5 sm:col-span-2"><Music size={13} className="text-ink-400" /> <strong>Instruments:</strong> {viewing.instruments || 'None'}</p>
                    <p className="flex flex-wrap items-center gap-1.5 sm:col-span-2"><MapPin size={13} className="text-ink-400" /> <strong>Address:</strong> {viewing.address || 'Not recorded'}</p>
                    <p className="sm:col-span-2"><strong>Emergency Contact:</strong> {viewing.emergencyContact || 'Not recorded'}</p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2 rounded-xl border border-ink-200 p-4 text-sm">
                    <h4 className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink-900"><Shield size={15} className="text-brand-600" /> Account details</h4>
                    {profileData.account ? (
                      <div className="grid sm:grid-cols-2 gap-2">
                        <p><strong>Account Status:</strong> {profileData.account.status}</p>
                        <p><strong>Assigned Role:</strong> {getRoleLabel(profileData.account.role)}</p>
                        <p><strong>Two-step sign-in:</strong> {profileData.account.mfaEnabled ? 'Yes' : 'No'}</p>
                        <p><strong>Last Login:</strong> {profileData.account.lastLogin || (profileData.logins[0]?.timestamp || 'Never')}</p>
                      </div>
                    ) : (
                      <p className="text-ink-500">This member can’t sign in yet. Choose &ldquo;Member login&rdquo; to set up an account.</p>
                    )}
                  </div>

                  <div className="space-y-2 rounded-xl border border-ink-200 p-4 text-sm">
                    <h4 className="text-sm font-bold text-ink-900">Membership application</h4>
                    {profileData.application ? (
                      <div className="space-y-1.5">
                        <p><strong>Status:</strong> {profileData.application.status} · <strong>Submitted:</strong> {formatDate(profileData.application.submitted)}</p>
                        <p><strong>Preferred Voice:</strong> {profileData.application.voice} · <strong>Assigned:</strong> {profileData.application.assignedVoice || viewing.voice}</p>
                        <p><strong>Audition Date:</strong> {profileData.application.auditionDate ? formatDate(profileData.application.auditionDate) : 'Not scheduled'}</p>
                        <p><strong>Musical Experience:</strong> {profileData.application.experience || 'Not provided'}</p>
                        {profileData.application.interests && <p><strong>Choir Interests:</strong> {profileData.application.interests}</p>}
                        {profileData.application.notes && <p><strong>Audition Notes:</strong> {profileData.application.notes}</p>}
                      </div>
                    ) : (
                      <p className="text-ink-500">This member joined without an online application.</p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {profileTab === 'payments' && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-accent-200 bg-accent-50 p-3 text-xs">
                    <p className="text-accent-700">Confirmed payments</p>
                    <p className="mt-1 text-lg font-bold text-accent-900">{formatMoney(profileData.totalPaid)}</p>
                  </div>
                  <div className="rounded-xl border border-accent-200 bg-accent-50 p-3 text-xs">
                    <p className="text-accent-700">Pending Verification</p>
                    <p className="mt-1 text-lg font-bold text-accent-900">{formatMoney(profileData.pendingPaid)}</p>
                  </div>
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs">
                    <p className="text-ink-600">Unpaid requests</p>
                    <p className="mt-1 text-lg font-bold text-ink-900">{profileData.outstandingForms.length}</p>
                  </div>
                </div>

                {profileData.outstandingForms.length > 0 && (
                  <div className="rounded-xl border border-accent-200 bg-accent-50/50 p-3 text-xs">
                    <p className="font-bold text-accent-900">Payments still due:</p>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-accent-800">
                      {profileData.outstandingForms.map((f) => (
                        <li key={f.id}>{f.title} <strong>{formatMoney(f.amount, f.currency)}</strong> {f.deadline ? `(Due ${formatDate(f.deadline)})` : ''}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {profileData.payments.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-500">No payments recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {profileData.payments.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-200 p-3 text-xs">
                        <div>
                          <p className="font-bold text-ink-900">{p.form}</p>
                          <p className="text-ink-500">{p.ref} · {p.channel || p.method} · {formatDate(p.date)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink-900">{formatMoney(p.amount, p.currency)}</span>
                          <Badge status={p.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileTab === 'attendance' && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs">
                    <p className="text-brand-700">Attendance Rate</p>
                    <p className="mt-1 text-lg font-bold text-brand-900">{profileData.attendanceRate}%</p>
                  </div>
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs">
                    <p className="text-ink-600">Present / Late</p>
                    <p className="mt-1 text-lg font-bold text-ink-900">{profileData.presentCount} of {profileData.attendance.length}</p>
                  </div>
                  <div className="rounded-xl border border-ink-200 bg-ink-50 p-3 text-xs">
                    <p className="text-ink-600">Correction Requests</p>
                    <p className="mt-1 text-lg font-bold text-ink-900">{profileData.corrections.length}</p>
                  </div>
                </div>

                {profileData.attendance.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-500">No attendance recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {profileData.attendance.map((a) => (
                      <div key={a.id} className="flex items-center justify-between rounded-xl border border-ink-200 p-3 text-xs">
                        <div>
                          <p className="font-bold text-ink-900">{a.rehearsal || 'Rehearsal'}</p>
                          <p className="text-ink-500">{formatDate(a.date)} {a.notes ? `· ${a.notes}` : ''}</p>
                        </div>
                        <Badge status={a.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileTab === 'activity' && (
              <div className="space-y-4 text-xs">
                <div>
                  <h4 className="mb-2 flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink-900"><ClipboardCheck size={15} className="text-brand-600" /> Sign-in history</h4>
                  {profileData.logins.length === 0 ? (
                    <p className="text-ink-500">No sign-ins yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {profileData.logins.slice(0, 10).map((l) => (
                        <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 bg-ink-50 px-3 py-2">
                          <span><strong>{l.status}</strong> · {l.ip || ''} · {l.device || 'Web Browser'}</span>
                          <span className="font-mono text-ink-500">{l.timestamp}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <h4 className="mb-2 flex flex-wrap items-center gap-1.5 text-sm font-bold text-ink-900"><Wallet size={15} className="text-brand-600" /> Changes to this account</h4>
                  {profileData.audits.length === 0 ? (
                    <p className="text-ink-500">No changes recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {profileData.audits.slice(0, 10).map((a) => (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 bg-ink-50 px-3 py-2">
                          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                            <strong className="block">{a.action.replaceAll('_', ' ')}</strong>
                            <span>{activityText(a.target)}</span>
                            {a.details && <p className="text-ink-600">{activityText(a.details)}</p>}
                          </div>
                          <span className="font-mono text-ink-500">{a.timestamp}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Member' : 'Add New Member'}>
        {editing && (
          <form onSubmit={saveMember} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Full Name</label>
                <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Membership No.</label>
                <input value={editing.memberNo || ''} onChange={(e) => setEditing({ ...editing, memberNo: e.target.value })} className="input" placeholder="Auto-generated if blank" />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" value={editing.email} onChange={(e) => setEditing({ ...editing, email: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Phone</label>
                <input value={editing.phone} onChange={(e) => setEditing({ ...editing, phone: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Voice Section</label>
                <select value={editing.voice} onChange={(e) => setEditing({ ...editing, voice: e.target.value })} className="input">
                  {VOICES.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Gender</label>
                <select value={editing.gender || 'Female'} onChange={(e) => setEditing({ ...editing, gender: e.target.value })} className="input">
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              <div>
                <label className="label">Date of Birth</label>
                <input type="date" value={editing.dob || ''} onChange={(e) => setEditing({ ...editing, dob: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Joined Date</label>
                <input type="date" value={editing.joined || ''} onChange={(e) => setEditing({ ...editing, joined: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Address</label>
                <input value={editing.address || ''} onChange={(e) => setEditing({ ...editing, address: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Instruments</label>
                <input value={editing.instruments || ''} onChange={(e) => setEditing({ ...editing, instruments: e.target.value })} className="input" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Emergency Contact</label>
                <input value={editing.emergencyContact || ''} onChange={(e) => setEditing({ ...editing, emergencyContact: e.target.value })} className="input" placeholder="Name &amp; phone number" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Photo URL (Optional)</label>
                <input value={editing.photo || ''} onChange={(e) => setEditing({ ...editing, photo: e.target.value })} className="input" placeholder="https://..." />
              </div>
            </div>

            {!editing.id && (
              <div className="space-y-3 rounded-xl border border-ink-200 bg-ink-50 p-3.5">
                <label className="flex items-center gap-2 text-sm font-medium text-ink-800">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.createLogin)}
                    onChange={(e) => setEditing({ ...editing, createLogin: e.target.checked })}
                    className="rounded border-ink-300 text-brand-600"
                  />
                  Let this member sign in
                </label>
                {editing.createLogin && (
                  <div className="flex gap-2">
                    <input
                      value={editing.loginPassword || ''}
                      onChange={(e) => setEditing({ ...editing, loginPassword: e.target.value })}
                      className="input flex-1 font-mono text-xs"
                      placeholder="Initial password"
                      required
                    />
                    <button type="button" onClick={() => setEditing({ ...editing, loginPassword: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                      Generate
                    </button>
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="btn-primary w-full">Save member</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(credModal)} onClose={() => setCredModal(null)} title={credModal ? `Member Login: ${credModal.member.name}` : ''} size="sm">
        {credModal && (
          <form onSubmit={saveMemberCredentials} className="space-y-4">
            <p className="text-xs text-ink-500">
              Email: <strong>{credModal.member.email}</strong>
            </p>
            <div>
              <label className="label">Set a new password</label>
              <div className="flex gap-2">
                <input
                  value={credModal.password}
                  onChange={(e) => setCredModal({ ...credModal, password: e.target.value })}
                  className="input flex-1 font-mono text-sm"
                  minLength={6}
                  required
                />
                <button type="button" onClick={() => setCredModal({ ...credModal, password: generatePassword() })} className="btn-secondary btn-sm shrink-0">
                  Generate
                </button>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full"><KeyRound size={15} /> Save sign-in details</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(createdCreds)} onClose={() => setCreatedCreds(null)} title="Member sign-in details" size="sm">
        {createdCreds && (
          <div className="space-y-4">
            <div className="space-y-1.5 rounded-xl bg-ink-50 p-4 text-xs">
              <p><strong>Member:</strong> {createdCreds.name}</p>
              <p><strong>Role:</strong> {createdCreds.role}</p>
              <p><strong>Email:</strong> <span className="font-mono">{createdCreds.email}</span></p>
              <p><strong>Password:</strong> <span className="font-mono font-bold text-brand-700">{createdCreds.password}</span></p>
              <p><strong>Sign-in page:</strong> <span className="font-mono">{createdCreds.loginPath}</span></p>
            </div>
            <button onClick={copyCreds} className="btn-primary w-full">
              {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied!' : 'Copy sign-in details'}
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={removeMember}
        title="Archive member"
        message={`Archive the profile for ${deleting?.name}? This removes it from the directory.`}
        confirmLabel="Archive member"
      />
    </div>
  )
}
