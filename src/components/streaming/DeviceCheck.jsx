import { useEffect, useRef, useState } from 'react'

export default function DeviceCheck({ onSelect }) {
  const video = useRef(null)
  const meter = useRef(null)
  const generation = useRef(0)
  const cleanup = useRef(null)
  const [devices, setDevices] = useState([])
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const [muted, setMuted] = useState(false)

  useEffect(() => () => {
    generation.current++
    cleanup.current?.()
  }, [])

  function stop() {
    generation.current++
    cleanup.current?.()
    cleanup.current = null
    video.current.srcObject = null
    meter.current.value = 0
    setActive('')
    setMuted(false)
    setError('')
  }

  async function preview(mode, camera, microphone) {
    stop()
    const request = generation.current
    setActive('waiting')
    const select = id => id ? { deviceId: { exact: id } } : true
    try {
      const stream = mode === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
        : await navigator.mediaDevices.getUserMedia({ video: select(camera), audio: select(microphone) })
      const release = () => stream.getTracks().forEach(track => track.stop())
      if (generation.current !== request) return release()
      let context, frame
      cleanup.current = () => {
        release()
        cancelAnimationFrame(frame)
        context?.close()
      }
      stream.getTracks().forEach(track => {
        track.onended = () => { if (generation.current === request) stop() }
      })
      video.current.srcObject = stream
      setActive(mode)
      if (mode === 'screen') return
      const inputs = await navigator.mediaDevices.enumerateDevices()
      if (generation.current !== request) return
      setDevices(inputs)
      onSelect?.({
        video: stream.getVideoTracks()[0].getSettings().deviceId,
        audio: stream.getAudioTracks()[0].getSettings().deviceId,
      })
      context = new AudioContext()
      const analyser = context.createAnalyser()
      context.createMediaStreamSource(stream).connect(analyser)
      const samples = new Float32Array(analyser.fftSize)
      function measure() {
        if (generation.current !== request) return
        analyser.getFloatTimeDomainData(samples)
        meter.current.value = Math.sqrt(samples.reduce((sum, n) => sum + n*n, 0) / samples.length) * 4
        frame = requestAnimationFrame(measure)
      }
      measure()
    } catch {
      if (generation.current !== request) return
      stop()
      setError('Preview unavailable. Check your browser permissions and connected devices.')
    }
  }

  const stream = video.current?.srcObject
  const camera = stream?.getVideoTracks()[0]?.getSettings().deviceId
  const mic = stream?.getAudioTracks()[0]
  const microphone = mic?.getSettings().deviceId
  return (
    <section className="card space-y-4 p-5">
      <h2 className="text-xl font-bold">Check your equipment</h2>
      <p>Only you can see this preview. Nothing is recorded or broadcast.</p>
      <video ref={video} autoPlay muted playsInline hidden={!['camera','screen'].includes(active)}
        className="aspect-video w-full rounded-xl bg-black object-contain" />
      <div hidden={active !== 'camera'}>
        {['videoinput', 'audioinput'].map((kind, i) => (
          <label key={kind} className="block mb-3">{i ? 'Microphone' : 'Camera'}
            <select className="input w-full" value={(i ? microphone : camera) || ''}
              onChange={e => preview('camera', i ? camera : e.target.value, i ? e.target.value : microphone)}>
              {devices.filter(d => d.kind === kind).map((d, index) =>
                <option key={d.deviceId} value={d.deviceId}>{d.label || 'Device ' + (index+1)}</option>)}
            </select>
          </label>
        ))}
        <meter aria-label="Microphone level" className="w-full" ref={meter} min="0" max="1" />
        <button className="btn-secondary" onClick={() => {
          mic.enabled = muted
          setMuted(!muted)
        }}>{muted ? 'Unmute' : 'Mute'}</button>
      </div>
      <div className="flex flex-wrap gap-3">
        {!active ? <>
          <button className="btn-primary" onClick={() => preview('camera')}>Test camera and microphone</button>
          {navigator.mediaDevices?.getDisplayMedia &&
            <button className="btn-secondary" onClick={() => preview('screen')}>Preview screen</button>}
        </> : <button className="btn-secondary" onClick={stop}>{active === 'waiting' ? 'Cancel' : 'Stop preview'}</button>}
      </div>
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
