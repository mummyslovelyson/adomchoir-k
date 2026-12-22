export function audioTracks(song) {
  const sources = { ...song?.practiceTracks }
  if (song?.audioUrl?.trim()) sources.Full = song.audioUrl
  return Object.entries(sources)
    .filter(([, url]) => typeof url === 'string' && /^(https?:\/\/|\/(?!\/)|data:audio\/)/i.test(url.trim()))
    .map(([part, url]) => ({ part, url: url.trim() }))
}
