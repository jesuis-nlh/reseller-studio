import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Reseller Studio',
        short_name: 'Reseller',
        description: 'Chuẩn bị tin đăng second hand: ảnh, mô tả, kho hàng, trả lời khách',
        lang: 'vi',
        theme_color: '#0b7a64',
        background_color: '#fafaf8',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: {
        // The background-removal model is fetched from its CDN at runtime and cached by the browser.
        navigateFallbackDenylist: [/^\/api\//],
        // The ONNX runtime is ~24 MB: keep it out of the install, cache it on first use instead.
        globIgnores: ['**/*.wasm', '**/ort*.js', '**/ort*.mjs'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\/assets\/ort.*\.(wasm|m?js)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'onnx-runtime', expiration: { maxEntries: 10 } },
          },
        ],
      },
    }),
  ],
})
