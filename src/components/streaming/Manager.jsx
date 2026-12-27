import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarDays, Plus, Radio, SlidersHorizontal } from 'lucide-react'
import DeviceCheck from './DeviceCheck'

const statuses = { all:'All', live:'Live now', scheduled:'Scheduled', ended:'Ended' }

function CopyLink({ url }) {
  const [message, setMessage] = useState('')
  return <div className="flex flex-wrap items-center gap-2">
    <input className="input min-w-0 flex-1" aria-label="Share link" readOnly value={url} onFocus={e => e.target.select()}/>
    <button className="btn-secondary" onClick={async () => {
      try { await navigator.clipboard.writeText(url); setMessage('Copied') }
      catch { setMessage('Select the link and copy it manually.') }
    }}>Copy link</button>
    <span role="status">{message}</span>
  </div>
}

export function Invitations({ event, run }) {
  const [invite, setInvite] = useState(null)
  const url = location.origin + '/live/' + event.id
  return <details className="card w-full min-w-0 p-4">
    <summary className="cursor-pointer font-bold">Invitations and sharing</summary>
    {event.privacy === 'public' && <div className="mt-4"><p>Public broadcast link</p><CopyLink url={url}/></div>}
    <p className="my-3">Send each invitation privately to one person. Each link works once.</p>
    <div className="flex flex-wrap gap-2">
      {['viewer','speaker','moderator'].filter(kind => kind !== 'viewer' || event.privacy !== 'paid').map(kind =>
        <button key={kind} className="btn-secondary" onClick={() => {
          if (kind === 'moderator' && !confirm('Create a link granting moderator access?')) return
          setInvite(null)
          run('/invitations',{kind},'post',result => {
            if (result?.code) setInvite({kind,url:url+'#invite='+encodeURIComponent(result.code)})
          })
        }}>Invite {kind}</button>)}
    </div>
    {invite && <div className="mt-4">
      <p>Single-use {invite.kind} invitation</p>
      <CopyLink key={invite.url} url={invite.url}/>
      <button className="mt-2 underline" onClick={() => setInvite(null)}>Hide invitation</button>
    </div>}
  </details>
}

export default function Manager({ data, Schedule, run, date, refresh }) {
  const [panel, setPanel] = useState('')
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('priority')
  const navigate = useNavigate()
  const toggle = name => setPanel(panel === name ? '' : name)
  const priority = {live:0, starting:1, scheduled:2, ended:3}
  const matches = data.events.filter(e => (status === 'all' || e.status === status) &&
    [e.title,e.description].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a,b) => {
      const delta = Date.parse(a.starts_at) - Date.parse(b.starts_at)
      if (sort !== 'priority') return sort === 'oldest' ? delta : -delta
      return (priority[a.status] ?? 4) - (priority[b.status] ?? 4) || (a.status === 'scheduled' ? delta : -delta)
    })
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-3">
      {data.organizer && <button className="btn-primary" aria-expanded={panel === 'schedule'} onClick={() => toggle('schedule')}>
        <Plus size={18}/> {panel === 'schedule' ? 'Close form' : 'Schedule broadcast'}
      </button>}
      <button className="btn-secondary" aria-expanded={panel === 'devices'} onClick={() => toggle('devices')}>
        <SlidersHorizontal size={17}/> {panel === 'devices' ? 'Close device test' : 'Test equipment'}
      </button>
      <button className="underline" onClick={refresh}>Refresh</button>
    </div>
    {panel === 'devices' && <DeviceCheck/>}
    {panel === 'schedule' && data.organizer && <Schedule storage={data.storage} run={run}
      onSaved={result => navigate(result.event.id)}/>}
    {!data.storage && data.organizer && <p className="text-sm">Recording storage is unavailable. You can still schedule broadcasts.</p>}
    <div className="flex flex-wrap gap-2">
      {Object.entries(statuses).map(([key,label]) =>
        <button key={key} aria-pressed={status === key} onClick={() => setStatus(key)}
          className={'rounded-full px-4 py-2 text-sm font-semibold '+(status === key ? 'bg-red-800 text-white' : 'bg-stone-100 text-stone-800')}>
          {label} ({data.events.filter(e => key === 'all' || e.status === key).length})
        </button>)}
    </div>
    <div className="flex flex-wrap gap-3">
      <input className="input min-w-0 flex-1 basis-56" type="search" aria-label="Search broadcasts" placeholder="Search titles or descriptions" value={search} onChange={e => setSearch(e.target.value)}/>
      <select className="input sm:max-w-52" aria-label="Sort broadcasts" value={sort} onChange={e => setSort(e.target.value)}>
        <option value="priority">Live and upcoming first</option>
        <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
      </select>
    </div>
    <div className="card divide-y divide-stone-200">
      {!matches.length && <p className="p-6">{data.events.length ? 'No broadcasts match these filters.' : 'No broadcasts have been scheduled.'}</p>}
      {matches.map(event => <article key={event.id} className="flex flex-wrap items-center gap-4 p-4">
        <div className="hidden h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-stone-100 text-red-800 sm:flex">
          {event.thumbnail ? <img className="h-full w-full object-cover" alt="" src={event.thumbnail}/> : event.status === 'live' ? <Radio/> : <CalendarDays/>}
        </div>
        <div className="min-w-0 flex-1 basis-52">
          <p className="text-xs font-bold uppercase tracking-wide text-red-800">{statuses[event.status] || event.status} / {event.privacy}{event.featured && ' / Featured'}</p>
          <h2 className="my-1 break-words text-lg font-bold">{event.title}</h2>
          <time className="text-sm" dateTime={event.starts_at}>{date(event.starts_at)}</time>
        </div>
        <Link className="btn-secondary" to={event.id} aria-label={'Open '+event.title}>
          {event.status === 'live' ? 'Open studio' : event.status === 'ended' ? 'View recordings' : 'Open broadcast'}
        </Link>
      </article>)}
    </div>
  </div>
}
