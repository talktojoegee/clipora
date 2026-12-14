import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

/** Browser-only Clipora (no Electron main/preload, no Studio). */
export default defineConfig({
  root: resolve(root, 'src/renderer'),
  base: '/',
  envDir: root,
  define: {
    'import.meta.env.VITE_CLIPORA_SURFACE': JSON.stringify('web'),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // Web entry omits Studio / Electron-only routes from the graph.
      { find: '@renderer/App', replacement: resolve(root, 'src/renderer/src/App.web.tsx') },
      { find: '@renderer', replacement: resolve(root, 'src/renderer/src') },
      { find: '@shared', replacement: resolve(root, 'src/shared') },
    ],
  },
  server: {
    port: 5174,
    strictPort: true,
  },
  preview: {
    port: 4174,
    strictPort: true,
  },
  build: {
    outDir: resolve(root, 'dist/web'),
    emptyOutDir: true,
    sourcemap: true,
  },
})
