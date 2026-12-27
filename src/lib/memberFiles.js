import Papa from 'papaparse'

export const columns = { memberNo:'Member No', name:'Full Name', email:'Email', phone:'Phone', voice:'Voice Section', gender:'Gender', joined:'Joined Date', status:'Status' }
const aliases = {
  memberNo:['memberno','membernumber','memberid','idno'],name:['fullname','name','membername'],
  email:['email','emailaddress'],phone:['phone','phonenumber','mobile','mobilenumber','telephone','contact'],
  voice:['voicesection','voice','voicepart','section','part'],gender:['gender','sex'],
  joined:['joineddate','datejoined','joined','joindate'],status:['status','membershipstatus'],
}
const required = ['name','email','phone','voice']
const keyOf = v => Object.keys(aliases).find(k => aliases[k].includes(String(v).toLowerCase().replace(/[^a-z]/g,'')))
const complete = keys => required.every(k => keys.includes(k))
const cleanPhone = value => String(value || '').replace(/^'(?=\+)/,'').replace(/[\s().-]/g,'').replace(/^([235]\d{8})$/, '0$1')
const phoneKey = s => cleanPhone(s).replace(/^\+?233(?=\d{9}$)/,'0')
const dateOK = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s

export function reviewRows(matrix, existing, voices) {
  const start = matrix.findIndex(r => complete(r.map(keyOf)))
  if (start < 0) throw new Error('Use the template headers Full Name, Email, Phone and Voice Section.')
  const headers = matrix[start].map(keyOf)
  const used = headers.filter(Boolean)
  if (new Set(used).size !== used.length) throw new Error('Remove duplicate column headings.')
  const seen = new Set()
  const keys = r => [r.email && 'e'+r.email.trim().toLowerCase(), r.phone && 'p'+phoneKey(r.phone), r.memberNo && 'm'+r.memberNo.toLowerCase()].filter(Boolean)
  existing.forEach(r => keys(r).forEach(k => seen.add(k)))
  const entries = []
  for (const [i, cells] of matrix.slice(start+1).entries()) {
    if (!cells.some(v => String(v ?? '').trim()) || complete(cells.map(keyOf))) continue
    const row = {}
    headers.forEach((key,index) => {
      const text = String(cells[index] ?? '').trim()
      if (key && text) row[key] = text
    })
    row.phone = cleanPhone(row.phone)
    row.email = row.email?.toLowerCase() || ''
    row.voice = voices.find(v => v.toLowerCase() === row.voice?.toLowerCase()) || row.voice
    row.status = row.status ? row.status[0].toUpperCase()+row.status.slice(1).toLowerCase() : 'Active'
    const problems = []
    if (!row.name || row.name.length < 2 || row.name.length > 150) problems.push('Check name')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(row.email) || row.email.length>254) problems.push('Check email')
    if (!/^\+?\d{7,15}$/.test(row.phone)) problems.push('Check phone')
    if (!voices.includes(row.voice)) problems.push('Unknown voice')
    if (!['Active','Inactive','Suspended','Alumni'].includes(row.status)) problems.push('Unknown status')
    if (row.joined && !dateOK(row.joined)) problems.push('Use YYYY-MM-DD')
    if (row.memberNo?.length>40 || row.gender?.length>30) problems.push('Field too long')
    if (keys(row).some(k=>seen.has(k))) problems.push('Duplicate')
    if (!problems.length) keys(row).forEach(k=>seen.add(k))
    entries.push({ line:start+i+2, row, error:problems.join(', ') })
  }
  if (!entries.length || entries.length>500) throw new Error('Choose a file with 1 to 500 members.')
  return entries
}

export function pdfRows(pages) {
  let positions
  const rows = []
  for (const items of pages) {
    const lines = []
    for (const item of items.filter(i=>i.str?.trim()).sort((a,b)=>b.transform[5]-a.transform[5])) {
      const y = item.transform[5]
      if (!lines.length || Math.abs(lines.at(-1).y-y)>3) lines.push({y,parts:[]})
      lines.at(-1).parts.push({x:item.transform[4],text:item.str.trim(),width:item.width})
    }
    for (const {parts} of lines) {
      parts.sort((a,b)=>a.x-b.x)
      const text = parts.map(p=>p.text).join(' ')
      if (/[|,;\t]/.test(text) && (parts.length===1 || text.includes('|'))) {
        const split = Papa.parse(text,{delimitersToGuess:['|',',',';','\t']}).data[0]
        if (split.length>=4) { rows.push(split); continue }
      }
      const headings = []
      for (const p of parts) {
        const last = headings.at(-1)
        if (last && p.x-last.end < 5 && keyOf(last.text+' '+p.text)) {
          last.text+=' '+p.text
          last.end=p.x+p.width
        } else headings.push({...p,end:p.x+p.width})
      }
      if (complete(headings.map(h=>keyOf(h.text)))) {
        positions=headings.map((h,i)=>i ? (headings[i-1].end+h.x)/2 : 0)
        rows.push(headings.map(h=>h.text))
      } else if (positions) {
        const cells=positions.map(()=>[])
        for (const p of parts) {
          const index=positions.findLastIndex(x=>p.x + p.width/2 >= x)
          cells[Math.max(0,index)].push(p.text)
        }
        rows.push(cells.map(c=>c.join(' ')))
      }
    }
  }
  if (!rows.length) throw new Error('Use a PDF with selectable text and column headings. Scanned pages need OCR first.')
  return rows
}

export async function readFileRows(file) {
  if (!file || file.size>10*1024*1024) throw new Error('Select a file no larger than 10 MB.')
  const type=file.name.split('.').pop().toLowerCase()
  if (type==='csv') {
    const {data,errors}=Papa.parse(await file.text(),{skipEmptyLines:'greedy'})
    if (errors.some(e=>e.type==='Quotes')) throw new Error('Check the quotation marks in your CSV.')
    return data
  }
  if (type==='pdf') {
    const pdf=await import('pdfjs-dist/build/pdf.mjs')
    pdf.GlobalWorkerOptions.workerSrc=(await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
    const task=pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,disableFontFace:true})
    try {
      const doc=await task.promise
      if (doc.numPages>50) throw new Error('Use 50 PDF pages or fewer.')
      const pages=[]
      for(let n=1;n<=doc.numPages;n++){
        const page=await doc.getPage(n)
        pages.push((await page.getTextContent()).items)
        page.cleanup()
      }
      return pdfRows(pages)
    } finally { await task.destroy() }
  }
  if (!['xls','xlsx'].includes(type)) throw new Error('Choose a CSV, Excel or PDF file.')
  const XLSX=await import('@e965/xlsx')
  const book=XLSX.read(await file.arrayBuffer(),{sheetRows:503,sheets:0,cellDates:true,cellHTML:false})
  const sheet=book.Sheets[book.SheetNames[0]]
  const range=XLSX.utils.decode_range(sheet['!fullref'] || sheet['!ref'] || 'A1')
  if (range.e.r>501 || range.e.c>100) throw new Error('Use at most 500 members and 101 columns on the first sheet.')
  if (Object.values(sheet).some(cell=>cell?.f)) throw new Error('Replace spreadsheet formulas with their values before importing.')
  return XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:true}).map(row=>row.map(v=>
    v instanceof Date ? [v.getFullYear(),String(v.getMonth()+1).padStart(2,'0'),String(v.getDate()).padStart(2,'0')].join('-') : v))
}

export async function saveWorkbook(rows, template=false) {
  const XLSX=await import('@e965/xlsx')
  const book=XLSX.utils.book_new()
  const data=[Object.values(columns),...rows.map(row=>Object.keys(columns).map(key=>String(row[key]??'')))]
  const sheet=XLSX.utils.aoa_to_sheet(data)
  sheet['!cols']=[16,32,38,21,21,14,18,16].map(wch=>({wch}))
  sheet['!autofilter']={ref:sheet['!ref']}
  XLSX.utils.book_append_sheet(book,sheet,'Members')
  XLSX.writeFile(book,template?'choir-import-template.xlsx':'choir-members.xlsx',{compression:true})
}
