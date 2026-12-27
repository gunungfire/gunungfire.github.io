import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatDecimal, formatDuration, formatFeedTime, formatNumber } from './format.ts'

// 7 Sep 2026 10.30 WIB
const now = '2026-09-07T03:30:00Z'

test('umur lebih dari sehari ditulis dalam hari', () => {
  assert.equal(formatDuration(539 * 60 + 44), '22 hari')
  assert.equal(formatDuration(53 * 60 + 10), '2 hari 5 jam')
  assert.equal(formatDuration(48 * 60), '2 hari')
  assert.equal(formatDuration(24 * 60), '1 hari')
})

test('angka memakai titik ribuan dan koma desimal', () => {
  assert.equal(formatNumber(1200), '1.200')
  assert.equal(formatDecimal(3.14), '3,1')
  // Jumlah desimal yang berbeda tidak boleh memakai pemformat yang sama.
  assert.equal(formatDecimal(3.14, 2), '3,14')
  assert.equal(formatDecimal(3, 0), '3')
  assert.equal(formatDecimal(3.14), '3,1')
})

test('umur di bawah sehari tetap dalam jam dan menit', () => {
  assert.equal(formatDuration(47), '47 menit')
  assert.equal(formatDuration(120), '2 jam')
  assert.equal(formatDuration(23 * 60 + 59.4), '23 jam 59 menit')
})

test('kejadian hari ini cukup jamnya', () => {
  assert.equal(formatFeedTime('2026-09-07T01:41:00Z', now), '08.41 WIB')
})

test('kejadian hari lain membawa tanggal', () => {
  // Tanpa ini, gempa 4 Sep terbaca seolah pagi tadi.
  assert.equal(formatFeedTime('2026-09-04T05:04:59Z', now), '4 Sep, 12.04 WIB')
})

test('tahun ikut ditulis hanya bila berbeda', () => {
  assert.equal(formatFeedTime('2025-09-07T03:30:00Z', now), '7 Sep 2025, 10.30 WIB')
  // 31 Des 2025 20.00 UTC sudah 1 Jan 2026 di WIB, jadi tahunnya sama.
  assert.equal(formatFeedTime('2025-12-31T20:00:00Z', now), '1 Jan, 03.00 WIB')
})

test('batas hari mengikuti WIB, bukan UTC', () => {
  // 06 Sep 20.00 UTC sudah 7 Sep 03.00 WIB — hari yang sama dengan `now`.
  assert.equal(formatFeedTime('2026-09-06T20:00:00Z', now), '03.00 WIB')
})
