const { BrowserWindow, screen, app } = require('electron')
const path = require('path')
const fs = require('fs')
const { pathToFileURL } = require('url')

let petWindow = null
let storeRef = null

const ROOT = path.join(__dirname, '..')

function sanitizePetId(petId) {
  if (typeof petId !== 'string' || !/^[a-z0-9_-]+$/i.test(petId)) return 'gecko'
  return petId
}

function resolvePetUrlsForId(petId) {
  const safe = sanitizePetId(petId)
  const candidates = [
    path.join(ROOT, 'public', 'pets', safe),
    path.join(app.getPath('userData'), 'pets', safe),
  ]
  for (const dir of candidates) {
    const man = path.join(dir, 'manifest.json')
    if (fs.existsSync(man)) {
      const dirUrl = pathToFileURL(dir)
      let petBase = dirUrl.href
      if (!petBase.endsWith('/')) petBase += '/'
      return {
        petId: safe,
        manifestUrl: pathToFileURL(man).href,
        petBase,
      }
    }
  }
  const fallback = path.join(ROOT, 'public', 'pets', 'gecko')
  const dirUrl = pathToFileURL(fallback)
  let petBase = dirUrl.href
  if (!petBase.endsWith('/')) petBase += '/'
  return {
    petId: 'gecko',
    manifestUrl: pathToFileURL(path.join(fallback, 'manifest.json')).href,
    petBase,
  }
}

function getPetOverlayUrls(petId) {
  const id =
    petId ?? (storeRef ? storeRef.get('activePet', 'gecko') : 'gecko')
  return resolvePetUrlsForId(id)
}

function syncPetOverlay() {
  if (!petWindow || petWindow.isDestroyed()) return
  if (petWindow.webContents.isDestroyed()) return
  const urls = getPetOverlayUrls()
  petWindow.webContents.send('pet:reload', urls)
}

function initPetStore(store) {
  storeRef = store
}

function placeAtCorner(win, corner) {
  const display = screen.getPrimaryDisplay()
  const { x, y, width, height } = display.workArea
  const [w, h] = win.getSize()
  let px
  let py
  if (corner === 'top-left') {
    px = x
    py = y
  } else if (corner === 'top-right') {
    px = x + width - w
    py = y
  } else if (corner === 'bottom-left') {
    px = x
    py = y + height - h
  } else {
    px = x + width - w
    py = y + height - h
  }
  px = Math.round(px)
  py = Math.round(py)
  const maxX = x + Math.max(0, width - w)
  const maxY = y + Math.max(0, height - h)
  px = Math.min(maxX, Math.max(x, px))
  py = Math.min(maxY, Math.max(y, py))
  win.setPosition(px, py)
}

function applyDesktopConfig(config) {
  if (!petWindow || petWindow.isDestroyed()) return
  const size = config.size ?? 128
  const opacity = Math.min(1, Math.max(0.05, config.opacity ?? 1))
  petWindow.setSize(size, size)
  petWindow.setOpacity(opacity)
  placeAtCorner(petWindow, config.corner ?? 'bottom-right')
  if (!petWindow.webContents.isDestroyed()) {
    petWindow.webContents.send('desktop:config', {
      corner: config.corner ?? 'bottom-right',
      size,
      opacity,
    })
  }
}

function createPetWindow() {
  if (!storeRef) {
    throw new Error('initPetStore(store) must be called before createPetWindow()')
  }
  if (petWindow && !petWindow.isDestroyed()) return petWindow

  const cfg = storeRef.get('desktopConfig')
  const size = cfg.size ?? 128

  petWindow = new BrowserWindow({
    width: size,
    height: size,
    useContentSize: true,
    transparent: true,
    frame: false,
    title: '',
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: false,
    show: false,
    backgroundThrottling: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'petPreload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      webSecurity: false,
    },
  })

  const htmlPath = path.join(__dirname, '..', 'pet-window', 'index.html')
  petWindow.loadFile(htmlPath).then(() => {
    petWindow.setTitle('')
    petWindow.setIgnoreMouseEvents(true, { forward: true })
    applyDesktopConfig(cfg)
    petWindow.show()
  })

  petWindow.on('closed', () => {
    petWindow = null
  })

  return petWindow
}

function getPetWindow() {
  return petWindow
}

function showPetWindow() {
  if (!storeRef) return
  if (!petWindow || petWindow.isDestroyed()) {
    createPetWindow()
    return
  }
  applyDesktopConfig(storeRef.get('desktopConfig'))
  syncPetOverlay()
  petWindow.showInactive()
}

function hidePetWindow() {
  if (petWindow && !petWindow.isDestroyed()) petWindow.hide()
}

function sendPetAction() {
  if (!petWindow || petWindow.isDestroyed()) return
  if (!petWindow.isVisible()) return
  if (petWindow.webContents.isDestroyed()) return
  petWindow.webContents.send('pet:action')
}

module.exports = {
  initPetStore,
  createPetWindow,
  getPetWindow,
  showPetWindow,
  hidePetWindow,
  sendPetAction,
  applyDesktopConfig,
  placeAtCorner,
  getPetOverlayUrls,
  syncPetOverlay,
}
