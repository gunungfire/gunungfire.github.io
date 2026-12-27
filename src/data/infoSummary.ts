/**
 * Kalimat satu baris di setiap bagian tab Info.
 *
 * Tab Info menyimpan semua isi yang dulu tersebar di lima tab, terlipat.
 * Ringkasan inilah yang dibaca orang sebelum memutuskan membuka sebuah bagian,
 * jadi ia tunduk pada aturan yang sama dengan angka di mana pun di app ini:
 * yang belum terbaca dikatakan belum terbaca, bukan nol, dan data contoh di
 * mode demo dikatakan contoh.
 */
import { formatNumber } from '../lib/format.ts'
import { aqiBand, formatAqi } from './aqi.ts'

export type InfoSectionId =
  | 'abu'
  | 'posisi'
  | 'level'
  | 'udara'
  | 'gempa'
  | 'wilayah'
  | 'laporan'
  | 'panduan'

/** Panduan di atas: di situlah nomor darurat dan langkah yang dicari saat genting. */
export const INFO_ORDER: InfoSectionId[] = [
  'panduan',
  'abu',
  'posisi',
  'udara',
  'gempa',
  'wilayah',
  'level',
  'laporan',
]

export const INFO_TITLE: Record<InfoSectionId, string> = {
  abu: 'Peringatan abu penerbangan',
  posisi: 'Posisi Anda dan titik kumpul',
  level: 'Level resmi Indonesia',
  udara: 'Kualitas udara dan arah abu',
  gempa: 'Gempa di sekitar',
  wilayah: 'Wilayah dan penduduk',
  laporan: 'Laporan dan kabar resmi',
  panduan: 'Panduan dan nomor darurat',
}

export interface InfoSummaryInput {
  aviationShort: string
  aviationAction: string
  national: { total: number } | null
  /** Jarak pembaca dari kawah; null tanpa lokasi. */
  userKm: number | null
  aqi: number | null
  /** Null bila angin tak terbaca. */
  windDirection: string | null
  /** Kosong bila katalog gempa tak terbaca. */
  seismicHourly: number[]
  seismicSample: boolean
  population: { rings: { radiusKm: number; people: number }[] } | null
  feedCount: number
}

/**
 * Bagian yang isinya kosong dikumpulkan di bawah, supaya tidak tampil setara
 * dengan yang berisi. Hanya tiga bagian pelengkap yang boleh pindah: abu,
 * posisi, udara, dan gempa tetap di tempatnya, karena di sana "belum terbaca"
 * adalah kabar yang harus terlihat.
 */
export function infoGroups(i: Pick<InfoSummaryInput, 'population' | 'feedCount'>): {
  filled: InfoSectionId[]
  empty: InfoSectionId[]
} {
  const isEmpty = (id: InfoSectionId) =>
    // Level resmi belum punya sumber data sama sekali.
    id === 'level' ||
    (id === 'wilayah' && !i.population?.rings.length) ||
    (id === 'laporan' && i.feedCount === 0)
  return {
    filled: INFO_ORDER.filter((id) => !isEmpty(id)),
    empty: INFO_ORDER.filter(isEmpty),
  }
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s)

export function infoSummaries(i: InfoSummaryInput): Record<InfoSectionId, string> {
  const quakes = i.seismicHourly.reduce((a, b) => a + (Number.isFinite(b) && b > 0 ? b : 0), 0)
  const ring = i.population?.rings.slice().sort((a, b) => a.radiusKm - b.radiusKm)[0] ?? null
  const band = i.aqi === null ? null : aqiBand(i.aqi)

  return {
    abu:
      cap(i.aviationShort) +
      (i.national ? ` · ${formatNumber(i.national.total)} aktif se-Indonesia` : ''),
    // Hanya jarak: radius resmi belum tersambung, jadi tidak ada vonis zona.
    posisi:
      i.userKm === null
        ? 'Lokasi belum aktif'
        : `${formatNumber(i.userKm < 10 ? Math.round(i.userKm * 10) / 10 : Math.round(i.userKm))} km dari kawah`,
    level: 'Belum tersambung ke Badan Geologi',
    udara:
      (band && i.aqi !== null ? `AQI ${formatAqi(i.aqi)}, ${band.label.toLowerCase()}` : 'Kualitas udara belum terbaca') +
      (i.windDirection === null
        ? ' · arah angin belum terbaca'
        : ` · abu ke ${i.windDirection.toLowerCase()}`),
    gempa: !i.seismicHourly.length
      ? 'Katalog gempa belum terbaca'
      : i.seismicSample
        ? 'Belum tersambung ke katalog gempa · contoh'
        : `${formatNumber(quakes)} kejadian dalam 24 jam`,
    wilayah: ring
      ? `${formatNumber(ring.people)} jiwa dalam ${ring.radiusKm} km dari kawah`
      : 'Perkiraan penduduk belum terbaca',
    laporan: i.feedCount ? `${formatNumber(i.feedCount)} kabar terbaru` : 'Belum ada kabar',
    panduan: `${i.aviationAction} · darurat 112`,
  }
}
