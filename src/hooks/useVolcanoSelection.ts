import { useCallback, useEffect, useState } from 'react'
import { DEFAULT_VOLCANO_ID, findVolcano } from '../data/volcanoes'
import { pageTitle, searchWithVolcano, volcanoFromSearch } from '../data/volcanoLink'

const STORAGE_KEY = 'pantau:gunung'

function readInitial(): string {
  const fromUrl = volcanoFromSearch(window.location.search)
  if (fromUrl) return fromUrl
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && findVolcano(stored).id === stored) return stored
  } catch {
    // Penyimpanan diblokir; pilihan berlaku untuk sesi ini saja.
  }
  return DEFAULT_VOLCANO_ID
}

function writeUrl(volcanoId: string) {
  const { pathname, search, hash } = window.location
  const next = searchWithVolcano(search, volcanoId)
  if (next === search) return
  window.history.replaceState(window.history.state, '', pathname + next + hash)
}

/**
 * Gunung yang sedang dipantau.
 *
 * Tertulis ke URL supaya satu tautan bisa dibagikan langsung ke gunung tertentu,
 * dan diingat di perangkat supaya pilihan bertahan antar kunjungan. Gunung
 * bawaan pun ditulis: tautan tanpa nama gunung dibuka penerimanya di gunung yang
 * terakhir ia lihat sendiri, bukan di gunung yang dimaksud pengirim.
 */
export function useVolcanoSelection() {
  const [volcanoId, setId] = useState(readInitial)

  useEffect(() => {
    writeUrl(volcanoId)
    document.title = pageTitle(findVolcano(volcanoId).name)
  }, [volcanoId])

  // Entri riwayat di bawah dialog masih memegang alamat gunung sebelumnya.
  useEffect(() => {
    const onPop = () => writeUrl(volcanoId)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [volcanoId])

  const selectVolcano = useCallback((id: string) => {
    const next = findVolcano(id).id
    setId(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Sama seperti di atas: bukan alasan untuk menggagalkan pemilihan.
    }
  }, [])

  return { volcano: findVolcano(volcanoId), volcanoId, selectVolcano }
}
