import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Project site: https://smmeyer83.github.io/Networth/
const base = process.env.BASE_PATH || '/Networth/';
const scope = base.endsWith('/') ? base : `${base}/`;

function sitePath(file: string): string {
  return `${scope}${file.replace(/^\//, '')}`;
}

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      // Icon src values are absolute /Networth/... URLs. Precache them from
      // public/ via includeAssets instead of treating that URL as a filename.
      includeManifestIcons: false,
      scope,
      includeAssets: [
        'favicon.svg',
        'favicon-32.png',
        'apple-touch-icon.png',
        'robots.txt',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-512-maskable.png',
      ],
      manifest: {
        // Chrome on iPhone uses this manifest, then opens a WebKit Home Screen
        // web app. `standalone` is what makes that icon its own window instead
        // of a bookmark. iOS also reads id when syncing the installed app.
        id: scope,
        name: 'Net Worth',
        short_name: 'Net Worth',
        description: 'Private net worth snapshot, decrypted only on this device.',
        theme_color: '#090b10',
        background_color: '#090b10',
        display: 'standalone',
        scope,
        start_url: scope,
        lang: 'en',
        icons: [
          {
            src: sitePath('apple-touch-icon.png'),
            sizes: '180x180',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: sitePath('icons/icon-192.png'),
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: sitePath('icons/icon-512.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: sitePath('icons/icon-512-maskable.png'),
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/encrypt\.html/],
        // navigationPreload is left off. WebKit on iOS 16 can fail the preload
        // and the Home Screen icon then opens a blank window.
        runtimeCaching: [
          {
            urlPattern: /\/data\.enc\.json$/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'net-worth-vault',
              cacheableResponse: { statuses: [200] },
              expiration: {
                maxEntries: 3,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    host: '127.0.0.1',
    port: 47321,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 47331,
    strictPort: true,
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        encrypt: 'encrypt.html',
      },
    },
  },
});
