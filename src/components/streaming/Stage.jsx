import { useEffect, useRef, useState } from 'react'
import {
  ControlBar, LiveKitRoom, RoomAudioRenderer, useRoomContext,
} from '@livekit/components-react'
import '@livekit/components-styles'
import Production from './Production.jsx'
import { RoomEvent } from 'livekit-client'
import { io } from 'socket.io-client'
import { Maximize2, Minimize2, Smile, Volume2 } from 'lucide-react'

const REACTIONS = ['Amen', '👏', '🙏', '❤️', '🎵', '🔥', '🙌', '😊']
const CHAT_EMOJIS = ['👏', '🙏', '❤️', '🎵', '🔥', '🙌', '😊', '🎉']

function AudioUnlockButton() {
  const room = useRoomContext()
  const [blocked, setBlocked] = useState(() => !room.canPlaybackAudio)

  useEffect(() => {
    const sync = () => setBlocked(!room.canPlaybackAudio)
    sync()
    room.on(RoomEvent.AudioPlaybackStatusChanged, sync)
    return () => room.off(RoomEvent.AudioPlaybackStatusChanged, sync)
  }, [room])

  if (!blocked) return null
  return (
    <button
      type="button"
      className="btn-primary flex items-center gap-2 text-sm"
      onClick={() => room.startAudio().then(() => setBlocked(!room.canPlaybackAudio)).catch(() => {})}
    >
      <Volume2 className="h-4 w-4" /> Enable broadcast sound
    </button>
  )
}

function HoldToTalk() {
  const room = useRoomContext()
  const held = useRef(false)
  const [warning, warn] = useState('')
  useEffect(() => {
    function release() {
      if (!held.current) return
      held.current = false
      room.localParticipant.setMicrophoneEnabled(false).catch(() => warn('Check your microphone mute status.'))
    }
    window.addEventListener('blur', release)
    document.addEventListener('visibilitychange', release)
    return () => {
      window.removeEventListener('blur', release)
      document.removeEventListener('visibilitychange', release)
      release()
    }
  }, [room])
  async function toggle(down) {
    const local = room.localParticipant
    if (down === held.current || (down && local.isMicrophoneEnabled)) return
    held.current = down
    warn('')
    try {
      await local.setMicrophoneEnabled(down)
      if (down && !held.current) await local.setMicrophoneEnabled(false)
    } catch { warn('Check microphone permissions and mute status.') }
  }
  return <div>
    <button className="touch-none select-none rounded border px-3 py-2" type="button"
      onPointerDown={e => {
        if (e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        toggle(true)
      }}
      onLostPointerCapture={() => toggle(false)}
      onPointerUp={() => toggle(false)}
      onPointerCancel={() => toggle(false)}
      onKeyDown={e => { if (e.key === ' ' && !e.repeat) toggle(true) }}
      onKeyUp={e => { if (e.key === ' ') toggle(false) }}
      onBlur={() => toggle(false)}>Hold to talk when muted</button>
    {warning && <p role="alert">{warning}</p>}
  </div>
}

function RoomStage({ host, canPublish, isFullscreen, onToggleFullscreen }) {
  return (
    <div className="space-y-3">
      <Production host={host} fullscreen={isFullscreen}/>
      <RoomAudioRenderer />
      <div className="flex flex-wrap items-center justify-between gap-2">
        {canPublish && <HoldToTalk/>}
        <ControlBar
          variation="minimal"
          controls={{
            microphone: canPublish,
            camera: canPublish,
            screenShare: canPublish,
            leave: false,
            chat: false,
          }}
        />
        <div className="flex items-center gap-2">
          <AudioUnlockButton />
          <button
            type="button"
            className="btn-secondary flex items-center gap-2 text-sm"
            onClick={onToggleFullscreen}
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            {isFullscreen ? 'Exit full screen' : 'Full screen'}
          </button>
        </div>
      </div>
    </div>
  )
}

function HlsPlayer({ src }) {
  const videoRef = useRef(null)
  const [failed,setFailed] = useState(false)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src
      return
    }
    let hls, disposed = false
    import('hls.js').then(({default:Hls}) => {
      if (disposed) return
      if (!Hls.isSupported()) return setFailed(true)
      hls = new Hls({ lowLatencyMode: true })
      hls.on(Hls.Events.ERROR, (_,detail) => { if (detail.fatal) setFailed(true) })
      hls.loadSource(src)
      hls.attachMedia(video)
    }).catch(() => { if (!disposed) setFailed(true) })
    return () => { disposed = true; hls?.destroy() }
  }, [src])

  if (failed) return <p role="alert">Playback failed. Leave and rejoin to retry.</p>
  return (
    <video onError={() => setFailed(true)}
      ref={videoRef}
      controls
      autoPlay
      playsInline
      className="aspect-video w-full rounded-xl bg-black object-contain"
    />
  )
}

export default function Stage({ data, session, devices, refresh, leave }) {
  const { event, host, publish } = data || {}
  const [roomError, setRoomError] = useState('')
  const canPublish = Boolean(host || publish)
  const [messages, setMessages] = useState(() => session?.messages || [])
  const [reply, setReply] = useState(null)
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState('')
  const [showEmojis, setShowEmojis] = useState(false)
  const [viewers, setViewers] = useState(null)
  const [reactionNote, setReactionNote] = useState('')
  const [socketReady, setSocketReady] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const socketRef = useRef(null)
  const stageRef = useRef(null)
  const chatEndRef = useRef(null)
  const [options] = useState(() => ({
    adaptiveStream: true,
    dynacast: true,
    videoCaptureDefaults: { deviceId: devices?.video, resolution: devices?.resolution },
    audioCaptureDefaults: {
      deviceId: devices?.audio,
      echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      ...devices?.processing,
    },
  }))



  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages.length])

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(document.fullscreenElement === stageRef.current)
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    if (!session?.ticket) return
    const target = session.socketUrl || import.meta.env.VITE_STREAM_SOCKET_URL || window.location.origin
    const socket = io(target, {
      transports: ['websocket'],
      auth: { ticket: session.ticket },
    })
    socketRef.current = socket

    socket.on('connect', () => { setSocketReady(true); setNotice('') })
    socket.on('connect_error', () => setNotice('Chat could not connect. Leave and rejoin if this continues.'))
    socket.on('disconnect', () => setSocketReady(false))
    socket.on('message', (msg) => {
      if (!msg) return
      setMessages((prev) => [...prev.slice(-99), msg])
    })
    socket.on('reaction', (emoji) => {
      if (emoji) setReactionNote(String(emoji))
    })
    socket.on('count', (count) => {
      if (typeof count === 'number') setViewers(count)
    })
    socket.on('refresh', () => refresh?.())
    socket.on('removed', () => leave?.())

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [session?.ticket, session?.socketUrl, refresh, leave])

  function toggleFullscreen() {
    if (!stageRef.current) return
    if (document.fullscreenElement === stageRef.current) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      stageRef.current.requestFullscreen?.().catch(() => {})
    }
  }

  function sendMessage(e) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || !socketRef.current) return
    setNotice('')
    socketRef.current.timeout(8000).emit('message', { body, reply: reply?.id }, (error, ok) => {
      if (error || !ok) {
        setNotice('Message not confirmed. Check the chat before trying again.')
        return
      }
      setReply(null)
      if (ok) {
        setDraft('')
        setShowEmojis(false)
      }
    })
  }

  function sendReaction(emoji) {
    socketRef.current?.emit('reaction', emoji)
  }

  function addEmojiToChat(emoji) {
    setDraft((prev) => (prev + emoji).slice(0, 500))
  }

  return (
    <section
      ref={stageRef}
      className="choir-studio space-y-4"
      aria-label="Live broadcast stage"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase text-amber-200">
            Live stage{data.recordings?.some(r => ['starting','active','recording'].includes(r.state)) && ' / Recording'}{typeof viewers === 'number' ? ` / ${viewers} watching` : ''}
          </p>
          {reactionNote && <p className="text-sm text-stone-200">Latest reaction: {reactionNote}</p>}
        </div>
        <div className="flex items-center gap-2">
          {!(session?.url && session?.token) && (
            <button
              type="button"
              className="btn-secondary flex items-center gap-2 text-sm"
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              {isFullscreen ? 'Exit full screen' : 'Full screen'}
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={leave}>
            Leave broadcast
          </button>
        </div>
      </div>

      {roomError && <p role="alert">{roomError}</p>}
      {session?.url && session?.token ? (
        <LiveKitRoom
          serverUrl={session.url}
          token={session.token}
          connect
          audio={false}
          video={false}
          options={options}
          onError={() => setRoomError('Connection failed. Leave and rejoin to try again.')}
          onMediaDeviceFailure={() => setRoomError('Device unavailable. Check permissions and select another input.')}
          onDisconnected={() => leave?.()}
          data-lk-theme="default"
        >
          <RoomStage host={host}
            canPublish={canPublish}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
          />
        </LiveKitRoom>
      ) : session?.hlsUrl ? (
        <HlsPlayer src={session.hlsUrl} />
      ) : (
        <p role="status">Connecting to the broadcast stream...</p>
      )}

      {session?.ticket && (
        <div className="space-y-3 border-t pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="btn-secondary text-sm"
                disabled={!socketReady}
                onClick={() => sendReaction(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>

          {event?.chat_enabled !== false && (
            <div className="space-y-2">
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-3 text-sm">
                {!messages.length ? (
                  <p className="text-stone-300">No chat messages yet.</p>
                ) : (
                  messages.map((m, idx) => (
                    <div className="py-1" key={m.id || idx}>
                      {m.pinned && <strong>Pinned </strong>}
                      {m.created_at && <small>{new Date(m.created_at).toLocaleTimeString()}</small>}
                      {m.reply_id && <blockquote className="border-l pl-2 text-stone-300">{messages.find(item => item.id === m.reply_id)?.body || 'Earlier message'}</blockquote>}
                      <span className="font-semibold">{m.name || 'Participant'}:</span> {m.body}
                      <button className="ml-2 text-amber-200 underline" onClick={() => setReply(m)}>Reply</button>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {notice && <p role="alert">{notice}</p>}
              {reply && <p>Replying to {reply.name} <button onClick={() => setReply(null)}>Cancel</button></p>}
              {showEmojis && (
                <div className="flex flex-wrap gap-1.5 rounded-lg border bg-stone-800 p-2">
                  {CHAT_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      className="rounded px-2 py-1 text-lg hover:bg-slate-200"
                      onClick={() => addEmojiToChat(emoji)}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              <form className="flex flex-wrap gap-2" onSubmit={sendMessage}>
                <button
                  type="button"
                  className="btn-secondary px-3"
                  aria-label="Toggle emoji picker"
                  disabled={!socketReady}
                  onClick={() => setShowEmojis((v) => !v)}
                >
                  <Smile className="h-4 w-4" />
                </button>
                <input
                  className="input flex-1"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write a message"
                  aria-label="Chat message"
                  disabled={!socketReady}
                />
                <button className="btn-primary" disabled={!socketReady || !draft.trim()}>
                  Send
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
