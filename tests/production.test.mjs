import test from 'node:test'
import assert from 'node:assert/strict'
import { orderTracks, readStats, sceneDefaults } from '../src/components/streaming/production.mjs'

const feeds = ['a','b','c'].map(identity => ({participant:{identity}, source:'camera'}))
const share = {...feeds[0], source:'screen_share'}
test('production views keep source order intact and prioritize the selected feed', () => {
  assert.equal(Object.keys(sceneDefaults).length, 6)
  assert.equal(orderTracks(feeds,'Speaker','','b',[])[0], feeds[1])
  assert.equal(orderTracks(feeds,'Spotlight','c','a',[])[0], feeds[2])
  assert.equal(orderTracks(feeds,'Grid','','',['b'])[0], feeds[1])
  assert.deepEqual(orderTracks([...feeds,share],'Picture in picture','b','',[]), [share,feeds[1]])
  assert.equal(orderTracks([...feeds,share],'Auto','','',[])[0], share)
  assert.equal(feeds[0].participant.identity,'a')
})
test('health metrics include zero readings and skip missing statistics', () => {
  assert.deepEqual(readStats([{type:'inbound-rtp',packetsLost:0,jitter:.014},{type:'outbound-rtp'}],'Guest','mic'),
    ['Guest / mic / 0 packets lost / 14 ms jitter'])
})
