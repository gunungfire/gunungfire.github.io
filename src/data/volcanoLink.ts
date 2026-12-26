import { findVolcano } from './volcanoes.ts'

const PARAM = 'gunung'

/** Id gunung yang disebut tautan, atau null bila tidak ada atau tidak dikenal. */
export function volcanoFromSearch(search: string): string | null {
  const id = new URLSearchParams(search).get(PARAM)
  return id && findVolcano(id).id === id ? id : null
}

/** Bagian ?… dari alamat yang menyebut gunungnya, parameter lain dipertahankan. */
export function searchWithVolcano(search: string, volcanoId: string): string {
  const params = new URLSearchParams(search)
  params.set(PARAM, volcanoId)
  return `?${params}`
}
