import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectAlerts, EMPTY_MEMORY, type AlertInput, type AlertMemory } from './alerts.ts'
import type { NotificationRuleId } from '../types.ts'

const ALL_ON: Record<NotificationRuleId, boolean> = {
  evac: true,
  level: true,
  ash: true,
  quake: true,
}

const MENIT = 60_000
const T0 = Date.parse('2026-09-07T10:00:00Z')

const input = (over: Partial<AlertInput> = {}): AlertInput => ({
  volcanoName: 'Anak Krakatau',
  aviation: 'clear',
  aviationHeadline: 'Tidak ada peringatan abu vulkanik aktif.',
  aqi: 40,
  newestQuake: null,
  nowMs: T0,
  ...over,
})

test('kunjungan pertama tidak menerbitkan pemberitahuan apa pun', () => {
  // Tanpa pembanding, semua terlihat seperti perubahan. Membanjiri orang
  // dengan kabar lama adalah cara tercepat membuat notifikasi diabaikan.
  const r = detectAlerts(
    input({ aviation: 'active', aqi: 180, newestQuake: {
      timeISO: '2026-09-07T10:00:00Z', magnitude: '4,1', area: 'Selat Sunda', distanceKm: 30,
    } }),
    EMPTY_MEMORY,
    ALL_ON,
  )
  assert.deepEqual(r.alerts, [])
  // Tapi keadaannya tetap dicatat, supaya perubahan berikutnya terdeteksi.
  assert.equal(r.memory.aviation, 'active')
  assert.equal(r.memory.newestQuakeISO, '2026-09-07T10:00:00Z')
})

test('keadaan yang sama tidak diberitahukan dua kali', () => {
  const memory = { aviation: 'active' as const, aqiBandMax: 50, newestQuakeISO: null, airAlert: null }
  const r = detectAlerts(input({ aviation: 'active', aqi: 40 }), memory, ALL_ON)
  assert.deepEqual(r.alerts, [])
})

test('peringatan abu yang naik menerbitkan kabar mendesak', () => {
  const memory = { aviation: 'clear' as const, aqiBandMax: null, newestQuakeISO: null, airAlert: null }
  const r = detectAlerts(
    input({ aviation: 'active', aviationHeadline: 'Ada peringatan abu.' }),
    memory,
    ALL_ON,
  )
  assert.equal(r.alerts.length, 1)
  assert.equal(r.alerts[0]?.rule, 'level')
  assert.equal(r.alerts[0]?.urgent, true)
  assert.match(r.alerts[0]?.title ?? '', /naik/)
})

test('peringatan abu yang berakhir tetap dikabarkan, tapi tidak mendesak', () => {
  const memory = { aviation: 'active' as const, aqiBandMax: null, newestQuakeISO: null, airAlert: null }
  const r = detectAlerts(input({ aviation: 'clear' }), memory, ALL_ON)
  assert.equal(r.alerts[0]?.urgent, false)
  assert.match(r.alerts[0]?.title ?? '', /turun/)
})

test('halaman yang baru memuat tidak menghapus ingatan keadaan terakhir', () => {
  // Urutan nyata saat app dibuka ulang: ingatan "clear", lalu "unknown" selama
  // berkas data diunduh, lalu keadaan sebenarnya.
  const memory = { aviation: 'clear' as const, aqiBandMax: null, newestQuakeISO: null, airAlert: null }
  const memuat = detectAlerts(input({ aviation: 'unknown' }), memory, ALL_ON)
  assert.deepEqual(memuat.alerts, [])
  assert.equal(memuat.memory.aviation, 'clear')
  const terbaca = detectAlerts(input({ aviation: 'active' }), memuat.memory, ALL_ON)
  assert.equal(terbaca.alerts.length, 1)
  assert.match(terbaca.alerts[0]?.title ?? '', /naik/)
  // Keadaan yang sama sesudah gangguan tidak diumumkan ulang.
  const putus = detectAlerts(input({ aviation: 'unknown' }), terbaca.memory, ALL_ON)
  const pulih = detectAlerts(input({ aviation: 'active' }), putus.memory, ALL_ON)
  assert.deepEqual(pulih.alerts, [])
})

test('sumber yang gagal terbaca bukan kabar', () => {
  // "Belum diketahui" hanya berarti sumbernya sedang tidak terbaca.
  // Membangunkan orang untuk itu tidak ada gunanya, ke arah mana pun.
  const dari = detectAlerts(
    input({ aviation: 'unknown' }),
    { aviation: 'active', aqiBandMax: null, newestQuakeISO: null, airAlert: null },
    ALL_ON,
  )
  assert.deepEqual(dari.alerts, [])
  const ke = detectAlerts(
    input({ aviation: 'active' }),
    { aviation: 'unknown', aqiBandMax: null, newestQuakeISO: null, airAlert: null },
    ALL_ON,
  )
  assert.deepEqual(ke.alerts, [])
})

test('hanya udara yang memburuk yang mengganggu', () => {
  const memory = { aviation: 'clear' as const, aqiBandMax: 50, newestQuakeISO: null, airAlert: null }
  const buruk = detectAlerts(input({ aqi: 138 }), memory, ALL_ON)
  assert.equal(buruk.alerts.length, 1)
  assert.equal(buruk.alerts[0]?.rule, 'ash')

  const membaik = detectAlerts(
    input({ aqi: 30 }),
    { ...memory, aqiBandMax: 150 },
    ALL_ON,
  )
  assert.deepEqual(membaik.alerts, [])
})

test('gempa lama tidak diberitahukan ulang', () => {
  const memory = {
    aviation: 'clear' as const,
    aqiBandMax: null,
    newestQuakeISO: '2026-09-07T10:00:00Z', airAlert: null,
  }
  const quake = {
    timeISO: '2026-09-07T10:00:00Z',
    magnitude: '4,1',
    area: 'Selat Sunda',
    distanceKm: 30,
  }
  assert.deepEqual(detectAlerts(input({ newestQuake: quake }), memory, ALL_ON).alerts, [])

  const baru = detectAlerts(
    input({ newestQuake: { ...quake, timeISO: '2026-09-07T11:30:00Z' } }),
    memory,
    ALL_ON,
  )
  assert.equal(baru.alerts.length, 1)
  assert.equal(baru.alerts[0]?.rule, 'quake')
})

test('aturan yang dimatikan tidak menerbitkan apa pun', () => {
  const memory = { aviation: 'clear' as const, aqiBandMax: 50, newestQuakeISO: '2026-09-07T09:00:00Z', airAlert: null }
  const off: Record<NotificationRuleId, boolean> = {
    evac: true, level: false, ash: false, quake: false,
  }
  const r = detectAlerts(
    input({
      aviation: 'active',
      aqi: 180,
      newestQuake: {
        timeISO: '2026-09-07T12:00:00Z', magnitude: '5,0', area: 'Selat Sunda', distanceKm: 12,
      },
    }),
    memory,
    off,
  )
  assert.deepEqual(r.alerts, [])
  // Ingatan tetap diperbarui walau tidak ada yang dikirim, supaya menyalakan
  // aturan nanti tidak langsung memuntahkan kabar yang sudah lewat.
  assert.equal(r.memory.aviation, 'active')
  assert.equal(r.memory.newestQuakeISO, '2026-09-07T12:00:00Z')
})

/** Jalankan deretan [menit, AQI] dan kembalikan menit terbitnya kabar udara. */
function kabarUdara(urutan: [number, number][]): number[] {
  let memory: AlertMemory = { ...EMPTY_MEMORY, aqiBandMax: 50 }
  const terbit: number[] = []
  for (const [menit, aqi] of urutan) {
    const r = detectAlerts(input({ aqi, nowMs: T0 + menit * MENIT }), memory, ALL_ON)
    memory = r.memory
    if (r.alerts.some((a) => a.rule === 'ash')) terbit.push(menit)
  }
  return terbit
}

test('udara yang naik-turun dikabarkan sekali, bukan setiap kali naik', () => {
  assert.deepEqual(kabarUdara([[0, 110], [10, 40], [20, 110], [30, 40], [40, 110]]), [0])
  // Kategori yang sudah dikabarkan tidak diulang hanya karena jedanya habis.
  assert.deepEqual(kabarUdara([[0, 110], [10, 40], [20, 110], [180, 110], [600, 110]]), [0])
})

test('udara yang makin buruk selama jeda dikabarkan begitu jedanya habis', () => {
  assert.deepEqual(kabarUdara([[0, 110], [30, 180], [179, 180], [180, 180], [210, 180]]), [0, 180])
})

test('udara yang membaik sebelum jeda habis tidak dikabarkan memburuk', () => {
  assert.deepEqual(kabarUdara([[0, 110], [30, 180], [60, 40], [200, 40]]), [0])
})

test('sesudah jeda, udara yang memburuk lagi dikabarkan lagi', () => {
  assert.deepEqual(kabarUdara([[0, 110], [60, 40], [200, 110]]), [0, 200])
})

test('jam perangkat yang dimundurkan tidak membungkam kabar', () => {
  assert.deepEqual(kabarUdara([[0, 110], [-600, 40], [-590, 110]]), [0, -590])
})
