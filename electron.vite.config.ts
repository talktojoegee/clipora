import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  main: {
    resolve: {
      alias: {
        '@shared': resolve(root, 'src/shared'),
      },
    },
    build: {
      rollupOptions: {
        external: ['electron', 'node:sqlite'],
      },
    },
  },
  preload: {
    resolve: {
      alias: {
        '@shared': resolve(root, 'src/shared'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          format: 'cjs',
          entryFileNames: 'index.cjs',
        },
      },
      rolldownOptions: {
        output: {
          format: 'cjs',
          entryFileNames: 'index.cjs',
        },
      },
    },
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve(root, 'src/renderer/src'),
        '@shared': resolve(root, 'src/shared'),
      },
    },
    plugins: [react(), tailwindcss()],
  },
})
