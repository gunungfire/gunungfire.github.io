/** Pengganti peta saat skripnya gagal diunduh, misalnya sinyal putus di tengah jalan. */
export function MapUnavailable() {
  return (
    <div className="lmap">
      <div className="lmapoff" role="status">
        Peta tidak bisa dimuat. Status dan panduan tetap berlaku.
        <button type="button" className="lmapoff__retry" onClick={() => window.location.reload()}>
          Muat ulang
        </button>
      </div>
    </div>
  )
}
