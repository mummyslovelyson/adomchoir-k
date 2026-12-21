export default function QRCodeSVG({ value = 'ADOM-CHOIR', size = 120, className = '' }) {
  const cells = 21
  const seedStr = String(value || 'ADOM')
  let hash = 2166136261
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= cells - 7) || (r >= cells - 7 && c < 7)

  const isFinderOn = (r, c, top, left) => {
    const lr = r - top
    const lc = c - left
    if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true
    if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true
    return false
  }

  const rects = []
  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      let on = false
      if (r < 7 && c < 7) on = isFinderOn(r, c, 0, 0)
      else if (r < 7 && c >= cells - 7) on = isFinderOn(r, c, 0, cells - 7)
      else if (r >= cells - 7 && c < 7) on = isFinderOn(r, c, cells - 7, 0)
      else if (!isFinder(r, c)) {
        const idx = r * cells + c
        const bit = ((hash >>> (idx % 24)) ^ (idx * 37 + seedStr.charCodeAt(idx % seedStr.length))) & 1
        on = Boolean(bit)
      }
      if (on) {
        rects.push(<rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="currentColor" />)
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${cells} ${cells}`}
      width={size}
      height={size}
      className={`rounded-lg bg-white p-2 text-ink-900 ${className}`}
      role="img"
      aria-label={`QR code for ${value}`}
    >
      {rects}
    </svg>
  )
}
