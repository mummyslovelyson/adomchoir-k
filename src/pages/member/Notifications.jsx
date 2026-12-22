import { activityText } from '../../lib/activityText'
import { useState } from 'react'
import { Bell, Megaphone, MessageSquare, Check, Send } from 'lucide-react'
import { getDB, useDatabaseStore } from '../../lib/db'
import { memberApi, getApiError } from '../../lib/api'
import { formatDate } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function MemberNotifications() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('announcements')

  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState('General')
  const [replyMap, setReplyMap] = useState({})

  const voice = user?.voice || 'All'
  const notifications = (dbState.notifications || []).filter(
    (n) => (n.userId && n.userId === user?.id) || (!n.userId && (n.audience === 'All Members' || n.audience === voice)),
  )

  const announcements = (dbState.announcements || [])
    .filter((a) => a.status === 'Published' && (a.audience === 'All Members' || a.audience === voice))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))

  const myMessages = dbState.messages || []
  const [sending, setSending] = useState(false)

  const markRead = async (id) => {
    try {
      await memberApi.markNotificationRead(id)
    } catch {
      /* ignore if offline */
    }
    const latestDB = getDB()
    latestDB.notifications = (latestDB.notifications || []).map((n) => (n.id === id ? { ...n, read: true } : n))
    useDatabaseStore.setState({ db: { ...latestDB } })
  }

  const send = async (title, text) => {
    if (sending || !text.trim() || !title.trim()) return false
    setSending(true)
    try {
      const row = await memberApi.sendMessage({ subject: title.trim(), body: text.trim() })
      const item = {
        id: row.id, subject: row.subject, category: 'Administration',
        senderId: row.sender_id, audience: 'Administration', updatedAt: formatDate(row.created_at),
        thread: [{ id: row.id, sender: user.name, body: row.body, timestamp: formatDate(row.created_at) }],
      }
      const latest = getDB()
      useDatabaseStore.setState({ db: { ...latest, messages: [item, ...(latest.messages || [])] } })
      pushToast('Message sent privately to choir administration.', 'success')
      return true
    } catch (err) {
      pushToast(getApiError(err), 'error')
      return false
    } finally {
      setSending(false)
    }
  }

  const sendMessage = async (e) => {
    e.preventDefault()
    if (await send('[' + category + '] ' + subject, body)) {
      setSubject('')
      setBody('')
    }
  }

  const sendReply = async (m) => {
    const title = ('Re: ' + m.subject.replace(/^Re: /, '')).slice(0, 200)
    if (await send(title, replyMap[m.id] || '')) setReplyMap(prev => ({ ...prev, [m.id]: '' }))
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Notifications &amp; Communication" subtitle="Choir announcements, reminders and direct messaging with leadership" />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'announcements', label: `Announcements (${announcements.length})` },
          { id: 'alerts', label: `Reminders & Alerts (${notifications.filter((n) => !n.read).length} unread)` },
          { id: 'messages', label: `Messages (${myMessages.length})` },
        ]}
      />

      {tab === 'announcements' && (
        <div className="space-y-3">
          {announcements.map((a) => (
            <div key={a.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Megaphone size={16} className="text-brand-600" />
                  <h3 className="font-bold text-ink-900">{a.title}</h3>
                  {a.pinned && <Badge variant="gold">Pinned</Badge>}
                </div>
                <span className="text-xs text-ink-400">{formatDate(a.date)} &middot; {a.audience}</span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'alerts' && (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div key={n.id} className={`card flex items-center justify-between gap-4 p-4 ${n.read ? 'opacity-75' : 'border-brand-300 bg-brand-50/40'}`}>
              <div className="flex items-start gap-3">
                <Bell size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-sm font-semibold text-ink-900">{activityText(n.title)}</p>
                  <p className="text-xs text-ink-600">{activityText(n.message)}</p>
                  <p className="mt-1 text-[11px] text-ink-400">{formatDate(n.date)}</p>
                </div>
              </div>
              {!n.read && (
                <button onClick={() => markRead(n.id)} className="btn-secondary btn-sm shrink-0">
                  <Check size={13} /> Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'messages' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form onSubmit={sendMessage} className="card h-fit space-y-3 p-5">
            <div className="flex items-center gap-2">
              <MessageSquare size={18} className="text-brand-600" />
              <h3 className="font-bold">Message Administration</h3>
            </div>
            <div>
              <label className="label">Topic</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="input">
                <option value="General">General Enquiry</option>
                <option value="Music">Music Department</option>
                <option value="Finance">Dues &amp; Finance</option>
                <option value="Membership">Membership &amp; Welfare</option>
              </select>
            </div>
            <div>
              <label className="label">Subject</label>
              <input maxLength={180} value={subject} onChange={(e) => setSubject(e.target.value)} className="input" placeholder="Message subject" required />
            </div>
            <div>
              <label className="label">Message</label>
              <textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} className="input" placeholder="Write to choir leadership..." required />
            </div>
            <button type="submit" disabled={sending} className="btn-primary w-full"><Send size={14} /> Send Message</button>
          </form>

          <div className="space-y-4 lg:col-span-2">
            {myMessages.map((m) => (
              <div key={m.id} className="card space-y-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="badge bg-ink-100 text-ink-600">{m.recipientId ? 'Direct message' : m.audience || m.category}</span>
                    <h4 className="mt-1 font-bold text-ink-900">{m.subject}</h4>
                  </div>
                  <span className="text-xs text-ink-400">{m.updatedAt}</span>
                </div>
                <div className="space-y-2 border-t border-ink-100 pt-3">
                  {(m.thread || []).map((msg) => (
                    <div key={msg.id} className="rounded-lg bg-ink-50 p-3 text-sm">
                      <div className="flex justify-between text-xs text-ink-500">
                        <strong className="text-ink-800">{msg.sender}</strong>
                        <span>{msg.timestamp}</span>
                      </div>
                      <p className="mt-1 text-ink-700">{msg.body}</p>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    value={replyMap[m.id] || ''}
                    onChange={(e) => setReplyMap((prev) => ({ ...prev, [m.id]: e.target.value }))}
                    placeholder="Reply privately to administration..."
                    className="input flex-1 py-2 text-xs"
                  />
                  <button disabled={sending} onClick={() => sendReply(m)} className="btn-secondary btn-sm">Reply</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
