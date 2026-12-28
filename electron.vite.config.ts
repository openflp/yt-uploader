import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import type { ViteDevServer } from 'vite'
import react from '@vitejs/plugin-react'

function copyTitlebarTheme() {
  return {
    name: 'copy-titlebar-theme',
    closeBundle() {
      const theme = resolve('electron/main/titlebar.theme.json')
      if (!existsSync(theme)) return
      const toDir = resolve('out/main')
      mkdirSync(toDir, { recursive: true })
      cpSync(theme, resolve(toDir, 'titlebar.theme.json'))
    }
  }
}


function keepDevWatcherAlive() {
  return {
    name: 'keep-dev-watcher-alive',
    configureServer(server: ViteDevServer) {
      server.watcher.on('error', (error: Error & { code?: string }) => {
        const code = error.code
        if (code === 'EBUSY' || code === 'EPERM' || code === 'EACCES' || code === 'ENOENT') return
        server.config.logger.error(`[watcher] ${error.message}`)
      })
    }
  }
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin(), copyTitlebarTheme()],
    resolve: {
      alias: {
        '@shared': resolve('shared')
      }
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('electron/main/index.ts')
        },
        output: {
          entryFileNames: '[name].js'
        }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ['custom-electron-titlebar'] })],
    resolve: {
      alias: {
        '@shared': resolve('shared')
      }
    },
    build: {
      rollupOptions: {
        input: {
          index: resolve('electron/preload/index.ts')
        },
        output: {
          format: 'cjs',
          entryFileNames: '[name].js',
          codeSplitting: false
        }
      }
    }
  },
  renderer: {
    root: resolve('src/renderer'),
    base: './',
    resolve: {
      alias: {
        '@': resolve('src/renderer/src'),
        '@shared': resolve('shared')
      }
    },
    plugins: [keepDevWatcherAlive(), react(), tailwindcss()],
    optimizeDeps: {
      exclude: []
    },
    worker: {
      format: 'es'
    }
  }
})
