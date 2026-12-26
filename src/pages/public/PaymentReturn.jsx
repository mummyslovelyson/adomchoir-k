import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { paymentsApi } from '../../lib/api'
import { hydrateAppFromApi } from '../../lib/db'
import { useCartStore } from '../../lib/authStore'

export default function PaymentReturn() {
  const [params] = useSearchParams()
  const [reference] = useState(() => params.get('reference') || params.get('trxref'))
  useEffect(() => {
    if (reference) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [reference])
  const [status, setStatus] = useState('checking')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    async function check() {
      try {
        if (!reference) throw new Error('Missing reference')
        const { payment } = await paymentsApi.verifyPayment(reference)
        if (!active) return
        if (payment?.reference !== reference || payment.status !== 'Verified') throw new Error('Unconfirmed')
        setStatus('verified')
        try {
          if (payment.checkout === 'Order' && sessionStorage.getItem('choir-order') === reference) {
            useCartStore.getState().clear()
            sessionStorage.removeItem('choir-order')
          }
        } catch { /* Storage is optional. */ }
        void hydrateAppFromApi(undefined, { force: true })
      } catch {
        if (active) setStatus('unconfirmed')
      }
    }
    check()
    return () => { active = false }
  }, [reference, attempt])
  return (
    <section className="mx-auto max-w-lg px-5 py-16 text-center" aria-live="polite">
      <h1 className="text-2xl font-bold">{status === 'verified' ? 'Payment confirmed' : status === 'checking' ? 'Checking your payment' : 'Payment not confirmed'}</h1>
      {reference && <p className="my-4 break-all text-sm">Reference {reference}</p>}
      {status === 'unconfirmed' && <div>
        <p>If you were charged, please contact the treasurer with your reference before paying again.</p>
        {reference && <button className="btn-primary my-4" onClick={() => { setStatus('checking'); setAttempt(n => n + 1) }}>Check again</button>}
      </div>}
      <Link to="/" className="btn-secondary mt-4">Back to the choir website</Link>
    </section>
  )
}
