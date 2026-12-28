const types = { pdf: 'application/pdf', mp3: 'audio/mpeg', wav: 'audio/wav' }

export async function prepareMusicFile(file, score) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (!file.size || file.size > 10 * 1024 * 1024) throw new Error('Choose a non-empty file up to 10 MB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const head = String.fromCharCode(...bytes)
  const valid = score
    ? ext === 'pdf' && head.startsWith('%PDF-')
    : (ext === 'wav' && head.startsWith('RIFF') && head.slice(8) === 'WAVE') ||
      (ext === 'mp3' && (head.startsWith('ID3') || (bytes[0] === 255 && (bytes[1] & 224) === 224)))
  if (!valid) throw new Error(score ? 'Choose a valid PDF score.' : 'Choose a valid MP3 or WAV recording.')
  const body = new FormData()
  body.append('file', file.slice(0, file.size, types[ext]), file.name)
  if (score) {
    body.append('isPublic', 'false')
    body.append('category', 'Music scores')
  }
  return body
}

export function musicLink(value) {
  const link = typeof value === 'string' ? value.trim() : ''
  if (!/^(https?:\/\/|\/(?![\\/]))/i.test(link)) return ''
  try {
    const parsed = new URL(link, 'https://local.invalid')
    return parsed.username || parsed.password ? '' : link
  } catch { return '' }
}

export function downloadProps(value, title, score = false) {
  const link = musicLink(value) || (!score && /^data:audio\//i.test(value) ? value : '')
  if (!link) return null
  const name = title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 100) || 'Choir'
  const ext = score ? 'pdf' : (/\.wav([?#]|$)|^data:audio\/(?:x-)?wav/i.test(link) ? 'wav' : 'mp3')
  // Cross-origin downloads need Content-Disposition from the file host.
  const href = link.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/(?:image|video|raw)\/upload\/)(?!fl_attachment)/i,
    (_, base) => base + 'fl_attachment:' + name + '/')
  return { href, download: name + '.' + ext, target: '_blank', rel: 'noopener noreferrer' }
}
