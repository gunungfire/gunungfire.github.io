import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyFeed, receiveFeed } from './liveFeed.ts'
import type { LiveBundle } from '../types.ts'

const bundle = (generatedAtISO: string): LiveBundle => ({ generatedAtISO, sources: [] })
const ok = (tag: string) => ({ kind: 'ok' as const, live: bundle(tag) })

test('jawaban telat dari gunung sebelumnya diabaikan', () => {
  // Dukono lambat, orang pindah ke Krakatau, lalu jawaban Dukono baru tiba.
  const krakatau = receiveFeed(emptyFeed('krakatau'), {
    volcanoId: 'krakatau',
    seq: 2,
    result: ok('krakatau'),
  })
  const sesudah = receiveFeed(krakatau, { volcanoId: 'dukono', seq: 1, result: ok('dukono') })
  assert.equal(sesudah, krakatau)
  // Kegagalan yang telat pun bukan urusan gunung yang baru.
  assert.equal(
    receiveFeed(krakatau, { volcanoId: 'dukono', seq: 9, result: { kind: 'failed' } }),
    krakatau,
  )
})

test('permintaan lama tidak menimpa jawaban yang lebih baru', () => {
  const baru = receiveFeed(emptyFeed('ibu'), { volcanoId: 'ibu', seq: 2, result: ok('baru') })
  assert.equal(receiveFeed(baru, { volcanoId: 'ibu', seq: 1, result: ok('lama') }), baru)
  assert.equal(receiveFeed(baru, { volcanoId: 'ibu', seq: 1, result: { kind: 'failed' } }), baru)
})

test('pengambilan yang gagal mempertahankan salinan terakhir', () => {
  const baru = receiveFeed(emptyFeed('ibu'), { volcanoId: 'ibu', seq: 1, result: ok('a') })
  const gagal = receiveFeed(baru, { volcanoId: 'ibu', seq: 2, result: { kind: 'failed' } })
  assert.equal(gagal.fetch, 'failed')
  assert.equal(gagal.live, baru.live)
  const pulih = receiveFeed(gagal, { volcanoId: 'ibu', seq: 3, result: ok('b') })
  assert.equal(pulih.fetch, 'ok')
  assert.equal(pulih.live?.generatedAtISO, 'b')
})
