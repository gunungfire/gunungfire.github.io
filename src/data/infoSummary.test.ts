import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  INFO_ORDER,
  INFO_TITLE,
  infoGroups,
  infoSummaries,
  type InfoSummaryInput,
} from './infoSummary.ts'

// Nilai Sinabung dari run CI #63.
const SINABUNG: InfoSummaryInput = {
  aviationShort: 'tidak ada peringatan aktif',
  aviationAction: 'Tidak ada pembatasan dari peringatan abu',
  national: { total: 5 },
  userKm: null,
  aqi: 67,
  windDirection: 'Barat daya',
  seismicHourly: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0],
  seismicSample: false,
  population: { rings: [{ radiusKm: 30, people: 479170 }, { radiusKm: 5, people: 14444 }, { radiusKm: 10, people: 68371 }] },
  feedCount: 3,
}

test('setiap bagian punya judul dan ringkasan', () => {
  const s = infoSummaries(SINABUNG)
  for (const id of INFO_ORDER) {
    assert.ok(INFO_TITLE[id])
    assert.ok(s[id] && s[id].length > 0, id)
  }
  assert.equal(new Set(INFO_ORDER).size, 8)
})

test('ringkasan memakai angka sungguhan dengan pemisah Indonesia', () => {
  const s = infoSummaries(SINABUNG)
  assert.equal(s.abu, 'Tidak ada peringatan aktif · 5 aktif se-Indonesia')
  assert.equal(s.gempa, '2 kejadian dalam 24 jam')
  // Cincin terdekat dipakai walau urutan masuknya acak.
  assert.equal(s.wilayah, '14.444 jiwa dalam 5 km dari kawah')
  assert.equal(s.udara, 'AQI 67, sedang · abu ke barat daya')
})

test('yang belum terbaca dikatakan belum terbaca, bukan nol', () => {
  const s = infoSummaries({ ...SINABUNG, aqi: null, population: null, national: null, feedCount: 0 })
  assert.match(s.udara, /^Kualitas udara belum terbaca/)
  assert.equal(s.wilayah, 'Perkiraan penduduk belum terbaca')
  assert.equal(s.abu, 'Tidak ada peringatan aktif')
  assert.equal(s.laporan, 'Belum ada kabar')
  for (const v of Object.values(s)) assert.doesNotMatch(v, /\b0 (jiwa|kejadian)/)
})

test('gempa dan angin yang tak terbaca tidak diganti angka contoh', () => {
  const s = infoSummaries({ ...SINABUNG, seismicSample: true, seismicHourly: [], windDirection: null })
  assert.equal(s.gempa, 'Katalog gempa belum terbaca')
  assert.equal(s.udara, 'AQI 67, sedang · arah angin belum terbaca')
})

test('data contoh mode demo dikatakan contoh', () => {
  const s = infoSummaries({ ...SINABUNG, seismicSample: true })
  assert.match(s.gempa, /contoh/)
  assert.doesNotMatch(s.gempa, /\d+ kejadian/)
})

test('posisi menyebut jarak saja, tanpa vonis zona dari radius contoh', () => {
  const s = infoSummaries({ ...SINABUNG, userKm: 3.24 })
  assert.equal(s.posisi, '3,2 km dari kawah')
  assert.equal(infoSummaries({ ...SINABUNG, userKm: 41.6 }).posisi, '42 km dari kawah')
  assert.equal(infoSummaries(SINABUNG).posisi, 'Lokasi belum aktif')
})

test('panduan dan nomor darurat selalu paling atas', () => {
  assert.equal(INFO_ORDER[0], 'panduan')
  assert.equal(infoGroups({ population: null, feedCount: 0 }).filled[0], 'panduan')
})

test('bagian tanpa data dikumpulkan, dan kembali begitu datanya ada', () => {
  const none = infoGroups({ population: null, feedCount: 0 })
  assert.deepEqual(none.filled, ['panduan', 'abu', 'posisi', 'udara', 'gempa'])
  assert.deepEqual(none.empty, ['wilayah', 'level', 'laporan'])

  const some = infoGroups(SINABUNG)
  assert.deepEqual(some.filled, ['panduan', 'abu', 'posisi', 'udara', 'gempa', 'wilayah', 'laporan'])
  assert.deepEqual(some.empty, ['level'])

  // Penduduk tanpa satu cincin pun sama dengan tidak terbaca.
  assert.ok(infoGroups({ population: { rings: [] }, feedCount: 1 }).empty.includes('wilayah'))
})

test('tidak ada bagian yang hilang atau muncul dua kali', () => {
  for (const population of [null, SINABUNG.population])
    for (const feedCount of [0, 3]) {
      const g = infoGroups({ population, feedCount })
      assert.deepEqual([...g.filled, ...g.empty].sort(), [...INFO_ORDER].sort())
    }
})
