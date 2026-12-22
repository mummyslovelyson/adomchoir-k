import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  Mic2, Plus, Calendar, Clock, Users, CheckCircle2, XCircle, Award,
  Download, Printer, Send, Edit, Trash2, Eye, Sliders, FileAudio, ArrowRightCircle,
  MessageSquare, BarChart3, CalendarClock, ClipboardList, RefreshCw,
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { auditionsApi, getApiError } from '../../lib/api'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { formatDate, openPrintableReport } from '../../lib/utils'
import { PageHeader, StatCard, Tabs, SearchInput, SelectFilter, DataTable } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const APP_STATUSES = [
  'Submitted', 'Under Review', 'Information Requested', 'Shortlisted',
  'Scheduled', 'Assessed', 'Successful', 'Unsuccessful', 'Withdrawn',
]
const VOICES = ['Soprano', 'Alto', 'Tenor', 'Bass', 'Not sure / Need assessment']
const DECISION_OPTIONS = ['Successful', 'Unsuccessful', 'Further assessment required', 'Pending panel decision']
const REC_OPTIONS = ['Pass', 'Fail', 'Further assessment required', 'Pending panel decision']

export default function AdminAuditions() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)

  const canManage = hasPermission(user?.role, 'auditions', 'manage')
  const canApps = hasPermission(user?.role, 'auditions', 'applications')
  const canSchedule = hasPermission(user?.role, 'auditions', 'schedule')
  const canAssess = hasPermission(user?.role, 'auditions', 'assess')
  const canResults = hasPermission(user?.role, 'auditions', 'results')
  const canTransfer = hasPermission(user?.role, 'auditions', 'transfer')

  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [programmeFilter, setProgrammeFilter] = useState('')
  const [appStatusFilter, setAppStatusFilter] = useState('')
  const [appVoiceFilter, setAppVoiceFilter] = useState('')
  const [appSearch, setAppSearch] = useState('')

  const [overview, setOverview] = useState(null)
  const [statistics, setStatistics] = useState(null)
  const [programmes, setProgrammes] = useState([])
  const [applications, setApplications] = useState([])
  const [slots, setSlots] = useState([])
  const [schedules, setSchedules] = useState([])
  const [assessors, setAssessors] = useState([])
  const [criteria, setCriteria] = useState([])
  const [assessments, setAssessments] = useState([])
  const [results, setResults] = useState([])

  // Modals & forms
  const [progModal, setProgModal] = useState(null)
  const [viewApp, setViewApp] = useState(null)
  const [infoModal, setInfoModal] = useState(null)
  const [infoMsg, setInfoMsg] = useState('')
  const [noteInput, setNoteInput] = useState('')

  const [slotModal, setSlotModal] = useState(null)
  const [schedModal, setSchedModal] = useState(null)
  const [selectedAppIds, setSelectedAppIds] = useState([])

  const [critModal, setCritModal] = useState(null)
  const [assessModal, setAssessModal] = useState(null)
  const [scoreMap, setScoreMap] = useState({})
  const [remarkMap, setRemarkMap] = useState({})
  const [assessForm, setAssessForm] = useState({
    comments: '', strengths: '', weaknesses: '', recommendedVoice: 'Soprano', recommendation: 'Pass',
  })

  const [decisionModal, setDecisionModal] = useState(null)
  const [selectedResultIds, setSelectedResultIds] = useState([])
  const [viewResultDetail, setViewResultDetail] = useState(null)

  const loadAll = useCallback(async () => {
    setLoading(true)
    const params = programmeFilter ? { programmeId: programmeFilter } : {}
    try {
      const [ov, st, progs, apps, sl, sch, assUsers, crits, assList, resList] = await Promise.allSettled([
        auditionsApi.getOverview(params),
        auditionsApi.getStatistics(params),
        auditionsApi.listProgrammes(),
        auditionsApi.listApplications(params),
        auditionsApi.listSlots(params),
        auditionsApi.listSchedules(params),
        auditionsApi.listAssessors(),
        auditionsApi.listCriteria(params),
        auditionsApi.listAssessments(params),
        canResults || canTransfer ? auditionsApi.listResults(params) : Promise.resolve([]),
      ])
      if (ov.status === 'fulfilled') setOverview(ov.value)
      if (st.status === 'fulfilled') setStatistics(st.value)
      if (progs.status === 'fulfilled') setProgrammes(progs.value || [])
      if (apps.status === 'fulfilled') setApplications(apps.value || [])
      if (sl.status === 'fulfilled') setSlots(sl.value || [])
      if (sch.status === 'fulfilled') setSchedules(sch.value || [])
      if (assUsers.status === 'fulfilled') setAssessors(assUsers.value || [])
      if (crits.status === 'fulfilled') setCriteria(crits.value || [])
      if (assList.status === 'fulfilled') setAssessments(assList.value || [])
      if (resList.status === 'fulfilled') setResults(resList.value || [])
    } finally {
      setLoading(false)
    }
  }, [programmeFilter, canResults, canTransfer])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const filteredApplications = useMemo(() => {
    return applications.filter((a) => {
      if (appStatusFilter && a.status !== appStatusFilter) return false
      if (appVoiceFilter && a.preferred_voice !== appVoiceFilter) return false
      if (appSearch) {
        const q = appSearch.toLowerCase()
        if (
          !a.full_name?.toLowerCase().includes(q) &&
          !a.reference_no?.toLowerCase().includes(q) &&
          !a.email?.toLowerCase().includes(q)
        ) {
          return false
        }
      }
      return true
    })
  }, [applications, appStatusFilter, appVoiceFilter, appSearch])

  // Programme CRUD
  const saveProgramme = async (e) => {
    e.preventDefault()
    try {
      if (progModal.id) {
        await auditionsApi.updateProgramme(progModal.id, progModal)
        pushToast('Audition programme updated.', 'success')
      } else {
        await auditionsApi.createProgramme(progModal)
        pushToast('Audition programme created.', 'success')
      }
      setProgModal(null)
      loadAll()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to save audition programme.'), 'error')
    }
  }

  const runProgAction = async (fn, msg) => {
    try {
      await fn()
      pushToast(msg, 'success')
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  // Application Inspection & Actions
  const openAppDetails = async (app) => {
    try {
      const full = await auditionsApi.getApplication(app.id)
      setViewApp(full)
      setNoteInput(full.internal_notes || '')
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const saveInternalNotes = async () => {
    if (!viewApp) return
    try {
      await auditionsApi.updateApplication(viewApp.id, { internalNotes: noteInput })
      pushToast('Internal notes saved.', 'success')
      openAppDetails(viewApp)
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const sendInfoRequest = async (e) => {
    e.preventDefault()
    if (!infoModal || !infoMsg.trim()) return
    try {
      await auditionsApi.requestInformation(infoModal.id, infoMsg.trim())
      setInfoModal(null)
      setInfoMsg('')
      pushToast('Information request sent via Email & SMS.', 'success')
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const exportCsv = async () => {
    try {
      const blob = await auditionsApi.exportReportCsv({ programmeId: programmeFilter || undefined })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'adom-choir-auditions.csv'
      a.click()
      URL.revokeObjectURL(url)
      pushToast('Auditions report exported.', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Export failed.'), 'error')
    }
  }

  // Scheduling & Slots
  const saveSlot = async (e) => {
    e.preventDefault()
    try {
      await auditionsApi.createSlot(slotModal)
      setSlotModal(null)
      pushToast('Audition slot created.', 'success')
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const openScheduleModal = (appList) => {
    const first = appList[0]
    setSchedModal({
      mode: appList.length > 1 ? 'bulk' : 'single',
      applicationIds: appList.map((a) => a.id),
      candidateLabel: appList.length > 1 ? `${appList.length} selected candidates` : `${first.full_name} (${first.reference_no})`,
      programmeId: first.programme_id,
      slotId: '',
      auditionDate: new Date().toISOString().slice(0, 10),
      startTime: '15:00',
      endTime: '15:30',
      durationMinutes: 30,
      venue: first.programme_venue || 'Kumasi Choir Sanctuary',
      meetingLink: '',
      instructions: 'Prepare one sacred piece and be ready for vocal range & sight-reading checks.',
      assessorIds: assessors[0] ? [assessors[0].id] : [],
      scheduleId: null,
    })
  }

  const saveSchedule = async (e) => {
    e.preventDefault()
    try {
      const payload = {
        programmeId: schedModal.programmeId,
        slotId: schedModal.slotId || null,
        auditionDate: schedModal.auditionDate,
        startTime: schedModal.startTime,
        endTime: schedModal.endTime,
        durationMinutes: Number(schedModal.durationMinutes || 20),
        venue: schedModal.venue,
        meetingLink: schedModal.meetingLink,
        instructions: schedModal.instructions,
        assessorIds: schedModal.assessorIds,
      }
      if (schedModal.scheduleId) {
        await auditionsApi.reschedule(schedModal.scheduleId, payload)
        pushToast('Audition appointment rescheduled & candidate notified.', 'success')
      } else if (schedModal.mode === 'bulk') {
        await auditionsApi.bulkSchedule({ ...payload, applicationIds: schedModal.applicationIds })
        setSelectedAppIds([])
        pushToast(`Scheduled ${schedModal.applicationIds.length} candidates & notified via Email/SMS.`, 'success')
      } else {
        await auditionsApi.scheduleCandidate(schedModal.applicationIds[0], payload)
        pushToast('Candidate scheduled & notified.', 'success')
      }
      setSchedModal(null)
      loadAll()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to schedule audition.'), 'error')
    }
  }

  // Criteria & Assessments
  const saveCriterion = async (e) => {
    e.preventDefault()
    try {
      if (critModal.id) await auditionsApi.updateCriterion(critModal.id, critModal)
      else await auditionsApi.createCriterion(critModal)
      setCritModal(null)
      pushToast('Scoring criterion saved.', 'success')
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const activeCriteria = useMemo(() => criteria.filter((c) => c.active !== false), [criteria])

  const openAssessModal = async (app) => {
    const initialScores = {}
    const initialRemarks = {}
    activeCriteria.forEach((c) => {
      initialScores[c.id] = Math.round(Number(c.max_score) * 0.7)
      initialRemarks[c.id] = ''
    })
    let existingMine = null
    try {
      const detail = await auditionsApi.getCandidateAssessments(app.id)
      existingMine = (detail?.assessments || []).find((x) => x.assessor_id === user?.id)
    } catch {
      /* ignore */
    }
    if (existingMine) {
      ;(existingMine.scores || []).forEach((sc) => {
        initialScores[sc.criterionId] = Number(sc.score)
        initialRemarks[sc.criterionId] = sc.remarks || ''
      })
      setAssessForm({
        comments: existingMine.comments || '',
        strengths: existingMine.strengths || '',
        weaknesses: existingMine.weaknesses || '',
        recommendedVoice: existingMine.recommended_voice || 'Soprano',
        recommendation: existingMine.recommendation || 'Pass',
      })
    } else {
      setAssessForm({
        comments: '',
        strengths: '',
        weaknesses: '',
        recommendedVoice: app.preferred_voice === 'Not sure / Need assessment' ? 'Soprano' : app.preferred_voice,
        recommendation: 'Pass',
      })
    }
    setScoreMap(initialScores)
    setRemarkMap(initialRemarks)
    setAssessModal({ app, existingId: existingMine?.id || null })
  }

  const liveTotalScore = activeCriteria.reduce((sum, c) => sum + Number(scoreMap[c.id] || 0), 0)
  const liveMaxScore = activeCriteria.reduce((sum, c) => sum + Number(c.max_score || 0), 0)

  const submitAssessmentForm = async (e) => {
    e.preventDefault()
    if (!assessModal) return
    try {
      const scores = activeCriteria.map((c) => ({
        criterionId: c.id,
        score: Number(scoreMap[c.id] || 0),
        remarks: remarkMap[c.id] || '',
      }))
      if (assessModal.existingId) {
        await auditionsApi.updateAssessment(assessModal.existingId, { ...assessForm, scores, status: 'Submitted' })
        pushToast('Assessment updated.', 'success')
      } else {
        await auditionsApi.submitAssessment(assessModal.app.id, { ...assessForm, scores, status: 'Submitted' })
        pushToast('Assessment submitted!', 'success')
      }
      setAssessModal(null)
      loadAll()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to submit assessment.'), 'error')
    }
  }

  // Results & Membership Transfer
  const saveDecision = async (e) => {
    e.preventDefault()
    try {
      await auditionsApi.recordDecision(decisionModal.applicationId, decisionModal)
      setDecisionModal(null)
      pushToast('Final panel decision saved.', 'success')
      loadAll()
    } catch (err) {
      pushToast(getApiError(err), 'error')
    }
  }

  const printAssessmentSheet = (resRow) => {
    const rowsHtml = (resRow.assessments || [])
      .map(
        (a) =>
          `<tr><td>${a.assessorName}</td><td>${a.totalScore} / ${a.maxScore}</td><td>${a.recommendedVoice}</td><td>${a.recommendation}</td><td>${a.comments || ''}</td></tr>`,
      )
      .join('')
    openPrintableReport(
      `Audition Assessment Sheet | ${resRow.candidate_name} (${resRow.reference_no})`,
      `<p><strong>Programme:</strong> ${resRow.programme_title} · <strong>Average Score:</strong> ${resRow.average_score} · <strong>Decision:</strong> ${resRow.decision} · <strong>Recommended Voice:</strong> ${resRow.recommended_voice || resRow.preferred_voice}</p>
       <p><strong>Panel Summary:</strong> ${resRow.panel_summary || 'No summary'}</p>
       <table>
         <tr><th>Assessor</th><th>Score</th><th>Voice</th><th>Recommendation</th><th>Comments</th></tr>
         ${rowsHtml || '<tr><td colspan="5">No panel assessments recorded.</td></tr>'}
       </table>`,
    )
  }

  const printResultsReport = () => {
    const rowsHtml = results
      .map(
        (r) =>
          `<tr><td>${r.reference_no}</td><td>${r.candidate_name}</td><td>${r.recommended_voice || r.preferred_voice}</td><td>${r.average_score}</td><td>${r.decision}</td><td>${r.published ? 'Published' : 'Unpublished'}</td></tr>`,
      )
      .join('')
    openPrintableReport(
      'Adom Choir Audition Results Report',
      `<table>
         <tr><th>Reference</th><th>Candidate</th><th>Voice</th><th>Avg Score</th><th>Decision</th><th>Status</th></tr>
         ${rowsHtml || '<tr><td colspan="6">No audition results recorded.</td></tr>'}
       </table>`,
    )
  }

  const sum = overview?.summary || {}
  const tabsList = [
    { id: 'overview', label: 'Overview' },
    ...(canManage ? [{ id: 'programmes', label: `Programmes (${programmes.length})` }] : []),
    { id: 'applications', label: `Applications (${applications.length})` },
    ...(canSchedule || canAssess ? [{ id: 'scheduling', label: `Schedule & Panels (${schedules.length})` }] : []),
    ...(canAssess || canManage ? [{ id: 'scoring', label: `Assessment & Criteria (${assessments.length})` }] : []),
    ...(canResults || canTransfer ? [{ id: 'results', label: `Results & Transfer (${results.length})` }] : []),
  ]

  const statusData = overview?.statusBreakdown || []
  const voiceData = statistics?.byVoice || []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditions Management"
        subtitle="Programmes, candidate screening, panel scheduling, vocal scoring, results and membership transfer"
        actions={
          canManage ? (
            <button
              onClick={() =>
                setProgModal({
                  title: '',
                  description: '',
                  auditionType: 'Physical',
                  venue: 'Kumasi Central Choir Sanctuary',
                  registrationOpenDate: new Date().toISOString().slice(0, 10),
                  registrationCloseDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
                  auditionDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
                  auditionTime: '14:00',
                  availableSlots: 40,
                  requirements: 'Prepare a hymn or sacred chorus and scale exercises.',
                  status: 'Published',
                })
              }
              className="btn-primary whitespace-nowrap"
            >
              <Plus size={16} /> New Audition Programme
            </button>
          ) : null
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-ink-200 bg-white px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-ink-500">Programme Scope:</span>
          <select
            value={programmeFilter}
            onChange={(e) => setProgrammeFilter(e.target.value)}
            className="input w-full py-1.5 text-xs sm:w-64"
          >
            <option value="">All Audition Programmes</option>
            {programmes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={loadAll} className="btn-secondary btn-sm whitespace-nowrap">
            <RefreshCw size={14} /> Refresh
          </button>
          {canApps && (
            <button onClick={exportCsv} className="btn-secondary btn-sm whitespace-nowrap">
              <Download size={14} /> Export CSV
            </button>
          )}
        </div>
      </div>

      <Tabs active={tab} onChange={setTab} tabs={tabsList} />

      {loading && (
        <div className="card p-6 text-center text-sm text-ink-500">Syncing auditions data from Neon PostgreSQL...</div>
      )}

      {/* TAB 1: DASHBOARD OVERVIEW */}
      {!loading && tab === 'overview' && (
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard icon={ClipboardList} label="Total Applications" value={sum.total_applications || 0} sub="All submitted registrations" tone="brand" />
              <StatCard icon={Clock} label="Pending" value={sum.pending_applications || 0} sub="Awaiting initial screening" tone="amber" />
              <StatCard icon={Eye} label="Under Review" value={sum.under_review || 0} sub="Review & info requested" tone="sky" />
              <StatCard icon={CalendarClock} label="Scheduled" value={sum.scheduled_auditions || 0} sub="Assigned audition slots" tone="gold" />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard icon={CheckCircle2} label="Completed Auditions" value={sum.completed_auditions || 0} sub="Panel scoring completed" tone="green" />
              <StatCard icon={Award} label="Successful Candidates" value={sum.successful_candidates || 0} sub="Approved for membership" tone="green" />
              <StatCard icon={XCircle} label="Unsuccessful Candidates" value={sum.unsuccessful_candidates || 0} sub="Did not pass assessment" tone="red" />
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-bold text-ink-900">
                  <BarChart3 size={17} className="text-brand-600" /> Application Status Breakdown
                </h3>
                <span className="text-xs text-ink-400">{statusData.length} statuses</span>
              </div>
              {statusData.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-ink-200 bg-ink-50/60 px-4 text-center">
                  <BarChart3 size={28} className="mb-2 text-ink-300" />
                  <p className="text-sm font-medium text-ink-600">No application status data yet</p>
                  <p className="mt-1 text-xs text-ink-400">Status distribution will appear once candidates submit registrations.</p>
                </div>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ededed" />
                      <XAxis dataKey="status" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#c8161d" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 font-bold text-ink-900">
                  <Mic2 size={17} className="text-brand-600" /> Voice Section Distribution &amp; Pass Stats
                </h3>
                <span className="text-xs text-ink-400">{voiceData.length} sections</span>
              </div>
              {voiceData.length === 0 ? (
                <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-ink-200 bg-ink-50/60 px-4 text-center">
                  <Mic2 size={28} className="mb-2 text-ink-300" />
                  <p className="text-sm font-medium text-ink-600">No voice section statistics yet</p>
                  <p className="mt-1 text-xs text-ink-400">Applicant counts and pass rates by voice part will show here.</p>
                </div>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={voiceData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#ededed" />
                      <XAxis dataKey="voice" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="applications" name="Applicants" fill="#c89b3c" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="passed" name="Successful" fill="#9e1116" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="card space-y-3 p-5">
              <div className="flex items-center justify-between border-b border-ink-100 pb-2.5">
                <h3 className="font-bold text-ink-900">Recent Applications</h3>
                <button type="button" onClick={() => setTab('applications')} className="text-xs font-semibold text-brand-700 hover:underline">
                  View all
                </button>
              </div>
              {(overview?.recentApplications || []).length === 0 ? (
                <p className="rounded-lg bg-ink-50 py-6 text-center text-xs text-ink-400">No applications yet.</p>
              ) : (
                overview.recentApplications.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-ink-900">{a.full_name} ({a.preferred_voice})</p>
                      <p className="text-ink-500">{a.reference_no} · {a.programme_title}</p>
                    </div>
                    <Badge status={a.status} />
                  </div>
                ))
              )}
            </div>

            <div className="card space-y-3 p-5">
              <div className="flex items-center justify-between border-b border-ink-100 pb-2.5">
                <h3 className="font-bold text-ink-900">Upcoming Audition Sessions</h3>
                {(canSchedule || canAssess) && (
                  <button type="button" onClick={() => setTab('scheduling')} className="text-xs font-semibold text-brand-700 hover:underline">
                    Manage schedule
                  </button>
                )}
              </div>
              {(overview?.upcomingSessions || []).length === 0 ? (
                <p className="rounded-lg bg-ink-50 py-6 text-center text-xs text-ink-400">No upcoming audition sessions scheduled.</p>
              ) : (
                overview.upcomingSessions.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-ink-900">{s.candidate_name} ({s.preferred_voice})</p>
                      <p className="text-ink-500">{formatDate(s.audition_date)} · {String(s.start_time).slice(0, 5)} to {String(s.end_time).slice(0, 5)} · {s.venue || s.meeting_link}</p>
                    </div>
                    <Badge status={s.status} />
                  </div>
                ))
              )}
            </div>

            <div className="card space-y-3 p-5">
              <div className="flex items-center justify-between border-b border-ink-100 pb-2.5">
                <h3 className="font-bold text-ink-900">Candidates Awaiting Assessment</h3>
                {(canAssess || canManage) && (
                  <button type="button" onClick={() => setTab('scoring')} className="text-xs font-semibold text-brand-700 hover:underline">
                    Scoring panel
                  </button>
                )}
              </div>
              {(overview?.awaitingAssessment || []).length === 0 ? (
                <p className="rounded-lg bg-ink-50 py-6 text-center text-xs text-ink-400">All scheduled candidates have been assessed.</p>
              ) : (
                overview.awaitingAssessment.map((c) => (
                  <div key={c.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-ink-900">{c.full_name}</p>
                      <p className="text-ink-500">{c.reference_no} · {c.preferred_voice}</p>
                    </div>
                    {canAssess && (
                      <button onClick={() => openAssessModal(c)} className="btn-primary btn-sm">Score</button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="card space-y-3 p-5">
              <div className="flex items-center justify-between border-b border-ink-100 pb-2.5">
                <h3 className="font-bold text-ink-900">Recently Published Results</h3>
                {(canResults || canTransfer) && (
                  <button type="button" onClick={() => setTab('results')} className="text-xs font-semibold text-brand-700 hover:underline">
                    Results &amp; transfer
                  </button>
                )}
              </div>
              {(overview?.recentResults || []).length === 0 ? (
                <p className="rounded-lg bg-ink-50 py-6 text-center text-xs text-ink-400">No results published yet.</p>
              ) : (
                overview.recentResults.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg bg-ink-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-semibold text-ink-900">{r.candidate_name} ({r.recommended_voice || 'Undecided'})</p>
                      <p className="text-ink-500">{r.reference_no} · Avg Score: <strong>{r.average_score}</strong></p>
                    </div>
                    <Badge status={r.decision} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: AUDITION PROGRAMMES */}
      {!loading && tab === 'programmes' && canManage && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {programmes.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between p-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="brand">{p.audition_type}</Badge>
                  <Badge status={p.status} />
                </div>
                <h3 className="text-lg font-bold text-ink-900">{p.title}</h3>
                <p className="line-clamp-2 text-xs text-ink-600">{p.description}</p>
                <div className="space-y-1 rounded-lg bg-ink-50 p-3 text-xs text-ink-700">
                  <p><strong>Venue:</strong> {p.venue}</p>
                  <p><strong>Audition:</strong> {formatDate(p.audition_date)} at {String(p.audition_time).slice(0, 5)}</p>
                  <p><strong>Registration:</strong> {formatDate(p.registration_open_date)} to {formatDate(p.registration_close_date)}</p>
                  <p><strong>Applicants:</strong> {p.applications_count || 0} / {p.available_slots} slots</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5 border-t border-ink-100 pt-3">
                <button
                  onClick={() =>
                    setProgModal({
                      id: p.id,
                      title: p.title,
                      description: p.description || '',
                      auditionType: p.audition_type,
                      venue: p.venue,
                      registrationOpenDate: String(p.registration_open_date).slice(0, 10),
                      registrationCloseDate: String(p.registration_close_date).slice(0, 10),
                      auditionDate: String(p.audition_date).slice(0, 10),
                      auditionTime: String(p.audition_time).slice(0, 5),
                      availableSlots: p.available_slots,
                      requirements: p.requirements || '',
                      status: p.status,
                    })
                  }
                  className="btn-secondary btn-sm"
                >
                  <Edit size={13} /> Edit
                </button>
                {p.status !== 'Published' && (
                  <button onClick={() => runProgAction(() => auditionsApi.publishProgramme(p.id), 'Programme published')} className="btn-primary btn-sm">
                    Publish
                  </button>
                )}
                {p.status === 'Published' && (
                  <button onClick={() => runProgAction(() => auditionsApi.closeProgramme(p.id), 'Registration closed')} className="btn-secondary btn-sm">
                    Close Reg
                  </button>
                )}
                {!['Cancelled', 'Archived'].includes(p.status) && (
                  <button onClick={() => runProgAction(() => auditionsApi.cancelProgramme(p.id), 'Programme cancelled')} className="btn-ghost btn-sm text-amber-700">
                    Cancel
                  </button>
                )}
                <button onClick={() => runProgAction(() => auditionsApi.archiveProgramme(p.id), 'Programme archived')} className="btn-ghost btn-sm text-red-600">
                  <Trash2 size={13} /> Archive
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: APPLICATIONS MANAGEMENT */}
      {!loading && tab === 'applications' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="grid flex-1 gap-3 sm:grid-cols-3">
              <SearchInput value={appSearch} onChange={setAppSearch} placeholder="Search candidate name, ref, email..." />
              <SelectFilter value={appVoiceFilter} onChange={setAppVoiceFilter} options={VOICES} placeholder="All Voice Sections" />
              <SelectFilter value={appStatusFilter} onChange={setAppStatusFilter} options={APP_STATUSES} placeholder="All Statuses" />
            </div>
            {canSchedule && selectedAppIds.length > 0 && (
              <button
                onClick={() => openScheduleModal(applications.filter((a) => selectedAppIds.includes(a.id)))}
                className="btn-primary btn-sm shrink-0"
              >
                <Calendar size={14} /> Schedule Selected ({selectedAppIds.length})
              </button>
            )}
          </div>

          <DataTable
            columns={[
              ...(canSchedule
                ? [
                    {
                      key: 'sel',
                      label: '',
                      render: (a) => (
                        <input
                          type="checkbox"
                          checked={selectedAppIds.includes(a.id)}
                          onChange={(e) =>
                            setSelectedAppIds((prev) =>
                              e.target.checked ? [...prev, a.id] : prev.filter((x) => x !== a.id),
                            )
                          }
                        />
                      ),
                    },
                  ]
                : []),
              { key: 'reference_no', label: 'Ref No.', sortable: true, render: (a) => <span className="font-mono text-xs">{a.reference_no}</span> },
              {
                key: 'full_name',
                label: 'Candidate',
                sortable: true,
                render: (a) => (
                  <div>
                    <p className="font-semibold text-ink-900">{a.full_name}</p>
                    <p className="text-xs text-ink-400">{a.email} · {a.phone}</p>
                  </div>
                ),
              },
              { key: 'programme_title', label: 'Programme', render: (a) => <span className="text-xs">{a.programme_title}</span> },
              { key: 'preferred_voice', label: 'Voice', render: (a) => <Badge variant="brand">{a.preferred_voice}</Badge> },
              { key: 'status', label: 'Status', render: (a) => <Badge status={a.status} /> },
              { key: 'average_score', label: 'Score', render: (a) => (a.average_score ? <strong>{a.average_score}</strong> : 'Not scored') },
            ]}
            data={filteredApplications}
            actions={(a) => (
              <div className="inline-flex items-center gap-1">
                <button onClick={() => openAppDetails(a)} className="rounded-lg p-1.5 text-ink-600 hover:bg-ink-100" title="View Candidate Dossier">
                  <Eye size={15} />
                </button>
                {canApps && !['Shortlisted', 'Scheduled', 'Assessed', 'Successful'].includes(a.status) && (
                  <button
                    onClick={() => runProgAction(() => auditionsApi.shortlistApplication(a.id), `${a.full_name} shortlisted`)}
                    className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                    title="Shortlist Candidate"
                  >
                    <CheckCircle2 size={15} />
                  </button>
                )}
                {canApps && (
                  <button
                    onClick={() => { setInfoModal(a); setInfoMsg('') }}
                    className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-50"
                    title="Request More Info"
                  >
                    <MessageSquare size={15} />
                  </button>
                )}
                {canSchedule && (
                  <button
                    onClick={() => openScheduleModal([a])}
                    className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                    title="Schedule Audition & Panel"
                  >
                    <Calendar size={15} />
                  </button>
                )}
                {canAssess && (
                  <button
                    onClick={() => openAssessModal(a)}
                    className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                    title="Score Candidate"
                  >
                    <Award size={15} />
                  </button>
                )}
                {canApps && !['Unsuccessful', 'Withdrawn'].includes(a.status) && (
                  <button
                    onClick={() => runProgAction(() => auditionsApi.declineApplication(a.id), `${a.full_name} declined`)}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                    title="Decline Application"
                  >
                    <XCircle size={15} />
                  </button>
                )}
              </div>
            )}
          />
        </div>
      )}

      {/* TAB 4: SCHEDULING & PANELS */}
      {!loading && tab === 'scheduling' && (
        <div className="space-y-6">
          {canSchedule && (
            <div className="card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold text-ink-900">Audition Time Slots ({slots.length})</h3>
                <button
                  onClick={() =>
                    setSlotModal({
                      programmeId: programmes[0]?.id || '',
                      slotDate: new Date().toISOString().slice(0, 10),
                      startTime: '14:00',
                      endTime: '16:00',
                      venue: 'Main Choir Sanctuary',
                      meetingLink: '',
                      capacity: 5,
                    })
                  }
                  className="btn-primary btn-sm"
                >
                  <Plus size={14} /> Create Slot
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {slots.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded-xl border border-ink-200 p-3 text-xs">
                    <div>
                      <p className="font-bold text-ink-900">{formatDate(s.slot_date)} · {String(s.start_time).slice(0, 5)} to {String(s.end_time).slice(0, 5)}</p>
                      <p className="text-ink-500">{s.programme_title} · {s.booked_count}/{s.capacity} booked</p>
                    </div>
                    <button
                      onClick={() => runProgAction(() => auditionsApi.deleteSlot(s.id), 'Slot removed')}
                      className="text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DataTable
            columns={[
              { key: 'audition_date', label: 'Date & Time', render: (s) => <span>{formatDate(s.audition_date)} · {String(s.start_time).slice(0, 5)} to {String(s.end_time).slice(0, 5)}</span> },
              { key: 'candidate_name', label: 'Candidate', render: (s) => <div><p className="font-semibold">{s.candidate_name}</p><p className="text-xs text-ink-400">{s.reference_no} · {s.preferred_voice}</p></div> },
              { key: 'venue', label: 'Venue / Link', render: (s) => <span className="text-xs">{s.venue || s.meeting_link || 'Not set'}</span> },
              {
                key: 'panel',
                label: 'Assigned Panel',
                render: (s) => (
                  <div className="flex flex-wrap gap-1">
                    {(s.panel || []).map((pm) => <Badge key={pm.assessorId} variant="neutral">{pm.name}</Badge>)}
                  </div>
                ),
              },
              { key: 'status', label: 'Status', render: (s) => <Badge status={s.status} /> },
            ]}
            data={schedules}
            actions={(s) => (
              <div className="inline-flex gap-1">
                {canAssess && s.status !== 'Cancelled' && (
                  <button
                    onClick={() =>
                      openAssessModal({ id: s.application_id, full_name: s.candidate_name, reference_no: s.reference_no, preferred_voice: s.preferred_voice })
                    }
                    className="btn-primary btn-sm"
                  >
                    Score
                  </button>
                )}
                {canSchedule && s.status !== 'Cancelled' && (
                  <>
                    <button
                      onClick={() =>
                        setSchedModal({
                          mode: 'single',
                          scheduleId: s.id,
                          applicationIds: [s.application_id],
                          candidateLabel: `${s.candidate_name} (${s.reference_no})`,
                          programmeId: s.programme_id,
                          auditionDate: String(s.audition_date).slice(0, 10),
                          startTime: String(s.start_time).slice(0, 5),
                          endTime: String(s.end_time).slice(0, 5),
                          durationMinutes: s.duration_minutes || 20,
                          venue: s.venue || '',
                          meetingLink: s.meeting_link || '',
                          instructions: s.instructions || '',
                          assessorIds: (s.panel || []).map((p) => p.assessorId),
                        })
                      }
                      className="btn-secondary btn-sm"
                    >
                      Reschedule
                    </button>
                    <button
                      onClick={() => runProgAction(() => auditionsApi.cancelSchedule(s.id, 'Rescheduling required'), 'Schedule cancelled')}
                      className="btn-ghost btn-sm text-red-600"
                    >
                      Cancel
                    </button>
                  </>
                )}
              </div>
            )}
          />
        </div>
      )}

      {/* TAB 5: ASSESSMENTS & CONFIGURABLE CRITERIA */}
      {!loading && tab === 'scoring' && (
        <div className="space-y-6">
          {canManage && (
            <div className="card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 font-bold text-ink-900">
                    <Sliders size={16} className="text-brand-600" /> Configurable Scoring Criteria (Total Max: {activeCriteria.reduce((s, c) => s + Number(c.max_score || 0), 0)})
                  </h3>
                  <p className="text-xs text-ink-500">Customize assessment rubric areas and weightings for future auditions.</p>
                </div>
                <button
                  onClick={() => setCritModal({ name: '', description: '', maxScore: 10, displayOrder: criteria.length + 1, active: true, programmeId: null })}
                  className="btn-primary btn-sm"
                >
                  <Plus size={14} /> Add Criterion
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {criteria.map((c) => (
                  <div key={c.id} className={`rounded-xl border p-3 text-xs ${c.active === false ? 'border-ink-200 bg-ink-50 opacity-60' : 'border-ink-200 bg-white'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-ink-900">{c.name}</span>
                      <Badge variant="brand">Max {Number(c.max_score)}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-ink-500">{c.description}</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        onClick={() =>
                          setCritModal({
                            id: c.id,
                            name: c.name,
                            description: c.description || '',
                            maxScore: Number(c.max_score),
                            displayOrder: c.display_order || 0,
                            active: c.active !== false,
                            programmeId: c.programme_id || null,
                          })
                        }
                        className="text-brand-700 hover:underline"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => runProgAction(() => auditionsApi.deleteCriterion(c.id), 'Criterion updated')}
                        className="text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DataTable
            columns={[
              { key: 'candidate_name', label: 'Candidate', render: (a) => <div><p className="font-semibold">{a.candidate_name}</p><p className="text-xs text-ink-400">{a.reference_no}</p></div> },
              { key: 'assessor_name', label: 'Assessor' },
              { key: 'total_score', label: 'Score', render: (a) => <strong>{a.total_score} / {a.max_possible_score}</strong> },
              { key: 'recommended_voice', label: 'Rec. Voice', render: (a) => <Badge variant="brand">{a.recommended_voice}</Badge> },
              { key: 'recommendation', label: 'Recommendation', render: (a) => <Badge status={a.recommendation === 'Pass' ? 'Successful' : a.recommendation === 'Fail' ? 'Unsuccessful' : 'Pending'} >{a.recommendation}</Badge> },
            ]}
            data={assessments}
            actions={(a) => (
              <button
                onClick={() => openAssessModal({ id: a.application_id, full_name: a.candidate_name, reference_no: a.reference_no, preferred_voice: a.preferred_voice })}
                className="btn-secondary btn-sm"
              >
                Edit Score
              </button>
            )}
          />
        </div>
      )}

      {/* TAB 6: RESULTS MANAGEMENT & MEMBERSHIP TRANSFER */}
      {!loading && tab === 'results' && (canResults || canTransfer) && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-ink-600">Review panel scores, approve decisions, publish private notifications, and transfer successful candidates.</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={printResultsReport} className="btn-secondary btn-sm"><Printer size={14} /> Results Report</button>
              {canResults && selectedResultIds.length > 0 && (
                <button
                  onClick={() =>
                    runProgAction(async () => {
                      await auditionsApi.publishBatchResults(selectedResultIds)
                      setSelectedResultIds([])
                    }, `Published ${selectedResultIds.length} audition results`)
                  }
                  className="btn-primary btn-sm"
                >
                  <Send size={14} /> Publish Selected ({selectedResultIds.length})
                </button>
              )}
            </div>
          </div>

          <DataTable
            columns={[
              ...(canResults
                ? [
                    {
                      key: 'sel',
                      label: '',
                      render: (r) =>
                        !r.published ? (
                          <input
                            type="checkbox"
                            checked={selectedResultIds.includes(r.id)}
                            onChange={(e) =>
                              setSelectedResultIds((prev) =>
                                e.target.checked ? [...prev, r.id] : prev.filter((x) => x !== r.id),
                              )
                            }
                          />
                        ) : null,
                    },
                  ]
                : []),
              { key: 'candidate_name', label: 'Candidate', render: (r) => <div><p className="font-semibold">{r.candidate_name}</p><p className="text-xs text-ink-400">{r.reference_no} · {r.programme_title}</p></div> },
              { key: 'average_score', label: 'Avg Score', sortable: true, render: (r) => <strong>{r.average_score} ({r.assessments_count} panel)</strong> },
              { key: 'recommended_voice', label: 'Voice', render: (r) => <Badge variant="brand">{r.recommended_voice || r.preferred_voice}</Badge> },
              { key: 'decision', label: 'Decision', render: (r) => <Badge status={r.decision}>{r.decision}</Badge> },
              { key: 'published', label: 'Visibility', render: (r) => <Badge status={r.published ? 'Published' : 'Draft'}>{r.published ? 'Published' : 'Unpublished'}</Badge> },
            ]}
            data={results}
            actions={(r) => (
              <div className="inline-flex items-center gap-1">
                <button onClick={() => setViewResultDetail(r)} className="rounded-lg p-1.5 text-ink-600 hover:bg-ink-100" title="View Panel Assessments">
                  <Eye size={15} />
                </button>
                <button onClick={() => printAssessmentSheet(r)} className="rounded-lg p-1.5 text-ink-600 hover:bg-ink-100" title="Download Assessment Sheet">
                  <Printer size={15} />
                </button>
                {canResults && (
                  <button
                    onClick={() =>
                      setDecisionModal({
                        applicationId: r.application_id,
                        candidateName: r.candidate_name,
                        decision: r.decision === 'Pending panel decision' ? 'Successful' : r.decision,
                        recommendedVoice: r.recommended_voice || r.preferred_voice || 'Soprano',
                        panelSummary: r.panel_summary || '',
                        publishNow: false,
                      })
                    }
                    className="btn-secondary btn-sm"
                  >
                    Decide
                  </button>
                )}
                {canResults && !r.published && ['Successful', 'Unsuccessful', 'Further assessment required'].includes(r.decision) && (
                  <button
                    onClick={() => runProgAction(() => auditionsApi.publishResult(r.id), 'Result published to candidate')}
                    className="btn-primary btn-sm"
                  >
                    Publish
                  </button>
                )}
                {canTransfer && r.decision === 'Successful' && !r.transferred_to_membership && (
                  <button
                    onClick={() =>
                      runProgAction(
                        () => auditionsApi.transferToMembership(r.application_id),
                        `${r.candidate_name} transferred to Membership Applications queue`,
                      )
                    }
                    className="btn-secondary btn-sm text-emerald-700"
                    title="Transfer to Membership Application Review"
                  >
                    <ArrowRightCircle size={14} /> Transfer Membership
                  </button>
                )}
                {r.transferred_to_membership && <Badge status="Active">Transferred</Badge>}
              </div>
            )}
          />
        </div>
      )}

      {/* PROGRAMME MODAL */}
      <Modal open={Boolean(progModal)} onClose={() => setProgModal(null)} title={progModal?.id ? 'Edit Audition Programme' : 'Create Audition Programme'} size="lg">
        {progModal && (
          <form onSubmit={saveProgramme} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Audition Title *</label>
                <input value={progModal.title} onChange={(e) => setProgModal({ ...progModal, title: e.target.value })} className="input" placeholder="e.g. Adom Choir December Recruitment" required />
              </div>
              <div>
                <label className="label">Audition Type</label>
                <select value={progModal.auditionType} onChange={(e) => setProgModal({ ...progModal, auditionType: e.target.value })} className="input">
                  <option value="Physical">Physical</option>
                  <option value="Virtual">Virtual</option>
                  <option value="Special">Special</option>
                </select>
              </div>
              <div>
                <label className="label">Available Slots</label>
                <input type="number" min={1} value={progModal.availableSlots} onChange={(e) => setProgModal({ ...progModal, availableSlots: e.target.value })} className="input" required />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Venue / Meeting Details *</label>
                <input value={progModal.venue} onChange={(e) => setProgModal({ ...progModal, venue: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Registration Opens</label>
                <input type="date" value={progModal.registrationOpenDate} onChange={(e) => setProgModal({ ...progModal, registrationOpenDate: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Registration Closes</label>
                <input type="date" value={progModal.registrationCloseDate} onChange={(e) => setProgModal({ ...progModal, registrationCloseDate: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Audition Date</label>
                <input type="date" value={progModal.auditionDate} onChange={(e) => setProgModal({ ...progModal, auditionDate: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Session Time</label>
                <input type="time" value={progModal.auditionTime} onChange={(e) => setProgModal({ ...progModal, auditionTime: e.target.value })} className="input" required />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Description</label>
                <textarea rows={2} value={progModal.description} onChange={(e) => setProgModal({ ...progModal, description: e.target.value })} className="input" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Preparation Requirements</label>
                <textarea rows={2} value={progModal.requirements} onChange={(e) => setProgModal({ ...progModal, requirements: e.target.value })} className="input" />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">Save Audition Programme</button>
          </form>
        )}
      </Modal>

      {/* VIEW CANDIDATE APPLICATION DOSSIER MODAL */}
      <Modal open={Boolean(viewApp)} onClose={() => setViewApp(null)} title="Candidate Audition Application" size="xl">
        {viewApp && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-ink-50 p-4">
              <div className="flex items-center gap-3">
                {viewApp.profile_photo_url ? (
                  <img src={viewApp.profile_photo_url} alt={viewApp.full_name} className="h-14 w-14 rounded-full object-cover" />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-lg font-bold text-white">
                    {viewApp.full_name?.charAt(0)}
                  </div>
                )}
                <div>
                  <h4 className="text-base font-bold text-ink-900">{viewApp.full_name}</h4>
                  <p className="text-ink-500">{viewApp.reference_no} · {viewApp.programme_title}</p>
                </div>
              </div>
              <Badge status={viewApp.status} />
            </div>

            <div className="grid gap-3 rounded-xl border border-ink-200 p-4 sm:grid-cols-2">
              <p><strong>Email:</strong> {viewApp.email}</p>
              <p><strong>Phone:</strong> {viewApp.phone}</p>
              <p><strong>Preferred Voice:</strong> {viewApp.preferred_voice}</p>
              <p><strong>Location:</strong> {viewApp.residential_location}</p>
              <p><strong>Instruments:</strong> {viewApp.instruments || 'None'}</p>
              <p><strong>Availability:</strong> {viewApp.availability}</p>
              <p className="sm:col-span-2"><strong>Choir Experience:</strong> {viewApp.choir_experience}</p>
              {viewApp.musical_training && <p className="sm:col-span-2"><strong>Musical Training:</strong> {viewApp.musical_training}</p>}
              <p className="sm:col-span-2"><strong>Motivation:</strong> {viewApp.motivation}</p>
            </div>

            {(viewApp.documents || []).length > 0 && (
              <div className="space-y-2 rounded-xl border border-ink-200 p-4">
                <p className="flex items-center gap-1.5 font-bold text-ink-900"><FileAudio size={14} /> Uploaded Recordings &amp; Documents</p>
                {viewApp.documents.map((d) => (
                  <div key={d.id} className="space-y-1 rounded-lg bg-ink-50 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{d.file_name} ({d.document_type})</span>
                      {d.file_url?.startsWith('http') && (
                        <a href={d.file_url} target="_blank" rel="noreferrer" className="text-brand-700 underline">Open Link</a>
                      )}
                    </div>
                    {d.document_type === 'audio' && d.file_url && <audio controls src={d.file_url} className="w-full h-8" />}
                    {d.document_type === 'video' && d.file_url && <video controls src={d.file_url} className="max-h-48 w-full rounded" />}
                  </div>
                ))}
              </div>
            )}

            {canApps && (
              <div className="space-y-2 rounded-xl border border-ink-200 p-4">
                <label className="label">Internal Coordinator Notes</label>
                <textarea rows={2} value={noteInput} onChange={(e) => setNoteInput(e.target.value)} className="input" />
                <button type="button" onClick={saveInternalNotes} className="btn-secondary btn-sm">Save Notes</button>
              </div>
            )}

            {(viewApp.history || []).length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-ink-200 p-4">
                <p className="font-bold text-ink-900">Status History</p>
                {viewApp.history.map((h) => (
                  <p key={h.id} className="text-ink-600">
                    <strong>{h.new_status}</strong> {h.notes ? `(${h.notes})` : ''} ({h.changed_by_name || 'System'} · {formatDate(h.created_at)})
                  </p>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* REQUEST INFO MODAL */}
      <Modal open={Boolean(infoModal)} onClose={() => setInfoModal(null)} title={`Request Info | ${infoModal?.full_name}`} size="sm">
        <form onSubmit={sendInfoRequest} className="space-y-4">
          <textarea rows={3} value={infoMsg} onChange={(e) => setInfoMsg(e.target.value)} className="input" placeholder="Specify missing voice recording, training details, etc." required />
          <button type="submit" className="btn-primary w-full">Send Info Request</button>
        </form>
      </Modal>

      {/* CREATE SLOT MODAL */}
      <Modal open={Boolean(slotModal)} onClose={() => setSlotModal(null)} title="Create Audition Slot" size="sm">
        {slotModal && (
          <form onSubmit={saveSlot} className="space-y-3">
            <select value={slotModal.programmeId} onChange={(e) => setSlotModal({ ...slotModal, programmeId: e.target.value })} className="input" required>
              {programmes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
            <input type="date" value={slotModal.slotDate} onChange={(e) => setSlotModal({ ...slotModal, slotDate: e.target.value })} className="input" required />
            <div className="grid grid-cols-2 gap-2">
              <input type="time" value={slotModal.startTime} onChange={(e) => setSlotModal({ ...slotModal, startTime: e.target.value })} className="input" required />
              <input type="time" value={slotModal.endTime} onChange={(e) => setSlotModal({ ...slotModal, endTime: e.target.value })} className="input" required />
            </div>
            <input type="number" min={1} value={slotModal.capacity} onChange={(e) => setSlotModal({ ...slotModal, capacity: e.target.value })} className="input" placeholder="Capacity" required />
            <input value={slotModal.venue} onChange={(e) => setSlotModal({ ...slotModal, venue: e.target.value })} className="input" placeholder="Venue or meeting link" />
            <button type="submit" className="btn-primary w-full">Create Slot</button>
          </form>
        )}
      </Modal>

      {/* SCHEDULE & PANEL ASSIGNMENT MODAL */}
      <Modal open={Boolean(schedModal)} onClose={() => setSchedModal(null)} title={`Schedule Audition: ${schedModal?.candidateLabel}`} size="lg">
        {schedModal && (
          <form onSubmit={saveSchedule} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Audition Date</label>
                <input type="date" value={schedModal.auditionDate} onChange={(e) => setSchedModal({ ...schedModal, auditionDate: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Expected Duration (mins)</label>
                <input type="number" min={5} value={schedModal.durationMinutes} onChange={(e) => setSchedModal({ ...schedModal, durationMinutes: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Start Time</label>
                <input type="time" value={schedModal.startTime} onChange={(e) => setSchedModal({ ...schedModal, startTime: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">End Time</label>
                <input type="time" value={schedModal.endTime} onChange={(e) => setSchedModal({ ...schedModal, endTime: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Venue</label>
                <input value={schedModal.venue} onChange={(e) => setSchedModal({ ...schedModal, venue: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Meeting Link (if Virtual)</label>
                <input value={schedModal.meetingLink} onChange={(e) => setSchedModal({ ...schedModal, meetingLink: e.target.value })} className="input" placeholder="https://..." />
              </div>
            </div>
            <div>
              <label className="label flex items-center gap-1.5"><Users size={14} /> Assign Panel / Assessors</label>
              <div className="grid gap-2 rounded-xl border border-ink-200 p-3 sm:grid-cols-2">
                {assessors.map((ass) => (
                  <label key={ass.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={schedModal.assessorIds.includes(ass.id)}
                      onChange={(e) =>
                        setSchedModal({
                          ...schedModal,
                          assessorIds: e.target.checked
                            ? [...schedModal.assessorIds, ass.id]
                            : schedModal.assessorIds.filter((id) => id !== ass.id),
                        })
                      }
                    />
                    <span>{ass.name} <span className="text-ink-400">({(ass.roles || []).join(', ')})</span></span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Special Candidate Instructions</label>
              <textarea rows={2} value={schedModal.instructions} onChange={(e) => setSchedModal({ ...schedModal, instructions: e.target.value })} className="input" />
            </div>
            <button type="submit" className="btn-primary w-full">Save Schedule &amp; Notify Candidate</button>
          </form>
        )}
      </Modal>

      {/* CONFIGURABLE CRITERION MODAL */}
      <Modal open={Boolean(critModal)} onClose={() => setCritModal(null)} title={critModal?.id ? 'Edit Scoring Criterion' : 'Add Scoring Criterion'} size="sm">
        {critModal && (
          <form onSubmit={saveCriterion} className="space-y-3">
            <input value={critModal.name} onChange={(e) => setCritModal({ ...critModal, name: e.target.value })} className="input" placeholder="Criterion name" required />
            <textarea rows={2} value={critModal.description} onChange={(e) => setCritModal({ ...critModal, description: e.target.value })} className="input" placeholder="Assessment rubric description" />
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Max Score</label>
                <input type="number" min={1} max={100} value={critModal.maxScore} onChange={(e) => setCritModal({ ...critModal, maxScore: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Order</label>
                <input type="number" min={0} value={critModal.displayOrder} onChange={(e) => setCritModal({ ...critModal, displayOrder: e.target.value })} className="input" />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full">Save Criterion</button>
          </form>
        )}
      </Modal>

      {/* PANEL ASSESSMENT SCORING MODAL */}
      <Modal open={Boolean(assessModal)} onClose={() => setAssessModal(null)} title={`Score Candidate: ${assessModal?.app?.full_name}`} size="xl">
        {assessModal && (
          <form onSubmit={submitAssessmentForm} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-brand-50 p-4">
              <div>
                <p className="text-sm font-bold text-ink-900">{assessModal.app.full_name} ({assessModal.app.reference_no})</p>
                <p className="text-xs text-ink-600">Preferred Voice: {assessModal.app.preferred_voice}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-ink-500">Live Total Score</p>
                <p className="text-2xl font-extrabold text-brand-700">{liveTotalScore} / {liveMaxScore}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              {activeCriteria.map((c) => (
                <div key={c.id} className="grid items-center gap-3 rounded-xl border border-ink-200 p-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <p className="text-sm font-semibold text-ink-900">{c.name}</p>
                    <p className="text-xs text-ink-500">{c.description}</p>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="label text-[11px]">Score (0 to {Number(c.max_score)})</label>
                    <input
                      type="number"
                      min={0}
                      max={Number(c.max_score)}
                      step="0.5"
                      value={scoreMap[c.id] ?? 0}
                      onChange={(e) => setScoreMap({ ...scoreMap, [c.id]: e.target.value })}
                      className="input py-1.5 text-sm font-bold"
                      required
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="label text-[11px]">Remarks</label>
                    <input
                      value={remarkMap[c.id] || ''}
                      onChange={(e) => setRemarkMap({ ...remarkMap, [c.id]: e.target.value })}
                      className="input py-1.5 text-xs"
                      placeholder="Optional note"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Recommended Voice Section</label>
                <select value={assessForm.recommendedVoice} onChange={(e) => setAssessForm({ ...assessForm, recommendedVoice: e.target.value })} className="input">
                  {VOICES.slice(0, 4).map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Overall Recommendation</label>
                <select value={assessForm.recommendation} onChange={(e) => setAssessForm({ ...assessForm, recommendation: e.target.value })} className="input">
                  {REC_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="label">Strengths</label>
                <textarea rows={2} value={assessForm.strengths} onChange={(e) => setAssessForm({ ...assessForm, strengths: e.target.value })} className="input" />
              </div>
              <div>
                <label className="label">Areas to Improve</label>
                <textarea rows={2} value={assessForm.weaknesses} onChange={(e) => setAssessForm({ ...assessForm, weaknesses: e.target.value })} className="input" />
              </div>
              <div className="sm:col-span-2">
                <label className="label">Written Panel Comments</label>
                <textarea rows={2} value={assessForm.comments} onChange={(e) => setAssessForm({ ...assessForm, comments: e.target.value })} className="input" />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full">Submit Candidate Assessment</button>
          </form>
        )}
      </Modal>

      {/* FINAL DECISION MODAL */}
      <Modal open={Boolean(decisionModal)} onClose={() => setDecisionModal(null)} title={`Final Result: ${decisionModal?.candidateName}`} size="sm">
        {decisionModal && (
          <form onSubmit={saveDecision} className="space-y-3">
            <div>
              <label className="label">Final Decision</label>
              <select value={decisionModal.decision} onChange={(e) => setDecisionModal({ ...decisionModal, decision: e.target.value })} className="input">
                {DECISION_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Recommended Voice</label>
              <select value={decisionModal.recommendedVoice} onChange={(e) => setDecisionModal({ ...decisionModal, recommendedVoice: e.target.value })} className="input">
                {VOICES.slice(0, 4).map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Official Panel Summary</label>
              <textarea rows={3} value={decisionModal.panelSummary} onChange={(e) => setDecisionModal({ ...decisionModal, panelSummary: e.target.value })} className="input" />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={decisionModal.publishNow} onChange={(e) => setDecisionModal({ ...decisionModal, publishNow: e.target.checked })} />
              Publish immediately &amp; notify candidate via Email/SMS
            </label>
            <button type="submit" className="btn-primary w-full">Save Final Decision</button>
          </form>
        )}
      </Modal>

      {/* RESULT DETAIL MODAL */}
      <Modal open={Boolean(viewResultDetail)} onClose={() => setViewResultDetail(null)} title={`Panel Breakdown | ${viewResultDetail?.candidate_name}`} size="lg">
        {viewResultDetail && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl bg-ink-50 p-4 flex flex-wrap justify-between gap-2">
              <div>
                <p className="text-sm font-bold">{viewResultDetail.candidate_name} ({viewResultDetail.reference_no})</p>
                <p className="text-ink-500">Average Score: <strong>{viewResultDetail.average_score}</strong> across {viewResultDetail.assessments_count} assessment(s)</p>
              </div>
              <Badge status={viewResultDetail.decision}>{viewResultDetail.decision}</Badge>
            </div>
            {(viewResultDetail.assessments || []).map((a) => (
              <div key={a.id} className="rounded-xl border border-ink-200 p-3 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>{a.assessorName}</span>
                  <span className="text-brand-700">{a.totalScore} / {a.maxScore} · {a.recommendation} ({a.recommendedVoice})</span>
                </div>
                {a.strengths && <p><strong>Strengths:</strong> {a.strengths}</p>}
                {a.weaknesses && <p><strong>Weaknesses:</strong> {a.weaknesses}</p>}
                {a.comments && <p><strong>Comments:</strong> {a.comments}</p>}
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  )
}
