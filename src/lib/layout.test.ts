import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mapRoom, usesSidePanel } from './layout.ts'

test('ponsel mendatar dan laptop memakai panel kiri', () => {
  for (const [w, h] of [[568, 320], [667, 375], [844, 390], [932, 430], [1000, 700], [1280, 800]] as const) {
    assert.equal(usesSidePanel(w, h), true, `${w}x${h}`)
  }
})

test('ponsel tegak dan tablet tetap memakai lembar bawah', () => {
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [900, 600]] as const) {
    assert.equal(usesSidePanel(w, h), false, `${w}x${h}`)
  }
  // Papan ketik yang terbuka memendekkan layar ponsel tegak.
  assert.equal(usesSidePanel(412, 380), false)
})

test('makin sempit petanya, makin sedikit kendali yang tampil', () => {
  assert.deepEqual(
    [400, 190, 189, 139, 99, 43, -80].map(mapRoom),
    ['lega', 'lega', 'sedang', 'sempit', 'sesak', 'habis', 'habis'],
  )
})
