import { useState } from 'react'
import { Upload, Download } from 'lucide-react'
import { Modal } from './ui/Feedback'
import { useAuthStore, useNotificationStore, hasPermission } from '../lib/authStore'
import { useDatabaseStore, hydrateAppFromApi } from '../lib/db'
import { memberApi, getApiError } from '../lib/api'
import { readFileRows, reviewRows, saveWorkbook, columns } from '../lib/memberFiles'

const escapeHtml = (text) => text
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;')

export default function MemberImport({ onComplete, accountsDefault=false }) {
  const user=useAuthStore(s=>s.user)
  const notify=useNotificationStore(s=>s.push)
  const db=useDatabaseStore(s=>s.db)
  const users=useDatabaseStore(s=>s.users)
  const [open,setOpen]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [entries,setEntries]=useState([])
  const [accounts,setAccounts]=useState(accountsDefault)
  const canCreateAccounts=hasPermission(user?.role,'members','create')
  if (!['superadmin','admin'].includes(user?.role) || !canCreateAccounts) return null
  const valid=entries.filter(e=>!e.error)
  const close=()=>{ if (!busy) {setOpen(false);setEntries([]);setError('');setAccounts(accountsDefault)} }
  const preview=async event=>{
    const file=event.target.files[0]
    event.target.value=''
    if(!file)return
    setError('')
    setEntries([])
    setBusy(true)
    try{
      const voices=(db.cms?.voiceSections || []).map(v=>v.name)
      const rows=await readFileRows(file)
      setEntries(reviewRows(rows,[...(db.members||[]),...users],voices.length?voices:['Soprano','Alto','Tenor','Bass']))
    }catch(err){setError(err.message || 'Cannot read this file. Try the Excel template.')}
    finally{setBusy(false)}
  }
  const submit=async()=>{
    if(!valid.length || busy)return
    setBusy(true)
    setError('')
    try{
      const result=await memberApi.importMembers({rows:valid.map(e=>e.row),createAccounts:canCreateAccounts && accounts})
      setEntries([])
      setOpen(false)
      setAccounts(accountsDefault)
      onComplete?.()
      const refreshed=await hydrateAppFromApi(undefined,{force:true})
      notify('Imported '+result.imported+' members and created '+result.accounts+' sign-in accounts.'+(refreshed?.ok?'':' Reload the directory to see the changes.'),'success')
    }catch(err){setError(getApiError(err,'Import could not be confirmed. Refresh the directory before retrying.'))}
    finally{setBusy(false)}
  }
  return <>
    <button disabled={busy} onClick={()=>setOpen(true)} className="btn-secondary btn-sm"><Upload size={15}/> Import {accountsDefault?'users':'members'}</button>
    <Modal open={open} onClose={close} title="Import choir members" size="xl" footer={<>
      <button disabled={busy} className="btn-secondary" onClick={close}>Cancel</button>
      <button disabled={busy || !valid.length} className="btn-primary" onClick={submit}>{busy?'Working...':'Import '+valid.length+' valid '+(valid.length===1?'row':'rows')}</button>
    </>}>
      <div className="space-y-4 text-sm">
        <p>Use a CSV, the first sheet of an Excel workbook, or a PDF with a selectable text table. Up to 500 members and 10 MB per file.</p>
        <button className="btn-secondary btn-sm" onClick={()=>saveWorkbook([],true).catch(()=>setError('Template download failed.'))}><Download size={14}/> Excel template</button>
        <p>Include Full Name, Email, Phone and Voice Section. Member numbers are assigned if blank. Use YYYY-MM-DD for joined dates.</p>
        <input aria-label="Member file" className="input w-full" type="file" disabled={busy} accept=".csv,.xlsx,.xls,.pdf" onChange={preview}/>
        {canCreateAccounts && <label className="flex items-start gap-2">
          <input type="checkbox" className="mt-1" checked={accounts} disabled={busy} onChange={e=>setAccounts(e.target.checked)}/>
          <span>Create sign-in accounts for active members. They must use Forgot password to set a password. No roles or passwords are read from the file.</span>
        </label>}
        {error && <p role="alert" className="text-brand-700">{error}</p>}
        {entries.length>0 && <>
          <p role="status" className="font-semibold">{valid.length} ready &middot; {entries.length-valid.length} skipped. Review contact details before importing. Existing records stay unchanged.</p>
          <div className="max-h-72 overflow-auto rounded-xl border">
            <table className="table-base whitespace-nowrap">
              <thead className="sticky top-0 bg-white"><tr><th>Row</th><th>Review</th>{Object.values(columns).map(key=><th key={key}>{key}</th>)}</tr></thead>
              <tbody>{entries.map(e=><tr key={e.line}><td>{e.line}</td><td className={e.error?'text-brand-700':'text-green-800'}>{e.error || 'Ready'}</td>
                {Object.keys(columns).map(key=><td key={key}>{escapeHtml(String(e.row[key] ?? ''))}</td>)}</tr>)}</tbody>
            </table>
          </div>
        </>}
      </div>
    </Modal>
  </>
}
