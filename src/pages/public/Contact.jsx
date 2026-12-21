import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '../../lib/zodResolver'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Mail, Phone, MapPin, Clock, Send, CheckCircle2 } from 'lucide-react'
import { getDB, setDB, uid } from '../../lib/db'
import { publicApi, getApiError } from '../../lib/api'
import { useNotificationStore } from '../../lib/authStore'

const contactSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email address required'),
  phone: z.string().optional(),
  subject: z.string().min(3, 'Subject is required'),
  message: z.string().min(10, 'Message must be at least 10 characters'),
})

export default function Contact() {
  const db = getDB()
  const cms = db.cms || {}
  const pushToast = useNotificationStore((s) => s.push)
  const [sent, setSent] = useState(false)

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    resolver: zodResolver(contactSchema),
  })

  const onSubmit = async (data) => {
    try {
      const saved = await publicApi.sendEnquiry(data)
      const latestDB = getDB()
      latestDB.enquiries = [
        saved || { id: uid('enq'), ...data, date: new Date().toISOString().slice(0, 10), status: 'New' },
        ...(latestDB.enquiries || []),
      ]
      setDB(latestDB)
      setSent(true)
      pushToast('Enquiry sent! The choir secretariat will respond shortly.', 'success')
      reset()
    } catch (err) {
      pushToast(getApiError(err, 'Unable to send enquiry. Ensure the backend server is connected.'), 'error')
    }
  }

  return (
    <div>
      <section className="border-b border-ink-200 bg-white py-14">
        <div className="container-app">
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">
            Get in Touch
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="mt-2 text-4xl font-bold sm:text-5xl">
            Contact Adom Choir
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-3 max-w-2xl text-ink-500">
            Questions about auditions, bookings, partnerships, or tickets? Write to our secretariat directly.
          </motion.p>
        </div>
      </section>

      <section className="py-12 lg:py-16">
        <div className="container-app grid gap-8 lg:grid-cols-3">
          <div className="space-y-4">
            <div className="card p-6 space-y-4">
              <div className="flex items-start gap-3">
                <Mail size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Email</p>
                  <p className="text-sm font-medium text-ink-900">{cms.contactEmail || 'info@adomchoir.org'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Phone</p>
                  <p className="text-sm font-medium text-ink-900">{cms.contactPhone || '+233 00 000 0000'}</p>
                  {cms.contactPhoneAlt && <p className="text-sm text-ink-600">{cms.contactPhoneAlt}</p>}
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Location</p>
                  <p className="text-sm font-medium text-ink-900">{cms.address || 'Kumasi, Ashanti Region, Ghana'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock size={18} className="mt-0.5 text-brand-600" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Rehearsal Times</p>
                  <p className="text-sm text-ink-700">{cms.rehearsalDays || 'Set rehearsal schedule in Admin → Rehearsals'}</p>
                </div>
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="bg-ink-900 p-5 text-white">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-300">Location</p>
                <p className="mt-1 text-sm text-ink-300">{cms.address || 'Kumasi, Ashanti Region, Ghana'}</p>
              </div>
              <div className="flex h-44 items-center justify-center bg-ink-100 text-center text-xs text-ink-500">
                <div>
                  <MapPin size={28} className="mx-auto mb-2 text-brand-600" />
                  Kumasi, Ashanti Region, Ghana
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="card p-6 sm:p-8">
              {sent ? (
                <div className="py-10 text-center">
                  <CheckCircle2 size={44} className="mx-auto text-emerald-600" />
                  <h2 className="mt-4 text-2xl font-bold">Message Sent!</h2>
                  <p className="mt-2 text-sm text-ink-500">Thank you for contacting Adom Choir. We will reply shortly.</p>
                  <button onClick={() => setSent(false)} className="btn-primary mt-6">Send Another Message</button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <h2 className="text-xl font-bold">Send Us a Message</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Full Name</label>
                      <input {...register('name')} className="input" placeholder="Your full name" />
                      {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
                    </div>
                    <div>
                      <label className="label">Email Address</label>
                      <input type="email" {...register('email')} className="input" placeholder="you@example.com" />
                      {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
                    </div>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Phone Number (Optional)</label>
                      <input {...register('phone')} className="input" placeholder="+233 24 000 0000" />
                    </div>
                    <div>
                      <label className="label">Subject</label>
                      <input {...register('subject')} className="input" placeholder="How can we help?" />
                      {errors.subject && <p className="mt-1 text-xs text-red-600">{errors.subject.message}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="label">Message</label>
                    <textarea {...register('message')} rows={5} className="input" placeholder="Write your message here..." />
                    {errors.message && <p className="mt-1 text-xs text-red-600">{errors.message.message}</p>}
                  </div>
                  <button type="submit" className="btn-primary">
                    <Send size={15} /> Send Message
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
