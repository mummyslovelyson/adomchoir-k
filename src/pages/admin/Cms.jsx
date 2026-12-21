import { useState } from 'react'
import { Globe, Save, Eye, Plus, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getDB, setDB, logAudit } from '../../lib/db'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, Tabs } from '../../components/ui/Table'
import Badge from '../../components/ui/Badge'

export default function AdminCms() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [cms, setCms] = useState(() => ({ ...getDB().cms }))
  const [tab, setTab] = useState('homepage')

  const saveCms = (nextStatus) => {
    const latestDB = getDB()
    const updated = { ...cms, cmsStatus: nextStatus || cms.cmsStatus || 'Published' }
    latestDB.cms = updated
    setDB(latestDB)
    setCms(updated)
    logAudit(user, 'CMS_UPDATED', `Website Content (${updated.cmsStatus})`, 'Updated public website CMS sections.', 'CMS')
    pushToast(`Website content saved (${updated.cmsStatus}).`, 'success')
  }

  const updateListItem = (field, idx, patch) => {
    const list = [...(cms[field] || [])]
    list[idx] = typeof patch === 'string' ? patch : { ...list[idx], ...patch }
    setCms({ ...cms, [field]: list })
  }

  const removeListItem = (field, idx) => {
    setCms({ ...cms, [field]: (cms[field] || []).filter((_, i) => i !== idx) })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Content Management (CMS)"
        subtitle="Manage homepage, About Adom Choir sections, voice sections, contact details and policies without code changes"
        actions={
          <div className="flex items-center gap-2">
            <Badge status={cms.cmsStatus || 'Published'} />
            <Link to="/" className="btn-secondary btn-sm"><Eye size={14} /> Preview Site</Link>
            <button onClick={() => saveCms('Published')} className="btn-primary btn-sm"><Save size={14} /> Publish Changes</button>
          </div>
        }
      />

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'homepage', label: 'Homepage & Hero' },
          { id: 'about', label: 'About & History' },
          { id: 'values', label: 'Values, Objectives & Journey' },
          { id: 'sections', label: 'Voice Sections' },
          { id: 'contact', label: 'Contact & Social Links' },
          { id: 'legal', label: 'Terms & Privacy' },
        ]}
      />

      {tab === 'homepage' && (
        <div className="card max-w-3xl space-y-4 p-6">
          <div>
            <label className="label">Hero Headline</label>
            <input value={cms.heroHeadline || ''} onChange={(e) => setCms({ ...cms, heroHeadline: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Hero Subtitle</label>
            <textarea rows={3} value={cms.heroSubtitle || ''} onChange={(e) => setCms({ ...cms, heroSubtitle: e.target.value })} className="input" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">About Section Heading</label>
              <input value={cms.aboutHeading || ''} onChange={(e) => setCms({ ...cms, aboutHeading: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">About Section Intro</label>
              <input value={cms.aboutIntro || ''} onChange={(e) => setCms({ ...cms, aboutIntro: e.target.value })} className="input" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={cms.donationEnabled !== false} onChange={(e) => setCms({ ...cms, donationEnabled: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
            Display Donation &amp; Support section on public homepage
          </label>
        </div>
      )}

      {tab === 'about' && (
        <div className="card max-w-3xl space-y-4 p-6">
          <div>
            <label className="label">Choir History</label>
            <textarea rows={4} value={cms.history || ''} onChange={(e) => setCms({ ...cms, history: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Background &amp; Establishment</label>
            <textarea rows={3} value={cms.background || ''} onChange={(e) => setCms({ ...cms, background: e.target.value })} className="input" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Mission Statement</label>
              <textarea rows={3} value={cms.mission || ''} onChange={(e) => setCms({ ...cms, mission: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Vision Statement</label>
              <textarea rows={3} value={cms.vision || ''} onChange={(e) => setCms({ ...cms, vision: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Musical Journey</label>
            <textarea rows={3} value={cms.musicalJourney || ''} onChange={(e) => setCms({ ...cms, musicalJourney: e.target.value })} className="input" />
          </div>
        </div>
      )}

      {tab === 'values' && (
        <div className="max-w-4xl space-y-6">
          {/* Core Values */}
          <div className="card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink-900">Core Values</h3>
              <button
                type="button"
                onClick={() => setCms({ ...cms, coreValues: [...(cms.coreValues || []), { title: '', text: '' }] })}
                className="btn-secondary btn-sm"
              >
                <Plus size={14} /> Add Value
              </button>
            </div>
            {(cms.coreValues || []).length === 0 ? (
              <p className="text-xs text-ink-400">No core values added yet.</p>
            ) : (
              (cms.coreValues || []).map((val, idx) => (
                <div key={idx} className="grid gap-2 rounded-xl border border-ink-200 p-3 sm:grid-cols-6">
                  <input value={val.title} onChange={(e) => updateListItem('coreValues', idx, { title: e.target.value })} className="input text-sm sm:col-span-2" placeholder="Value title" />
                  <input value={val.text} onChange={(e) => updateListItem('coreValues', idx, { text: e.target.value })} className="input text-sm sm:col-span-3" placeholder="Description" />
                  <button type="button" onClick={() => removeListItem('coreValues', idx)} className="btn-ghost btn-sm text-red-600"><Trash2 size={14} /></button>
                </div>
              ))
            )}
          </div>

          {/* Objectives */}
          <div className="card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink-900">Choir Objectives</h3>
              <button
                type="button"
                onClick={() => setCms({ ...cms, objectives: [...(cms.objectives || []), ''] })}
                className="btn-secondary btn-sm"
              >
                <Plus size={14} /> Add Objective
              </button>
            </div>
            {(cms.objectives || []).length === 0 ? (
              <p className="text-xs text-ink-400">No objectives added yet.</p>
            ) : (
              (cms.objectives || []).map((obj, idx) => (
                <div key={idx} className="flex gap-2">
                  <input value={obj} onChange={(e) => updateListItem('objectives', idx, e.target.value)} className="input flex-1 text-sm" placeholder={`Objective ${idx + 1}`} />
                  <button type="button" onClick={() => removeListItem('objectives', idx)} className="btn-ghost btn-sm text-red-600"><Trash2 size={14} /></button>
                </div>
              ))
            )}
          </div>

          {/* Achievements */}
          <div className="card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink-900">Achievements &amp; Milestones</h3>
              <button
                type="button"
                onClick={() => setCms({ ...cms, achievements: [...(cms.achievements || []), { year: '', title: '', text: '' }] })}
                className="btn-secondary btn-sm"
              >
                <Plus size={14} /> Add Achievement
              </button>
            </div>
            {(cms.achievements || []).length === 0 ? (
              <p className="text-xs text-ink-400">No achievements added yet.</p>
            ) : (
              (cms.achievements || []).map((ach, idx) => (
                <div key={idx} className="grid gap-2 rounded-xl border border-ink-200 p-3 sm:grid-cols-6">
                  <input value={ach.year} onChange={(e) => updateListItem('achievements', idx, { year: e.target.value })} className="input text-sm" placeholder="Year" />
                  <input value={ach.title} onChange={(e) => updateListItem('achievements', idx, { title: e.target.value })} className="input text-sm sm:col-span-2" placeholder="Title" />
                  <input value={ach.text} onChange={(e) => updateListItem('achievements', idx, { text: e.target.value })} className="input text-sm sm:col-span-2" placeholder="Details" />
                  <button type="button" onClick={() => removeListItem('achievements', idx)} className="btn-ghost btn-sm text-red-600"><Trash2 size={14} /></button>
                </div>
              ))
            )}
          </div>

          {/* Other Relevant Info */}
          <div className="card space-y-3 p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink-900">Other Relevant Information</h3>
              <button
                type="button"
                onClick={() => setCms({ ...cms, otherInfo: [...(cms.otherInfo || []), { title: '', content: '' }] })}
                className="btn-secondary btn-sm"
              >
                <Plus size={14} /> Add Section
              </button>
            </div>
            {(cms.otherInfo || []).length === 0 ? (
              <p className="text-xs text-ink-400">Add additional custom sections for the About page if needed.</p>
            ) : (
              (cms.otherInfo || []).map((sec, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-ink-200 p-3">
                  <div className="flex gap-2">
                    <input value={sec.title} onChange={(e) => updateListItem('otherInfo', idx, { title: e.target.value })} className="input flex-1 text-sm" placeholder="Section Heading" />
                    <button type="button" onClick={() => removeListItem('otherInfo', idx)} className="btn-ghost btn-sm text-red-600"><Trash2 size={14} /></button>
                  </div>
                  <textarea rows={2} value={sec.content} onChange={(e) => updateListItem('otherInfo', idx, { content: e.target.value })} className="input text-sm" placeholder="Section details..." />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'sections' && (
        <div className="card max-w-3xl space-y-4 p-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-ink-900">Configurable Choir Voice Sections</h3>
            <button
              type="button"
              onClick={() => setCms({ ...cms, voiceSections: [...(cms.voiceSections || []), { name: 'New Section', description: '' }] })}
              className="btn-secondary btn-sm"
            >
              + Add Voice Section
            </button>
          </div>
          <div className="space-y-3">
            {(cms.voiceSections || []).map((sec, idx) => (
              <div key={idx} className="grid gap-2 rounded-xl border border-ink-200 p-3 sm:grid-cols-3">
                <input
                  value={sec.name}
                  onChange={(e) => updateListItem('voiceSections', idx, { name: e.target.value })}
                  className="input text-sm"
                  placeholder="Section name"
                />
                <input
                  value={sec.description}
                  onChange={(e) => updateListItem('voiceSections', idx, { description: e.target.value })}
                  className="input text-sm sm:col-span-2"
                  placeholder="Section description"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'contact' && (
        <div className="card max-w-3xl space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Official Email</label>
              <input value={cms.contactEmail || ''} onChange={(e) => setCms({ ...cms, contactEmail: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Primary Phone</label>
              <input value={cms.contactPhone || ''} onChange={(e) => setCms({ ...cms, contactPhone: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Secondary Phone</label>
              <input value={cms.contactPhoneAlt || ''} onChange={(e) => setCms({ ...cms, contactPhoneAlt: e.target.value })} className="input" />
            </div>
            <div>
              <label className="label">Rehearsal Days &amp; Times</label>
              <input value={cms.rehearsalDays || ''} onChange={(e) => setCms({ ...cms, rehearsalDays: e.target.value })} className="input" />
            </div>
          </div>
          <div>
            <label className="label">Physical Location / Address</label>
            <input value={cms.address || ''} onChange={(e) => setCms({ ...cms, address: e.target.value })} className="input" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Facebook URL</label>
              <input value={cms.socialLinks?.facebook || ''} onChange={(e) => setCms({ ...cms, socialLinks: { ...cms.socialLinks, facebook: e.target.value } })} className="input" />
            </div>
            <div>
              <label className="label">YouTube URL</label>
              <input value={cms.socialLinks?.youtube || ''} onChange={(e) => setCms({ ...cms, socialLinks: { ...cms.socialLinks, youtube: e.target.value } })} className="input" />
            </div>
          </div>
        </div>
      )}

      {tab === 'legal' && (
        <div className="card max-w-3xl space-y-4 p-6">
          <div>
            <label className="label">Membership Terms &amp; Conditions</label>
            <textarea rows={4} value={cms.terms || ''} onChange={(e) => setCms({ ...cms, terms: e.target.value })} className="input" />
          </div>
          <div>
            <label className="label">Privacy Policy</label>
            <textarea rows={4} value={cms.privacy || ''} onChange={(e) => setCms({ ...cms, privacy: e.target.value })} className="input" />
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <button onClick={() => saveCms('Draft')} className="btn-secondary"><Globe size={14} /> Save as Draft</button>
        <button onClick={() => saveCms('Published')} className="btn-primary"><Save size={14} /> Save &amp; Publish</button>
      </div>
    </div>
  )
}
