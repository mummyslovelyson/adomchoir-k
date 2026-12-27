export const sceneDefaults = {
  Welcome: 'Grid', Worship: 'Grid', Sermon: 'Speaker', 'Guest speaker': 'Spotlight',
  Presentation: 'Presentation', Closing: 'Picture in picture',
}

export function orderTracks(tracks, layout, focus, speaker, order) {
  const rank = t => {
    const id = t.participant.identity
    if (['Presentation','Auto','Picture in picture'].includes(layout) && t.source === 'screen_share') return -3
    if (layout === 'Speaker' && id === speaker) return -2
    if (['Spotlight','Picture in picture'].includes(layout) && id === focus) return -1
    return order.includes(id) ? order.indexOf(id) : order.length
  }
  const sorted = [...tracks].sort((a,b) => rank(a)-rank(b))
  return layout === 'Picture in picture' ? sorted.slice(0,2) : sorted
}

export function readStats(report, name, source) {
  const lines = []
  report.forEach(s => {
    if (!['inbound-rtp','outbound-rtp','remote-inbound-rtp'].includes(s.type)) return
    const parts = []
    if (s.frameWidth && s.frameHeight) parts.push(s.frameWidth+'x'+s.frameHeight)
    if (Number.isFinite(s.framesPerSecond)) parts.push(s.framesPerSecond+' fps')
    if (Number.isFinite(s.packetsLost)) parts.push(s.packetsLost+' packets lost')
    if (Number.isFinite(s.jitter)) parts.push(Math.round(s.jitter*1000)+' ms jitter')
    if (Number.isFinite(s.roundTripTime)) parts.push(Math.round(s.roundTripTime*1000)+' ms RTT')
    if (parts.length) lines.push([name,source,...parts].join(' / '))
  })
  return lines
}
