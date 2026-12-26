import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { describeDataState, type DataStateView } from '../data/dataState'
import { LEVELS } from '../data/levels'
import { newestFetchISO, parseLiveBundle } from '../data/live'
import {
  dueForFetch,
  emptyFeed,
  feedStatus,
  receiveFeed,
  type LiveFeedResult,
} from '../data/liveFeed'
import { getSnapshot, SEISMIC_SEED } from '../data/snapshot'
import { minutesBetween } from '../lib/format'
import type {
  DemoDataStateId,
  FeedStatus,
  LevelId,
  VolcanoLevel,
  VolcanoSnapshot,
} from '../types'
import type { DemoState } from './useDemo'
import type { VolcanoRef } from '../types'

const DEFAULT_LEVEL: LevelId = 'siaga'
/** Tik jam layar: umur data dihitung ulang, dan pengambilan yang gagal diulang. */
const TICK_MS = 30_000
/** Satu berkas per gunung: yang diunduh hanya gunung yang sedang dipantau. */
const liveUrl = (volcanoId: string) =>
  `${import.meta.env.BASE_URL}data/live-${volcanoId}.json`

/** Ages picked so each demo state reads like a plausible real one. */
const DEMO_CONDITION: Record<
  DemoDataStateId,
  { status: FeedStatus; ageMinutes: number }
> = {
  fresh: { status: 'ok', ageMinutes: 1 },
  stale: { status: 'ok', ageMinutes: 47 },
  failed: { status: 'failed', ageMinutes: 80 },
  offline: { status: 'offline', ageMinutes: 30 },
}

export interface VolcanoFeed {
  snapshot: VolcanoSnapshot
  level: VolcanoLevel
  dataState: DataStateView
  refresh: () => void
}

export function useVolcanoFeed(
  volcano: VolcanoRef,
  demo: DemoState,
): VolcanoFeed {
  const [nowISO, setNowISO] = useState(() => new Date().toISOString())
  const [lastSyncISO, setLastSyncISO] = useState(nowISO)
  const [online, setOnline] = useState(() => navigator.onLine)
  const [feed, setFeed] = useState(() => emptyFeed(volcano.id))
  const requestSeq = useRef(0)
  const lastLoadMs = useRef(0)
  // Pada gambar pertama sesudah ganti gunung, isinya masih milik gunung lama.
  // Dibaca sebagai belum ada, supaya tidak tampil maupun dikabarkan sekejap
  // atas nama gunung yang baru.
  const current = feed.volcanoId === volcano.id ? feed : emptyFeed(volcano.id)
  const live = current.live

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  /**
   * Snapshot dibaca dari berkas statis yang sudah diisi CI. Salinan lama tetap
   * dipertahankan saat pengambilan gagal — layar menandainya lewat status,
   * bukan dengan mengosongkan angka.
   */
  const loadLive = useCallback(
    async (signal?: AbortSignal) => {
      const volcanoId = volcano.id
      const seq = ++requestSeq.current
      lastLoadMs.current = Date.now()
      const receive = (result: LiveFeedResult) =>
        setFeed((prev) => receiveFeed(prev, { volcanoId, seq, result }))
      try {
        const res = await fetch(liveUrl(volcanoId), { cache: 'no-store', signal })
        if (res.status === 404) {
          receive({ kind: 'absent' })
          return
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const parsed = parseLiveBundle(await res.json())
        if (!parsed) throw new Error('bentuk live.json tidak dikenali')
        receive({ kind: 'ok', live: parsed })
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        receive({ kind: 'failed' })
      }
    },
    [volcano.id],
  )

  useEffect(() => {
    // Ganti gunung berarti data lama tidak berlaku lagi; jangan dibiarkan
    // terlihat sekejap sebagai milik gunung yang baru dipilih.
    setFeed(emptyFeed(volcano.id))
    const controller = new AbortController()
    loadLive(controller.signal)
    return () => controller.abort()
  }, [loadLive, volcano.id])

  /**
   * Pada kunjungan pertama, berkas di atas diambil sebelum service worker
   * memegang halaman, jadi salinannya tidak tersimpan. Diambil sekali lagi
   * begitu ia mulai memegang; tanpa ini, orang yang langsung kehilangan sinyal
   * tidak punya salinan apa pun.
   */
  useEffect(() => {
    const sw = navigator.serviceWorker
    if (!sw) return
    const onControl = () => void loadLive()
    sw.addEventListener('controllerchange', onControl)
    return () => sw.removeEventListener('controllerchange', onControl)
  }, [loadLive])

  const moveClock = useCallback(() => {
    const iso = new Date().toISOString()
    setNowISO(iso)
    if (navigator.onLine) setLastSyncISO(iso)
  }, [])

  const sync = useCallback(() => {
    moveClock()
    if (navigator.onLine) void loadLive()
  }, [moveClock, loadLive])

  useEffect(() => {
    const id = setInterval(() => {
      moveClock()
      const sinceMs = Date.now() - lastLoadMs.current
      if (navigator.onLine && dueForFetch(current.fetch, sinceMs)) void loadLive()
    }, TICK_MS)
    return () => clearInterval(id)
  }, [moveClock, loadLive, current.fetch])

  useEffect(() => {
    // Tik berkala diredam peramban saat tab terkubur di latar, jadi halaman
    // yang ditinggal lalu dibuka lagi bisa memajang angka setengah jam lalu
    // sampai tik berikutnya tiba. Kembali melihat layar berarti menyegarkan.
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', sync)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', sync)
    }
  }, [sync])

  const condition = demo.dataState
    ? DEMO_CONDITION[demo.dataState]
    : {
        status: feedStatus(current, online),
        ageMinutes: Math.max(0, minutesBetween(lastSyncISO, nowISO)),
      }

  const levelId = demo.level ?? DEFAULT_LEVEL
  // Mode demo memaksakan kondisi buatan, jadi data sungguhan dilepas dulu agar
  // keduanya tidak tercampur di layar.
  const liveForSnapshot = demo.dataState ? null : live
  const seismicHourly = demo.dataState ? SEISMIC_SEED : undefined
  const hasData = demo.dataState !== null || newestFetchISO(live) !== null

  const snapshot = useMemo(
    () =>
      getSnapshot({
        volcano,
        nowISO,
        levelId,
        status: condition.status,
        ageMinutes: condition.ageMinutes,
        seismicHourly,
        live: liveForSnapshot,
      }),
    [
      volcano,
      nowISO,
      levelId,
      condition.status,
      condition.ageMinutes,
      seismicHourly,
      liveForSnapshot,
    ],
  )

  const dataState = useMemo(
    () =>
      describeDataState({
        hasData,
        status: snapshot.status,
        updatedAtISO: snapshot.updatedAtISO,
        nowISO,
      }),
    [hasData, snapshot.status, snapshot.updatedAtISO, nowISO],
  )

  return { snapshot, level: LEVELS[levelId], dataState, refresh: sync }
}
