import { useState, useEffect } from 'react'
import { uid } from './db'

export const formatDate = (dateStr) => {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export const formatTime = (timeStr) => {
  if (!timeStr) return ''
  const [h, m] = timeStr.split(':').map(Number)
  const ampm = h >= 12 ? 'PM' : 'AM'
  const hr = h % 12 || 12
  return `${hr}:${String(m).padStart(2, '0')} ${ampm}`
}

export const formatMoney = (amount) =>
  `GH\u20B5 ${Number(amount || 0).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const getYouTubeId = (url) => {
  if (!url || typeof url !== 'string') return ''
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|watch\?v=|watch\?.+&v=))([A-Za-z0-9_-]{11})/,
  )
  return match ? match[1] : ''
}

export const getEmbedUrl = (url, autoplay = false) => {
  if (!url || typeof url !== 'string') return ''
  const ytId = getYouTubeId(url)
  if (ytId) {
    return `https://www.youtube.com/embed/${ytId}?rel=0${autoplay ? '&autoplay=1' : ''}`
  }
  return url
}

export const isDirectVideoUrl = (url) =>
  typeof url === 'string' && /^(data:video\/|blob:|https?:\/\/.*\.(?:mp4|webm|ogg|mov)(?:$|\?))/i.test(url.trim())

export const getYouTubeThumb = (url) => {
  const ytId = getYouTubeId(url)
  return ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : ''
}

export const exportToCSV = (filename, rows, columns) => {
  if (!rows || rows.length === 0) return
  const headers = columns ? columns.map((c) => c.label) : Object.keys(rows[0])
  const keys = columns ? columns.map((c) => c.key) : Object.keys(rows[0])
  const escape = (val) => {
    const value = String(val ?? '')
    const str = /^\s*[=+@-]/.test(value) ? "'" + value : value
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
  }
  const csv = [
    headers.map(escape).join(','),
    ...rows.map((r) => keys.map((k) => escape(r[k])).join(',')),
  ].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export const openPrintableReport = (title, htmlBody) => {
  const win = window.open('', '_blank', 'width=900,height=700')
  if (!win) {
    window.print()
    return
  }
  win.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>${title} | Adom Choir</title>
        <style>
          body { font-family: system-ui, -apple-system, sans-serif; color: #171717; padding: 32px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #c8161d; box-shadow: 0 2px 0 #737373; padding-bottom: 16px; margin-bottom: 24px; }
          .brand { font-size: 22px; font-weight: 700; color: #c8161d; }
          .sub { font-size: 12px; color: #80591a; text-transform: uppercase; letter-spacing: 0.15em; font-weight: 600; }
          table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
          th, td { border: 1px solid #d4d4d4; padding: 8px 10px; text-align: left; }
          th { background: #fafafa; font-weight: 600; }
          .meta { font-size: 13px; color: #525252; }
          .total { font-size: 18px; font-weight: 700; color: #171717; margin-top: 16px; }
          .footer { margin-top: 32px; font-size: 11px; color: #737373; border-top: 1px solid #ededed; padding-top: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="brand">Adom Choir</div>
            <div class="sub">Singing in Grace &middot; Official Document</div>
          </div>
          <div class="meta">Generated: ${new Date().toLocaleString()}</div>
        </div>
        <h2>${title}</h2>
        ${htmlBody}
        <div class="footer">Adom Choir Kumasi Management System &middot; info@adomchoir.org &middot; Kumasi, Ghana</div>
        <script>window.onload = () => { window.print(); }</script>
      </body>
    </html>
  `)
  win.document.close()
}

export const useToast = () => {
  const [toasts, setToasts] = useState([])
  const push = (message, type = 'success') => {
    const id = uid('ntf')
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500)
  }
  return { toasts, push, dismiss: (id) => setToasts((t) => t.filter((x) => x.id !== id)) }
}

export const useDebounce = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}
