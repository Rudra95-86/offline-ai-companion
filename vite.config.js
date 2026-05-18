import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import basicSsl from '@vitejs/plugin-basic-ssl'

export default defineConfig({
  plugins: [
    react(),

    // Enables HTTPS on localhost so PWA install works on mobile
    basicSsl(),

    VitePWA({
      strategies:   'injectManifest',
      srcDir:       'src',
      filename:     'sw.js',
      registerType: 'autoUpdate',

      manifest: {
        name:             'AI Learning Companion',
        short_name:       'AI Tutor',
        description:      'Offline AI-powered study assistant — OCR, explain, quiz, flashcards',
        start_url:        '/',
        display:          'standalone',
        background_color: '#1a1410',
        theme_color:      '#1a1410',
        orientation:      'portrait-primary',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
        categories: ['education', 'productivity'],
      },

      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
      },

      devOptions: {
        enabled: true,
        type:    'module',
      },
    }),
  ],

  server: {
    port:  5173,
    https: true,   // ← enables HTTPS (required for PWA on mobile)
    host:  true,   // ← exposes on local network (0.0.0.0) so phone can reach it

    proxy: {
      '/upload-image': 'http://localhost:8000',
      '/upload-pdf':   'http://localhost:8000',
      '/explain':      'http://localhost:8000',
      '/quiz':         'http://localhost:8000',
      '/flashcards':   'http://localhost:8000',
      '/transcribe':   'http://localhost:8000',
      '/speak':        'http://localhost:8000',
      '/translate':    'http://localhost:8000',
      '/health':       'http://localhost:8000',
      '/progress':     'http://localhost:8000',
    },
  },
})
