import CheckoutButton from '../../components/ui/CheckoutButton'
import { useState } from 'react'
import { Wallet, CheckCircle2, Printer, ShieldCheck, Paperclip, ArrowRight } from 'lucide-react'
import { getDB, setDB } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatDate, formatMoney, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { PageHeader, DataTable, StatCard } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const formatCurr = (amount, currency = 'GHS') =>
  currency === 'GHS' ? formatMoney(amount) : `${currency} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

export default function MemberPayments() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [activeForm, setActiveForm] = useState(null)
  const [step, setStep] = useState('select') // select | review | done
  const [payOption, setPayOption] = useState('full') // full | installment | partial
  const [payAmount, setPayAmount] = useState(0)
  const [method, setMethod] = useState('Mobile Money')
  const [channel, setChannel] = useState('Paystack MoMo')
  const [manualRef, setManualRef] = useState('')
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [confirmedReceipt, setConfirmedReceipt] = useState(null)

  const memberRecord = (dbState.members || []).find(
    (m) => m.id === user?.memberId || m.email?.toLowerCase() === user?.email?.toLowerCase(),
  )
  const voice = memberRecord?.voice || user?.voice || ''

  const myPayments = (dbState.payments || []).filter(
    (p) => p.member?.toLowerCase() === user?.name?.toLowerCase(),
  )
  const paidByForm = {}
  myPayments
    .filter((p) => p.status === 'Verified')
    .forEach((p) => { paidByForm[p.form] = (paidByForm[p.form] || 0) + Number(p.amount || 0) })

  const publishedForms = (dbState.paymentForms || []).filter((f) => {
    if (f.status !== 'Published') return false
    if (f.visibility === 'Hidden') return false
    if (f.eligible === 'All Members' || f.eligible === 'Public & Members' || f.eligible === 'Public') return true
    if (f.eligible === 'Selected Members') return (f.selectedMembers || []).includes(user?.name)
    return f.eligible === voice
  })

  const totalPaid = myPayments.filter((p) => p.status === 'Verified').reduce((s, p) => s + Number(p.amount || 0), 0)
  const totalOutstanding = publishedForms.reduce((sum, f) => sum + Math.max(0, Number(f.amount || 0) - (paidByForm[f.title] || 0)), 0)

  const openPayModal = (form) => {
    const remaining = Math.max(0, Number(form.amount || 0) - (paidByForm[form.title] || 0))
    setActiveForm(form)
    setStep('select')
    setPayOption('full')
    setPayAmount(remaining || form.amount)
    setMethod('Mobile Money')
    setChannel('Paystack MoMo')
    setManualRef('')
    setIdempotencyKey(`IDEM-${form.id}-${Date.now()}`)
    setConfirmedReceipt(null)
  }

  const handleSelectMode = (mode) => {
    if (!activeForm) return
    const remaining = Math.max(0, Number(activeForm.amount || 0) - (paidByForm[activeForm.title] || 0))
    setPayOption(mode)
    if (mode === 'full') setPayAmount(remaining)
    else if (mode === 'installment') {
      const perInst = Math.ceil(Number(activeForm.amount || 0) / Number(activeForm.installmentsCount || 2))
      setPayAmount(Math.min(remaining, perInst))
    } else if (mode === 'partial') {
      setPayAmount(Math.min(remaining, Number(activeForm.minPartial || 10)))
    }
  }

  const proceedToReview = (e) => {
    e.preventDefault()
    if (!activeForm) return
    const amt = Number(payAmount)
    const minReq = payOption === 'partial' ? Number(activeForm.minPartial || 1) : 1
    if (amt < minReq) {
      pushToast(`Minimum amount for partial payment is ${formatCurr(minReq, activeForm.currency)}.`, 'error')
      return
    }
    setStep('review')
  }

  const processTransaction = async () => {
    if (!activeForm) return
    const latestDB = getDB()
    if ((latestDB.payments || []).some((p) => p.idempotencyKey === idempotencyKey)) {
      pushToast('We already have this payment on record.', 'info')
      return
    }

    const amt = Number(payAmount)
    const currency = activeForm.currency || 'GHS'
    const isOnlineGateway = method === 'Mobile Money' || method === 'Card'
    const ref = manualRef.trim() || `ACH-PAY-${Math.floor(100000 + Math.random() * 900000)}`

    try {
      const result = await paymentsApi.initiatePayment({
        callbackUrl: window.location.origin + '/payment/return',
        idempotencyKey,
        member: user?.name || 'Choir Member',
        memberEmail: user?.email || '',
        formId: activeForm.id,
        form: activeForm.title,
        amount: amt,
        currency,
        method,
        channel: isOnlineGateway ? channel : `${method} Desk`,
        ref,
      })

      if (result?.authorizationUrl) {
        window.location.assign(result.authorizationUrl)
        return
      }

      const saved = result?.transaction
      const tx = saved && { ...saved, ref: saved.ref || saved.reference, member: saved.member || saved.payer_name,
        form: saved.form || saved.form_title, method: saved.method || saved.payment_method, idempotencyKey: saved.idempotency_key }
      const receipt = result?.receipt || null
      if (!tx) {
        pushToast('We could not confirm this payment. Check your payment history before trying again.', 'error')
        return
      }

      latestDB.payments = [tx, ...(latestDB.payments || [])]
      if (tx.status === 'Verified') {
        const fIdx = (latestDB.paymentForms || []).findIndex((f) => f.id === activeForm.id)
        if (fIdx >= 0) {
          latestDB.paymentForms[fIdx].collected = Number(latestDB.paymentForms[fIdx].collected || 0) + Number(tx.amount || amt)
        }
        if (receipt) latestDB.receipts = [receipt, ...(latestDB.receipts || [])]
        if (result?.webhook) latestDB.paymentWebhooks = [result.webhook, ...(latestDB.paymentWebhooks || [])]
      }
      setDB(latestDB)
      setDbState(latestDB)
      setConfirmedReceipt({ tx, receipt })
      setStep('done')
      pushToast(
        tx.status === 'Verified'
          ? `Payment verified! Receipt ${receipt?.receiptNo || tx.ref} generated.`
          : `Pending transaction ${tx.ref} submitted for verification.`,
        'success',
      )
    } catch (err) {
      pushToast(getApiError(err, 'We could not verify this payment yet. If you were charged, contact the Treasurer.'), 'error')
    }
  }

  const printReceipt = (p) => {
    const rct = (dbState.receipts || []).find((r) => r.paymentId === p.id || r.ref === p.ref)
    openPrintableReport(
      `Official Payment Receipt ${rct?.receiptNo || p.ref}`,
      `<p><strong>Receipt No:</strong> ${rct?.receiptNo || p.ref}</p>
       <p><strong>Transaction Ref:</strong> ${p.ref}</p>
       <p><strong>Member:</strong> ${p.member}</p>
       <p><strong>Payment For:</strong> ${p.form}</p>
       <p><strong>Amount Paid:</strong> ${formatCurr(p.amount, p.currency)}</p>
       <p><strong>Channel:</strong> ${p.channel || p.method}</p>
       <p><strong>Date:</strong> ${formatDate(p.date)}</p>
       <p><strong>Verification Status:</strong> ${p.status}</p>`,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My Payments &amp; Dues" subtitle="Check what you owe, make a payment or download a receipt." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Wallet} label="Total Verified Paid" value={formatMoney(totalPaid)} tone="green" />
        <StatCard icon={Wallet} label="Outstanding Balance" value={formatMoney(totalOutstanding)} tone={totalOutstanding > 0 ? 'amber' : 'green'} />
        <StatCard icon={CheckCircle2} label="Transactions" value={myPayments.length} tone="brand" />
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold">Active Choir Payment Forms</h2>
        {publishedForms.length === 0 ? (
          <div className="card p-8 text-center text-sm text-ink-500">There’s nothing to pay here at the moment.</div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publishedForms.map((f) => {
              const paid = paidByForm[f.title] || 0
              const balance = Math.max(0, Number(f.amount || 0) - paid)
              return (
                <div key={f.id} className="card flex flex-col justify-between p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="badge bg-brand-50 text-brand-700">{f.category}</span>
                      <span className="badge bg-ink-100 text-ink-600">{f.compulsory ? 'Compulsory' : 'Optional'}</span>
                    </div>
                    <h3 className="mt-3 font-bold text-ink-900">{f.title}</h3>
                    <p className="mt-1 text-xs text-ink-500">{f.description}</p>
                    <div className="mt-4 space-y-1 text-xs text-ink-600">
                      <p><strong>Amount:</strong> {formatCurr(f.amount, f.currency)}</p>
                      <p><strong>Deadline:</strong> {formatDate(f.deadline)}</p>
                      {f.recurring && f.recurring !== 'None' && <p><strong>Schedule:</strong> {f.recurring}</p>}
                      {paid > 0 && <p className="text-accent-700"><strong>Paid so far:</strong> {formatCurr(paid, f.currency)}</p>}
                    </div>
                    {f.attachmentName && f.attachmentData && (
                      <a
                        href={f.attachmentData}
                        download={f.attachmentName}
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
                      >
                        <Paperclip size={12} /> {f.attachmentName}
                      </a>
                    )}
                  </div>
                  <div className="mt-5">
                    {balance === 0 ? (
                      <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-50 py-2 text-xs font-semibold text-accent-700">
                        <CheckCircle2 size={15} /> Paid in Full
                      </span>
                    ) : (
                      <button onClick={() => openPayModal(f)} className="btn-primary btn-sm w-full">
                        Open &amp; Pay {formatCurr(balance, f.currency)}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold">Payment History, Receipts &amp; Refunds</h2>
        {myPayments.some((p) => p.status === 'Refunded') && (
          <div className="mb-3 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-xs text-ink-900">
            See the refunds and adjustments below. Ask the Treasurer when to expect a refund.
          </div>
        )}
        <DataTable
          columns={[
            { key: 'ref', label: 'Reference', sortable: true, render: (p) => <span className="font-mono text-xs">{p.ref}</span> },
            { key: 'form', label: 'Payment Purpose', sortable: true },
            { key: 'amount', label: 'Amount', sortable: true, render: (p) => formatCurr(p.amount, p.currency) },
            { key: 'channel', label: 'Channel', render: (p) => p.channel || p.method },
            { key: 'date', label: 'Date', sortable: true, render: (p) => formatDate(p.date) },
            { key: 'status', label: 'Status', render: (p) => <Badge status={p.status} /> },
          ]}
          data={myPayments}
          actions={(p) => (
            <button onClick={() => printReceipt(p)} className="btn-ghost btn-sm text-brand-700">
              <Printer size={14} /> Receipt
            </button>
          )}
          emptyMessage="You have not made any payments yet."
        />
      </div>

      <Modal open={Boolean(activeForm)} onClose={() => setActiveForm(null)} title={activeForm ? activeForm.title : ''} size="md">
        {activeForm && step === 'select' && (
          <form onSubmit={proceedToReview} className="space-y-4">
            <div className="rounded-xl bg-ink-50 p-3.5 text-xs text-ink-600">
              <p>{activeForm.instructions || activeForm.description || 'Complete payment details below.'}</p>
              <p className="mt-1"><strong>Deadline:</strong> {formatDate(activeForm.deadline)} &middot; <strong>Currency:</strong> {activeForm.currency || 'GHS'}</p>
            </div>

            {(activeForm.partialAllowed || activeForm.installmentAllowed) && (
              <div>
                <label className="label">Payment Option</label>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => handleSelectMode('full')} className={`btn-sm rounded-lg border ${payOption === 'full' ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-200'}`}>
                    Full Balance
                  </button>
                  {activeForm.installmentAllowed && (
                    <button type="button" onClick={() => handleSelectMode('installment')} className={`btn-sm rounded-lg border ${payOption === 'installment' ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-200'}`}>
                      Installment (1/{activeForm.installmentsCount || 2})
                    </button>
                  )}
                  {activeForm.partialAllowed && (
                    <button type="button" onClick={() => handleSelectMode('partial')} className={`btn-sm rounded-lg border ${payOption === 'partial' ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-ink-200'}`}>
                      Partial Payment
                    </button>
                  )}
                </div>
              </div>
            )}

            <div>
              <label className="label">Amount ({activeForm.currency || 'GHS'})</label>
              <input
                type="number"
                min={1}
                value={payAmount}
                readOnly={payOption !== 'partial'}
                onChange={(e) => setPayAmount(e.target.value)}
                className="input"
                required
              />
            </div>

            <div>
              <label className="label">Payment Method</label>
              <select
                value={method}
                onChange={(e) => {
                  const val = e.target.value
                  setMethod(val)
                  setChannel(val === 'Mobile Money' ? 'Paystack MoMo' : val === 'Card' ? 'Paystack Card' : `${val} Desk`)
                }}
                className="input"
              >
                <option value="Mobile Money">Mobile Money (MTN / Telecel / AT)</option>
                <option value="Card">Debit / Credit Card (Paystack)</option>
                <option value="Bank Transfer">Manual Bank Transfer (Requires Verification)</option>
                <option value="Cash">Cash at Treasurer Desk (Requires Verification)</option>
              </select>
            </div>

            {(method === 'Mobile Money' || method === 'Card') && (
              <div>
                <label className="label">Online Payment Gateway</label>
                <select value={channel} onChange={(e) => setChannel(e.target.value)} className="input">
                  {method === 'Mobile Money' ? (
                    <option value="Paystack MoMo">Paystack Mobile Money (MTN / Telecel / AT)</option>
                  ) : (
                    <option value="Paystack Card">Paystack Card Checkout</option>
                  )}
                </select>
              </div>
            )}

            {method === 'Bank Transfer' && (
              <div>
                <label className="label">Bank Transfer Reference (Optional)</label>
                <input value={manualRef} onChange={(e) => setManualRef(e.target.value)} className="input" placeholder="Enter bank slip / transfer reference" />
              </div>
            )}

            <button type="submit" className="btn-primary w-full">
              Review Payment Details <ArrowRight size={15} />
            </button>
          </form>
        )}

        {activeForm && step === 'review' && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl bg-ink-50 p-4 text-xs text-ink-700">
              <p className="text-sm font-bold text-ink-900">Confirm Payment Details</p>
              <p><strong>Payment Form:</strong> {activeForm.title}</p>
              <p><strong>Member:</strong> {user?.name}</p>
              <p><strong>Amount:</strong> <span className="font-bold text-brand-700">{formatCurr(payAmount, activeForm.currency)}</span></p>
              <p><strong>Channel:</strong> {channel}</p>
              <p><strong>Payment request ID</strong> <span className="font-mono">{idempotencyKey}</span></p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setStep('select')} className="btn-secondary flex-1">Back</button>
              <CheckoutButton online={method !== 'Bank Transfer'} onClick={processTransaction} className="btn-primary flex-1">
                <ShieldCheck size={15} /> Pay Now
              </CheckoutButton>
            </div>
          </div>
        )}

        {activeForm && step === 'done' && confirmedReceipt && (
          <div className="space-y-4 text-center">
            <CheckCircle2 size={44} className="mx-auto text-accent-700" />
            <h3 className="text-lg font-bold">
              {confirmedReceipt.tx.status === 'Verified' ? 'Payment Verified & Confirmed!' : 'Pending Payment Recorded'}
            </h3>
            <p className="text-xs text-ink-600">
              Transaction Reference: <strong>{confirmedReceipt.tx.ref}</strong>
              {confirmedReceipt.receipt && <> &middot; Receipt: <strong>{confirmedReceipt.receipt.receiptNo}</strong></>}
            </p>
            {confirmedReceipt.tx.status === 'Pending' && (
              <p className="rounded-lg bg-accent-50 p-3 text-xs text-accent-800">
                Your payment will show as pending until the Treasurer confirms it.
              </p>
            )}
            <div className="flex justify-center gap-2">
              {confirmedReceipt.receipt && (
                <button onClick={() => printReceipt(confirmedReceipt.tx)} className="btn-secondary btn-sm">
                  <Printer size={14} /> Print Receipt
                </button>
              )}
              <button onClick={() => setActiveForm(null)} className="btn-primary btn-sm">Done</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
