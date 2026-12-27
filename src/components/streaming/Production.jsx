import { useEffect, useState } from 'react'
import { ParticipantTile, useConnectionState, useParticipants, useRoomContext, useTracks } from '@livekit/components-react'
import { RoomEvent, Track } from 'livekit-client'
import Logo from '../ui/Logo'
import { sceneDefaults, orderTracks, readStats } from './production.mjs'
import './studio.css'

function Health({ participants }) {
  const room = useRoomContext()
  const state = useConnectionState()
  const [stats, setStats] = useState([])
  const [recoveries, setRecoveries] = useState(0)
  useEffect(() => {
    const recovered = () => setRecoveries(n => n + 1)
    room.on(RoomEvent.Reconnected, recovered)
    return () => { room.off(RoomEvent.Reconnected, recovered) }
  }, [room])
  useEffect(() => {
    let closed = false, timer
    async function sample() {
      const rows = []
      for (const p of participants) {
        for (const pub of p.trackPublications.values()) {
          if (!pub.track || pub.isMuted) continue
          try {
            const report = await pub.track.getRTCStatsReport?.()
            if (report) rows.push(...readStats(report, p.name || 'Participant', pub.source))
          } catch { /* A publication may end while collecting samples. */ }
        }
      }
      if (!closed) {
        setStats(rows)
        timer = setTimeout(sample, 4000)
      }
    }
    sample()
    return () => { closed = true; clearTimeout(timer) }
  }, [participants])
  return <details>
    <summary>Connection / {state}</summary>
    <p>Reconnections {recoveries}</p>
    {participants.map(p => <p key={p.identity}>{p.name || 'Participant'} / {p.connectionQuality}
      {['poor','lost'].includes(p.connectionQuality) && ' / Try turning off video.'}</p>)}
    {stats.map((row,i) => <p key={i}>{row}</p>)}
    {!stats.length && <p>Waiting for track statistics.</p>}
  </details>
}

function Countdown({ end }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now())
      if (Date.now() >= end) clearInterval(timer)
    }, 250)
    return () => clearInterval(timer)
  }, [end])
  const seconds = Math.max(0, Math.ceil((end-now)/1000))
  return <strong>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
}

export default function Production({ host, fullscreen }) {
  const room = useRoomContext()
  const participants = useParticipants()
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ], { onlySubscribed: false })
  const [layout, setLayout] = useState('Auto')
  const [focus, setFocus] = useState('')
  const [scene, setScene] = useState('Welcome')
  const [captions, setCaptions] = useState({})
  const [end, setEnd] = useState(0)
  const [speaker, setSpeaker] = useState('')
  const [outputs, setOutputs] = useState([])
  const [soundError, setSoundError] = useState('')
  useEffect(() => {
    if (!window.HTMLMediaElement.prototype.setSinkId || !navigator.mediaDevices) return
    let closed = false
    const update = async () => {
      const inputs = await navigator.mediaDevices.enumerateDevices().catch(() => [])
      if (!closed) setOutputs(inputs.filter(d => d.kind === 'audiooutput' && d.deviceId))
    }
    update()
    navigator.mediaDevices.addEventListener('devicechange',update)
    return () => { closed = true; navigator.mediaDevices.removeEventListener('devicechange',update) }
  }, [])
  const [order, setOrder] = useState([])
  useEffect(() => {
    const update = active => { if (active.length) setSpeaker(active[0].identity) }
    room.on(RoomEvent.ActiveSpeakersChanged, update)
    return () => { room.off(RoomEvent.ActiveSpeakersChanged, update) }
  }, [room])
  const items = orderTracks(tracks, layout, focus, speaker, order)
  const select = id => { setFocus(id); setLayout('Spotlight') }
  return <>
    <div className="flex flex-wrap items-center gap-2">
      <span>My view</span>
      <select aria-label="My layout" value={layout} onChange={e => setLayout(e.target.value)}>
        {['Auto','Grid','Speaker','Spotlight','Picture in picture','Presentation'].map(l => <option key={l}>{l}</option>)}
      </select>
      {outputs.length > 0 && <select aria-label="Speaker output" defaultValue="" onChange={async e => {
        setSoundError('')
        try {
          if (!await room.switchActiveDevice('audiooutput', e.target.value)) setSoundError('Output unavailable.')
        } catch { setSoundError('Could not switch audio output.') }
      }}>
        <option disabled value="">Speaker output</option>
        {outputs.map((device,i) => <option key={device.deviceId} value={device.deviceId}>{device.label || 'Speaker ' + (i+1)}</option>)}
      </select>}
      {soundError && <span role="alert">{soundError}</span>}
      <Health participants={participants}/>
    </div>
    <div className={'choir-monitor ' + (fullscreen ? 'expanded' : '')}>
      <div className={'choir-feeds ' + (items.length === 1 ? 'solo' : layout === 'Picture in picture' ? 'inset-feed' :
        layout === 'Grid' || (layout === 'Auto' && items[0]?.source !== Track.Source.ScreenShare) ? 'mosaic' : 'featured-feed')}
        style={{ '--feeds': Math.ceil(Math.sqrt(items.length || 1)) }}>
        {items.map(t => <div key={t.participant.identity+t.source} className="min-h-0 min-w-0 relative">
          <ParticipantTile trackRef={t}/>
        </div>)}
      </div>
      {host && <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-between p-2">
        <div className="bg-white rounded-lg px-2"><Logo size="sm"/></div>
        {end > 0 && <Countdown key={end} end={end}/>}
      </div>}
      {host && captions[scene] && <div className="choir-caption">{captions[scene]}</div>}
    </div>
    <div className="grid gap-2 md:grid-cols-2">
      <details>
        <summary>Participants ({participants.length})</summary>
        {participants.map(p => <div key={p.identity} className="flex flex-wrap items-center gap-2 py-2">
          <span>{p.name || 'Participant'} / {p.isMicrophoneEnabled ? 'Mic on' : 'Muted'} / {p.isCameraEnabled ? 'Video on' : 'Video off'}</span>
          <button onClick={() => select(p.identity)}>Spotlight</button>
          <button onClick={() => setOrder(ids => [p.identity,...ids.filter(id => id !== p.identity)])}>Move first</button>
          {!p.isLocal && <label>My volume <input type="range" min="0" max="1" step=".05" defaultValue="1"
            onChange={e => p.setVolume(Number(e.target.value))}/></label>}
        </div>)}
      </details>
      {host && <details>
        <summary>Scene rehearsal</summary>
        <p>Only this monitor changes. Viewers and recordings keep their current layout.</p>
        <select aria-label="Scene" value={scene} onChange={e => {
          setScene(e.target.value)
          setLayout(sceneDefaults[e.target.value])
        }}>{Object.keys(sceneDefaults).map(s => <option key={s}>{s}</option>)}</select>
        <textarea aria-label="Scene caption" placeholder="Speaker name, scripture or announcement" maxLength={220}
          value={captions[scene] || ''} onChange={e => setCaptions({...captions,[scene]:e.target.value})}/>
        <button onClick={() => setEnd(end ? 0 : Date.now()+60000)}>{end ? 'Clear timer' : 'One minute countdown'}</button>
      </details>}
    </div>
  </>
}
