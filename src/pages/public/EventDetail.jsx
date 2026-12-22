import CheckoutButton from '../../components/ui/CheckoutButton'
import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { CalendarDays, MapPin, Clock, Ticket, ArrowLeft, CheckCircle2, Users, Mail, Printer, ShieldCheck } from 'lucide-react'
import { getDB, setDB } from '../../lib/db'
import { paymentsApi, getApiError } from '../../lib/api'
import { formatDate, formatTime, formatMoney, openPrintableReport } from '../../lib/utils'
import { posterImages } from '../../lib/images'
import { useAuthStore, useNotificationStore } from '../../lib/authStore'
import { EmptyState, Modal } from '../../components/ui/Feedback'
import { zodResolver } from '../../lib/zodResolver'
import QRCodeSVG from '../../components/ui/QRCodeSVG'

const buyerSchema = z.object({
  buyer: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(9, 'Enter a valid phone number'),
  method: z.string().min(1, 'Select a payment channel'),
})

export default function EventDetail() {
  const { id } = useParams()
  const user = useAuthStore((s) => s.user)
  const pushToast = useNotificationStore((s) => s.push)
  const [dbState, setDbState] = useState(() => getDB())
  const event = (dbState.events || []).find((e) => e.id === id)

  const today = new Date().toISOString().slice(0, 10)
  const availableTiers = (event?.tickets || []).filter((t) => {
    if (t.visible === 'Hidden') return false
    if (t.visible === 'Members Only' && !user) return false
    return true
  })

  const [selectedTierId, setSelectedTierId] = useState(() => availableTiers[0]?.id || '')
  const [qty, setQty] = useState(1)
  const [reviewOrder, setReviewOrder] = useState(null)
  const [issuedOrder, setIssuedOrder] = useState(null)

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(buyerSchema),
    defaultValues: {
      buyer: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      method: 'Paystack Mobile Money',
    },
  })

  if (!event) {
    return (
      <div className="py-24">
        <div className="container-app">
          <EmptyState
            icon={CalendarDays}
            title="Event not found"
            message="This event may have been removed or unpublished."
            action={<Link to="/events" className="btn-primary">Back to Events</Link>}
          />
        </div>
      </div>
    )
  }

  const tier = availableTiers.find((t) => t.id === selectedTierId) || availableTiers[0]
  const remaining = tier ? Math.max(0, tier.qty - (tier.sold || 0)) : 0
  const maxAllowed = tier ? Math.min(remaining, tier.limit || 10) : 0
  const total = tier ? Number(tier.price || 0) * qty : 0

  const isTierInWindow = (t) => {
    if (t.salesStart && today < t.salesStart) return { ok: false, label: `Sales open ${formatDate(t.salesStart)}` }
    if (t.salesEnd && today > t.salesEnd) return { ok: false, label: 'Sales closed' }
    return { ok: true, label: '' }
  }

  const onProceedToReview = (data) => {
    if (!tier) return
    const windowCheck = isTierInWindow(tier)
    if (!windowCheck.ok) {
      pushToast(windowCheck.label, 'error')
      return
    }
    if (event.registrationDeadline && today > event.registrationDeadline) {
      pushToast('Registration deadline has passed for this event.', 'error')
      return
    }
    setReviewOrder({ ...data, tier, qty, total })
  }

  const confirmAndPay = async () => {
    if (!reviewOrder) return
    const latestDB = getDB()
    const targetEvent = latestDB.events.find((e) => e.id === event.id)
    const targetTier = targetEvent?.tickets?.find((t) => t.id === reviewOrder.tier.id)
    if (!targetTier || targetTier.qty - (targetTier.sold || 0) < reviewOrder.qty) {
      pushToast('There aren’t enough tickets left in this category. Try a smaller quantity.', 'error')
      setReviewOrder(null)
      return
    }

    try {
      const result = await paymentsApi.checkoutTickets({
        eventId: event.id,
        tierId: reviewOrder.tier.id,
        qty: reviewOrder.qty,
        buyer: reviewOrder.buyer,
        email: reviewOrder.email,
        phone: reviewOrder.phone,
        method: reviewOrder.total === 0 ? 'Complimentary' : reviewOrder.method,
      })

      if (result?.authorizationUrl) {
        window.location.assign(result.authorizationUrl)
        return
      }

      const order = result?.order
      const createdTickets = result?.tickets || []
      if (!order) {
        pushToast('We could not confirm your order. Please check your email before trying again.', 'error')
        return
      }

      targetTier.sold = (targetTier.sold || 0) + reviewOrder.qty
      latestDB.ticketOrders = [order, ...(latestDB.ticketOrders || [])]
      latestDB.tickets = [...createdTickets, ...(latestDB.tickets || [])]
      setDB(latestDB)
      setDbState(latestDB)
      setReviewOrder(null)
      setIssuedOrder({ order, tickets: createdTickets })
      pushToast(`Order confirmed! E-tickets issued to ${order.email}.`, 'success')
    } catch (err) {
      pushToast(getApiError(err, 'We could not confirm your tickets. If you paid, contact us with your payment reference.'), 'error')
    }
  }

  const printTickets = () => {
    if (!issuedOrder) return
    const rows = issuedOrder.tickets
      .map(
        (t) => `<div style="border:1px solid #d4d4d4;padding:16px;border-radius:8px;margin-bottom:12px;">
          <strong style="font-size:16px;">${t.event}</strong><br/>
          <span>Date: ${formatDate(event.date)} &middot; ${formatTime(event.time)} &middot; Venue: ${event.venue}</span><br/>
          Ticket No: <strong>${t.number}</strong> &middot; Category: <strong>${t.category}</strong><br/>
          Purchaser: ${t.holder} &middot; Purchase Ref: <strong>${issuedOrder.order.ref}</strong> &middot; Status: ${t.status}
        </div>`,
      )
      .join('')
    openPrintableReport(`Digital E-Tickets ${issuedOrder.order.ref}`, rows)
  }

  const heroImg = event.coverImage || event.posterImage || posterImages[event.poster] || posterImages.concert

  return (
    <div>
      <div className="relative h-[42vh] min-h-[300px]">
        <img src={heroImg} alt={event.title} className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/55 to-ink-950/30" />
        <div className="container-app absolute inset-x-0 bottom-0 pb-8">
          <Link to="/events" className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-300 hover:text-white">
            <ArrowLeft size={14} /> All Events
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="badge bg-brand-600 text-white">{event.category}</span>
            {event.featured && <span className="badge bg-accent-500 text-white">Featured</span>}
            {event.status === 'Cancelled' && <span className="badge bg-brand-600 text-white">Cancelled</span>}
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold text-white sm:text-4xl">{event.title}</h1>
          <div className="mt-3 flex flex-wrap gap-5 text-sm text-ink-200">
            <span className="inline-flex items-center gap-1.5"><CalendarDays size={15} /> {formatDate(event.date)}</span>
            <span className="inline-flex items-center gap-1.5"><Clock size={15} /> {formatTime(event.time)}{event.endTime ? ` to ${formatTime(event.endTime)}` : ''}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin size={15} /> {event.venue}{event.location ? `, ${event.location}` : ''}</span>
          </div>
        </div>
      </div>

      <section className="py-12 lg:py-16">
        <div className="container-app grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <div className="card p-6">
              <h2 className="text-xl font-bold">About This Event</h2>
              <p className="mt-3 leading-relaxed text-ink-600">{event.description}</p>
              <div className="mt-6 grid gap-4 border-t border-ink-100 pt-5 sm:grid-cols-2">
                {event.guests && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Guest Performers</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-ink-800"><Users size={14} className="text-brand-600" /> {event.guests}</p>
                  </div>
                )}
                {event.organizers && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Organizers</p>
                    <p className="mt-1 text-sm font-medium text-ink-800">{event.organizers}</p>
                  </div>
                )}
                {event.contact && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Contact Details</p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-700"><Mail size={14} className="text-brand-600" /> {event.contact}</p>
                  </div>
                )}
                {event.registrationDeadline && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Registration Deadline</p>
                    <p className="mt-1 text-sm text-ink-700">{formatDate(event.registrationDeadline)}</p>
                  </div>
                )}
              </div>
            </div>

            {event.programme && (
              <div className="card p-6">
                <h2 className="text-xl font-bold">Event Programme</h2>
                <div className="mt-4 space-y-2.5">
                  {event.programme.split('\n').filter(Boolean).map((line, idx) => (
                    <div key={idx} className="flex items-center gap-3 rounded-lg bg-ink-50 px-4 py-2.5 text-sm text-ink-700">
                      <span className="h-2 w-2 rounded-full bg-brand-600" />
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div>
            <div className="card sticky top-24 p-6">
              <div className="flex items-center gap-2">
                <Ticket size={20} className="text-brand-600" />
                <h2 className="text-xl font-bold">Tickets &amp; Registration</h2>
              </div>

              {event.status === 'Cancelled' ? (
                <p className="mt-4 text-sm text-brand-600">This event has been cancelled. Ticket sales are closed.</p>
              ) : event.ticketingEnabled === false || availableTiers.length === 0 ? (
                <p className="mt-4 text-sm text-ink-500">You don’t need to book a ticket online for this event.</p>
              ) : (
                <form onSubmit={handleSubmit(onProceedToReview)} className="mt-5 space-y-4">
                  <div>
                    <label className="label">Ticket Category</label>
                    <div className="space-y-2">
                      {availableTiers.map((t) => {
                        const left = Math.max(0, t.qty - (t.sold || 0))
                        const win = isTierInWindow(t)
                        const active = tier?.id === t.id
                        return (
                          <button
                            type="button"
                            key={t.id}
                            disabled={left === 0 || !win.ok}
                            onClick={() => { setSelectedTierId(t.id); setQty(1) }}
                            className={`w-full rounded-xl border p-3 text-left transition-colors ${
                              active ? 'border-brand-600 bg-brand-50' : 'border-ink-200 hover:bg-ink-50'
                            } ${left === 0 || !win.ok ? 'opacity-50' : ''}`}
                          >
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-semibold text-ink-900">{t.name}</p>
                              <span className="text-sm font-bold text-brand-700">
                                {t.price === 0 ? 'Free' : formatMoney(t.price)}
                              </span>
                            </div>
                            {t.description && <p className="mt-0.5 text-xs text-ink-500">{t.description}</p>}
                            <p className="mt-1 text-[11px] text-ink-400">
                              {!win.ok ? win.label : left > 0 ? `${left} available · Max ${t.limit || 10}/order` : 'Sold out'}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {tier && remaining > 0 && isTierInWindow(tier).ok && (
                    <>
                      {tier.refundPolicy && (
                        <p className="rounded-lg bg-ink-50 px-3 py-2 text-[11px] text-ink-500">
                          <strong>Refund Policy:</strong> {tier.refundPolicy}
                        </p>
                      )}

                      <div>
                        <label className="label">Quantity (Max {maxAllowed})</label>
                        <input
                          type="number"
                          min={1}
                          max={maxAllowed}
                          value={qty}
                          onChange={(e) => setQty(Math.max(1, Math.min(maxAllowed, Number(e.target.value) || 1)))}
                          className="input"
                        />
                      </div>

                      <div>
                        <label className="label">Purchaser Full Name</label>
                        <input {...register('buyer')} className="input" placeholder="Full Name" />
                        {errors.buyer && <p className="mt-1 text-xs text-brand-600">{errors.buyer.message}</p>}
                      </div>

                      <div>
                        <label className="label">Email Address (for E-Ticket delivery)</label>
                        <input {...register('email')} type="email" className="input" placeholder="email@example.com" />
                        {errors.email && <p className="mt-1 text-xs text-brand-600">{errors.email.message}</p>}
                      </div>

                      <div>
                        <label className="label">Phone Number</label>
                        <input {...register('phone')} className="input" placeholder="+233 00 000 0000" />
                        {errors.phone && <p className="mt-1 text-xs text-brand-600">{errors.phone.message}</p>}
                      </div>

                      {total > 0 && (
                        <div>
                          <label className="label">Payment Method</label>
                          <select {...register('method')} className="input">
                            <option value="Paystack Mobile Money">Paystack Mobile Money (MTN / Telecel / AT)</option>
                            <option value="Paystack Card">Paystack Visa / Mastercard</option>
                          </select>
                        </div>
                      )}

                      <div className="rounded-xl bg-ink-50 p-4">
                        <div className="flex items-center justify-between text-sm text-ink-600">
                          <span>{tier.name} &times; {qty}</span>
                          <span>{total === 0 ? 'Free' : formatMoney(total)}</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-ink-200 pt-2 text-base font-bold text-ink-900">
                          <span>Total</span>
                          <span className="text-brand-700">{total === 0 ? 'Free' : formatMoney(total)}</span>
                        </div>
                      </div>

                      <button type="submit" className="btn-primary w-full">
                        Review Order &rarr;
                      </button>
                    </>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Step 2: Explicit Order Review Modal */}
      <Modal
        open={Boolean(reviewOrder)}
        onClose={() => setReviewOrder(null)}
        title="Review Your Ticket Order"
        size="sm"
        footer={
          <>
            <button onClick={() => setReviewOrder(null)} className="btn-secondary">Edit Order</button>
            <CheckoutButton online={reviewOrder?.total > 0} onClick={confirmAndPay} className="btn-primary">
              <ShieldCheck size={15} /> {reviewOrder?.total === 0 ? 'Confirm Registration' : `Pay ${formatMoney(reviewOrder?.total)}`}
            </CheckoutButton>
          </>
        }
      >
        {reviewOrder && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-ink-50 p-4 space-y-1.5 text-xs text-ink-700">
              <p className="text-sm font-bold text-ink-900">{event.title}</p>
              <p>{formatDate(event.date)} &middot; {formatTime(event.time)} &middot; {event.venue}</p>
              <hr className="my-2 border-ink-200" />
              <p><strong>Ticket Category:</strong> {reviewOrder.tier.name}</p>
              <p><strong>Quantity:</strong> {reviewOrder.qty}</p>
              <p><strong>Purchaser:</strong> {reviewOrder.buyer}</p>
              <p><strong>Email Delivery:</strong> {reviewOrder.email}</p>
              <p><strong>Phone:</strong> {reviewOrder.phone}</p>
              <p><strong>Payment Channel:</strong> {reviewOrder.total === 0 ? 'Complimentary' : reviewOrder.method}</p>
              <p className="pt-2 text-sm font-bold text-brand-700">Total Due: {reviewOrder.total === 0 ? 'Free' : formatMoney(reviewOrder.total)}</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Step 3: Digital E-Tickets Issued */}
      <Modal
        open={Boolean(issuedOrder)}
        onClose={() => setIssuedOrder(null)}
        title="Digital Tickets & Payment Confirmation"
        size="lg"
        footer={
          <>
            <button onClick={printTickets} className="btn-secondary"><Printer size={15} /> Download / Print PDF Tickets</button>
            <button onClick={() => setIssuedOrder(null)} className="btn-primary">Done</button>
          </>
        }
      >
        {issuedOrder && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl bg-accent-50 p-4 text-accent-900">
              <CheckCircle2 size={24} className="shrink-0 text-accent-700" />
              <div>
                <p className="font-semibold">Payment Confirmed &middot; Purchase Ref: {issuedOrder.order.ref}</p>
                <p className="text-xs">E-tickets prepared for email delivery to {issuedOrder.order.email}. Present QR codes at check-in.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {issuedOrder.tickets.map((t) => (
                <div key={t.id} className="flex items-center gap-4 rounded-xl border border-ink-200 p-4">
                  <QRCodeSVG value={`ADOM-TKT:${t.number}:${issuedOrder.order.ref}`} size={88} className="shrink-0 border border-ink-200" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">{t.category}</p>
                    <p className="truncate font-mono text-sm font-bold text-ink-900">{t.number}</p>
                    <p className="truncate text-xs text-ink-600">{t.holder}</p>
                    <p className="truncate text-[11px] text-ink-400">Ref: {t.orderRef}</p>
                    <p className="mt-1 text-xs font-medium text-accent-700">Status: {t.status}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
