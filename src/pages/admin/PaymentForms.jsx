import { useState } from 'react'
import { FileText, Plus, Edit, Trash2, Eye, Send, Paperclip } from 'lucide-react'
import { getDB, setDB, uid, logAudit, pushSystemNotification } from '../../lib/db'
import { formatDate, formatMoney } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, DataTable } from '../../components/ui/Table'
import { Modal, ConfirmDialog } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const FORM_CATEGORIES = [
  'Monthly dues',
  'Annual dues',
  'Choir uniforms',
  'Choir clothing',
  'T-shirts',
  'Concert contributions',
  'Retreat fees',
  'Transport contributions',
  'Welfare contributions',
  'Special programmes',
  'Donations',
  'Fundraising',
  'Other custom payments',
]

const CURRENCIES = ['GHS', 'USD', 'GBP', 'EUR']

const emptyForm = () => ({
  title: '',
  description: '',
  category: 'Monthly dues',
  amount: 50,
  currency: 'GHS',
  deadline: '',
  eligible: 'All Members',
  selectedMembers: [],
  compulsory: true,
  oneTime: true,
  partialAllowed: false,
  minPartial: 10,
  installmentAllowed: false,
  installmentsCount: 2,
  recurring: 'None',
  instructions: '',
  attachmentName: '',
  attachmentData: '',
  visibility: 'Members Only',
  status: 'Draft',
  collected: 0,
})

export default function AdminPaymentForms() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [viewing, setViewing] = useState(null)

  const canCreate = hasPermission(user?.role, 'paymentForms', 'create')
  const canEdit = hasPermission(user?.role, 'paymentForms', 'edit')
  const canDelete = hasPermission(user?.role, 'paymentForms', 'delete')

  const members = dbState.members || []
  const payments = dbState.payments || []

  const handleAttachment = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 2 * 1024 * 1024) {
      pushToast('Attachment must be under 2MB.', 'error')
      return
    }
    const reader = new FileReader()
    reader.onload = () =>
      setEditing((prev) => ({
        ...prev,
        attachmentName: file.name,
        attachmentData: String(reader.result || ''),
      }))
    reader.readAsDataURL(file)
  }

  const toggleTargetMember = (memberName) => {
    setEditing((prev) => {
      const current = prev.selectedMembers || []
      const next = current.includes(memberName)
        ? current.filter((n) => n !== memberName)
        : [...current, memberName]
      return { ...prev, selectedMembers: next }
    })
  }

  const saveForm = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const isNew = !editing.id
    const record = {
      ...editing,
      id: editing.id || uid('pf'),
      amount: Number(editing.amount || 0),
      minPartial: Number(editing.minPartial || 0),
      installmentsCount: Number(editing.installmentsCount || 2),
      collected: Number(editing.collected || 0),
    }
    if (isNew) latestDB.paymentForms = [record, ...(latestDB.paymentForms || [])]
    else latestDB.paymentForms = (latestDB.paymentForms || []).map((f) => (f.id === record.id ? record : f))
    setDB(latestDB)
    setDbState(latestDB)

    if (record.status === 'Published') {
      pushSystemNotification(
        `Payment Request Published: ${record.title}`,
        `${record.currency} ${Number(record.amount).toFixed(2)} due by ${formatDate(record.deadline)}.`,
        'payment',
        record.eligible === 'Public & Members' ? 'All Members' : record.eligible || 'All Members',
      )
    }

    logAudit(
      user,
      isNew ? 'PAYMENT_FORM_CREATED' : 'PAYMENT_FORM_UPDATED',
      record.title,
      `${record.currency} ${record.amount} · Status: ${record.status} · Visibility: ${record.visibility}`,
      'Finance',
    )
    setEditing(null)
    pushToast('Payment form saved.', 'success')
  }

  const publishForm = (form) => {
    const latestDB = getDB()
    latestDB.paymentForms = (latestDB.paymentForms || []).map((f) =>
      f.id === form.id ? { ...f, status: 'Published' } : f,
    )
    setDB(latestDB)
    setDbState(latestDB)
    pushSystemNotification(
      `New Payment Request: ${form.title}`,
      `${form.currency || 'GHS'} ${Number(form.amount).toFixed(2)} due by ${formatDate(form.deadline)}.`,
      'payment',
      form.eligible === 'Public & Members' ? 'All Members' : form.eligible || 'All Members',
    )
    logAudit(user, 'PAYMENT_FORM_PUBLISHED', form.title, `Notified ${form.eligible}`, 'Finance')
    pushToast(`"${form.title}" published and members notified.`, 'success')
  }

  const removeForm = () => {
    if (!deleting) return
    const latestDB = getDB()
    latestDB.paymentForms = (latestDB.paymentForms || []).filter((f) => f.id !== deleting.id)
    setDB(latestDB)
    setDbState(latestDB)
    logAudit(user, 'PAYMENT_FORM_DELETED', deleting.title, '', 'Finance')
    setDeleting(null)
    pushToast('Payment form removed.', 'success')
  }

  const formatCurr = (amount, currency = 'GHS') =>
    currency === 'GHS' ? formatMoney(amount) : `${currency} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Form Builder"
        subtitle="Create, publish and manage choir dues, uniform fees, retreats, donations and custom payment forms"
        actions={
          canCreate && (
            <button onClick={() => setEditing(emptyForm())} className="btn-primary btn-sm">
              <Plus size={15} /> Create Payment Form
            </button>
          )
        }
      />

      <DataTable
        columns={[
          {
            key: 'title', label: 'Payment Form', sortable: true,
            render: (f) => (
              <div>
                <p className="font-semibold text-ink-900">{f.title}</p>
                <p className="text-xs text-ink-400">
                  {f.eligible}{f.eligible === 'Selected Members' ? ` (${(f.selectedMembers || []).length})` : ''} &middot; {f.compulsory ? 'Compulsory' : 'Optional'} &middot; {f.visibility || 'Members Only'}
                </p>
              </div>
            ),
          },
          { key: 'category', label: 'Category' },
          { key: 'amount', label: 'Amount', sortable: true, render: (f) => formatCurr(f.amount, f.currency) },
          { key: 'collected', label: 'Collected', sortable: true, render: (f) => <span className="font-semibold text-emerald-700">{formatCurr(f.collected, f.currency)}</span> },
          {
            key: 'modes',
            label: 'Payment Options',
            render: (f) => (
              <div className="flex flex-wrap gap-1 text-[10px]">
                {f.oneTime !== false && <Badge variant="neutral">One-time</Badge>}
                {f.partialAllowed && <Badge variant="info">Partial</Badge>}
                {f.installmentAllowed && <Badge variant="info">{f.installmentsCount || 2}x Installments</Badge>}
                {f.recurring && f.recurring !== 'None' && <Badge variant="gold">{f.recurring}</Badge>}
              </div>
            ),
          },
          { key: 'deadline', label: 'Deadline', render: (f) => formatDate(f.deadline) },
          { key: 'status', label: 'Status', render: (f) => <Badge status={f.status} /> },
        ]}
        data={dbState.paymentForms || []}
        actions={(f) => (
          <div className="inline-flex items-center gap-1">
            <button onClick={() => setViewing(f)} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="View Payers"><Eye size={15} /></button>
            {canEdit && f.status === 'Draft' && (
              <button onClick={() => publishForm(f)} className="rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-50" title="Publish & Notify"><Send size={15} /></button>
            )}
            {canEdit && <button onClick={() => setEditing({ ...emptyForm(), ...f })} className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100" title="Edit"><Edit size={15} /></button>}
            {canDelete && <button onClick={() => setDeleting(f)} className="rounded-lg p-1.5 text-red-600 hover:bg-red-50" title="Delete"><Trash2 size={15} /></button>}
          </div>
        )}
      />

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.id ? 'Edit Payment Form' : 'Create Payment Form'} size="xl">
        {editing && (
          <form onSubmit={saveForm} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="label">Payment Title *</label>
                <input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="input" placeholder="e.g. Monthly dues for December 2026" required />
              </div>
              <div>
                <label className="label">Payment Category *</label>
                <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="input">
                  {FORM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="label">Amount *</label>
                  <input type="number" min={1} value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} className="input" required />
                </div>
                <div>
                  <label className="label">Currency</label>
                  <select value={editing.currency || 'GHS'} onChange={(e) => setEditing({ ...editing, currency: e.target.value })} className="input">
                    {CURRENCIES.map((cur) => <option key={cur} value={cur}>{cur}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="label">Payment Deadline *</label>
                <input type="date" value={editing.deadline} onChange={(e) => setEditing({ ...editing, deadline: e.target.value })} className="input" required />
              </div>
              <div>
                <label className="label">Eligible Members / Audience</label>
                <select value={editing.eligible} onChange={(e) => setEditing({ ...editing, eligible: e.target.value })} className="input">
                  <option value="All Members">All Members</option>
                  <option value="Soprano">Soprano Section</option>
                  <option value="Alto">Alto Section</option>
                  <option value="Tenor">Tenor Section</option>
                  <option value="Bass">Bass Section</option>
                  <option value="Selected Members">Specific Selected Members</option>
                  <option value="Public & Members">Public Users &amp; Members</option>
                </select>
              </div>
              <div>
                <label className="label">Form Visibility</label>
                <select value={editing.visibility || 'Members Only'} onChange={(e) => setEditing({ ...editing, visibility: e.target.value })} className="input">
                  <option value="Members Only">Members Only (Portal)</option>
                  <option value="Public">Public (Website + Portal)</option>
                  <option value="Targeted Members">Targeted Members Only</option>
                  <option value="Hidden">Hidden</option>
                </select>
              </div>
              <div>
                <label className="label">Payment Status</label>
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value })} className="input">
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                  <option value="Paused">Paused</option>
                  <option value="Closed">Closed</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>

            {editing.eligible === 'Selected Members' && (
              <div className="rounded-xl border border-ink-200 p-3">
                <p className="mb-2 text-xs font-semibold text-ink-700">Select Eligible Members ({(editing.selectedMembers || []).length} selected)</p>
                {members.length === 0 ? (
                  <p className="text-xs text-ink-400">No members in directory yet.</p>
                ) : (
                  <div className="grid max-h-32 grid-cols-2 gap-1.5 overflow-y-auto text-xs sm:grid-cols-3">
                    {members.map((m) => (
                      <label key={m.id} className="flex items-center gap-1.5 rounded bg-ink-50 px-2 py-1">
                        <input
                          type="checkbox"
                          checked={(editing.selectedMembers || []).includes(m.name)}
                          onChange={() => toggleTargetMember(m.name)}
                          className="rounded border-ink-300 text-brand-600"
                        />
                        <span className="truncate">{m.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="label">Description</label>
              <textarea rows={2} value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="input" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label">Payment Instructions</label>
                <input value={editing.instructions || ''} onChange={(e) => setEditing({ ...editing, instructions: e.target.value })} className="input" placeholder="Instructions shown on payment checkout" />
              </div>
              <div>
                <label className="label">Attachment Upload (Circular / Invoice / PDF)</label>
                <input type="file" onChange={handleAttachment} className="input py-1.5 text-xs" />
                {editing.attachmentName && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-brand-700"><Paperclip size={12} /> {editing.attachmentName}</p>
                )}
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-ink-200 bg-ink-50 p-4 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Payment Rules &amp; Flexibility</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(editing.compulsory)} onChange={(e) => setEditing({ ...editing, compulsory: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                  Compulsory payment (uncheck for Optional)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={editing.oneTime !== false} onChange={(e) => setEditing({ ...editing, oneTime: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                  One-time full payment supported
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(editing.partialAllowed)} onChange={(e) => setEditing({ ...editing, partialAllowed: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                  Enable partial payments
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={Boolean(editing.installmentAllowed)} onChange={(e) => setEditing({ ...editing, installmentAllowed: e.target.checked })} className="rounded border-ink-300 text-brand-600" />
                  Enable installment plan
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {editing.partialAllowed && (
                  <div>
                    <label className="label text-xs">Minimum Partial Amount</label>
                    <input type="number" min={1} value={editing.minPartial || 1} onChange={(e) => setEditing({ ...editing, minPartial: e.target.value })} className="input py-1.5 text-xs" />
                  </div>
                )}
                {editing.installmentAllowed && (
                  <div>
                    <label className="label text-xs">Number of Installments</label>
                    <input type="number" min={2} max={12} value={editing.installmentsCount || 2} onChange={(e) => setEditing({ ...editing, installmentsCount: e.target.value })} className="input py-1.5 text-xs" />
                  </div>
                )}
                <div>
                  <label className="label text-xs">Recurring Schedule</label>
                  <select value={editing.recurring || 'None'} onChange={(e) => setEditing({ ...editing, recurring: e.target.value })} className="input py-1.5 text-xs">
                    <option value="None">One-off (Not Recurring)</option>
                    <option value="Monthly">Monthly Recurring</option>
                    <option value="Quarterly">Quarterly Recurring</option>
                    <option value="Annual">Annual Recurring</option>
                  </select>
                </div>
              </div>
            </div>

            <button type="submit" className="btn-primary w-full"><FileText size={15} /> Save Payment Form</button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(viewing)} onClose={() => setViewing(null)} title={viewing ? `Payment Details: ${viewing.title}` : ''} size="lg">
        {viewing && (
          <div className="space-y-4">
            <div className="grid gap-2 rounded-xl bg-ink-50 p-4 text-xs sm:grid-cols-2">
              <p><strong>Category:</strong> {viewing.category}</p>
              <p><strong>Amount:</strong> {formatCurr(viewing.amount, viewing.currency)}</p>
              <p><strong>Deadline:</strong> {formatDate(viewing.deadline)}</p>
              <p><strong>Visibility:</strong> {viewing.visibility || 'Members Only'}</p>
              <p><strong>Recurring:</strong> {viewing.recurring || 'None'}</p>
              <p><strong>Collected:</strong> {formatCurr(viewing.collected, viewing.currency)}</p>
            </div>
            <div>
              <h4 className="mb-2 text-sm font-bold">Submitted Transactions</h4>
              {payments.filter((p) => p.formId === viewing.id || p.form === viewing.title).length === 0 ? (
                <p className="text-xs text-ink-400">No payments recorded for this form yet.</p>
              ) : (
                <div className="space-y-2">
                  {payments
                    .filter((p) => p.formId === viewing.id || p.form === viewing.title)
                    .map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg border border-ink-100 px-3 py-2 text-xs">
                        <div>
                          <p className="font-semibold text-ink-900">{p.member}</p>
                          <p className="text-ink-400">{p.ref} &middot; {p.channel || p.method} &middot; {formatDate(p.date)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold">{formatCurr(p.amount, p.currency || viewing.currency)}</span>
                          <Badge status={p.status} />
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={removeForm} title="Delete Payment Form" message={`Delete "${deleting?.title}"?`} confirmLabel="Delete" />
    </div>
  )
}
