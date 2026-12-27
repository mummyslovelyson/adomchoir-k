import { useEffect, useRef, useState } from 'react'
import {
  ControlBar,
  GridLayout,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useTracks,
} from '@livekit/components-react'
import '@livekit/components-styles'
import { Track } from 'livekit-client'
import Hls from 'hls.js'
import { io } from 'socket.io-client'

const REACTIONS = ['Amen', '👏', '🙏', '❤️', '🎵']

function RoomStage({ canPublish }) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false },
  )

  return (
    <div className="space-y-3">
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
        <GridLayout tracks={tracks}>
          <ParticipantTile />
        </GridLayout>
      </div>
      <RoomAudioRenderer />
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
    </div>
  )
}

function HlsPlayer({ src }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || !src) return
    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src
      return
    }
    if (!Hls.isSupported()) return
    const hls = new Hls({ lowLatencyMode: true })
    hls.loadSource(src)
    hls.attachMedia(video)
    return () => hls.destroy()
  }, [src])

  return (
    <video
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
  const canPublish = Boolean(host || publish)
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [viewers, setViewers] = useState(null)
  const [reactionNote, setReactionNote] = useState('')
  const [socketReady, setSocketReady] = useState(false)
  const socketRef = useRef(null)

  useEffect(() => {
    if (!session?.ticket) return
    const target = session.socketUrl || import.meta.env.VITE_STREAM_SOCKET_URL || window.location.origin
    const socket = io(target, {
      transports: ['websocket'],
      auth: { ticket: session.ticket },
    })
    socketRef.current = socket

    socket.on('connect', () => setSocketReady(true))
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

  function sendMessage(e) {
    e.preventDefault()
    const body = draft.trim()
    if (!body || !socketRef.current) return
    socketRef.current.emit('message', { body }, (ok) => {
      if (ok) setDraft('')
    })
  }

  function sendReaction(emoji) {
    socketRef.current?.emit('reaction', emoji)
  }

  return (
    <section className="card space-y-5 p-5" aria-label="Live broadcast stage">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase text-red-800">
            Live stage{typeof viewers === 'number' ? ` / ${viewers} watching` : ''}
          </p>
          {reactionNote && <p className="text-sm text-slate-600">Latest reaction: {reactionNote}</p>}
        </div>
        <button type="button" className="btn-secondary" onClick={leave}>
          Leave broadcast
        </button>
      </div>

      {session?.url && session?.token ? (
        <LiveKitRoom
          serverUrl={session.url}
          token={session.token}
          connect
          audio={canPublish ? (devices?.audio ? { deviceId: devices.audio } : true) : false}
          video={canPublish ? (devices?.video ? { deviceId: devices.video } : true) : false}
          onDisconnected={() => leave?.()}
          data-lk-theme="default"
        >
          <RoomStage canPublish={canPublish} />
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
                  <p className="text-slate-500">No chat messages yet.</p>
                ) : (
                  messages.map((m, idx) => (
                    <p key={m.id || idx}>
                      <span className="font-semibold">{m.name || 'Participant'}:</span> {m.body}
                    </p>
                  ))
                )}
              </div>
              <form className="flex gap-2" onSubmit={sendMessage}>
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
