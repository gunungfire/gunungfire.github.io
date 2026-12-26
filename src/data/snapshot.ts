import { aqiFromPm25 } from './aqi.ts'
import { STALE_AFTER_MINUTES } from './dataState.ts'
import { LEVELS } from './levels.ts'
import {
  airSeverity,
  newestFetchISO,
  readAir,
  readBmkg,
  readEruption,
  readPopulation,
  compassFromCode,
  readSigmet,
  readSigmetNational,
  readWindAloft,
  readAirports,
  sourceOf,
  feetToMetres,
  ashHeadingDeg as toAshHeading,
  compassLabel,
  readQuakesFrom,
  readWaves,
  readWind,
} from './live.ts'
import { minutesBetween } from '../lib/format.ts'
import { pointInPolygon } from '../lib/geo.ts'
import type {
  AdvisoryValidity,
  AirportNearby,
  AshAdvisory,
  Epicentre,
  FeedItem,
  FeedStatus,
  LevelId,
  LiveBundle,
  Severity,
  VolcanoRef,
  VolcanoSnapshot,
  WindLayer,
} from '../types.ts'
import { EMERGENCY_CONTACTS, EMPTY_REGION, REGION_SAMPLES } from './regions.ts'

const QUICK_ACTIONS = [
  { n: '01', text: 'Pakai masker saat di luar ruangan dan tutup tandon air.' },
  {
    n: '02',
    text: 'Siapkan satu tas berisi dokumen, obat, air minum, dan senter.',
  },
  { n: '03', text: 'Simpan nomor BPBD 112 dan sepakati titik temu keluarga.' },
]

const ASHFALL_STEPS = [
  {
    n: '01',
    text: 'Pakai masker N95 atau kain lembap; abu vulkanik merusak saluran napas.',
  },
  {
    n: '02',
    text: 'Tutup jendela, ventilasi, dan tandon air. Matikan pendingin yang menarik udara luar.',
  },
  {
    n: '03',
    text: 'Gunakan kacamata pelindung. Jangan mengucek mata yang terkena abu.',
  },
  {
    n: '04',
    text: 'Jangan menyapu abu dalam keadaan kering — basahi lebih dulu agar tidak beterbangan.',
  },
  {
    n: '05',
    text: 'Simpan dokumen, obat, dan air minum dalam satu tas siap bawa.',
  },
]

/** Hanya untuk mode demo. Di luar itu katalog yang tak terbaca tampil kosong. */
export const SEISMIC_SEED = [
  2, 3, 2, 4, 6, 5, 7, 9, 8, 12, 14, 11, 16, 19, 17, 22, 26, 31, 28, 24, 21, 19,
  23, 27,
]

function shiftISO(baseISO: string, minutes: number): string {
  return new Date(new Date(baseISO).getTime() - minutes * 60_000).toISOString()
}

export interface SnapshotRequest {
  volcano: VolcanoRef
  nowISO: string
  levelId: LevelId
  status: FeedStatus
  /** How old the newest reading is, in minutes. */
  ageMinutes: number
  /** Batang gempa contoh untuk mode demo; tanpa ini, tak terbaca berarti kosong. */
  seismicHourly?: number[]
  /** Hasil pengambilan sumber resmi; null berarti belum ada bacaan. */
  live?: LiveBundle | null
}

/**
 * Radius ini sering benar-benar sepi selama 24 jam. Grafik rata harus terbaca
 * sebagai "tidak ada gempa", bukan sebagai data yang gagal dimuat.
 */
function describeQuakes(
  total: number,
  total7d: number | null,
  radiusKm: number,
  catalog: string,
): string {
  const week =
    total7d === null
      ? ''
      : ` Dalam tujuh hari terakhir: ${total7d} kejadian.`
  const head =
    total === 0
      ? `Tidak ada gempa tercatat dalam 24 jam terakhir pada radius ${radiusKm} km.`
      : `${total} gempa tercatat dalam radius ${radiusKm} km, 24 jam terakhir.`
  return `${head}${week} Ini gempa tektonik regional dari katalog ${catalog}, bukan kegempaan vulkanik yang hanya terekam seismograf pos pengamatan.`
}

const MONTHS = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des']

/** Katalog GVP menyimpan tanggal sebagai angka terpisah, sebagiannya bisa kosong. */
function describeEruption(e: ReturnType<typeof readEruption> & object): string {
  const date = [
    e.startDay ? `${e.startDay}` : null,
    e.startMonth ? MONTHS[e.startMonth - 1] : null,
    `${e.startYear}`,
  ]
    .filter(Boolean)
    .join(' ')
  const vei = e.vei === null ? '' : `, VEI ${e.vei}`
  const where = e.area ? ` di ${e.area.toLowerCase()}` : ''
  const state = e.ongoing ? 'belum dinyatakan selesai' : 'sudah berakhir'
  return `Erupsi terakhir yang tercatat katalog Smithsonian GVP mulai ${date}${vei}${where} — ${state}. Katalog ilmiah global, pembaruannya mingguan, bukan dasar tindakan.`
}

/** BMKG menulis potensi tsunami sebagai kalimat, bukan kode. */
function quakeSeverity(potential: string | null): Severity {
  if (!potential) return 'watch'
  const text = potential.toLowerCase()
  if (text.includes('tidak berpotensi')) return 'neutral'
  if (text.includes('tsunami')) return 'danger'
  return 'watch'
}

/**
 * Satu-satunya batas antara layar dan dunia luar.
 *
 * Yang sudah tersambung ke sumber resmi: angin (Open-Meteo), gelombang Selat
 * Sunda (Open-Meteo Marine), gempa tektonik sekitar (USGS), dan gempa terkini
 * BMKG. Yang masih data contoh: level status, radius, dampak wilayah, titik
 * kumpul, dan kegempaan vulkanik — semuanya hanya dimiliki PVMBG dan BPBD.
 *
 * Setiap bagian membawa provenance-nya sendiri supaya layar bisa membedakan
 * keduanya, bukan mencampurnya diam-diam.
 */
export function getSnapshot(req: SnapshotRequest): VolcanoSnapshot {
  const { volcano, nowISO, levelId, status, ageMinutes } = req
  // Dampak wilayah, titik kumpul, dan transportasi selalu khas satu gunung.
  // Menampilkan posko Kalianda saat memantau Semeru bukan sekadar salah, itu
  // menyesatkan orang yang sedang mencari tempat mengungsi.
  const region = REGION_SAMPLES[volcano.id] ?? EMPTY_REGION
  const live = req.live ?? null
  const level = LEVELS[levelId]

  const wind = readWind(live)
  const waves = readWaves(live)
  // EMSC lebih rapat untuk kawasan ini; USGS jadi cadangan bila EMSC gagal.
  const emsc = readQuakesFrom(live, 'emsc')
  const usgs = readQuakesFrom(live, 'quakes')
  const quakes = emsc ?? usgs
  const quakeCatalog = emsc ? 'EMSC' : 'USGS'
  const air = readAir(live)
  const population = readPopulation(live)
  const sigmet = readSigmet(live)
  const bmkg = readBmkg(live)
  const eruption = readEruption(live)
  const aloft = readWindAloft(live)
  const airportList = readAirports(live)
  // Umur bacaan SIGMET dihitung dari sumbernya sendiri: sumber lain bisa saja
  // baru, sedangkan yang satu ini sudah lama.
  const sigmetFetchedISO = sourceOf(live, 'sigmet')?.fetchedAtISO ?? null
  const ashReadingOutdated =
    sigmetFetchedISO !== null &&
    minutesBetween(sigmetFetchedISO, nowISO) >= STALE_AFTER_MINUTES
  // Rekap nasional tidak membawa jendela berlaku, jadi bacaan lama tidak bisa
  // dipakai untuk menyebut peringatan "sedang aktif" ataupun "tidak ada".
  const ashNational = ashReadingOutdated ? null : readSigmetNational(live)

  // Selama ada sumber yang hidup, umur data dihitung dari pengambilan terakhir
  // yang berhasil — bukan dari jam simulasi.
  const updatedAtISO = newestFetchISO(live) ?? shiftISO(nowISO, ageMinutes)

  // Hanya laporan yang benar-benar membawa koordinat yang boleh jadi penanda
  // peta; sisanya tetap tampil sebagai teks di tab Laporan.
  const bmkgEpicentres: Epicentre[] = (bmkg?.nearby ?? []).flatMap((r) =>
    r.lat === null || r.lon === null
      ? []
      : [
          {
            lat: r.lat,
            lon: r.lon,
            magnitude: r.magnitude,
            area: r.area,
            timeISO: r.timeISO,
            depth: r.depth,
            potential: r.potential,
            distanceKm: r.distanceKm,
          },
        ],
  )

  const nowMs = new Date(nowISO).getTime()
  /**
   * Peringatan yang jendelanya sudah lewat tidak boleh menaikkan status app,
   * dan tidak boleh digambar sebagai area abu yang sedang berlaku.
   */
  const validityOf = (fromISO: string | null, toISO: string | null): AdvisoryValidity => {
    if (!fromISO || !toISO) return 'tidak diketahui'
    const from = new Date(fromISO).getTime()
    const to = new Date(toISO).getTime()
    if (!Number.isFinite(from) || !Number.isFinite(to)) return 'tidak diketahui'
    if (nowMs < from) return 'akan'
    if (nowMs > to) return 'lewat'
    return 'berlaku'
  }

  const advisories: AshAdvisory[] | null =
    sigmet?.advisories.map((a) => ({
      fir: a.fir,
      validFromISO: a.validFromISO,
      validToISO: a.validToISO,
      topFt: a.topFt,
      topM: a.topFt === null ? null : feetToMetres(a.topFt),
      baseFt: a.baseFt,
      moveDir: a.moveDir,
      moveSpeedKt: a.moveSpeedKt,
      distanceKm: a.distanceKm,
      polygon: a.polygon,
      namedHere: a.namedHere,
      qualifier: a.qualifier,
      validity: validityOf(a.validFromISO, a.validToISO),
      moveDirLabel: compassFromCode(a.moveDir),
      text: a.text,
    })) ?? null

  // Lapisan terdekat dengan puncak awan abu adalah yang paling menentukan ke
  // mana abu terbawa, jadi ditandai supaya layar bisa menyorotnya.
  const liveAdvisories = (advisories ?? []).filter((a) => a.validity !== 'lewat')
  const ashTopM = liveAdvisories
    .filter((a) => a.namedHere && a.topM !== null)
    .map((a) => a.topM as number)
    .sort((x, y) => y - x)[0]
  const nearestLevelHeight =
    ashTopM === undefined || !aloft
      ? null
      : aloft.reduce((best, l) =>
          Math.abs(l.heightM - ashTopM) < Math.abs(best.heightM - ashTopM)
            ? l
            : best,
        ).heightM

  const windAloft: WindLayer[] | null =
    aloft?.map((l) => {
      const heading = toAshHeading(l.directionDeg)
      return {
        hPa: l.hPa,
        heightM: Math.round(l.heightM),
        // FL adalah ketinggian dalam ratusan kaki, satuan yang dipakai SIGMET.
        flightLevel: Math.round((l.heightM / 0.3048) / 100),
        speedKmh: Math.round(l.speedKmh),
        ashHeadingDeg: heading,
        ashHeading: compassLabel(heading),
        nearAshTop: nearestLevelHeight !== null && l.heightM === nearestLevelHeight,
      }
    }) ?? null

  // Satu-satunya klaim di sini adalah geometris: koordinat bandara berada di
  // dalam poligon peringatan yang berlaku, atau tidak. Bukan status operasional.
  const ashPolygons = liveAdvisories
    .map((a) => a.polygon)
    .filter((p): p is [number, number][] => p !== null)
  const airports: AirportNearby[] | null =
    airportList?.map((a) => ({
      ...a,
      insideAshArea: ashPolygons.some((poly) =>
        pointInPolygon({ lat: a.lat, lon: a.lon }, poly),
      ),
    })) ?? null

  const liveFeed: FeedItem[] = (bmkg?.nearby ?? []).map((report) => ({
    kind: 'GEMPA',
    severity: quakeSeverity(report.potential),
    timeISO: report.timeISO,
    title: `Gempa M ${report.magnitude} · ${report.distanceKm} km dari kawah`,
    body: [
      report.area,
      report.depth ? `Kedalaman ${report.depth}.` : null,
      report.potential,
      report.felt ? `Dirasakan: ${report.felt}` : null,
    ]
      .filter(Boolean)
      .join(' '),
    source: 'BMKG · data.bmkg.go.id',
    provenance: 'live',
  }))

  return {
    volcano,
    levelId,
    status,
    updatedAtISO,
    fetchedAtISO: nowISO,

    ashfall: {
      windDirection: wind?.ashHeading ?? null,
      ashHeadingDeg: wind?.ashHeadingDeg ?? null,
      windSpeedKmh: wind?.speedKmh ?? null,
      columnHeightM: null,
      columnDeltaM: null,
      advice: wind
        ? `Angin membawa abu ke arah ${wind.ashHeading.toLowerCase()}. Bila hujan abu terjadi, pakai masker di luar ruangan dan tutup tandon air.`
        : 'Arah sebaran abu belum bisa dihitung karena data angin tidak tersedia.',
      source: 'Open-Meteo (angin permukaan)',
    },

    quickActions: QUICK_ACTIONS,

    metrics: [],

    impacts: region.impacts,

    transport: region.transport,

    mapLayers: [
      {
        id: 'radius',
        label: 'Radius',
        // Radius resmi adalah ketetapan Badan Geologi; selama belum tersambung
        // lingkarannya hanya pembanding, dan harus disebut begitu.
        note: `Lingkaran ${level.radiusKm} km dari kawah sebagai pembanding jarak. Zona terlarang resmi ditetapkan Badan Geologi dan belum tersambung. ${region.mapNotes.radius}`.trim(),
      },
      {
        id: 'abu',
        label: 'Abu',
        note: [
          liveAdvisories.some((a) => a.polygon)
            ? 'Area berarsir adalah poligon peringatan abu apa adanya dari otoritas penerbangan (SIGMET).'
            : 'Tidak ada poligon peringatan abu berlaku yang bisa digambar untuk gunung ini.',
          wind
            ? `Garis putus-putus adalah arah angin permukaan terkini, ${wind.ashHeading.toLowerCase()} ${wind.speedKmh} km/jam — panjangnya jarak tempuh satu jam, bukan batas jatuhnya abu.`
            : 'Arah angin belum bisa dibaca.',
          region.mapNotes.abu,
        ]
          .filter(Boolean)
          .join(' '),
      },
      {
        id: 'gempa',
        label: 'Gempa',
        note: [
          quakes
            ? `Episentrum gempa di sekitar gunung. Titik biru dari BMKG, titik kuning-oranye dari katalog USGS yang diambil langsung oleh perangkat Anda. Besar titik mengikuti magnitudo.`
            : 'Katalog gempa belum bisa dimuat.',
          'Ini gempa tektonik, bukan kegempaan vulkanik — yang terakhir hanya terekam seismograf pos pengamatan PVMBG.',
        ].join(' '),
      },
      // Lapisan pesisir hanya berarti untuk gunung dengan riwayat bahaya laut.
      ...(volcano.coastalHazard && region.mapNotes.pesisir
        ? [
            {
              id: 'pesisir' as const,
              label: 'Pesisir',
              note: region.mapNotes.pesisir,
            },
          ]
        : []),
    ],

    villages: region.villages,

    seismicHourly: quakes?.hourly ?? req.seismicHourly ?? [],

    quakeTypes: [],

    tremorAmplitudeMm: null,

    feed: liveFeed,

    shelters: region.shelters,
    emergencyContacts: EMERGENCY_CONTACTS,

    ashfallSteps: ASHFALL_STEPS,

    provenance: {
      // Hanya PVMBG yang berhak menyatakan level; belum ada sambungan resmi.
      level: 'sample',
      ashfall: wind ? 'live' : 'sample',
      coastal: waves ? 'live' : 'sample',
      seismic: quakes ? 'live' : 'sample',
      feed: liveFeed.length ? 'live' : 'sample',
      impacts: 'sample',
    },
    sources: live?.sources ?? [],
    observedWaveHeightM: waves?.waveHeightM ?? null,
    seismicSource: quakes
      ? `Katalog ${quakeCatalog}`
      : req.seismicHourly
        ? 'Seismograf pos pengamatan (data contoh)'
        : 'Katalog gempa EMSC/USGS',
    seismicLabel: quakes
      ? 'Gempa tektonik tiap jam, 24 jam terakhir'
      : 'Kegempaan tiap jam, 24 jam terakhir',
    lastEruptionNote: eruption ? describeEruption(eruption) : null,
    population,
    bmkgEpicentres,
    windAloft,
    airports,
    ashNational,
    ashAdvisories: advisories,
    ashReadingOutdated,
    air: air
      ? {
          so2: air.so2,
          so2Severity: airSeverity(air.so2, 40),
          pm10: air.pm10,
          pm10Severity: airSeverity(air.pm10, 45),
          pm25: air.pm25,
          aqi: air.pm25 === null ? null : aqiFromPm25(air.pm25),
          aod: air.aod,
          note:
            'Keluaran model CAMS (Copernicus), bukan pembacaan stasiun di darat. Ambang mengikuti pedoman WHO 2021.',
        }
      : null,
    seismicNote: quakes
      ? describeQuakes(quakes.total, quakes.total7d, quakes.radiusKm, quakeCatalog)
      : req.seismicHourly
        ? 'Angka contoh. Kegempaan vulkanik hanya tersedia dari seismograf pos pengamatan PVMBG.'
        : 'Katalog gempa belum bisa dimuat, jadi jumlah kejadiannya tidak diketahui.',
  }
}
