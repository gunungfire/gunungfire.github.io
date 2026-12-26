import assert from 'node:assert/strict'
import { test } from 'node:test'
import { detectAlerts } from './alerts.ts'
import { resolveAviationStatus } from './aviation.ts'
import { parseLiveBundle } from './live.ts'
import { getSnapshot } from './snapshot.ts'
import { findVolcano } from './volcanoes.ts'

const DUKONO = findVolcano('dukono')
const DIAMBIL = '2026-12-04T08:53:15.000Z'

/** Bentuk berkas live-*.json, dengan isi SIGMET seperti di situs. */
const bundle = (nearby: unknown[], gunung: string[] = ['ERUPTION MT DUKONO']) =>
  parseLiveBundle({
    generatedAt: DIAMBIL,
    sources: {
      sigmet: {
        ok: true,
        label: 'SIGMET',
        fetchedAt: DIAMBIL,
        data: {
          radiusKm: 500,
          scanned: 80,
          nearby,
          nasional: { total: gunung.length, gunung, fir: ['WAAF UJUNG PANDANG'] },
        },
      },
    },
  })

const SIGMET_DUKONO = {
  text: 'WAAF SIGMET 05 VALID 040630/041230 VA ERUPTION MT DUKONO',
  validFrom: '2026-12-04T06:30:00.000Z',
  validTo: '2026-12-04T12:30:00.000Z',
  namedHere: true,
  qualifier: 'ERUPTION MT DUKONO',
}

const baca = (nowISO: string, live: ReturnType<typeof bundle>) => {
  const snapshot = getSnapshot({
    volcano: DUKONO,
    nowISO,
    levelId: 'siaga',
    status: 'ok',
    ageMinutes: 0,
    live,
  })
  const aviation = resolveAviationStatus(snapshot.ashAdvisories, DUKONO.name, {
    outdated: snapshot.ashReadingOutdated,
  })
  return { snapshot, aviation }
}

test('daftar SIGMET kosong yang baru dibaca berarti bersih, yang lama belum diketahui', () => {
  const live = bundle([], [])
  assert.equal(baca('2026-12-04T09:00:00.000Z', live).aviation.id, 'clear')
  assert.equal(baca('2026-12-04T09:37:00.000Z', live).aviation.id, 'clear')
  assert.equal(baca('2026-12-04T09:39:00.000Z', live).aviation.id, 'unknown')
  assert.equal(baca('2026-12-27T09:00:00.000Z', live).aviation.id, 'unknown')
})

test('poligon peringatan yang sudah lewat tidak disebut tergambar di peta', () => {
  const polygon = [[1, 127], [2, 128], [1, 129]]
  const live = bundle([{ ...SIGMET_DUKONO, polygon }])
  const catatan = (nowISO: string) =>
    baca(nowISO, live).snapshot.mapLayers.find((l) => l.id === 'abu')?.note ?? ''
  assert.match(catatan('2026-12-04T09:00:00.000Z'), /^Area berarsir/)
  assert.match(catatan('2026-12-04T12:31:00.000Z'), /^Tidak ada poligon/)
})

test('rekap nasional hanya disebut aktif selama bacaannya masih baru', () => {
  const live = bundle([SIGMET_DUKONO])
  assert.equal(baca('2026-12-04T09:00:00.000Z', live).snapshot.ashNational?.total, 1)
  assert.equal(baca('2026-12-27T09:00:00.000Z', live).snapshot.ashNational, null)
})

test('tanpa bacaan, gempa dan angin kosong, bukan angka contoh', () => {
  const { snapshot } = baca('2026-12-04T09:00:00.000Z', null)
  assert.deepEqual(snapshot.seismicHourly, [])
  assert.equal(snapshot.ashfall.windDirection, null)
  assert.equal(snapshot.ashfall.windSpeedKmh, null)
  assert.doesNotMatch(snapshot.seismicNote + snapshot.seismicSource, /contoh/)
})

test('SIGMET yang habis jendelanya tidak dikabarkan sebagai peringatan turun', () => {
  // Tanpa data baru, yang berubah hanya jam. Itu bukan kabar bahwa abu berakhir.
  const live = bundle([SIGMET_DUKONO])
  const sebelum = baca('2026-12-04T12:00:00.000Z', live).aviation
  const sesudah = baca('2026-12-04T12:31:00.000Z', live).aviation
  assert.equal(sebelum.id, 'active')
  assert.equal(sesudah.id, 'unknown')
  const { alerts } = detectAlerts(
    {
      volcanoName: DUKONO.name,
      aviation: sesudah.id,
      aviationHeadline: sesudah.headline,
      aqi: null,
      newestQuake: null,
      nowMs: Date.parse('2026-12-04T12:31:00.000Z'),
    },
    { aviation: sebelum.id, aqiBandMax: null, newestQuakeISO: null, airAlert: null },
    { evac: true, level: true, ash: true, quake: true },
  )
  assert.deepEqual(alerts, [])
})
