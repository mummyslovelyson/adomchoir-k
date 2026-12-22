import CheckoutButton from '../../components/ui/CheckoutButton'
import { useState } from 'react'
import { Wallet, CheckCircle2, Printer, ShieldCheck } from 'lucide-react'
import { getDB, setDB } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatDate, formatMoney, openPrintableReport } from '../../lib/utils'
import { useNotificationStore } from '../../lib/authStore'
import { EmptyState, Modal } from '../../components/ui/Feedback'

const formatCurr = (amount, currency = 'GHS') =>
  currency === 'GHS' ? formatMoney(amount) : `${currency} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

export default function PayForm() {
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const [selected, setSelected] = useState(null)
  const [payerName, setPayerName] = useState('')
  const [payerEmail, setPayerEmail] = useState('')
  const [amount, setAmount] = useState(0)
  const [method, setMethod] = useState('Paystack MoMo')
  const [receipt, setReceipt] = useState(null)

  const publicForms = (dbState.paymentForms || []).filter(
    (f) => f.status === 'Published' && (f.visibility === 'Public' || f.eligible === 'Public & Members'),
  )

  const openForm = (f) => {
    setSelected(f)
    setAmount(f.amount)
    setReceipt(null)
  }

  const submitPublicPayment = async (e) => {
    e.preventDefault()
    if (!selected || !payerName.trim()) return
    const latestDB = getDB()
    const ref = `ACH-PUB-${Math.floor(100000 + Math.random() * 900000)}`
    const currency = selected.currency || 'GHS'
    const isManual = method === 'Bank Transfer'

    try {
      const result = await paymentsApi.initiatePayment({
        callbackUrl: window.location.origin + '/payment/return',
        idempotencyKey: `IDEM-PUB-${selected.id}-${Date.now()}`,
        member: payerName.trim(),
        memberEmail: payerEmail.trim(),
        formId: selected.id,
        form: selected.title,
        amount: Number(amount),
        currency,
        method: isManual ? 'Bank Transfer' : method.includes('Card') ? 'Card' : 'Mobile Money',
        channel: method,
        ref,
      })

      if (result?.authorizationUrl) {
        window.location.assign(result.authorizationUrl)
        return
      }

      const saved = result?.transaction
      const tx = saved && { ...saved, ref: saved.ref || saved.reference, member: saved.member || saved.payer_name,
        form: saved.form || saved.form_title, method: saved.method || saved.payment_method, idempotencyKey: saved.idempotency_key }
      const rct = result?.receipt || null
      if (!tx) {
        pushToast('We could not confirm the payment. Please check your payment history.', 'error')
        return
      }

      latestDB.payments = [tx, ...(latestDB.payments || [])]
      if (tx.status === 'Verified') {
        const fIdx = (latestDB.paymentForms || []).findIndex((x) => x.id === selected.id)
        if (fIdx >= 0) latestDB.paymentForms[fIdx].collected = Number(latestDB.paymentForms[fIdx].collected || 0) + Number(tx.amount || amount)
        if (rct) latestDB.receipts = [rct, ...(latestDB.receipts || [])]
        if (result?.webhook) latestDB.paymentWebhooks = [result.webhook, ...(latestDB.paymentWebhooks || [])]
      }
      setReceipt({ tx, rct })
      setDB(latestDB)
      setDbState(latestDB)
      pushToast(`Payment ${tx.ref} submitted (${tx.status}).`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'We could not confirm your payment. If you were charged, contact us with your reference.'), 'error')
    }
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">Payments</p>
          <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Choir contributions</h1>
          <p className="mt-3 max-w-2xl text-ink-500">
            Choose the programme you’d like to support.
          </p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app">
          {publicForms.length === 0 ? (
            <EmptyState icon={Wallet} title="No collections are open" message="If you were expecting a payment link, please contact the Treasurer." />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {publicForms.map((f) => (
                <div key={f.id} className="card flex flex-col justify-between p-6">
                  <div>
                    <span className="badge bg-brand-50 text-brand-700">{f.category}</span>
                    <h3 className="mt-3 text-lg font-bold text-ink-900">{f.title}</h3>
                    <p className="mt-1.5 text-sm text-ink-500">{f.description}</p>
                    <p className="mt-3 text-sm font-semibold text-brand-700">{formatCurr(f.amount, f.currency)}</p>
                    <p className="text-xs text-ink-400">Deadline: {formatDate(f.deadline)}</p>
                  </div>
                  <button onClick={() => openForm(f)} className="btn-primary mt-5 w-full">Pay Now</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? selected.title : ''} size="sm">
        {selected && !receipt && (
          <form onSubmit={submitPublicPayment} className="space-y-4">
            <div>
              <label className="label">Full Name</label>
              <input value={payerName} onChange={(e) => setPayerName(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">Email (for receipt)</label>
              <input type="email" value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">Amount ({selected.currency || 'GHS'})</label>
              <input type="number" min={1} value={amount} readOnly={!selected.partialAllowed} onChange={(e) => setAmount(e.target.value)} className="input" required />
            </div>
            <div>
              <label className="label">Payment Method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="input">
                <option value="Paystack MoMo">Paystack Mobile Money</option>
                <option value="Paystack Card">Paystack Card</option>
                <option value="Bank Transfer">Manual Bank Transfer</option>
              </select>
            </div>
            <CheckoutButton online={method !== 'Bank Transfer'} onClick={submitPublicPayment} className="btn-primary w-full"><ShieldCheck size={15} /> Confirm &amp; Pay</CheckoutButton>
          </form>
        )}

        {receipt && (
          <div className="space-y-4 text-center">
            <CheckCircle2 size={44} className="mx-auto text-accent-700" />
            <h3 className="text-lg font-bold">{receipt.tx.status === 'Verified' ? 'Payment Verified!' : 'Pending Bank Transfer'}</h3>
            <p className="text-xs text-ink-600">Ref: <strong>{receipt.tx.ref}</strong>{receipt.rct ? ` · Receipt: ${receipt.rct.receiptNo}` : ''}</p>
            <div className="flex justify-center gap-2">
              {receipt.rct && (
                <button
                  onClick={() => openPrintableReport(`Receipt ${receipt.rct.receiptNo}`, `<p><strong>Payer:</strong> ${receipt.tx.member}</p><p><strong>Form:</strong> ${receipt.tx.form}</p><p><strong>Amount:</strong> ${formatCurr(receipt.tx.amount, receipt.tx.currency)}</p><p><strong>Ref:</strong> ${receipt.tx.ref}</p>`)}
                  className="btn-secondary btn-sm"
                >
                  <Printer size={14} /> Print Receipt
                </button>
              )}
              <button onClick={() => setSelected(null)} className="btn-primary btn-sm">Done</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
