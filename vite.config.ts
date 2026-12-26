import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages menyajikan project site di /<nama-repo>/, jadi base-nya diisi
// lewat VITE_BASE saat build di CI. Lokal tetap '/'.
const base = process.env.VITE_BASE || '/'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // 'prompt', bukan 'autoUpdate': service worker baru menunggu sampai app
      // yang memutuskan kapan dipakai. Dengan 'autoUpdate' ia mengambil alih
      // diam-diam, tapi halaman yang sudah terbuka tetap memegang JS dan CSS
      // lama sampai seseorang memuat ulang sendiri — persis yang mau dihindari.
      // Kapan dipasangnya diatur src/hooks/useAppUpdate.ts.
      registerType: 'prompt',
      // Pendaftarannya dilakukan app lewat virtual:pwa-register/react, jadi
      // skrip pendaftar bawaan tidak perlu ikut disuntikkan.
      injectRegister: null,
      includeAssets: ['icons/apple-touch-icon.png'],
      manifest: {
        name: 'Pantau Gunung Berapi',
        short_name: 'Pantau Gunung',
        description:
          'Status gunung berapi, dampak erupsi, dan panduan tindakan secara real time.',
        lang: 'id',
        dir: 'ltr',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#080a0e',
        theme_color: '#0d1117',
        categories: ['news', 'utilities', 'weather'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Mengambil alih halaman sejak kunjungan pertama, supaya orang yang
        // baru membuka app lalu kehilangan sinyal tetap punya salinan — tanpa
        // ini kemampuan offline baru menyala di muat kedua.
        clientsClaim: true,
        // Tapi versi baru tidak boleh menyerobot halaman yang sedang dibaca:
        // pergantiannya menunggu pesan dari app (lihat useAppUpdate.ts).
        skipWaiting: false,
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: `${base}index.html`,
        runtimeCaching: [
          {
            // Data gunung selalu diminta ke jaringan dulu; salinannya hanya
            // dipakai saat jaringan tak menjawab. Umurnya tetap terbaca benar
            // karena dihitung dari fetchedAt di dalam berkas, bukan dari kapan
            // berkasnya diterima. Hanya 200: jawaban 404 tidak boleh disimpan.
            urlPattern: /\/data\/live-[\w-]+\.json$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'live-data',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 20 },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\//,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-stylesheets' },
          },
          {
            urlPattern: /^https:\/\/fonts\.gstatic\.com\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 16, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Petak peta yang pernah dilihat disimpan supaya peta tetap
            // terbaca saat sinyal hilang — justru saat paling dibutuhkan.
            // Batas entri menjaga penyimpanan perangkat murah tidak penuh.
            urlPattern:
              /^https:\/\/(tile\.openstreetmap\.org|[a-c]\.tile\.opentopomap\.org)\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'map-tiles',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 14 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
