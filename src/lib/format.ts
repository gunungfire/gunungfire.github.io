const WIB = 'Asia/Jakarta'

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Ags',
  'Sep',
  'Okt',
  'Nov',
  'Des',
]

const partsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: WIB,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

interface WibParts {
  day: number
  month: number
  year: number
  hour: string
  minute: string
}

function wibParts(iso: string): WibParts {
  const parts = partsFormatter.formatToParts(new Date(iso))
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? ''
  return {
    day: Number(get('day')),
    month: Number(get('month')),
    year: Number(get('year')),
    hour: get('hour') === '24' ? '00' : get('hour'),
    minute: get('minute'),
  }
}

/** "09.42" */
export function formatClock(iso: string): string {
  const p = wibParts(iso)
  return `${p.hour}.${p.minute}`
}

/** "09.42 WIB" */
export function formatTime(iso: string): string {
  return `${formatClock(iso)} WIB`
}

/** "3 Sep 2026" */
export function formatDate(iso: string): string {
  const p = wibParts(iso)
  return `${p.day} ${MONTHS_SHORT[p.month - 1]} ${p.year}`
}

/** "3 Sep 2026, 09.20 WIB" */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)}, ${formatTime(iso)}`
}

/**
 * Jam saja untuk kejadian hari ini, jam berikut tanggalnya untuk yang lebih
 * lama. Laporan resmi bisa berumur berhari-hari; tanpa tanggal, gempa dua pekan
 * lalu terbaca seolah baru saja terjadi.
 */
export function formatFeedTime(iso: string, nowISO: string): string {
  const item = wibParts(iso)
  const now = wibParts(nowISO)
  if (item.day === now.day && item.month === now.month && item.year === now.year) {
    return formatTime(iso)
  }
  const year = item.year === now.year ? '' : ` ${item.year}`
  return `${item.day} ${MONTHS_SHORT[item.month - 1]}${year}, ${formatTime(iso)}`
}

/**
 * "47 menit", "1 jam 20 menit", "2 hari 5 jam", "22 hari". Makin lama, makin
 * kasar satuannya: "539 jam 44 menit" harus dihitung dulu sebelum terbaca lama.
 */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `${m} menit`
  const hours = Math.floor(m / 60)
  if (hours >= 24) {
    const days = Math.floor(hours / 24)
    const restHours = hours % 24
    return days >= 7 || restHours === 0
      ? `${days} hari`
      : `${days} hari ${restHours} jam`
  }
  const rest = m % 60
  return rest === 0 ? `${hours} jam` : `${hours} jam ${rest} menit`
}

/** "baru saja", "47 menit lalu" */
export function formatAge(minutes: number): string {
  return minutes < 2 ? 'baru saja' : `${formatDuration(minutes)} lalu`
}

export function minutesBetween(fromISO: string, toISO: string): number {
  return (new Date(toISO).getTime() - new Date(fromISO).getTime()) / 60000
}

// Intl.NumberFormat mahal dibuat dan murah dipakai, jadi dibuat sekali saja.
const wholeFormat = new Intl.NumberFormat('id-ID')
const decimalFormats = new Map<number, Intl.NumberFormat>()

/** Indonesian thousands separator: 1200 -> "1.200" */
export function formatNumber(value: number): string {
  return wholeFormat.format(value)
}

/** Indonesian decimal comma: 3.1 -> "3,1" */
export function formatDecimal(value: number, digits = 1): string {
  let format = decimalFormats.get(digits)
  if (!format) {
    format = new Intl.NumberFormat('id-ID', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    })
    decimalFormats.set(digits, format)
  }
  return format.format(value)
}
