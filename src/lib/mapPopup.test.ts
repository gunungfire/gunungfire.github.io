import assert from 'node:assert/strict'
import { test } from 'node:test'
import { advisoryPopup, bmkgPopup, bmkgTooltip, escapeHtml, httpsUrl, usgsPopup } from './mapPopup.ts'

const JAHAT = '<img src=x onerror="alert(1)">'
const AMAN = '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
const timeISO = '2026-12-26T21:09:27.000Z'

const bmkg = {
  magnitude: '5.1',
  area: '87 km BaratDaya TANGGAMUS-LAMPUNG',
  depth: '18 km',
  potential: 'Tidak berpotensi tsunami',
  distanceKm: 87,
  timeISO,
}
const usgs = {
  mag: 5,
  place: '10 km S of Labuan, Indonesia',
  depthKm: 42.4,
  distanceKm: 60,
  timeISO,
  tsunami: false,
  url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us1',
}

test('teks biasa tidak berubah, tanda HTML jadi entitas', () => {
  assert.equal(escapeHtml('87 km BaratDaya — FL200'), '87 km BaratDaya — FL200')
  assert.equal(escapeHtml(`&<>"'`), '&amp;&lt;&gt;&quot;&#39;')
})

test('hanya alamat https yang diterima', () => {
  assert.equal(httpsUrl(usgs.url), usgs.url)
  for (const url of ['javascript:alert(1)', ' JavaScript:alert(1)', 'http://usgs.gov/', 'data:text/html,x', '/lokal', '']) {
    assert.equal(httpsUrl(url), null, url)
  }
})

test('popup gempa BMKG memuat isi yang sama seperti sebelumnya', () => {
  assert.equal(
    bmkgPopup(bmkg).replace(/kawah, .* WIB/, 'kawah, JAM WIB'),
    '<strong>M 5.1</strong> · 87 km BaratDaya TANGGAMUS-LAMPUNG<br>Kedalaman 18 km. 87 km dari kawah, JAM WIB.' +
      '<br>Tidak berpotensi tsunami<br><span class="lpop__src">Sumber: BMKG</span>',
  )
})

test('setiap teks BMKG di-escape', () => {
  for (const key of ['magnitude', 'area', 'depth', 'potential'] as const) {
    const html = bmkgPopup({ ...bmkg, [key]: JAHAT })
    assert.ok(!html.includes('<img') && html.includes(AMAN), key)
  }
  assert.equal(bmkgTooltip({ magnitude: JAHAT }), `M ${AMAN} · BMKG`)
})

test('popup gempa USGS membawa tautan resminya', () => {
  assert.equal(
    usgsPopup(usgs).replace(/kawah, .* WIB/, 'kawah, JAM WIB'),
    '<strong>M 5.0</strong> · 10 km S of Labuan, Indonesia<br>Kedalaman 42 km. 60 km dari kawah, JAM WIB.' +
      `<br><a href="${usgs.url}" target="_blank" rel="noopener noreferrer">Halaman resmi kejadian →</a>`,
  )
})

test('teks dan tautan USGS yang berbahaya tidak jadi HTML', () => {
  const html = usgsPopup({ ...usgs, place: JAHAT })
  assert.ok(!html.includes('<img') && html.includes(AMAN))
  const js = usgsPopup({ ...usgs, url: 'javascript:alert(1)' })
  assert.ok(!js.includes('javascript:') && !js.includes('<a ') && js.includes('Sumber: USGS'))
  const kutip = usgsPopup({ ...usgs, url: 'https://usgs.gov/#" onmouseover="alert(1)' })
  assert.ok(!kutip.includes('" onmouseover="'))
})

test('popup SIGMET menyebut FIR dan puncaknya, dan FIR di-escape', () => {
  assert.equal(
    advisoryPopup({ fir: 'WAAF UJUNG PANDANG', topFt: 15000, namedHere: true }, 'Semeru'),
    'Area peringatan abu WAAF UJUNG PANDANG, puncak FL150. Teksnya menyebut Semeru. Sumber: SIGMET via NOAA Aviation Weather Center.',
  )
  const html = advisoryPopup({ fir: JAHAT, topFt: null, namedHere: false }, 'Semeru')
  assert.ok(!html.includes('<img') && html.includes(AMAN))
})
