import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'

export default function CheckoutButton({ online, children, ...props }) {
  const [mode, setMode] = useState(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  useEffect(() => {
    if (!online) return
    let active = true
    async function check() {
      try {
        const { data } = await api.get('/payments/availability')
        if (active) setMode(data.mode || 'unavailable')
      } catch {
        if (active) setMode('unavailable')
      }
    }
    check()
    window.addEventListener('focus', check)
    return () => { active = false; window.removeEventListener('focus', check) }
  }, [online])
  const unavailable = online && mode === 'unavailable'
  const checking = online && !mode
  const click = async event => {
    if (busyRef.current) return
    const form = event.currentTarget.form
    if (form && !form.reportValidity()) return
    busyRef.current = true
    setBusy(true)
    try {
      await props.onClick(event)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }
  return (
    <div className="min-w-0 flex-1 space-y-2">
      {online && mode === 'test' && <p role="status" className="text-sm font-medium text-accent-800">Paystack test mode. No real payment will be collected.</p>}
      {unavailable && <p role="alert" className="text-sm text-brand-700">Online payments are unavailable. Please try later or choose another method.</p>}
      <button {...props} type="button" className={props.className + ' w-full'} onClick={click} disabled={unavailable || checking || busy}>
        {checking ? 'Checking Paystack...' : busy ? 'Please wait...' : children}
      </button>
    </div>
  )
}
