import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { exec } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'
import { fileURLToPath } from 'url'
import type { AddressInfo } from 'net'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const MARKER = path.join(ROOT, 'node_modules/.tmp/.browser-opened')
const ONE_HOUR = 60 * 60 * 1000

/**
 * Cible du proxy. Dans Docker, le backend se joint par son nom de service
 * (BACKEND_URL est fourni par docker-compose) ; hors Docker, par localhost.
 */
const BACKEND = process.env.BACKEND_URL ?? 'http://127.0.0.1:3000'

/** Vite tourne-t-il dans un conteneur ? */
const IN_DOCKER = fs.existsSync('/.dockerenv')

function lanAddress(): string | null {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const i of ifaces ?? []) {
      if (i.family === 'IPv4' && !i.internal) return i.address
    }
  }
  return null
}

function browserWasRecentlyOpened(): boolean {
  try {
    return Date.now() - fs.statSync(MARKER).mtimeMs < ONE_HOUR
  } catch {
    return false
  }
}

function markBrowserOpened() {
  fs.mkdirSync(path.dirname(MARKER), { recursive: true })
  fs.writeFileSync(MARKER, Date.now().toString())
}

function smartOpen(): Plugin {
  return {
    name: 'smart-open',
    configureServer(server) {
      if (IN_DOCKER) return
      server.httpServer?.once('listening', () => {
        const addr = server.httpServer?.address() as AddressInfo | null
        const port = addr?.port ?? 5173

        const ip = lanAddress()
        if (ip) {
          server.config.logger.info(
            `\n  \x1b[32m➜\x1b[0m  URL : \x1b[36mhttp://${ip}:${port}/game.html\x1b[0m\n`
          )
        }

        if (browserWasRecentlyOpened()) return
        markBrowserOpened()

        const url = `http://localhost:${port}`
        if (process.env.WSL_DISTRO_NAME) {
          exec(`/mnt/c/Windows/System32/cmd.exe /c start ${url}`)
        } else if (process.platform === 'darwin') {
          exec(`open "${url}"`)
        } else if (process.platform === 'win32') {
          exec(`start "" "${url}"`)
        } else {
          exec(`xdg-open "${url}"`)
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), smartOpen()],
  server: {
    host: '0.0.0.0',
    allowedHosts: ['zeldou.online', 'www.zeldou.online'],
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: BACKEND,
        changeOrigin: true,
      },
      '/socket.io': {
        target: BACKEND,
        ws: true,
      },
    },
    watch: {
      // Les événements de fichiers ne traversent pas les bind mounts Docker
      // (ni WSL) : sans polling, le hot reload ne se déclenche jamais.
      usePolling: IN_DOCKER || !!process.env.WSL_DISTRO_NAME,
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(ROOT, 'index.html'),
        game: path.resolve(ROOT, 'game.html'),
      },
    },
  },
})