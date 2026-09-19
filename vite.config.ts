import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Portable static build: no host-specific coupling (see docs/design.md 14.2).
export default defineConfig({
  plugins: [react()],
  base: './',
  build: { outDir: 'dist', sourcemap: true },
})
