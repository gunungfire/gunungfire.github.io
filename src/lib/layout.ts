/** Selebar ini ke atas, lembar geser jadi panel kiri. */
const SIDE_PANEL_MIN_W = 1000
/** Ponsel mendatar: cukup lebar untuk dibagi dua, terlalu pendek untuk ditumpuk. */
const SHORT_MIN_W = 560
const SHORT_MAX_H = 499

/**
 * Lembar di kiri peta, bukan di bawahnya. Kembaran @media panel kiri di
 * src/styles.css; keduanya harus diubah bersama.
 */
export function usesSidePanel(width: number, height: number): boolean {
  if (width >= SIDE_PANEL_MIN_W) return true
  return width > height && width >= SHORT_MIN_W && height <= SHORT_MAX_H
}

export type MapRoom = 'lega' | 'sedang' | 'sempit' | 'sesak' | 'habis'

/** Tinggi peta yang terlihat, dalam piksel, dan tingkat kelegaannya. */
const ROOM_STEPS: [number, MapRoom][] = [
  // Keterangan warna empat baris, di atas tombol lapisan.
  [190, 'lega'],
  // Pemilih peta dasar di atas, tombol zoom di bawah.
  [140, 'sedang'],
  // Pemilih peta dasar di atas, tombol lapisan di bawah.
  [100, 'sempit'],
  // Tombol lapisan saja.
  [44, 'sesak'],
]

/** Seberapa banyak kendali yang muat di peta tanpa saling menutupi. */
export function mapRoom(freePx: number): MapRoom {
  return ROOM_STEPS.find(([min]) => freePx >= min)?.[1] ?? 'habis'
}
