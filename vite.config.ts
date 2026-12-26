import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const policy = [
  "default-src 'self'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https: wss://*.supabase.co http://127.0.0.1:* http://localhost:*",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-src 'none'",
  "form-action 'self'",
].join('; ')
export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'forma-static-pages',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(
          '<meta charset="UTF-8" />',
          (encoding) =>
            encoding + '\n  <meta http-equiv="Content-Security-Policy" content="' + policy + '" />',
        )
      },
      transform(code, id) {
        // Zod describes the minifier flag in prose in these two modules.
        // Leave real annotations intact and keep all bundler warnings enabled.
        if (/\/zod\/v4\/core\/(util|regexes)\.js$/.test(id)) return code.replaceAll('`@__PURE__`', 'pure')
      },
    },
  ],
  test: { include: ['tests/**/*.test.ts'] },
  build: {
    modulePreload: {
      // Dynamic routes can import shared code from the entry, which is already
      // executing. Do not ask WebKit to preload the entry a second time.
      resolveDependencies: (_url, dependencies, { hostType }) =>
        hostType === 'js'
          ? dependencies.filter((path) => !/^assets\/forma-[^/]+\.js$/.test(path))
          : dependencies,
    },
    rollupOptions: {
      output: {
        entryFileNames: 'assets/forma-[hash].js',
        manualChunks(id) {
          if (id.includes('node_modules/lucide-react/')) return 'icons'
          if (id.includes('node_modules/@supabase/')) return 'sync'
          if (id.includes('node_modules/recharts/') || id.includes('node_modules/d3-')) return 'charts'
          if (id.includes('node_modules/react-dom/') || id.includes('node_modules/react/')) return 'react'
          if (id.includes('/src/data/exercises/')) return 'exercises'
          if (id.includes('/src/data/equipment/')) return 'machines'
          if (id.includes('/src/data/nutrition/')) return 'food'
        },
      },
    },
  },
})
