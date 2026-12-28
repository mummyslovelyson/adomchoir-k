import { useEffect, useState } from 'react'

let installPrompt
let installed = false

window.addEventListener('beforeinstallprompt', event => {
  installPrompt = event
})
window.addEventListener('appinstalled', () => {
  installed = true
  installPrompt = null
})

export default function InstallApp({ className }) {
  const [hidden, setHidden] = useState(installed || navigator.standalone ||
    window.matchMedia('(display-mode: standalone)').matches)
  const [help, setHelp] = useState(false)

  useEffect(() => {
    const hide = () => setHidden(true)
    window.addEventListener('appinstalled', hide)
    return () => window.removeEventListener('appinstalled', hide)
  }, [])

  async function install() {
    if (!installPrompt) return setHelp(!help)
    const prompt = installPrompt
    installPrompt = null
    setHelp(false)
    try {
      await prompt.prompt()
    } catch {
      setHelp(true)
    }
  }

  if (hidden) return null
  return (
    <div className={className}>
      <button type="button" className="font-semibold hover:underline" onClick={install} aria-expanded={help}>
        Install Adom Choir
      </button>
      {help && (
        <div className="mt-2 max-w-sm space-y-2 text-left text-sm text-inherit">
          <p><strong>Android</strong> — Open in Chrome, tap ⋮, then Add to Home screen and Install.</p>
          <p><strong>iPhone or iPad</strong> — Open in Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if shown and tap Add.</p>
        </div>
      )}
    </div>
  )
}
