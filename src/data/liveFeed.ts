import { newestFetchISO } from './live.ts'
import type { FeedStatus, LiveBundle } from '../types.ts'

/**
 * 'absent' = deploy ini memang tidak membawa snapshot (404), bukan kegagalan
 * jaringan.
 */
export type LiveFetchState = 'loading' | 'ok' | 'absent' | 'failed'

/**
 * Data hidup beserta gunung pemiliknya. Keduanya disimpan bersama karena
 * pengambilan yang lambat bisa selesai sesudah orang berpindah gunung; tanpa
 * pemilik, data gunung lama tampil atas nama gunung yang baru.
 */
export interface LiveFeedState {
  volcanoId: string
  live: LiveBundle | null
  fetch: LiveFetchState
  /** Nomor permintaan yang jawabannya terakhir dipakai. */
  seq: number
}

export type LiveFeedResult =
  | { kind: 'ok'; live: LiveBundle }
  | { kind: 'absent' }
  | { kind: 'failed' }

export const emptyFeed = (volcanoId: string): LiveFeedState => ({
  volcanoId,
  live: null,
  fetch: 'loading',
  seq: 0,
})

/**
 * Hasil pengambilan terakhir, dibaca untuk layar. Berkas yang tidak ada (404)
 * dan berkas yang semua sumbernya gagal sama artinya bagi pembaca: tidak ada
 * data baru. Keduanya tidak boleh lolos sebagai pengambilan yang berhasil.
 */
export function feedStatus(state: LiveFeedState, online: boolean): FeedStatus {
  if (!online) return 'offline'
  if (state.fetch === 'loading') return 'ok'
  return state.fetch === 'ok' && newestFetchISO(state.live) !== null ? 'ok' : 'failed'
}

/** Berkas di server hanya berubah setiap kali CI berjalan, jadi tak perlu rapat. */
const LIVE_POLL_MS = 5 * 60_000
/** Kelonggaran untuk tik peramban yang datang sedikit lebih awal dari jadwalnya. */
const TICK_SLACK_MS = 1_000

/**
 * Perlukah tik berkala mengambil berkasnya lagi. Yang gagal atau belum terjawab
 * dicoba lagi di setiap tik, supaya layar cepat pulih saat sinyal kembali.
 */
export function dueForFetch(fetch: LiveFetchState, sinceMs: number): boolean {
  if (fetch === 'failed' || fetch === 'loading') return true
  return sinceMs < 0 || sinceMs >= LIVE_POLL_MS - TICK_SLACK_MS
}

/**
 * Terima satu jawaban. Yang diabaikan: jawaban untuk gunung lain, dan jawaban
 * yang permintaannya lebih tua daripada yang sudah dipakai. Salinan lama tetap
 * dipertahankan saat pengambilan gagal; layar menandainya lewat status.
 */
export function receiveFeed(
  state: LiveFeedState,
  response: { volcanoId: string; seq: number; result: LiveFeedResult },
): LiveFeedState {
  const { volcanoId, seq, result } = response
  if (volcanoId !== state.volcanoId || seq < state.seq) return state
  if (result.kind === 'ok') return { volcanoId, seq, live: result.live, fetch: 'ok' }
  if (result.kind === 'failed' && state.fetch === 'absent') return { ...state, seq }
  return { ...state, seq, fetch: result.kind }
}
