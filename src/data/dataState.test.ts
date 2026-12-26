import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeDataState } from './dataState.ts'
import type { FeedStatus } from '../types.ts'

const KINI = '2026-12-04T09:00:00.000Z'
const lihat = (hasData: boolean, status: FeedStatus, updatedAtISO = KINI) =>
  describeDataState({ hasData, status, updatedAtISO, nowISO: KINI })
const teks = (v: ReturnType<typeof lihat>) =>
  [v.label, v.sub, v.sourceTime, v.banner?.title, v.banner?.note].join(' ')

test('tanpa satu bacaan pun layar tidak pernah LIVE', () => {
  assert.equal(lihat(false, 'ok').id, 'loading')
  assert.equal(lihat(false, 'ok').banner, null)
  for (const status of ['ok', 'failed', 'offline'] as const) {
    const v = lihat(false, status)
    assert.notEqual(v.label, 'LIVE')
    assert.equal(v.hasData, false)
    // Tidak ada salinan, jadi tidak boleh menyebut salinan, umur, atau jam.
    assert.doesNotMatch(teks(v), /data tersimpan|salinan terakhir|diperbarui|lalu|\d\d[.:]\d\d/)
  }
})

test('gagal dan offline tanpa data menyebutnya dan memberi nomor darurat', () => {
  for (const status of ['failed', 'offline'] as const) {
    assert.match(teks(lihat(false, status)), /belum ada data/i)
    assert.match(lihat(false, status).banner?.note ?? '', /112/)
  }
})

test('tidak ada janji SMS atau notifikasi yang tidak dimiliki app', () => {
  for (const status of ['ok', 'failed', 'offline'] as const) {
    for (const hasData of [true, false]) {
      const v = lihat(hasData, status, '2026-12-01T08:15:00.000Z')
      assert.doesNotMatch(teks(v), /SMS|notifikasi|dikirim/)
    }
  }
})

test('salinan dari hari lain menyebut tanggalnya', () => {
  const lama = lihat(true, 'offline', '2026-12-01T08:15:00.000Z')
  assert.match(lama.sourceTime, /1 Des 2026/)
  assert.match(lama.banner?.note ?? '', /1 Des 2026/)
  assert.match(lihat(true, 'ok', '2026-12-01T08:15:00.000Z').sourceTime, /1 Des 2026/)
  assert.doesNotMatch(lihat(true, 'offline', '2026-12-04T08:15:00.000Z').sourceTime, /2026/)
})

test('dengan data, keadaannya mengikuti umur bacaan', () => {
  assert.equal(lihat(true, 'ok').label, 'LIVE')
  assert.equal(lihat(true, 'ok', '2026-12-04T08:15:00.000Z').label, 'BASI')
  assert.equal(lihat(true, 'failed').label, 'GAGAL')
  assert.equal(lihat(true, 'offline').label, 'OFFLINE')
})
