import CheckoutButton from '../../components/ui/CheckoutButton'
import { useState } from 'react'
import { motion } from 'framer-motion'
import { HeartHandshake, CheckCircle2, Printer, ShieldCheck } from 'lucide-react'
import { publicApi, getApiError } from '../../lib/api'
import { formatMoney, openPrintableReport } from '../../lib/utils'
import { donateImage } from '../../lib/images'
import { useNotificationStore } from '../../lib/authStore'

const campaigns = [
  { id: 'General Support', title: 'General Choir Support', desc: 'Helps cover sheet music and weekly rehearsal costs.' },
  { id: 'Equipment & Uniforms', title: 'Equipment & Uniforms', desc: 'Helps us buy robes, uniforms and instruments.' },
  { id: 'Programmes & Outreach', title: 'Programmes & Outreach', desc: 'Helps us sing at concerts, churches and community gatherings.' },
]

const presets = [50, 100, 250, 500, 1000]

export default function Donate() {
  const pushToast = useNotificationStore((s) => s.push)
  const [campaign, setCampaign] = useState('General Support')
  const [amount, setAmount] = useState(100)
  const [donor, setDonor] = useState('')
  const [email, setEmail] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [method, setMethod] = useState('Paystack Mobile Money')
  const [message, setMessage] = useState('')
  const [receipt, setReceipt] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    if (!amount || Number(amount) <= 0) {
      pushToast('Please enter a valid donation amount.', 'error')
      return
    }
    if (!anonymous && !donor.trim()) {
      pushToast('Please enter your name or choose Anonymous Donation.', 'error')
      return
    }
    try {
      const saved = await publicApi.submitDonation({
        campaign,
        donor: anonymous ? 'Anonymous' : donor.trim(),
        email: email.trim() || undefined,
        anonymous,
        amount: Number(amount),
        method,
        message,
      })
      if (saved?.authorizationUrl) {
        window.location.assign(saved.authorizationUrl)
        return
      }
      if (method !== 'Bank Transfer') throw new Error('Checkout unavailable')
      const entry = {
        id: saved?.id,
        ref: saved?.reference || saved?.ref,
        donor: saved?.donor_name || (anonymous ? 'Anonymous' : donor.trim()),
        email: email.trim(),
        amount: Number(amount),
        date: saved?.donated_date || new Date().toISOString().slice(0, 10),
        method,
        campaign,
        anonymous,
        message,
      }
      setReceipt(entry)
      pushToast('Thank you for your generous support!', 'success')
    } catch (err) {
      pushToast(getApiError(err, 'We could not confirm your gift. If you paid, please contact us with your reference.'), 'error')
    }
  }

  const printReceipt = () => {
    if (!receipt) return
    openPrintableReport(
      `Bank transfer request ${receipt.ref}`,
      `<p><strong>Donor:</strong> ${receipt.donor}</p>
       <p><strong>Campaign:</strong> ${receipt.campaign}</p>
       <p><strong>Amount:</strong> ${formatMoney(receipt.amount)}</p>
       <p><strong>Channel:</strong> ${receipt.method}</p>
       <p><strong>Date:</strong> ${receipt.date}</p>
       <p style="margin-top:16px;">Please keep this reference. This request is not proof of payment.</p>`,
    )
  }

  return (
    <div>
      <section className="relative overflow-hidden bg-ink-950 py-16 text-white">
        <img src={donateImage} alt="Support Adom Choir" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="container-app relative">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-300">
            Support the Ministry
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold text-white sm:text-5xl">
            Support Adom Choir Kumasi
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-200">
            Choose how you’d like us to use your gift.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="card p-6 sm:p-8">
              {receipt ? (
                <div className="py-6 text-center">
                  <CheckCircle2 size={48} className="mx-auto text-accent-700" />
                  <h2 className="mt-4 text-2xl font-bold">Bank transfer awaiting confirmation</h2>
                  <p className="mt-2 text-sm text-ink-600">
                    Transfer reference: <strong>{receipt.ref}</strong> &middot; Amount: <strong className="text-brand-700">{formatMoney(receipt.amount)}</strong>
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button onClick={printReceipt} className="btn-secondary"><Printer size={15} /> Print details</button>
                    <button onClick={() => setReceipt(null)} className="btn-primary">Give Again</button>
                  </div>
                </div>
              ) : (
                <form onSubmit={submit} className="space-y-5">
                  <h2 className="text-xl font-bold">Make a Donation</h2>
                  <div>
                    <label className="label">Choose Fund / Campaign</label>
                    <select value={campaign} onChange={(e) => setCampaign(e.target.value)} className="input">
                      {campaigns.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="label">Donation Amount (GH&#8373;)</label>
                    <div className="mb-3 flex flex-wrap gap-2">
                      {presets.map((val) => (
                        <button
                          type="button"
                          key={val}
                          onClick={() => setAmount(val)}
                          className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                            Number(amount) === val ? 'bg-brand-600 text-white' : 'bg-ink-100 text-ink-700 hover:bg-ink-200'
                          }`}
                        >
                          {formatMoney(val)}
                        </button>
                      ))}
                    </div>
                    <input type="number" min={5} value={amount} onChange={(e) => setAmount(e.target.value)} className="input" placeholder="Enter custom amount" />
                  </div>

                  <label className="flex items-center gap-2 text-sm text-ink-700">
                    <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="rounded border-ink-300 text-brand-600 focus:ring-brand-500" />
                    Donate anonymously
                  </label>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {!anonymous && (
                      <div>
                        <label className="label">Full Name / Family / Organization</label>
                        <input value={donor} onChange={(e) => setDonor(e.target.value)} className="input" placeholder="Full name or organization" />
                      </div>
                    )}
                      <div>
                        <label className="label">Email for Paystack and your receipt</label>
                        <input type="email" required={method !== 'Bank Transfer'} value={email} onChange={(e) => setEmail(e.target.value)} className="input" placeholder="you@example.com" />
                      </div>
                    </div>

                  <div>
                    <label className="label">Payment Method</label>
                    <select value={method} onChange={(e) => setMethod(e.target.value)} className="input">
                      <option value="Paystack Mobile Money">Paystack Mobile Money</option>
                      <option value="Paystack Card">Paystack Visa / Mastercard</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div>
                    <label className="label">Note or Dedication (Optional)</label>
                    <textarea rows={2} value={message} onChange={(e) => setMessage(e.target.value)} className="input" placeholder="Words of encouragement..." />
                  </div>

                  <CheckoutButton online={method !== 'Bank Transfer'} onClick={submit} className="btn-primary w-full">
                    <ShieldCheck size={16} /> Donate {formatMoney(amount)}
                  </CheckoutButton>
                </form>
              )}
            </div>
          </div>

          <div className="space-y-4">
            {campaigns.map((c) => (
              <div key={c.id} className="card p-5">
                <HeartHandshake size={20} className="mb-2 text-brand-600" />
                <h3 className="font-semibold text-ink-900">{c.title}</h3>
                <p className="mt-1 text-sm text-ink-500">{c.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
