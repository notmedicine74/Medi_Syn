import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Medi Syn',
        short_name: 'Medi Syn',
        description: 'Medicine study app: Final Prof, FCPS, MD, MRCP, USMLE',
        theme_color: '#B54B69',
        background_color: '#FAF7F3',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        globIgnores: ['**/*.woff', 'packs/notes/**/img/**'],
        runtimeCaching: [{ urlPattern: /\/packs\/notes\/.*\/img\//, handler: 'CacheFirst', options: { cacheName: 'note-images', expiration: { maxEntries: 2000 } } }],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
})
