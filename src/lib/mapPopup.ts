import type { LiveQuake } from '../hooks/useLiveQuakes.ts'
import type { AshAdvisory, Epicentre } from '../types.ts'

const HTML_ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/**
 * Leaflet memasang isi popup dan tooltip sebagai HTML mentah, di luar
 * perlindungan React. Semua teks dari sumber luar harus lewat sini dulu.
 */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => HTML_ENTITIES[char])
}

/** Alamat dari sumber luar, atau null bila bukan https. */
export function httpsUrl(raw: string): string | null {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

const clockWIB = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

export function advisoryPopup(
  a: Pick<AshAdvisory, 'fir' | 'topFt' | 'namedHere'>,
  volcanoName: string,
): string {
  const fir = escapeHtml(a.fir ?? 'FIR tidak disebut')
  const top = a.topFt === null ? '' : `, puncak FL${Math.round(a.topFt / 100)}`
  const named = a.namedHere
    ? `Teksnya menyebut ${escapeHtml(volcanoName)}.`
    : 'Teksnya tidak menyebut gunung ini — bisa milik gunung lain.'
  return `Area peringatan abu ${fir}${top}. ${named} Sumber: SIGMET via NOAA Aviation Weather Center.`
}

export function bmkgTooltip(q: Pick<Epicentre, 'magnitude'>): string {
  return `M ${escapeHtml(q.magnitude)} · BMKG`
}

export function bmkgPopup(q: Omit<Epicentre, 'lat' | 'lon'>): string {
  const depth = q.depth ? `Kedalaman ${escapeHtml(q.depth)}. ` : ''
  const potential = q.potential ? `<br>${escapeHtml(q.potential)}` : ''
  return (
    `<strong>M ${escapeHtml(q.magnitude)}</strong> · ${escapeHtml(q.area)}<br>` +
    `${depth}${q.distanceKm} km dari kawah, ${clockWIB(q.timeISO)} WIB.${potential}` +
    '<br><span class="lpop__src">Sumber: BMKG</span>'
  )
}

export function usgsPopup(
  q: Pick<LiveQuake, 'mag' | 'place' | 'depthKm' | 'distanceKm' | 'timeISO' | 'tsunami' | 'url'>,
): string {
  const depth = q.depthKm === null ? '' : `Kedalaman ${Math.round(q.depthKm)} km. `
  const tsunami = q.tsunami ? '<br>Ditandai berpotensi tsunami.' : ''
  const url = httpsUrl(q.url)
  const source = url
    ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Halaman resmi kejadian →</a>`
    : '<span class="lpop__src">Sumber: USGS</span>'
  return (
    `<strong>M ${q.mag.toFixed(1)}</strong> · ${escapeHtml(q.place)}<br>` +
    `${depth}${q.distanceKm} km dari kawah, ${clockWIB(q.timeISO)} WIB.${tsunami}<br>${source}`
  )
}
