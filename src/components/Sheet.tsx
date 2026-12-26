import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createBackGuard } from '../lib/backGuard'

interface Props {
  title: string
  note: string
  onClose: () => void
  children: ReactNode
}

const guardBack = createBackGuard(window)

export function Sheet({ title, note, onClose, children }: Props) {
  const titleId = useId()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)
  // Pemanggil memberi fungsi baru di setiap gambar ulang. Lewat ref, efek di
  // bawah tetap hidup sekali saja selama dialog terbuka.
  const closeRef = useRef(onClose)
  useLayoutEffect(() => {
    closeRef.current = onClose
  })

  /**
   * Selama dialog terbuka, isi di belakangnya dimatikan: tidak bisa dicapai
   * dengan Tab maupun pembaca layar. Fokus masuk ke dialog, lalu kembali ke
   * tombol pembukanya saat dialog ditutup.
   */
  useLayoutEffect(() => {
    const root = rootRef.current
    const opener = document.activeElement
    const behind = Array.from(root?.parentElement?.children ?? []).filter(
      (el) => el !== root && !el.hasAttribute('inert'),
    )
    for (const el of behind) el.setAttribute('inert', '')
    panelRef.current?.focus({ preventScroll: true })
    return () => {
      for (const el of behind) el.removeAttribute('inert')
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    const releaseBack = guardBack(() => closeRef.current())
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      releaseBack()
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      ref={rootRef}
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="sheet__panel" ref={panelRef} tabIndex={-1}>
        <div className="sheet__head">
          <h2 className="sheet__title" id={titleId}>
            {title}
          </h2>
          <button type="button" className="sheet__close" onClick={onClose}>
            Tutup
          </button>
        </div>
        <p className="sheet__note">{note}</p>
        {children}
      </div>
    </div>
  )
}
