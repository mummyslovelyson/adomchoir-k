import { test } from 'node:test'
import assert from 'node:assert/strict'
import { File } from 'node:buffer'
import { prepareMusicFile, downloadProps } from '../src/lib/musicFiles.js'

test('score upload is a document without a public media listing', async () => {
  const form = await prepareMusicFile(new File(['%PDF-1.7'], 'score.PDF'), true)
  assert.equal(form.get('file').type, 'application/pdf')
  assert.equal(form.get('isPublic'), 'false')
  await assert.rejects(prepareMusicFile(new File(['not a pdf'], 'bad.pdf'), true))
})

test('audio accepts MP3 and WAV headers and rejects mismatches and oversized files', async () => {
  for (const [name,head,type] of [['a.mp3','ID3','audio/mpeg'],['b.wav','RIFF0000WAVE','audio/wav']]) {
    const form = await prepareMusicFile(new File([head], name), false)
    assert.equal(form.get('file').type, type)
  }
  await assert.rejects(prepareMusicFile(new File(['%PDF-1.7'], 'bad.mp3'), false))
  await assert.rejects(prepareMusicFile({name:'big.wav',size:10485761}, false), /10 MB/)
})

test('downloads use attachment delivery and skip broken filename-only scores', () => {
  assert.equal(downloadProps('score.pdf','Title',true),null)
  assert.equal(downloadProps('javascript:alert(1)','Title',true),null)
  assert.equal(downloadProps('https://res.cloudinary.com/demo/image/upload/v1/a.pdf','Choir score',true).href,
    'https://res.cloudinary.com/demo/image/upload/fl_attachment:Choir_score/v1/a.pdf')
  assert.equal(downloadProps('/audio/a.wav','Alto').download,'Alto.wav')
  assert.equal(downloadProps('https://example.org/recording.mp3?key=123','Full').href,'https://example.org/recording.mp3?key=123')
})
