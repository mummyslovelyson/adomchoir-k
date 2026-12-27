import test from 'node:test'
import assert from 'node:assert/strict'
import { pdfRows, reviewRows, readFileRows } from '../src/lib/memberFiles.js'

test('PDF columns align by text centre when headings are centred over wider data',()=>{
  const make=(str,x,width,y)=>({str,width,transform:[1,0,0,1,x,y]})
  const header=[make('Full Name',23,54,90),make('Email',125,31,90),make('Phone',216,32,90),make('Voice Section',279,68,90)]
  const data=[make('New Singer',22,57,65),make('new@example.org',95,90,65),make('0246000000',202,60,65),make('Alto',279,21,65)]
  const records=reviewRows(pdfRows([[...header,...data],[...header,...data]]),[],['Alto'])
  assert.equal(records[0].error,'')
  assert.equal(records[0].row.email,'new@example.org')
  assert.equal(records[1].error,'Duplicate')
  assert.throws(()=>pdfRows([[]]),/OCR/)
})

test('CSV review handles quoted names, repeats, invalid dates and ignored password and role fields',async()=>{
  const matrix=await readFileRows({name:'test.csv',text:async()=>[
    'Full Name,Email,Phone,Voice,Role,Password,Joined',
    '"Singer, One",one@example.org,0240000001,alto,admin,ignored,2026-01-31',
    'Singer Two,two@example.org,+233240000001,Alto,,,2026-01-31',
    'Singer Three,three@example.org,0240000003,Alto,,,2026-02-31',
  ].join('\n')})
  const entries=reviewRows(matrix,[],['Alto'])
  assert.deepEqual(entries[0].row,{name:'Singer, One',email:'one@example.org',phone:'0240000001',voice:'Alto',joined:'2026-01-31',status:'Active'})
  assert.match(entries[1].error,/Duplicate/)
  assert.match(entries[2].error,/YYYY/)
  assert.match(reviewRows(matrix,[{email:'ONE@example.org'}],['Alto'])[0].error,/Duplicate/)
})
