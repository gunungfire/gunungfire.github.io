/** Bagian dari window yang dipakai, supaya bisa diuji tanpa peramban. */
export interface BackGuardHost {
  history: Pick<History, 'state' | 'pushState' | 'back'>
  addEventListener(type: 'popstate', listener: () => void): void
  removeEventListener(type: 'popstate', listener: () => void): void
  setTimeout(run: () => void, ms: number): number
  clearTimeout(id: number | undefined): void
}

const MARK = 'pantauDialog'

/**
 * Tombol Back menutup dialog, bukan meninggalkan app.
 *
 * Saat dialog dibuka, satu entri riwayat beralamat sama ditambahkan; Back
 * membuang entri itu dan dialognya ikut ditutup. Bila dialog ditutup lewat cara
 * lain, entrinya dibuang di sini, supaya Back berikutnya tidak terasa macet.
 */
export function createBackGuard(host: BackGuardHost) {
  let removal: number | undefined
  /** history.back() sudah diminta, tapi peramban belum selesai mundur. */
  let leaving = false

  const isMarked = () =>
    Boolean((host.history.state as Record<string, unknown> | null)?.[MARK])
  const mark = () => {
    if (isMarked()) return
    host.history.pushState({ ...host.history.state, [MARK]: true }, '')
  }

  return function guard(close: () => void): () => void {
    host.clearTimeout(removal)
    let waiting = leaving
    if (!waiting) mark()

    const onPop = () => {
      if (waiting) {
        // Entri dialog sebelumnya baru saja terbuang; pasang milik dialog ini.
        waiting = false
        mark()
        return
      }
      if (!isMarked()) close()
    }
    host.addEventListener('popstate', onPop)

    return () => {
      host.removeEventListener('popstate', onPop)
      // Ditunda satu giliran: dialog yang langsung dipasang lagi memakai entri
      // yang sama, bukan kehilangan entrinya.
      removal = host.setTimeout(() => {
        if (leaving || !isMarked()) return
        leaving = true
        const settled = () => {
          leaving = false
          host.removeEventListener('popstate', settled)
        }
        host.addEventListener('popstate', settled)
        host.history.back()
      }, 0)
    }
  }
}
