import { formatAge, formatDuration, formatTime, minutesBetween } from '../lib/format.ts'
import type { DataStateId, FeedStatus } from '../types.ts'

/**
 * Snapshot resmi diperbarui CI tiap 30 menit, jadi ambangnya diberi kelonggaran
 * satu siklus. Lebih tua dari ini, angkanya tidak boleh lagi terlihat live.
 */
export const STALE_AFTER_MINUTES = 45

export interface DataStateView {
  id: DataStateId
  /** Chip in the header: MEMUAT / LIVE / BASI / GAGAL / OFFLINE */
  label: string
  sub: string
  /** Stamp printed under every number on screen. */
  sourceTime: string
  /** Body opacity — old numbers must not look as solid as live ones. */
  dim: number
  banner: { title: string; note: string } | null
  /** Ashfall card gets an extra "do not act on this" warning when true. */
  isFailed: boolean
  /** False selama belum pernah ada bacaan; ageMinutes lalu tidak bermakna. */
  hasData: boolean
  ageMinutes: number
}

export function resolveDataStateId(
  status: FeedStatus,
  ageMinutes: number,
): DataStateId {
  if (status === 'offline') return 'offline'
  if (status === 'failed') return 'failed'
  return ageMinutes >= STALE_AFTER_MINUTES ? 'stale' : 'fresh'
}

/**
 * Belum ada satu bacaan pun. Tidak pernah LIVE, dan tidak menyebut "data
 * tersimpan", karena memang tidak ada yang tersimpan.
 */
function describeNoData(status: FeedStatus): DataStateView {
  const base = { sourceTime: 'belum ada data', hasData: false, ageMinutes: 0 }
  switch (status) {
    case 'offline':
      return {
        ...base,
        id: 'offline',
        label: 'OFFLINE',
        sub: 'belum ada data',
        dim: 0.8,
        isFailed: false,
        banner: {
          title: 'Tidak ada koneksi, belum ada data',
          note: 'Belum ada salinan tersimpan untuk gunung ini. Untuk keadaan darurat, hubungi 112.',
        },
      }
    case 'failed':
      return {
        ...base,
        id: 'failed',
        label: 'GAGAL',
        sub: 'belum ada data',
        dim: 0.55,
        isFailed: true,
        banner: {
          title: 'Data gunung ini tidak tersedia',
          note: 'Belum ada data yang bisa ditampilkan. Untuk keadaan darurat, hubungi 112.',
        },
      }
    default:
      return {
        ...base,
        id: 'loading',
        label: 'MEMUAT',
        sub: 'mengambil data',
        sourceTime: 'mengambil data',
        dim: 1,
        isFailed: false,
        banner: null,
      }
  }
}

export function describeDataState(params: {
  /** Pernah ada bacaan yang berhasil untuk gunung ini. */
  hasData: boolean
  status: FeedStatus
  updatedAtISO: string
  nowISO: string
}): DataStateView {
  const { hasData, status, updatedAtISO, nowISO } = params
  if (!hasData) return describeNoData(status)
  const ageMinutes = Math.max(0, minutesBetween(updatedAtISO, nowISO))
  const id = resolveDataStateId(status, ageMinutes)
  const age = formatAge(ageMinutes)
  const clock = formatTime(updatedAtISO)

  switch (id) {
    case 'stale':
      return {
        id,
        label: 'BASI',
        sub: age,
        sourceTime: `terakhir diketahui ${clock}`,
        dim: 0.72,
        isFailed: false,
        hasData,
        ageMinutes,
        banner: {
          title: `Data belum diperbarui ${formatDuration(ageMinutes)}`,
          note: 'Angka di bawah adalah yang terakhir diketahui. Perubahan status tetap dikirim lewat notifikasi.',
        },
      }
    case 'failed':
      return {
        id,
        label: 'GAGAL',
        sub: 'tidak tersambung',
        sourceTime: 'gagal dimuat',
        dim: 0.55,
        isFailed: true,
        hasData,
        ageMinutes,
        banner: {
          title: 'Tidak bisa menghubungi server',
          note: `Yang tampil adalah data tersimpan ${age}. Untuk keputusan mendesak, hubungi 112.`,
        },
      }
    case 'offline':
      return {
        id,
        label: 'OFFLINE',
        sub: 'mode hemat data',
        sourceTime: `dari penyimpanan ${clock}`,
        dim: 0.8,
        isFailed: false,
        hasData,
        ageMinutes,
        banner: {
          title: 'Mode offline aktif',
          note: 'Menampilkan salinan terakhir. Perintah evakuasi tetap masuk lewat SMS tanpa internet.',
        },
      }
    default:
      return {
        id: 'fresh',
        label: 'LIVE',
        sub: age,
        sourceTime: `diperbarui ${clock}`,
        dim: 1,
        isFailed: false,
        hasData,
        ageMinutes,
        banner: null,
      }
  }
}
