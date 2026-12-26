import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyFeed, feedStatus, receiveFeed } from './liveFeed.ts'
import type { LiveBundle } from '../types.ts'

const bundle = (generatedAtISO: string): LiveBundle => ({ generatedAtISO, sources: [] })
const ok = (tag: string) => ({ kind: 'ok' as const, live: bundle(tag) })

const sumber = (ok: boolean) => ({
  id: 'wind',
  ok,
  label: 'angin',
  fetchedAtISO: '2026-12-04T08:53:15.000Z',
  error: null,
  data: null,
})
const terima = (result: Parameters<typeof receiveFeed>[1]['result']) =>
  receiveFeed(emptyFeed('ibu'), { volcanoId: 'ibu', seq: 1, result })

test('berkas 404 dan berkas tanpa sumber yang berhasil dihitung gagal', () => {
  const berisi = (ok: boolean) =>
    terima({ kind: 'ok', live: { generatedAtISO: 'x', sources: [sumber(ok)] as LiveBundle['sources'] } })
  assert.equal(feedStatus(terima({ kind: 'absent' }), true), 'failed')
  assert.equal(feedStatus(terima({ kind: 'failed' }), true), 'failed')
  assert.equal(feedStatus(berisi(false), true), 'failed')
  assert.equal(feedStatus(berisi(true), true), 'ok')
  assert.equal(feedStatus(berisi(true), false), 'offline')
  assert.equal(feedStatus(emptyFeed('ibu'), true), 'ok')
})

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
