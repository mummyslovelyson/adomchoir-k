import { useEffect, useState } from 'react'
import { MessageSquare, Mail, Send, Plus, CheckCircle2 } from 'lucide-react'
import { getDB, setDB, useDatabaseStore } from '../../lib/db'
import { api, memberApi, getApiError } from '../../lib/api'
import { formatDate } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

export default function AdminMessages() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [tab, setTab] = useState('internal')
  const [replyMap, setReplyMap] = useState({})
  const [composeOpen, setComposeOpen] = useState(false)
  const [compose, setCompose] = useState({ subject: '', audience: 'All Members', category: 'General', body: '' })

  const messages = dbState.messages || []
  const enquiries = dbState.enquiries || []

  const [sending, setSending] = useState(false)
  const recipients = (dbState.members || []).filter(m => m.userId)
  useEffect(() => {
    let stopped = false
    const refresh = async () => {
      if (document.hidden) return
      const before = getDB().messages
      try {
        const { data } = await api.get('/messages?view=inbox')
        if (stopped || before !== getDB().messages) return
        const db = { ...getDB(), messages: data.data }
        useDatabaseStore.setState({ db })
        setDbState(db)
      } catch {
        // Keep existing messages until the next refresh.
      }
    }
    refresh()
    const timer = setInterval(refresh, 60000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [])

  const send = async (payload, audience) => {
    if (sending) return false
    setSending(true)
    try {
      const row = await memberApi.sendMessage(payload)
      const item = {
        id: row.id, subject: row.subject, audience: row.recipient_name || audience,
        senderId: row.sender_id, recipientId: row.recipient_id, updatedAt: formatDate(row.created_at),
        thread: [{ id: row.id, sender: user.name, body: row.body, timestamp: formatDate(row.created_at) }],
      }
      const latest = getDB()
      const db = { ...latest, messages: [item, ...(latest.messages || [])] }
      useDatabaseStore.setState({ db })
      setDbState(db)
      pushToast('Message sent to ' + item.audience + '.', 'success')
      return true
    } catch (err) {
      pushToast(getApiError(err), 'error')
      return false
    } finally {
      setSending(false)
    }
  }

  const sendReply = async (m) => {
    const body = replyMap[m.id]?.trim()
    if (!body) return
    const recipientId = m.recipientId || (!['All Members', 'Soprano', 'Alto', 'Tenor', 'Bass'].includes(m.audience) ? m.senderId : null)
    const sent = await send({
      recipientId, voiceGroup: recipientId ? null : m.audience,
      subject: ('Re: ' + m.subject.replace(/^Re: /, '')).slice(0, 200), body,
    }, m.audience)
    if (sent) setReplyMap(prev => ({ ...prev, [m.id]: '' }))
  }

  const createThread = async (e) => {
    e.preventDefault()
    const direct = recipients.find(m => m.userId === compose.audience)
    const sent = await send({
      recipientId: direct?.userId, voiceGroup: direct ? null : compose.audience,
      subject: (compose.category === 'General' ? '' : '[' + compose.category + '] ') + compose.subject.trim(), body: compose.body.trim(),
    }, compose.audience)
    if (!sent) return
    setComposeOpen(false)
    setCompose({ subject: '', audience: 'All Members', category: 'General', body: '' })
  }

  const resolveEnquiry = (enq) => {
    const latestDB = getDB()
    latestDB.enquiries = (latestDB.enquiries || []).map((q) => (q.id === enq.id ? { ...q, status: 'Resolved' } : q))
    setDB(latestDB)
    setDbState(latestDB)
    pushToast(`Enquiry from ${enq.name} marked resolved.`, 'success')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages &amp; Contact Enquiries"
        subtitle="Internal member communications and public website enquiries"
        actions={
          <button onClick={() => setComposeOpen(true)} className="btn-primary btn-sm">
            <Plus size={15} /> New Message
          </button>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'internal', label: `Internal Messages (${messages.length})` },
          { id: 'enquiries', label: `Public Enquiries (${enquiries.length})` },
        ]}
      />

      {tab === 'internal' && (
        <div className="space-y-4">
          {messages.map((m) => (
            <div key={m.id} className="card space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare size={16} className="text-brand-600" />
                  <h3 className="font-bold text-ink-900">{m.subject}</h3>
                  <Badge variant="brand">{m.audience}</Badge>
                </div>
                <span className="text-xs text-ink-400">{m.updatedAt}</span>
              </div>
              <div className="space-y-2 border-t border-ink-100 pt-3">
                {(m.thread || []).map((t) => (
                  <div key={t.id} className="rounded-lg bg-ink-50 p-3 text-sm">
                    <div className="flex justify-between text-xs text-ink-500">
                      <strong className="text-ink-800">{t.sender}</strong>
                      <span>{t.timestamp}</span>
                    </div>
                    <p className="mt-1 text-ink-700">{t.body}</p>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  value={replyMap[m.id] || ''}
                  onChange={(e) => setReplyMap((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  placeholder={m.recipientId || m.audience === 'Administration' ? 'Write a private reply...' : 'Send to ' + m.audience + '...'}
                  className="input flex-1 py-2 text-xs"
                />
                <button disabled={sending} onClick={() => sendReply(m)} className="btn-primary btn-sm"><Send size={13} /> Reply</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="space-y-3">
          {enquiries.map((q) => (
            <div key={q.id} className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Mail size={15} className="text-brand-600" />
                  <h3 className="font-bold text-ink-900">{q.subject}</h3>
                  <Badge status={q.status} />
                </div>
                <p className="text-xs text-ink-500">From: <strong>{q.name}</strong> ({q.email}{q.phone ? ` · ${q.phone}` : ''}) &middot; {formatDate(q.date)}</p>
                <p className="mt-2 text-sm text-ink-700">{q.message}</p>
              </div>
              {q.status !== 'Resolved' && (
                <button onClick={() => resolveEnquiry(q)} className="btn-secondary btn-sm shrink-0">
                  <CheckCircle2 size={14} /> Mark Resolved
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal open={composeOpen} onClose={() => setComposeOpen(false)} title="Send Message">
        <form onSubmit={createThread} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Recipient Group</label>
              <select value={compose.audience} onChange={(e) => setCompose({ ...compose, audience: e.target.value })} className="input">
                <option value="All Members">All Members</option>
                <option value="Soprano">Soprano Section</option>
                <option value="Alto">Alto Section</option>
                <option value="Tenor">Tenor Section</option>
                <option value="Bass">Bass Section</option>
                <optgroup label="Individual members">
                  {recipients.map(m => <option key={m.userId} value={m.userId}>{m.name} ({m.memberNo || m.voice})</option>)}
                </optgroup>
              </select>
            </div>
            <div>
              <label className="label">Category</label>
              <select value={compose.category} onChange={(e) => setCompose({ ...compose, category: e.target.value })} className="input">
                <option value="General">General</option>
                <option value="Music">Music</option>
                <option value="Event">Event</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Subject</label>
            <input maxLength={180} value={compose.subject} onChange={(e) => setCompose({ ...compose, subject: e.target.value })} className="input" required />
          </div>
          <div>
            <label className="label">Message</label>
            <textarea rows={4} value={compose.body} onChange={(e) => setCompose({ ...compose, body: e.target.value })} className="input" required />
          </div>
          <button type="submit" disabled={sending} className="btn-primary w-full"><Send size={15} /> Send Message</button>
        </form>
      </Modal>
    </div>
  )
}
