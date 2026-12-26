import { defineConfig } from 'vitest/config'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  base: './',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), tailwindcss()],
  test: { include: ['tests/**/*.test.ts'] },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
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
