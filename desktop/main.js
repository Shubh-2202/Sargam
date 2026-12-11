const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const http = require('node:http')
const { spawn } = require('node:child_process')

const PORT = Number(process.env.SARGAM_PORT) || 17421
const APP_URL = `http://127.0.0.1:${PORT}`
const APP_ORIGIN = APP_URL

const DEV = !app.isPackaged

// Resolve the bundled backend + built frontend for both dev and packaged runs.
const backendDir = DEV
  ? path.join(__dirname, '..', 'backend')
  : path.join(process.resourcesPath, 'backend')
const webDir = DEV
  ? path.join(__dirname, '..', 'frontend', 'dist')
  : path.join(process.resourcesPath, 'web')
const configPath = DEV
  ? path.join(__dirname, 'app-config.json')
  : path.join(process.resourcesPath, 'app-config.json')
const iconPath = DEV
  ? path.join(__dirname, 'icon.png')
  : path.join(process.resourcesPath, 'icon.png')

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(configPath, 'utf8'))
  } catch {
    return {}
  }
}

let mainWindow = null
let serverProc = null

function startBackend() {
  const cfg = readConfig()
  const serverEntry = path.join(backendDir, 'src', 'server.js')

  const child = spawn(process.execPath, [serverEntry], {
    cwd: backendDir,
    env: {
      ...process.env,
      // Run Electron's bundled Node as a plain Node process.
      ELECTRON_RUN_AS_NODE: '1',
      SARGAM_DESKTOP: '1',
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: String(PORT),
      CLIENT_ORIGIN: APP_URL,
      CROSS_SITE_COOKIE: 'false',
      STATIC_DIR: webDir,
      MONGODB_URI: cfg.MONGODB_URI || process.env.MONGODB_URI || '',
      JWT_SECRET: cfg.JWT_SECRET || process.env.JWT_SECRET || 'sargam-desktop-secret',
      ALLOW_MEMORY_FALLBACK: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  child.stdout.on('data', (d) => process.stdout.write(`[api] ${d}`))
  child.stderr.on('data', (d) => process.stderr.write(`[api] ${d}`))
  child.on('exit', (code) => {
    console.error(`[api] exited with code ${code}`)
    serverProc = null
  })
  return child
}

function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now()
  return new Promise((resolve) => {
    const attempt = () => {
      const req = http.get(`${url}/api/health`, (res) => {
        res.resume()
        if (res.statusCode && res.statusCode < 500) resolve(true)
        else retry()
      })
      req.on('error', retry)
      req.setTimeout(2000, () => {
        req.destroy()
        retry()
      })
    }
    const retry = () => {
      if (Date.now() - started > timeoutMs) resolve(false)
      else setTimeout(attempt, 350)
    }
    attempt()
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: '#090909',
    title: 'Sargam',
    icon: iconPath,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      partition: 'persist:sargam',
    },
  })

  mainWindow.setMenuBarVisibility(false)
  mainWindow.once('ready-to-show', () => mainWindow.show())

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      if (new URL(url).origin !== APP_ORIGIN) {
        shell.openExternal(url)
        return { action: 'deny' }
      }
    } catch {
      return { action: 'deny' }
    }
    return { action: 'allow' }
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      if (new URL(url).origin !== APP_ORIGIN) {
        event.preventDefault()
        shell.openExternal(url)
      }
    } catch {
      event.preventDefault()
    }
  })

  mainWindow.loadURL(APP_URL)
  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

async function boot() {
  serverProc = startBackend()
  const ok = await waitForServer(APP_URL)
  if (!ok) console.error('[desktop] API did not become ready in time')
  createWindow()
}

const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })
  app.whenReady().then(boot)
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

app.on('will-quit', () => {
  if (serverProc) {
    try {
      serverProc.kill()
    } catch {
      /* ignore */
    }
  }
})
