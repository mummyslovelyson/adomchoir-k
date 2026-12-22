import { useState, useMemo } from 'react'
import { CalendarClock, MapPin, Music, QrCode } from 'lucide-react'
import { getDB } from '../../lib/db'
import { formatDate, formatTime } from '../../lib/utils'
import { useAuthStore } from '../../lib/authStore'
import { PageHeader, SelectFilter } from '../../components/ui/Table'
import { EmptyState, Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'
import QRCodeSVG from '../../components/ui/QRCodeSVG'

export default function MemberRehearsals() {
  const user = useAuthStore((s) => s.user)
  const db = getDB()
  const [category, setCategory] = useState('')
  const [showQr, setShowQr] = useState(false)

  const memberRecord = (db.members || []).find(
    (m) => m.id === user?.memberId || m.email?.toLowerCase() === user?.email?.toLowerCase(),
  )
  const voice = memberRecord?.voice || user?.voice || 'All'
  const memberNo = memberRecord?.memberNo || user?.memberNo || user?.id || 'ADM-MEMBER'

  const rehearsals = useMemo(
    () =>
      (db.rehearsals || []).filter((r) => {
        const matchesVoice = r.sections?.includes('All') || r.sections?.includes(voice)
        if (!matchesVoice) return false
        if (category && r.category !== category) return false
        return true
      }),
    [db.rehearsals, voice, category],
  )

  const categories = [...new Set((db.rehearsals || []).map((r) => r.category))]

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Rehearsals"
        subtitle={voice === 'All' ? 'See when we meet and what to practise.' : `See when the ${voice.toLowerCase()} section meets and what to practise.`}
        actions={
          <button onClick={() => setShowQr(true)} className="btn-primary btn-sm">
            <QrCode size={15} /> My Attendance QR Pass
          </button>
        }
      />

      <div className="max-w-xs">
        <SelectFilter value={category} onChange={setCategory} options={categories} placeholder="All Rehearsal Categories" />
      </div>

      {rehearsals.length === 0 ? (
        <EmptyState icon={CalendarClock} title="No rehearsals scheduled" message="Your section has no rehearsals scheduled yet." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {rehearsals.map((r) => {
            const att = (db.attendance || []).find(
              (a) => a.rehearsal === r.title && a.member?.toLowerCase() === user?.name?.toLowerCase(),
            )
            return (
              <div key={r.id} className="card space-y-3 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge status="Published">{r.category}</Badge>
                    <h3 className="mt-2 text-lg font-bold text-ink-900">{r.title}</h3>
                  </div>
                  {att && <Badge status={att.status} />}
                </div>
                <div className="space-y-1 text-sm text-ink-600">
                  <p className="flex items-center gap-2"><CalendarClock size={14} className="text-brand-600" /> {formatDate(r.date)} &middot; {formatTime(r.start)} to {formatTime(r.end)}</p>
                  <p className="flex items-center gap-2"><MapPin size={14} className="text-brand-600" /> {r.venue}</p>
                </div>
                {r.songs?.length > 0 && (
                  <div className="rounded-lg bg-brand-50 p-3 text-xs text-brand-900">
                    <p className="flex items-center gap-1.5 font-semibold"><Music size={13} /> Assigned Songs</p>
                    <p className="mt-0.5">{r.songs.join(' \u00B7 ')}</p>
                  </div>
                )}
                <div className="border-t border-ink-100 pt-3 text-xs text-ink-500">
                  {r.materials && <p><strong>Required Materials:</strong> {r.materials}</p>}
                  {r.notes && <p className="mt-1"><strong>Notice:</strong> {r.notes}</p>}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={showQr} onClose={() => setShowQr(false)} title="Member Check-In QR Pass" size="sm">
        <div className="flex flex-col items-center py-3 text-center">
          <QRCodeSVG value={`ADOM-MEM:${memberNo}:${user?.name}`} size={160} className="border border-ink-200" />
          <p className="mt-3 font-bold text-ink-900">{user?.name}</p>
          <p className="text-xs text-ink-500">{memberNo} &middot; {voice}</p>
          <p className="mt-2 text-xs text-ink-400">Show this code to the attendance officer when you arrive.</p>
        </div>
      </Modal>
    </div>
  )
}
