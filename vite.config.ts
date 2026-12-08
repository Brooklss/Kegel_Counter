import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { copyFileSync, existsSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'

// The app is served from the domain root by default. For a sub-path host such as
// GitHub Pages (https://user.github.io/Kegel_Counter/), build with BASE_PATH=/Kegel_Counter/.
const base = process.env.BASE_PATH ? `/${process.env.BASE_PATH.replace(/^\/+|\/+$/g, '')}/`.replace('//', '/') : '/'

/** Static hosts without rewrites (GitHub Pages) serve 404.html for unknown paths: make it the app. */
const spaFallback = () => ({
  name: 'floor-spa-fallback',
  apply: 'build' as const,
  closeBundle() {
    if (existsSync('dist/index.html')) copyFileSync('dist/index.html', 'dist/404.html')
  },
})

export default defineConfig({
  base,
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    spaFallback(),
    tailwindcss(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'prompt',
      injectRegister: false,
      manifest: false, // we ship public/manifest.webmanifest (and a discreet variant) ourselves
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
      },
      devOptions: { enabled: false },
    }),
  ],
})
