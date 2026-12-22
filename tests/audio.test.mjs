import { test } from 'node:test'
import assert from 'node:assert/strict'
import { audioTracks } from '../src/lib/audioTracks.js'

test('only playable sources appear, and different voices use their own recordings', () => {
  assert.deepEqual(audioTracks({practiceTracks:{Full:true,Alto:false}}), [])
  assert.deepEqual(audioTracks({audioUrl:'https://example.org/full.mp3',practiceTracks:{
    Soprano:true, Alto:'https://example.org/alto.wav', Tenor:'', Bass:false,
  }}), [{part:'Alto',url:'https://example.org/alto.wav'},{part:'Full',url:'https://example.org/full.mp3'}])
})
