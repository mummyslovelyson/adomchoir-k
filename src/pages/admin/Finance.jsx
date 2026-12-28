import { useState } from 'react'
import { Wallet, Plus, CheckCircle2, RotateCcw, Printer, Download, Bell, ShieldCheck } from 'lucide-react'
import { getDB, setDB, uid, logAudit, pushSystemNotification, useDatabaseStore } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatDate, formatMoney, exportToCSV, openPrintableReport } from '../../lib/utils'
import { useAuthStore, useNotificationStore, hasPermission } from '../../lib/authStore'
import { PageHeader, StatCard, DataTable, SearchInput, Tabs } from '../../components/ui/Table'
import { Modal } from '../../components/ui/Feedback'
import Badge from '../../components/ui/Badge'

const formatCurr = (amount, currency = 'GHS') =>
  currency === 'GHS' ? formatMoney(amount) : `${currency} ${Number(amount || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}`

export default function AdminFinance() {
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const dbState = useDatabaseStore(s => s.db)
  const [tab, setTab] = useState('ledger')
  const [search, setSearch] = useState('')
  const [manualOpen, setManualOpen] = useState(false)
  const [manual, setManual] = useState({ member: dbState.members?.[0]?.name || '', form: dbState.paymentForms?.[0]?.title || '', amount: 50, currency: 'GHS', method: 'Cash', ref: '' })

  const canEdit = hasPermission(user?.role, 'finance', 'edit') || hasPermission(user?.role, 'finance', 'create')

  const payments = dbState.payments || []
  const webhooks = dbState.paymentWebhooks || []
  const receipts = dbState.receipts || []
  const verified = payments.filter((p) => p.status === 'Verified')
  const pending = payments.filter((p) => p.status === 'Pending')

  const pageSize = 20
  const pagePayments = payments.slice(0, pageSize)
  const duesIncome = verified.reduce((s, p) => s + Number(p.amount || 0), 0)
  const donationsIncome = (dbState.donations || []).reduce((s, d) => s + Number(d.amount || 0), 0)
  const ticketIncome = (dbState.ticketOrders || []).filter((t) => t.status !== 'Refunded').reduce((s, t) => s + Number(t.total || 0), 0)
  const merchIncome = (dbState.orders || []).filter((o) => !['Cancelled', 'Refunded'].includes(o.status) && o.paymentStatus !== 'Refunded').reduce((s, o) => s + Number(o.total || 0), 0)
  const bookingIncome = (dbState.bookings || []).filter((b) => b.paymentStatus === 'Paid').reduce((s, b) => s + Number(b.quotationAmount || 0), 0)
  const totalIncome = duesIncome + donationsIncome + ticketIncome + merchIncome + bookingIncome
  const totalExpenses = (dbState.expenses || []).filter((e) => e.status === 'Approved').reduce((s, e) => s + Number(e.amount || 0), 0)
  const netBalance = totalIncome - totalExpenses

  const filtered = pagePayments.filter(
    (p) => !search || p.member.toLowerCase().includes(search.toLowerCase()) || p.ref.toLowerCase().includes(search.toLowerCase()) || p.form.toLowerCase().includes(search.toLowerCase()),
  )

  const recordManual = (e) => {
    e.preventDefault()
    const latestDB = getDB()
    const ref = manual.ref.trim() || `ACH-MAN-${uid().slice(0, 10)}`
    if ((latestDB.payments || []).some((p) => p.ref === ref)) {
      pushToast('This payment reference is already in use.', 'error')
      return
    }
    const formObj = (latestDB.paymentForms || []).find((f) => f.title === manual.form)
    const entry = {
      id: uid('pay'),
      idempotencyKey: `IDEM-MAN-${Date.now()}`,
      member: manual.member,
      form: manual.form,
      formId: formObj?.id || '',
      amount: Number(manual.amount),
      currency: manual.currency || formObj?.currency || 'GHS',
      date: new Date().toISOString().slice(0, 10),
      method: manual.method,
      channel: `${manual.method} (Treasurer Desk)`,
      ref,
      status: 'Verified',
      webhookVerified: false,
      verifiedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
    }
    latestDB.payments = [entry, ...(latestDB.payments || [])]
    if (formObj) {
      formObj.collected = Number(formObj.collected || 0) + entry.amount
    }
    const rct = {
      id: uid('rct'),
      receiptNo: `RCT-${uid().slice(0, 10)}`,
      paymentId: entry.id,
      ref: entry.ref,
      member: entry.member,
      form: entry.form,
      amount: entry.amount,
      currency: entry.currency,
      method: entry.channel,
      date: entry.date,
    }
    latestDB.receipts = [rct, ...(latestDB.receipts || [])]
    setDB(latestDB)
    logAudit(user, 'MANUAL_PAYMENT_RECORDED', `${ref} (${manual.member})`, `${formatCurr(entry.amount, entry.currency)} via ${manual.method}`, 'Finance')
    setManualOpen(false)
    pushToast(`Recorded manual payment ${ref} & issued receipt ${rct.receiptNo}.`, 'success')
  }

  const verifyPayment = (p) => {
    const latestDB = getDB()
    const targetForm = (latestDB.paymentForms || []).find((f) => f.id === p.formId || f.title === p.form)
    if (targetForm && p.currency && targetForm.currency && p.currency !== targetForm.currency) {
      pushToast(`Currency mismatch (${p.currency} vs ${targetForm.currency}). Cannot verify.`, 'error')
      return
    }
    latestDB.payments = (latestDB.payments || []).map((item) =>
      item.id === p.id ? { ...item, status: 'Verified', verifiedAt: new Date().toISOString().replace('T', ' ').slice(0, 16) } : item,
    )
    if (targetForm) {
      targetForm.collected = Number(targetForm.collected || 0) + Number(p.amount || 0)
    }
    const rct = {
      id: uid('rct'),
      receiptNo: `RCT-${uid().slice(0, 10)}`,
      paymentId: p.id,
      ref: p.ref,
      member: p.member,
      form: p.form,
      amount: p.amount,
      currency: p.currency || 'GHS',
      method: p.channel || p.method,
      date: p.date,
    }
    latestDB.receipts = [rct, ...(latestDB.receipts || [])]
    setDB(latestDB)
    pushSystemNotification(`Payment Verified: ${p.form}`, `Receipt ${rct.receiptNo} issued for ${formatCurr(p.amount, p.currency)}.`, 'payment', 'All Members')
    logAudit(user, 'PAYMENT_VERIFIED', p.ref, `Confirmed ${formatCurr(p.amount, p.currency)} from ${p.member}`, 'Finance')
    pushToast(`Payment ${p.ref} verified and receipt ${rct.receiptNo} issued.`, 'success')
  }

  const reversePayment = async (p) => {
    try {
      // Send the refund back to the member through Paystack before reversing it.
      const result = await paymentsApi.refundPayment(p.ref, `Refund for ${p.member} - ${p.form}`)
      const latestDB = getDB()
      const revRef = `REV-${p.ref}`
      latestDB.payments = [
        {
          id: uid('pay'),
          idempotencyKey: `IDEM-REV-${p.id}`,
          member: p.member,
          form: `Reversal: ${p.form}`,
          amount: -Math.abs(Number(p.amount || 0)),
          currency: p.currency || 'GHS',
          date: new Date().toISOString().slice(0, 10),
          method: 'Adjustment',
          channel: 'Paystack Refund',
          ref: revRef,
          status: 'Refunded',
        },
        ...latestDB.payments.map((item) => (item.id === p.id ? { ...item, status: 'Refunded' } : item)),
      ]
      const targetForm = (latestDB.paymentForms || []).find((f) => f.id === p.formId || f.title === p.form)
      if (targetForm) {
        targetForm.collected = Math.max(0, Number(targetForm.collected || 0) - Number(p.amount || 0))
      }
      setDB(latestDB)
      logAudit(user, 'PAYMENT_REFUNDED', p.ref, `Refund sent via Paystack (${result?.refundStatus || 'pending'})`, 'Finance')
      pushToast(`Refund sent via Paystack (${result?.refundStatus || 'pending'}). Reference ${revRef}.`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'Could not send this refund through Paystack.'), 'error')
    }
  }

  const printStatement = () => {
    openPrintableReport(
      'Income and balance',
      `<table>
        <tr><th>Revenue Stream</th><th>Amount</th></tr>
        <tr><td>Member Dues &amp; Payment Forms</td><td>${formatMoney(duesIncome)}</td></tr>
        <tr><td>Event Ticket Sales</td><td>${formatMoney(ticketIncome)}</td></tr>
        <tr><td>Merchandise Sales</td><td>${formatMoney(merchIncome)}</td></tr>
        <tr><td>Choir Bookings</td><td>${formatMoney(bookingIncome)}</td></tr>
        <tr><td>Donations &amp; Support</td><td>${formatMoney(donationsIncome)}</td></tr>
        <tr><td><strong>Total Income</strong></td><td><strong>${formatMoney(totalIncome)}</strong></td></tr>
        <tr><td><strong>Approved Expenses</strong></td><td><strong>-${formatMoney(totalExpenses)}</strong></td></tr>
        <tr><td><strong>Net Choir Balance</strong></td><td><strong>${formatMoney(netBalance)}</strong></td></tr>
      </table>`,
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts and payments"
        subtitle="Match payments to receipts and check the choir’s account balances."
        actions={
          <>
            <button onClick={() => exportToCSV('adom-payments.csv', filtered)} className="btn-secondary btn-sm"><Download size={15} /> CSV</button>
            <button onClick={printStatement} className="btn-secondary btn-sm"><Printer size={15} /> Statement</button>
            {canEdit && (
              <button onClick={() => setManualOpen(true)} className="btn-primary btn-sm"><Plus size={15} /> Record a payment</button>
            )}
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Wallet} label="Total Income" value={formatMoney(totalIncome)} sub={`Dues/Forms: ${formatMoney(duesIncome)}`} tone="green" />
        <StatCard icon={Wallet} label="Approved Expenses" value={formatMoney(totalExpenses)} tone="red" />
        <StatCard icon={Wallet} label="Net Balance" value={formatMoney(netBalance)} tone="brand" />
        <StatCard icon={ShieldCheck} label="Payments to check" value={pending.length} sub={`${webhooks.length} payment notifications`} tone="amber" />
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: 'ledger', label: `Payments (${payments.length})` },
          { id: 'pending', label: `To check (${pending.length})` },
          { id: 'receipts', label: `Receipts (${receipts.length})` },
          { id: 'webhooks', label: `Payment notifications (${webhooks.length})` },
          { id: 'outstanding', label: 'Outstanding Dues' },
          { id: 'accounts', label: `Accounts (${(dbState.financialAccounts || []).length})` },
        ]}
      />

      {tab === 'ledger' && (
        <>
          <div className="w-full">
            <SearchInput value={search} onChange={setSearch} placeholder="Search by reference, name or payment form…" />
          </div>

          <DataTable
            columns={[
              { key: 'ref', label: 'Reference', sortable: true, render: (p) => <span className="font-mono text-xs font-semibold">{p.ref}</span> },
              { key: 'member', label: 'Payer', sortable: true },
              { key: 'form', label: 'Payment Form', sortable: true },
              { key: 'amount', label: 'Amount', sortable: true, render: (p) => <span className={p.amount < 0 ? 'font-semibold text-brand-600' : 'font-semibold'}>{formatCurr(p.amount, p.currency)}</span> },
              { key: 'channel', label: 'Channel', render: (p) => p.channel || p.method },
              { key: 'date', label: 'Date', sortable: true, render: (p) => formatDate(p.date) },
              { key: 'status', label: 'Status', render: (p) => <Badge status={p.status} /> },
            ]}
            data={filtered}
            actions={(p) =>
              canEdit ? (
                <div className="inline-flex gap-1">
                  {p.status === 'Pending' && (
                    <button onClick={() => verifyPayment(p)} className="btn-ghost btn-sm text-accent-700" title="Verify"><CheckCircle2 size={14} /> Verify</button>
                  )}
                  {p.status === 'Verified' && p.amount > 0 && (
                    <button onClick={() => reversePayment(p)} className="btn-ghost btn-sm text-ink-500" title="Record a reversal"><RotateCcw size={14} /></button>
                  )}
                </div>
              ) : null
            }
          />
        </>
      )}

      {tab === 'pending' && (
        <DataTable
          columns={[
            { key: 'ref', label: 'Reference', render: (p) => <span className="font-mono text-xs font-semibold">{p.ref}</span> },
            { key: 'member', label: 'Member' },
            { key: 'form', label: 'Form' },
            { key: 'amount', label: 'Amount', render: (p) => formatCurr(p.amount, p.currency) },
            { key: 'channel', label: 'Method', render: (p) => p.channel || p.method },
            { key: 'date', label: 'Submitted', render: (p) => formatDate(p.date) },
          ]}
          data={pending}
          actions={(p) =>
            canEdit ? (
              <button onClick={() => verifyPayment(p)} className="btn-primary btn-sm">
                <CheckCircle2 size={14} /> Confirm payment and issue receipt
              </button>
            ) : null
          }
          emptyMessage="All payments have been checked."
        />
      )}

      {tab === 'receipts' && (
        <DataTable
          columns={[
            { key: 'receiptNo', label: 'Receipt No.', render: (r) => <span className="font-mono text-xs font-bold text-brand-700">{r.receiptNo}</span> },
            { key: 'ref', label: 'Payment Ref', render: (r) => <span className="font-mono text-xs">{r.ref}</span> },
            { key: 'member', label: 'Payer' },
            { key: 'form', label: 'Payment For' },
            { key: 'amount', label: 'Amount', render: (r) => formatCurr(r.amount, r.currency) },
            { key: 'date', label: 'Date', render: (r) => formatDate(r.date) },
          ]}
          data={receipts}
          actions={(r) => (
            <button
              onClick={() => openPrintableReport(`Official Receipt ${r.receiptNo}`, `<p><strong>Receipt:</strong> ${r.receiptNo}</p><p><strong>Ref:</strong> ${r.ref}</p><p><strong>Payer:</strong> ${r.member}</p><p><strong>For:</strong> ${r.form}</p><p><strong>Amount:</strong> ${formatCurr(r.amount, r.currency)}</p><p><strong>Channel:</strong> ${r.method}</p><p><strong>Date:</strong> ${formatDate(r.date)}</p>`)}
              className="btn-ghost btn-sm text-brand-700"
            >
              <Printer size={14} /> Print
            </button>
          )}
          emptyMessage="No receipts issued yet."
        />
      )}

      {tab === 'webhooks' && (
        <DataTable
          columns={[
            { key: 'timestamp', label: 'Timestamp', render: (w) => <span className="font-mono text-xs">{w.timestamp}</span> },
            { key: 'provider', label: 'Provider' },
            { key: 'event', label: 'Event', render: (w) => <Badge variant="info">{w.event}</Badge> },
            { key: 'ref', label: 'Reference', render: (w) => <span className="font-mono text-xs">{w.ref}</span> },
            { key: 'amount', label: 'Amount', render: (w) => formatCurr(w.amount, w.currency) },
            { key: 'signatureValid', label: 'Signature check', render: (w) => <Badge status={w.signatureValid ? 'Verified' : 'Failed'}>{w.signatureValid ? 'Valid' : 'Invalid'}</Badge> },
          ]}
          data={webhooks}
          emptyMessage="No payment notifications received yet."
        />
      )}

      {tab === 'outstanding' && (
        <div className="space-y-4">
          {(dbState.paymentForms || []).filter((f) => f.status === 'Published').map((form) => {
            const activeMembers = (dbState.members || []).filter((m) => m.status === 'Active')
            const paidNames = new Set(
              payments.filter((p) => p.status === 'Verified' && p.form === form.title).map((p) => p.member),
            )
            const owing = activeMembers.filter((m) => !paidNames.has(m.name))
            return (
              <div key={form.id} className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-ink-900">{form.title}</h3>
                    <p className="text-xs text-ink-500">
                      Amount: {formatCurr(form.amount, form.currency)} &middot; Due: {formatDate(form.deadline)} &middot; {owing.length} {owing.length === 1 ? 'member has' : 'members have'} yet to pay
                    </p>
                  </div>
                  {owing.length > 0 && (
                    <button
                      onClick={() => {
                        pushSystemNotification(`Payment Reminder: ${form.title}`, `${formatCurr(form.amount, form.currency)} due by ${formatDate(form.deadline)}.`, 'payment', 'All Members')
                        pushToast(`Reminder sent for ${form.title}.`, 'success')
                      }}
                      className="btn-secondary btn-sm"
                    >
                      <Bell size={14} /> Send Dues Reminder
                    </button>
                  )}
                </div>
                {owing.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {owing.map((m) => (
                      <span key={m.id} className="badge bg-accent-100 text-accent-800">{m.name} ({m.voice})</span>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {tab === 'accounts' && (
        <div className="space-y-3">
          {(dbState.financialAccounts || []).map((acc) => (
            <div key={acc.id} className="card grid items-center gap-3 p-5 md:grid-cols-[1fr_1fr_auto]">
              <div className="flex items-center justify-between">
                <span className="badge bg-brand-50 text-brand-700">{acc.type}</span>
                <span className="text-xs text-ink-400">Reconciled: {acc.lastReconciled ? formatDate(acc.lastReconciled) : 'Never'}</span>
              </div>
              <h3 className="font-bold text-ink-900 md:order-first">{acc.name}</h3>
              <p className="mt-1 text-2xl font-bold text-brand-700">{formatMoney(acc.balance)}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Record a payment" size="sm">
        <form onSubmit={recordManual} className="space-y-4">
          <div>
            <label className="label">Who paid?</label>
            <input value={manual.member} onChange={(e) => setManual({ ...manual, member: e.target.value })} className="input" placeholder="Member name" required />
          </div>
          <div>
            <label className="label">Payment Form</label>
            <select value={manual.form} onChange={(e) => setManual({ ...manual, form: e.target.value })} className="input">
              {(dbState.paymentForms || []).length === 0 ? (
                <option value="Direct Contribution">Direct Contribution</option>
              ) : (
                (dbState.paymentForms || []).map((f) => <option key={f.id} value={f.title}>{f.title}</option>)
              )}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="label">Amount</label>
              <input type="number" min={1} value={manual.amount} onChange={(e) => setManual({ ...manual, amount: e.target.value })} className="input" required />
            </div>
            <div>
              <label className="label">Currency</label>
              <select value={manual.currency} onChange={(e) => setManual({ ...manual, currency: e.target.value })} className="input">
                <option value="GHS">GHS</option>
                <option value="USD">USD</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label">Method</label>
            <select value={manual.method} onChange={(e) => setManual({ ...manual, method: e.target.value })} className="input">
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Mobile Money">Manual Mobile Money</option>
            </select>
          </div>
          <div>
            <label className="label">Bank reference or receipt number (optional)</label>
            <input value={manual.ref} onChange={(e) => setManual({ ...manual, ref: e.target.value })} className="input" placeholder="Leave blank to generate a reference" />
          </div>
          <button type="submit" className="btn-primary w-full">Record payment and issue receipt</button>
        </form>
      </Modal>
    </div>
  )
}
