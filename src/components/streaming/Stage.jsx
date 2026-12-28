import { useEffect, useRef, useState } from 'react'

import {
  ControlBar, LiveKitRoom, RoomAudioRenderer, useRoomContext,
} from '@livekit/components-react'
import '@livekit/components-styles'
import Production from './Production.jsx'
import { RoomEvent } from 'livekit-client'
import { io } from 'socket.io-client'
import { Maximize2, Minimize2, Volume2 } from 'lucide-react'

const REACTIONS = ['Amen', 'Applause', 'Prayer', 'Music', 'Fire', 'Support', 'Smile']

const CHAT_EMOJIS = ['Applause', 'Prayer', 'Music', 'Fire', 'Support', 'Smile', 'Thanks']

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

function ReactionBar({ onReaction, draft }) {
  return (
    <div className="flex items-center gap-2">
      {REACTIONS.map((reaction) => (
        <button
          key={reaction}
          className="btn-ghost text-sm flex items-center gap-1"
          onClick={() => onReaction(reaction)}
        >
          {reaction}
        </button>
      ))}
    </div>
  )
}

function ChatInput({ onSend, draft, setDraft }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value.slice(0, 500))}
        className="input flex-1"
        placeholder="Type a reaction or chat message..."
        aria-label="Chat message"
      />
      <button className="btn-primary" onClick={() => onSend(draft)}>
        Send
      </button>
    </div>
  )
}

export default function Stage({ data, Schedule, run, date, refresh }) {
  const [panel, setPanel] = useState('')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')

  const toggle = name => setPanel(panel === name ? '' : name)
  const priority = {live:0, starting:1, scheduled:2, ended:3}
  const matches = data.events.filter(e => (status === 'all' || e.status === status) &&
    [e.title,e.description].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => {
      const delta = Date.parse(a.starts_at) - Date.parse(b.starts_at)
      if (sort !== 'priority') return sort === 'oldest' ? delta : -delta
      return (priority[a.status] ?? 4) - (priority[b.status] ?? 4) || (a.status === 'scheduled' ? delta : -delta)
    })

  function sendReaction(reaction) {
    socketRef.current?.emit('reaction', reaction)
  }

  function addEmojiToChat(emoji) {
    setDraft((prev) => (prev + emoji).slice(0, 500))
  }

  return <div className="space-y-5">
    <div className="space-y-5">
      {data.events.filter(e => (status === 'all' || e.status === status) &&
        [e.title,e.description].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
        .sort((a,b) => {
          const delta = Date.parse(a.starts_at) - Date.parse(b.starts_at)
          if (sort !== 'priority') return sort === 'oldest' ? delta : -delta
          return (priority[a.status] ?? 4) - (priority[b.status] ?? 4) || (a.status === 'scheduled' ? delta : -delta)
        })
        .map((e) => (
          <div key={e.id} className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.25em] text-brand-600">{e.category}</p>
                <h3 className="mt-2 text-lg font-bold">{e.title}</h3>
                <p className="text-xs text-ink-500">{e.venue}</p>
              </div>
              <ReactionBar onReaction={sendReaction} draft={draft} />
            </div>
            <p className="text-sm text-ink-600">{e.body}</p>
          </div>
        ))}
    </div>

    <ChatInput onSend={() => {
      socketRef.current?.emit('chat', draft)
      setDraft('')
    }} draft={draft} setDraft={setDraft} />
  </div>
}