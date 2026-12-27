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

/** Tiga posisi jepret lembar: rendah, setengah, penuh. */
export function snapPointsFor(viewportH: number, topGap: number): [number, number, number] {
  const full = viewportH - topGap
  const mid = Math.min(Math.round(viewportH * 0.58), full)
  return [Math.min(348, Math.round(viewportH * 0.44), mid), mid, full]
}

export function panelWidthFor(viewportW: number): number {
  return Math.min(420, Math.max(340, Math.round(viewportW * 0.32)))
}

export interface SheetMetrics {
  /** Tinggi lembar sekarang, dipakai peta untuk menghitung ruang yang tertutup. */
  height: number
  wide: boolean
  /** Lebar panel kiri saat layar lebar; 0 saat lembar menempel di bawah. */
  panelWidth: number
  viewportHeight: number
}

/**
 * Ruang yang ditutup lembar. Dipakai lembar itu sendiri dan gambar pertama
 * halaman; bila keduanya berbeda, kendali peta terlihat meluncur saat dibuka.
 */
export function sheetMetrics(width: number, height: number, snap: number, topGap: number): SheetMetrics {
  const wide = usesSidePanel(width, height)
  return {
    height: wide ? 0 : snapPointsFor(height, topGap)[snap],
    wide,
    panelWidth: wide ? panelWidthFor(width) : 0,
    viewportHeight: height,
  }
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
