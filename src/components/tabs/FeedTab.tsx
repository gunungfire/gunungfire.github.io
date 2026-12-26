import { formatFeedTime } from '../../lib/format'
import { SampleTag } from '../SampleTag'
import { SEVERITY_COLOR } from '../../theme'
import type { VolcanoSnapshot } from '../../types'

/**
 * Laporan warga belum punya penerima: tidak ada server dan tidak ada petugas
 * yang memverifikasi. Tombolnya baru boleh tampil setelah keduanya ada, supaya
 * tidak ada orang yang mengira laporannya sudah sampai.
 */
const CITIZEN_REPORTS_ENABLED: boolean = false

interface Props {
  snapshot: VolcanoSnapshot
  onOpenReport: () => void
}

export function FeedTab({ snapshot, onOpenReport }: Props) {
  return (
    <div className="tabview">
      <div className="feedhead feedhead--first">
        <h2 className="feedhead__title">Laporan resmi BMKG</h2>
        {CITIZEN_REPORTS_ENABLED && (
          <button type="button" className="feedhead__action" onClick={onOpenReport}>
            Kirim laporan warga
          </button>
        )}
      </div>
      <div className="rows">
        {snapshot.feed.length === 0 && (
          <p className="emptynote">
            Belum ada laporan resmi yang bisa ditampilkan untuk{' '}
            {snapshot.volcano.name}. Yang masuk ke sini hanya gempa BMKG dalam
            radius 500 km dan tujuh hari terakhir. VONA dan laporan pos
            pengamatan menunggu sambungan ke MAGMA Indonesia.
          </p>
        )}
        {snapshot.feed.map((item) => (
          <article className="feeditem" key={`${item.kind}-${item.timeISO}`}>
            <div className="feeditem__head">
              <span
                className="feeditem__kind mono"
                style={{ color: SEVERITY_COLOR[item.severity] }}
              >
                {item.kind}
              </span>
              <span className="feeditem__time mono">
                {formatFeedTime(item.timeISO, snapshot.fetchedAtISO)}
              </span>
              {item.provenance === 'sample' && <SampleTag />}
            </div>
            <h3 className="feeditem__title">{item.title}</h3>
            <p className="feeditem__body">{item.body}</p>
            <div className="feeditem__src">{item.source}</div>
          </article>
        ))}
      </div>
      <p className="feednote">
        Hanya laporan dari lembaga resmi yang tampil di sini.
        {CITIZEN_REPORTS_ENABLED &&
          ' Laporan warga masuk setelah diverifikasi petugas.'}
      </p>
    </div>
  )
}
