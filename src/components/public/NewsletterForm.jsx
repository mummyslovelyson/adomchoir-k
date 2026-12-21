import { useState } from 'react'
import { Send, CheckCircle2 } from 'lucide-react'
import { getDB, setDB, uid } from '../../lib/db'
import { publicApi, getApiError } from '../../lib/api'

export default function NewsletterForm() {
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setError('Please enter a valid email address.')
      return
    }
    try {
      await publicApi.subscribeNewsletter(clean)
      const db = getDB()
      if (!(db.newsletter || []).some((n) => n.email === clean)) {
        db.newsletter = [{ id: uid('sub'), email: clean, date: new Date().toISOString().slice(0, 10) }, ...(db.newsletter || [])]
        setDB(db)
      }
      setError('')
      setDone(true)
    } catch (err) {
      setError(getApiError(err, 'Unable to subscribe right now.'))
    }
  }

  if (done) {
    return (
      <div className="flex h-full flex-col items-center justify-center py-8 text-center">
        <CheckCircle2 size={40} className="mb-3 text-emerald-600" />
        <h3 className="text-xl font-bold">You&apos;re Subscribed!</h3>
        <p className="mt-1.5 text-sm text-ink-500">Thank you for joining the Adom Choir mailing list.</p>
      </div>
    )
  }

  return (
    <div>
      <h3 className="text-2xl font-bold">Stay in Tune</h3>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">
        Subscribe to receive concert announcements, new music releases and choir news in your inbox.
      </p>
      <form onSubmit={submit} className="mt-5 flex flex-col gap-3 sm:flex-row">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="your@email.com"
          className="input flex-1"
          aria-label="Email address"
        />
        <button type="submit" className="btn-primary"><Send size={15} /> Subscribe</button>
      </form>
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
    </div>
  )
}
