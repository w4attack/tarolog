import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Vercel serves from the domain root; GitHub Pages serves from /tarolog/.
export default defineConfig({
  plugins: [react()],
  base: process.env.VERCEL ? '/' : '/tarolog/',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
})
