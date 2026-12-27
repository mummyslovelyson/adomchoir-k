import { useEffect, useRef, useState } from 'react'

export default function DeviceCheck({ onSelect }) {
  const video = useRef(null)
  const meter = useRef(null)
  const generation = useRef(0)
  const cleanup = useRef(null)
  const [devices, setDevices] = useState([])
  const [active, setActive] = useState('')
  const [error, setError] = useState('')
  const [mirror, setMirror] = useState(true)
  const [paused, setPaused] = useState(false)
  const [quality, setQuality] = useState('')
  const [height, setHeight] = useState(720)
  const [fps, setFps] = useState(30)
  const [processing, setProcessing] = useState({ noiseSuppression:true, echoCancellation:true, autoGainControl:true })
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
    setPaused(false)
    setMuted(false)
    setError('')
  }

  async function preview(mode, camera, microphone) {
    stop()
    const request = generation.current
    setActive('waiting')
    const select = id => id ? { deviceId: { exact: id } } : {}
    const resolution = { height, width: Math.round(height*16/9), frameRate: fps }
    try {
      const stream = mode === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false })
        : await navigator.mediaDevices.getUserMedia({ video: { ...select(camera), ...resolution }, audio: { ...select(microphone), ...processing } })
      const release = () => stream.getTracks().forEach(track => track.stop())
      if (generation.current !== request) return release()
      let context, frame
      cleanup.current = () => {
        release()
        cancelAnimationFrame(frame)
        context?.close()
      }
      stream.getTracks().forEach(track => {
        track.onended = () => {
          if (generation.current !== request) return
          stop()
          if (mode === 'camera') setError('A device disconnected. Reconnect it and start the test again.')
        }
      })
      video.current.srcObject = stream
      setActive(mode)
      if (mode === 'screen') return
      const inputs = await navigator.mediaDevices.enumerateDevices()
      if (generation.current !== request) return
      setDevices(inputs)
      const settings = stream.getVideoTracks()[0].getSettings()
      setQuality([settings.width && settings.width+'x'+settings.height, settings.frameRate && Math.round(settings.frameRate)+' fps'].filter(Boolean).join(' / '))
      onSelect?.({
        resolution, processing,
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
    } catch (err) {
      if (generation.current !== request) return
      stop()
      if (err.name === 'NotAllowedError') return setError('Access was declined. Allow the selected devices in site settings to try again.')
      if (err.name === 'NotFoundError') return setError('Connect a camera and microphone, then retry.')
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
      {!active && <details>
        <summary className="cursor-pointer">Video and sound settings</summary>
        <div className="my-4 flex flex-wrap gap-3">
          <label>Resolution<select className="input" value={height} onChange={e => setHeight(Number(e.target.value))}>
            {[360,540,720,1080].map(n => <option value={n} key={n}>{n}p</option>)}
          </select></label>
          <label>Frame rate<select className="input" value={fps} onChange={e => setFps(Number(e.target.value))}>
            {[15,24,30,60].map(n => <option value={n} key={n}>{n} fps</option>)}
          </select></label>
        </div>
        {Object.entries({noiseSuppression:'Noise suppression',echoCancellation:'Echo cancellation',autoGainControl:'Automatic gain'}).map(([key,label]) =>
          navigator.mediaDevices?.getSupportedConstraints?.()[key] && <label className="block" key={key}>
            <input type="checkbox" checked={processing[key]} onChange={() => setProcessing({...processing,[key]:!processing[key]})}/> {label}
          </label>)}
        <p>Run the test to apply these preferences. Actual quality depends on your device.</p>
      </details>}
      <video style={{ transform: mirror && active === 'camera' ? 'scaleX(-1)' : undefined }} ref={video} autoPlay muted playsInline hidden={!['camera','screen'].includes(active)}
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
        <div className="flex flex-wrap items-center gap-3">
          <span>{quality}</span>
          <label><input type="checkbox" checked={mirror} onChange={() => setMirror(!mirror)}/> Mirror preview</label>
          <button className="btn-secondary" onClick={() => {
            stream.getVideoTracks()[0].enabled = paused
            setPaused(!paused)
          }}>{paused ? 'Resume camera' : 'Pause camera'}</button>
          {document.pictureInPictureEnabled && <button className="btn-secondary" onClick={() =>
            (document.pictureInPictureElement ? document.exitPictureInPicture() : video.current.requestPictureInPicture())
              .catch(() => setError('Picture in picture is unavailable.'))}>Picture in picture</button>}
        </div>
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
