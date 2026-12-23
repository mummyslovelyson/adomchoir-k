import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '../../lib/zodResolver'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { CalendarDays, CheckCircle2, Music, Search, Send } from 'lucide-react'
import { getDB, setDB } from '../../lib/db'
import { publicApi, getApiError } from '../../lib/api'
import { formatDate, formatMoney } from '../../lib/utils'
import { useNotificationStore } from '../../lib/authStore'
import Badge from '../../components/ui/Badge'

const bookingSchema = z.object({
  requester: z.string().min(2, 'Your full name is required'),
  org: z.string().min(2, 'Church or organisation name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().min(9, 'Valid phone number required'),
  type: z.string().min(1, 'Select event type'),
  date: z.string().min(1, 'Select preferred date'),
  time: z.string().min(1, 'Select preferred time'),
  venue: z.string().min(3, 'Venue and location required'),
  audience: z.coerce.number().min(10, 'Expected audience must be at least 10'),
  engagementNature: z.string().min(5, 'Describe the musical engagement'),
  specialRequests: z.string().optional(),
})

const bookingTypes = [
  'Weddings', 'Funerals', 'Church Programmes', 'Corporate Programmes',
  'Concerts', 'Festivals', 'Anniversaries', 'Special Celebrations',
]

export default function Bookings() {
  const pushToast = useNotificationStore((s) => s.push)
  const [submittedRef, setSubmittedRef] = useState(null)
  const [lookupRef, setLookupRef] = useState('')
  const [lookupResult, setLookupResult] = useState(null)

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(bookingSchema),
    defaultValues: { type: 'Church Programmes', audience: 200, time: '10:00' },
  })

  const onSubmit = async (data) => {
    try {
      const saved = await publicApi.submitBooking({
        organizationName: data.org,
        contactPerson: data.requester,
        contactEmail: data.email,
        contactPhone: data.phone,
        eventType: data.type,
        eventDate: data.date,
        eventTime: data.time,
        venue: data.venue,
        estimatedAudience: data.audience,
        notes: data.notes,
      })
      const ref = saved?.booking_ref || saved?.ref
      const booking = {
        id: saved?.id,
        ref,
        ...data,
        status: saved?.status || 'Pending',
        quotationAmount: 0,
        paymentStatus: 'Unpaid',
        createdAt: new Date().toISOString().slice(0, 10),
      }
      const db = getDB()
      db.bookings = [booking, ...(db.bookings || [])]
      setDB(db)
      setSubmittedRef(booking)
      pushToast(`Booking request ${ref} submitted!`, 'success')
      reset()
    } catch (err) {
      pushToast(getApiError(err, 'We could not send your request. Please try again.'), 'error')
    }
  }

  const checkStatus = (e) => {
    e.preventDefault()
    const db = getDB()
    const found = (db.bookings || []).find((b) => b.ref?.toLowerCase() === lookupRef.trim().toLowerCase())
    setLookupResult(found || 'not-found')
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">
            Engagements
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">
            Book Adom Choir
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
            Would you like us to sing at your church service, wedding, anniversary, memorial or company event? Tell us when and where.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="card p-6 sm:p-8">
              {submittedRef ? (
                <div className="py-8 text-center">
                  <CheckCircle2 size={48} className="mx-auto text-accent-700" />
                  <h2 className="mt-4 text-2xl font-bold">We’ve received your request</h2>
                  <p className="mt-2 text-sm text-ink-600">
                    Your booking reference is <strong className="text-brand-700">{submittedRef.ref}</strong>.
                    Our General Secretary will check the choir’s calendar and get back to you about availability and cost.
                  </p>
                  <button onClick={() => setSubmittedRef(null)} className="btn-primary mt-6">
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
                  <h2 className="text-xl font-bold">Engagement Request Form</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Requester&apos;s Full Name</label>
                      <input {...register('requester')} className="input" placeholder="Full name" />
                      {errors.requester && <p className="mt-1 text-xs text-brand-600">{errors.requester.message}</p>}
                    </div>
                    <div>
                      <label className="label">Church / Organization / Family</label>
                      <input {...register('org')} className="input" placeholder="Church or organisation name" />
                      {errors.org && <p className="mt-1 text-xs text-brand-600">{errors.org.message}</p>}
                    </div>
                    <div>
                      <label className="label">Email Address</label>
                      <input type="email" {...register('email')} className="input" placeholder="name@example.com" />
                      {errors.email && <p className="mt-1 text-xs text-brand-600">{errors.email.message}</p>}
                    </div>
                    <div>
                      <label className="label">Phone Number</label>
                      <input {...register('phone')} className="input" placeholder="+233 24 000 0000" />
                      {errors.phone && <p className="mt-1 text-xs text-brand-600">{errors.phone.message}</p>}
                    </div>
                    <div>
                      <label className="label">Event Type</label>
                      <select {...register('type')} className="input">
                        {bookingTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="label">Expected Audience Size</label>
                      <input type="number" {...register('audience')} className="input" />
                      {errors.audience && <p className="mt-1 text-xs text-brand-600">{errors.audience.message}</p>}
                    </div>
                    <div>
                      <label className="label">Event Date</label>
                      <input type="date" {...register('date')} className="input" />
                      {errors.date && <p className="mt-1 text-xs text-brand-600">{errors.date.message}</p>}
                    </div>
                    <div>
                      <label className="label">Start Time</label>
                      <input type="time" {...register('time')} className="input" />
                      {errors.time && <p className="mt-1 text-xs text-brand-600">{errors.time.message}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="label">Venue &amp; Full Location</label>
                    <input {...register('venue')} className="input" placeholder="Venue name, street, city" />
                    {errors.venue && <p className="mt-1 text-xs text-brand-600">{errors.venue.message}</p>}
                  </div>
                  <div>
                    <label className="label">What would you like us to sing?</label>
                    <textarea {...register('engagementNature')} rows={3} className="input" placeholder="For example, a processional hymn and two anthems during the service" />
                    {errors.engagementNature && <p className="mt-1 text-xs text-brand-600">{errors.engagementNature.message}</p>}
                  </div>
                  <div>
                    <label className="label">Special Requests (Optional)</label>
                    <textarea {...register('specialRequests')} rows={2} className="input" placeholder="Tell us about the dress code, sound system or any special requests." />
                  </div>
                  <button type="submit" className="btn-primary">
                    <Send size={15} /> Submit Booking Request
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="space-y-6">
            <div className="card p-6">
              <div className="flex items-center gap-2">
                <Search size={18} className="text-brand-600" />
                <h3 className="text-lg font-bold">Track Booking Status</h3>
              </div>
              <p className="mt-1 text-xs text-ink-500">Enter your booking reference (e.g. BKG-2026-001).</p>
              <form onSubmit={checkStatus} className="mt-3 flex gap-2">
                <input value={lookupRef} onChange={(e) => setLookupRef(e.target.value)} className="input flex-1" placeholder="BKG-2026-001" />
                <button type="submit" className="btn-secondary btn-sm">Check</button>
              </form>
              {lookupResult === 'not-found' && (
                <p className="mt-3 text-xs text-brand-600">No booking found with that reference.</p>
              )}
              {lookupResult && lookupResult !== 'not-found' && (
                <div className="mt-4 rounded-xl bg-ink-50 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{lookupResult.ref}</span>
                    <Badge status={lookupResult.status} />
                  </div>
                  <p className="mt-2 text-xs text-ink-600">{lookupResult.org} &middot; {lookupResult.type}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-500"><CalendarDays size={12} /> {formatDate(lookupResult.date)}</p>
                  {lookupResult.quotationAmount > 0 && (
                    <p className="mt-2 text-xs font-semibold text-brand-700">
                      Quotation: {formatMoney(lookupResult.quotationAmount)} ({lookupResult.paymentStatus})
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="card p-6">
              <Music size={24} className="mb-3 text-brand-600" />
              <h3 className="text-lg font-bold">How Our Booking Works</h3>
              <ol className="mt-3 space-y-2.5 text-sm text-ink-600">
                <li>1. Send us the date, venue and programme.</li>
                <li>2. We check whether the choir is free.</li>
                <li>3. We send you a quote and explain how to confirm.</li>
                <li>4. Confirm your booking by paying through Paystack or by bank transfer.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
