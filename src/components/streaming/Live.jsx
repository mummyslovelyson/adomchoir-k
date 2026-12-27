import { useCallback, lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, getApiError } from '../../lib/api'
import Manager, { Invitations } from './Manager'
import DeviceCheck from './DeviceCheck'

const Stage = lazy(() => import('./Stage'))
const enabled = import.meta.env.VITE_STREAMING_ENABLED === 'true'
const root = '/streaming/events'
const date = value => new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function Schedule({ event, run, storage, onSaved }) {
  return <form className="card space-y-4 p-5" onSubmit={e => {
    e.preventDefault()
    const form = e.currentTarget
    const values = Object.fromEntries(new FormData(form))
    values.starts_at = new Date(values.starts_at).toISOString()
    values.max_hosts = Number(values.max_hosts)
    values.featured = form.elements.featured.checked
    if (storage) values.auto_record = form.elements.auto_record.checked
    run('', values, event ? 'patch' : 'post', result => onSaved?.(result))
  }}>
    <h2 className="text-xl font-bold">{event ? 'Edit broadcast' : 'Schedule a broadcast'}</h2>
    <label className="block">Title<input className="input" name="title" required maxLength={140} defaultValue={event?.title}/></label>
    <label className="block">Description<textarea className="input" name="description" maxLength={2000} defaultValue={event?.description}/></label>
    <label className="block">Start in your time zone<input className="input" type="datetime-local" required name="starts_at"
      defaultValue={event && new Date(Date.parse(event.starts_at) - new Date(event.starts_at).getTimezoneOffset()*60000).toISOString().slice(0,16)}/></label>
    <label className="block">Cover image URL<input className="input" type="url" pattern="https://.*" name="thumbnail" defaultValue={event?.thumbnail}/></label>
    <label className="block">Audience<select className="input" name="privacy" defaultValue={event?.privacy || 'private'}>
      <option value="private">Private (signed-in members and invitees)</option><option value="public">Public</option>
    </select></label>
    <label className="block">Presenter limit<input className="input" name="max_hosts" type="number" min="6" max="10" required defaultValue={event?.max_hosts || 6}/></label>
    <label className="block"><input name="featured" type="checkbox" defaultChecked={event?.featured}/> Feature in listings</label>
    {storage && <label className="block"><input name="auto_record" type="checkbox" defaultChecked={event?.auto_record}/> Record automatically</label>}
    <button className="btn-primary">Save broadcast</button>
  </form>
}

function Directory({ data }) {
  const [query, search] = useState('')
  const [filter, select] = useState('')
  const events = data.events.filter(e =>
    e.title.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!filter || (filter === 'replay' ? e.replay : e.status === filter))
  ).sort((a,b) => Number(b.featured) - Number(a.featured))
  return <div className="space-y-6">
    <div className="flex flex-wrap gap-3">
      <input type="search" className="input flex-1 min-w-0" aria-label="Search broadcasts" placeholder="Search broadcasts" onChange={e => search(e.target.value)}/>
      <select aria-label="Show broadcasts" className="input max-w-48" onChange={e => select(e.target.value)}>
        <option value="">All broadcasts</option><option value="live">Live now</option>
        <option value="scheduled">Upcoming</option><option value="replay">Replays</option>
      </select>
    </div>
    {!events.length && <p>{data.events.length ? 'No broadcasts match your search.' : 'There are no broadcasts to show yet.'}</p>}
    <div className="grid gap-5 md:grid-cols-2">
      {events.map(e => <Link key={e.id} to={'/live/' + e.id} className="card overflow-hidden">
        {e.thumbnail && <img className="aspect-video w-full object-cover" alt="" src={e.thumbnail}/>}
        <div className="space-y-2 p-5">
          <p className="font-bold text-red-800 uppercase text-xs">{e.replay ? 'Replay' : e.status} / {e.privacy}</p>
          <h2 className="text-2xl font-bold break-words">{e.title}</h2>
          <time dateTime={e.starts_at}>{date(e.starts_at)}</time>
          <p className="line-clamp-3">{e.description}</p>
        </div>
      </Link>)}
    </div>
  </div>
}

function Broadcast({ data, run, refresh, studio }) {
  const { event, host, publish, allowed, storage, recordings = [] } = data
  const [invite, setInvite] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite'))
  const [name, setName] = useState('')
  const [consent, agree] = useState(false)
  const [session, join] = useState(null)
  const [devices, choose] = useState({})
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const [replay, play] = useState('')
  const leave = useCallback(() => join(null), [])
  const live = event.status === 'live'
  const scheduled = event.status === 'scheduled'
  const paid = event.privacy === 'paid'
  const recording = recordings.some(r => ['starting','active','recording'].includes(r.state))
  return <div className="space-y-5">
    <Link to=".." relative="path" className="underline">All broadcasts</Link>
    {studio && <Link className="ml-4 underline" to={'/live/'+event.id} target="_blank" rel="noopener noreferrer">Public page</Link>}
    <h2 className="text-3xl font-bold">{event.title}</h2>
    <p>{date(event.starts_at)} / {event.status} {recording && ' / Recording'}</p>
    <p>{event.description}</p>
    {host && <div className="card space-y-3 p-4">
      <p className="text-sm font-semibold capitalize">{event.privacy} / {event.max_hosts} presenters{event.featured && ' / Featured'}</p>
      <p>{!storage ? 'Recording storage unavailable' : event.auto_record ? 'Automatic recording on' : 'Manual recording'}</p>
      {!data.ready && (live || scheduled) && <p role="status">LiveKit is unavailable. Starting or joining a broadcast requires a connection.</p>}
      {scheduled && !paid && <button className="btn-secondary" aria-expanded={editing} onClick={() => {
        setSaved(false)
        setEditing(!editing)
      }}>{editing ? 'Cancel editing' : 'Edit broadcast'}</button>}
      {saved && <p role="status">Broadcast saved.</p>}
      {editing && scheduled && !paid && <Schedule {...{ event, run, storage }} onSaved={() => {
        setEditing(false)
        setSaved(true)
      }}/>}
    </div>}
    {host && (live || scheduled) && <Invitations {...{event,run}}/>}
    {paid && !allowed && <p>Ticket sales are unavailable.</p>}
    {!allowed && !invite && !paid && <p>Ask the host for an invitation.</p>}
    {live && publish && !session && <p>Join with your camera and microphone off. Turn them on when you are ready to be seen or heard.</p>}
    {live && allowed && session ? <Suspense fallback={<p>Connecting...</p>}>
      <Stage {...{ data, session, devices, run, refresh }} leave={leave}/>
    </Suspense> : (invite || (allowed && live) || (host && scheduled)) && <>
      {(publish || host || invite) && <DeviceCheck onSelect={choose}/>}
      <label className="block">Display name<input className="input" value={name} maxLength={70} onChange={e => setName(e.target.value)}/></label>
      <label className="block"><input type="checkbox" checked={consent} onChange={e => agree(e.target.checked)}/> I agree to participate in a broadcast that may be recorded and shared.</label>
      {invite ? <button className="btn-primary" disabled={!consent || !name.trim()} onClick={() =>
        run('/accept',{name,code:invite,consent},'post',() => {
          history.replaceState(history.state,'',location.pathname)
          setInvite(null)
        })}>Accept invitation</button>
        : live ? <button className="btn-primary" disabled={!consent || !data.ready}
          onClick={() => run('/token',{name,consent},'post',join)}>Join broadcast</button>
        : <button className="btn-primary" disabled={!consent || !data.ready || paid}
          onClick={() => {
            if (confirm('Start '+event.title+' for the '+event.privacy+' audience now?')) run('/start',{consent})
          }}>Start broadcast</button>}
    </>}
    {host && live && <section className="card flex flex-wrap gap-3 p-4">
      {live && <button className="btn-primary" onClick={() => {
        if (confirm('End the broadcast for everyone?')) run('/end',{})
      }}>End broadcast</button>}
      {live && storage && <button className="btn-secondary" onClick={() =>
        run('/recordings',{action: recording ? 'stop' : 'start'})}>{recording ? 'Stop' : 'Start'} recording</button>}
    </section>}
    {host && (recordings.length > 0 || event.status === 'ended') && <section className="card space-y-2 p-4">
      <h3 className="text-xl font-bold">Recordings</h3>
      {!recordings.length && <p>No recordings for this broadcast.</p>}
      {recordings.filter(r => r.state !== 'ready').map(r => <p key={r.id}>{date(r.created_at)} / {r.state}</p>)}
    </section>}
    {allowed && recordings.filter(r => r.state === 'ready' && (host || r.published)).map(r => <div className="flex flex-wrap gap-3" key={r.id}>
      {host && <span className="self-center">{r.published ? 'Published' : 'Unpublished'}</span>}
      <button className="btn-secondary" onClick={() => run('/recordings/'+r.id,{},'get',result => play(result.url))}>Replay {date(r.created_at)}</button>
      {host && <button className="btn-secondary" onClick={() => {
        if (confirm(r.published ? 'Remove this replay from the broadcast page?' : 'Make this replay available to the broadcast audience?')) {
          run('/recordings',{id:r.id,action:r.published ? 'unpublish' : 'publish'},'post',() => play(''))
        }
      }}>
        {r.published ? 'Unpublish' : 'Publish'} replay</button>}
    </div>)}
    {allowed && replay && <video className="w-full" controls playsInline src={replay}/>}
  </div>
}

export default function Live({ studio = false }) {
  const { id } = useParams()
  return <Page key={id || 'list'} id={id} studio={studio}/>
}

function Page({ id, studio }) {
  const path = id ? root + '/' + encodeURIComponent(id) : root
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, reload] = useState(0)
  const refresh = useCallback(() => reload(n => n+1), [])
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    let timer
    async function load() {
      try {
        const response = await api.get(path,{signal:controller.signal})
        const value = response.data?.data ?? response.data
        if (id ? value?.event?.id !== id : !Array.isArray(value?.events)) throw Error()
        if (!controller.signal.aborted) setData(value)
      } catch {
        if (!controller.signal.aborted) {
          setData(null)
          setError('Cannot load broadcasts right now.')
        }
        return
      }
      if (!controller.signal.aborted) timer = setTimeout(load,30000)
    }
    load()
    return () => { controller.abort(); clearTimeout(timer) }
  },[id,path,revision])

  async function run(suffix, payload, method = 'post', done) {
    if (busy || !enabled) return
    setBusy(true)
    setError('')
    try {
      const response = await api[method](path+suffix,payload)
      done?.(response.data?.data ?? response.data)
      refresh()
    } catch (err) { setError(getApiError(err)) }
    finally { setBusy(false) }
  }

  return <div className={studio ? 'w-full space-y-5' : 'mx-auto max-w-6xl space-y-6 px-4 py-12'}>
    <h1 className="text-4xl font-bold">{studio ? 'Broadcast studio' : 'Adom Choir Live'}</h1>
    {error && <p role="alert">{error} <button className="underline" onClick={() => {setError('');refresh()}}>Retry</button></p>}
    {!enabled ? <div className={studio ? 'w-full space-y-6' : 'max-w-2xl space-y-6'}>
      <p>Live broadcasts are unavailable. <Link className="underline" to="/videos">Watch choir videos</Link></p>
      {studio && <DeviceCheck/>}
    </div> : data ? <fieldset disabled={busy} className="min-w-0">
      {id ? <Broadcast {...{data,run,refresh,studio}}/> : studio ? <Manager {...{data,run,refresh,date,Schedule}}/> : <Directory data={data}/>}
    </fieldset> : !error && <p role="status">Loading broadcasts...</p>}
  </div>
}
