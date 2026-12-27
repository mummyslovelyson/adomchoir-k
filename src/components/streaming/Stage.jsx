import { useEffect, useRef, useState } from 'react'
import {
  ControlBar,
  GridLayout,
  LiveKitRoom,
  ParticipantTile,
  RoomAudioRenderer,
  useRoomContext,
  useTracks,
} from '@livekit/components-react'
import '@livekit/components-styles'
import { RoomEvent, Track } from 'livekit-client'
import Hls from 'hls.js'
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

function RoomStage({ canPublish, isFullscreen, onToggleFullscreen }) {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false },
  )

  return (
    <div className="space-y-3">
      <div className={isFullscreen ? 'h-[calc(100vh-8rem)] w-full overflow-hidden rounded-xl bg-black' : 'aspect-video w-full overflow-hidden rounded-xl bg-black'}>
        <GridLayout tracks={tracks}>
          <ParticipantTile />
        </GridLayout>
      </div>
      <RoomAudioRenderer />
      <div className="flex flex-wrap items-center justify-between gap-2">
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
  const [messages, setMessages] = useState(() => session?.messages || [])
  const [draft, setDraft] = useState('')
  const [showEmojis, setShowEmojis] = useState(false)
  const [viewers, setViewers] = useState(null)
  const [reactionNote, setReactionNote] = useState('')
  const [socketReady, setSocketReady] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const socketRef = useRef(null)
  const stageRef = useRef(null)
  const chatEndRef = useRef(null)

  useEffect(() => {
    if (Array.isArray(session?.messages)) {
      setMessages(session.messages)
    }
  }, [session?.messages])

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
    socketRef.current.emit('message', { body }, (ok) => {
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
      className={isFullscreen ? 'card space-y-4 overflow-y-auto bg-white p-5' : 'card space-y-5 p-5'}
      aria-label="Live broadcast stage"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase text-red-800">
            Live stage{typeof viewers === 'number' ? ` / ${viewers} watching` : ''}
          </p>
          {reactionNote && <p className="text-sm text-slate-600">Latest reaction: {reactionNote}</p>}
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

      {session?.url && session?.token ? (
        <LiveKitRoom
          serverUrl={session.url}
          token={session.token}
          connect
          audio={canPublish ? (devices?.audio ? { deviceId: devices.audio } : true) : false}
          video={canPublish ? (devices?.video ? { deviceId: devices.video } : true) : false}
          options={{
            audioCaptureDefaults: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
          }}
          onDisconnected={() => leave?.()}
          data-lk-theme="default"
        >
          <RoomStage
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
                  <p className="text-slate-500">No chat messages yet.</p>
                ) : (
                  messages.map((m, idx) => (
                    <p key={m.id || idx}>
                      <span className="font-semibold">{m.name || 'Participant'}:</span> {m.body}
                    </p>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {showEmojis && (
                <div className="flex flex-wrap gap-1.5 rounded-lg border bg-slate-50 p-2">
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

              <form className="flex gap-2" onSubmit={sendMessage}>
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
