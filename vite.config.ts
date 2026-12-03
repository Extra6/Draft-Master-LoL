import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: null,
        manifest: false,
        includeAssets: [
          'favicon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        workbox: {
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,json}'],
          // Los datos de Data Dragon (~21 MB) no se precargan: se cachean al usarse (ver runtimeCaching).
          globIgnores: ['data/**'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^\/api\/.*/i,
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^\/data\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'ddragon-data',
                expiration: { maxEntries: 400, maxAgeSeconds: 60 * 60 * 24 * 14 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/ddragon\.leagueoflegends\.com\/cdn\/.*\.(?:png|jpg|jpeg|webp|svg)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'ddragon-images',
                expiration: {
                  maxEntries: 250,
                  maxAgeSeconds: 60 * 60 * 24 * 14,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'google-fonts',
                expiration: {
                  maxEntries: 24,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-react';
              }
              if (id.includes('lucide-react') || id.includes('motion')) {
                return 'vendor-ui';
              }
              return 'vendor';
            }
            if (id.includes('/src/utils/officialChampionsData') || id.includes('/src/utils/championRoles')) {
              return 'data-roster';
            }
            if (
              id.includes('/src/utils/championCapabilities') ||
              id.includes('/src/utils/abilityProfilesData') ||
              id.includes('/src/utils/abilityEffectProfiles') ||
              id.includes('/src/utils/championLaneProfiles')
            ) {
              return 'data-capabilities';
            }
            if (id.includes('/src/data/ddragonAbilityFacts')) {
              return 'data-ddragon-facts';
            }
            if (id.includes('/src/data/proMeta') || id.includes('/src/data/ddragonDiscrepancies')) {
              return 'data-pro-meta';
            }
            if (id.includes('/src/data/ladderMeta') || id.includes('/src/utils/ladderMeta')) {
              return 'data-ladder-meta';
            }
            if (id.includes('/src/engines/decision/')) {
              return 'engine-decision';
            }
            if (
              id.includes('/src/utils/compositionValueEngine') ||
              id.includes('/src/utils/laneValueEngine') ||
              id.includes('/src/utils/mechanicalInteractions') ||
              id.includes('/src/engines/')
            ) {
              return 'engines-core';
            }
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
