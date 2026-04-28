const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  Tray,
  nativeImage,
  dialog,
  shell,
} = require('electron')
const path = require('path')
const fs = require('fs')
const Store = require('electron-store')
const AdmZip = require('adm-zip')
const { resolvePngIcon } = require('./appIcon')
const { startInputTracker, stopInputTracker } = require('./inputTracker')
const {
  initPetStore,
  createPetWindow,
  getPetWindow,
  showPetWindow,
  hidePetWindow,
  applyDesktopConfig,
  getPetOverlayUrls,
  syncPetOverlay,
  sendPetAction,
} = require('./petWindow')

const ROOT = path.join(__dirname, '..')

function toLocalDateKey(d = new Date()) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function getRegistryJsonPath() {
  if (app.isPackaged) {
    return path.join(app.getAppPath(), 'public', 'registry.json')
  }
  return path.join(ROOT, 'public', 'registry.json')
}

function resolveBundledZipPath(petId) {
  const file = `${petId}.zip`
  const candidates = []
  if (app.isPackaged) {
    candidates.push(
      path.join(process.resourcesPath, 'app.asar.unpacked', 'public', 'releases', file),
    )
  }
  candidates.push(path.join(ROOT, 'public', 'releases', file))
  for (const p of candidates) {
    if (fs.existsSync(p)) return p
  }
  return null
}

const store = new Store({
  defaults: {
    totalPoints: 0,
    totalClicks: 0,
    totalKeys: 0,
    activePet: 'gecko',
    desktopConfig: {
      corner: 'bottom-right',
      size: 128,
      opacity: 1,
    },
    desktopVisible: false,
    statsHistory: [],
    focusMode: false,
    soundEnabled: true,
    particlesTheme: 'plus',
    unlockedAchievements: [],
    totalSkinsApplied: 0,
    appliedSkinsSeen: [],
  },
})

initPetStore(store)

let mainWindow = null
let tray = null
let pointsFlushTimer = null
let pendingPoints = 0
let pendingClicks = 0
let pendingKeys = 0
let pendingKeyCounts = {}
let appQuitting = false
let currentStatsDate = toLocalDateKey()
let pendingDaily = {
  points: 0,
  clicks: 0,
  keys: 0,
  keyCounts: {},
}
let focusMode = !!store.get('focusMode', false)
let modifierBuffer = []
let modifierSweepTimer = null
let dayChangeTimer = null
let multiplierPollTimer = null
let pettingMultiplierUntil = 0
let lastMultiplierEmitted = 1

function isFocusAllowedKey(keyName) {
  if (!keyName || typeof keyName !== 'string') return false
  if (/^[A-Z]$/.test(keyName)) return true
  if (/^\d$/.test(keyName)) return true
  if (/^Num\d$/.test(keyName)) return true
  return [
    'Space',
    'Enter',
    'Tab',
    'Backspace',
    'Delete',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ].includes(keyName)
}

function getCurrentMultiplier() {
  const now = Date.now()
  const pettingActive = pettingMultiplierUntil > now
  const multiplier = pettingActive ? 2 : 1
  return Math.min(4, multiplier)
}

function emitMultiplierChanged(force = false) {
  const multiplier = getCurrentMultiplier()
  if (!force && multiplier === lastMultiplierEmitted) return
  lastMultiplierEmitted = multiplier
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('multiplier:changed', {
      multiplier,
      pettingActive: multiplier > 1,
    })
  }
}

function mergeKeyCounts(base, delta) {
  const out = { ...(base || {}) }
  if (!delta || typeof delta !== 'object') return out
  for (const [key, value] of Object.entries(delta)) {
    out[key] = (Number(out[key]) || 0) + (Number(value) || 0)
  }
  return out
}

function rotatePendingDailyIfNeeded() {
  const nowDate = toLocalDateKey()
  if (nowDate === currentStatsDate) return
  persistPendingDaily()
  currentStatsDate = nowDate
  pendingDaily = {
    points: 0,
    clicks: 0,
    keys: 0,
    keyCounts: {},
  }
}

function persistPendingDaily() {
  if (
    pendingDaily.points <= 0 &&
    pendingDaily.clicks <= 0 &&
    pendingDaily.keys <= 0 &&
    Object.keys(pendingDaily.keyCounts).length === 0
  ) {
    return
  }
  const history = Array.isArray(store.get('statsHistory')) ? store.get('statsHistory') : []
  const next = [...history]
  const idx = next.findIndex((entry) => entry.date === currentStatsDate)
  const base =
    idx >= 0
      ? next[idx]
      : { date: currentStatsDate, points: 0, clicks: 0, keys: 0, keyCounts: {} }
  const updated = {
    date: currentStatsDate,
    points: (Number(base.points) || 0) + pendingDaily.points,
    clicks: (Number(base.clicks) || 0) + pendingDaily.clicks,
    keys: (Number(base.keys) || 0) + pendingDaily.keys,
    keyCounts: mergeKeyCounts(base.keyCounts, pendingDaily.keyCounts),
  }
  if (idx >= 0) next[idx] = updated
  else next.push(updated)
  next.sort((a, b) => String(a.date).localeCompare(String(b.date)))
  store.set('statsHistory', next)
  pendingDaily = { points: 0, clicks: 0, keys: 0, keyCounts: {} }
}

function buildStatsPayload() {
  const history = Array.isArray(store.get('statsHistory')) ? store.get('statsHistory') : []
  const today = toLocalDateKey()
  const y = new Date()
  y.setDate(y.getDate() - 1)
  const yesterday = toLocalDateKey(y)
  const todayEntry = history.find((entry) => entry.date === today)
  const yesterdayEntry = history.find((entry) => entry.date === yesterday)
  return {
    statsHistory: history,
    todayPoints: Number(todayEntry?.points) || 0,
    yesterdayPoints: Number(yesterdayEntry?.points) || 0,
  }
}

function flushPendingPoints() {
  rotatePendingDailyIfNeeded()
  const hasPending =
    pendingPoints > 0 ||
    pendingClicks > 0 ||
    pendingKeys > 0 ||
    Object.keys(pendingKeyCounts).length > 0
  if (!hasPending) return

  const total = store.get('totalPoints', 0) + pendingPoints
  const clicks = store.get('totalClicks', 0) + pendingClicks
  const keys = store.get('totalKeys', 0) + pendingKeys
  store.set('totalPoints', total)
  store.set('totalClicks', clicks)
  store.set('totalKeys', keys)

  pendingDaily.points += pendingPoints
  pendingDaily.clicks += pendingClicks
  pendingDaily.keys += pendingKeys
  pendingDaily.keyCounts = mergeKeyCounts(pendingDaily.keyCounts, pendingKeyCounts)
  persistPendingDaily()

  pendingPoints = 0
  pendingClicks = 0
  pendingKeys = 0
  pendingKeyCounts = {}
  console.log('[points:flush]', { total, clicks, keys })
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('points:updated', { total, clicks, keys })
    mainWindow.webContents.send('stats:updated', buildStatsPayload())
  }
}

function refreshTrayMenu() {
  if (tray) {
    try {
      tray.setContextMenu(buildTrayMenu())
    } catch (_) {
      /* tray inválido */
    }
  }
}

function mergeDesktopConfig(partial) {
  const cur = store.get('desktopConfig')
  const next = { ...cur, ...partial }
  store.set('desktopConfig', next)
  applyDesktopConfig({
    ...next,
    opacity: focusMode ? 0.3 : next.opacity,
  })
  const petWin = getPetWindow()
  if (petWin && !petWin.isDestroyed() && typeof petWin.setMovable === 'function') {
    petWin.setMovable(!focusMode)
  }
  refreshTrayMenu()
  return next
}

function buildTrayMenu() {
  const cfg = store.get('desktopConfig')
  const corner = cfg.corner ?? 'bottom-right'
  const size = cfg.size ?? 128
  const opacity = cfg.opacity ?? 1
  const opEq = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) < 0.001

  return Menu.buildFromTemplate([
    {
      label: 'Modo foco 🌙',
      type: 'checkbox',
      checked: !!focusMode,
      click: (item) => {
        focusMode = !!item.checked
        store.set('focusMode', focusMode)
        refreshTrayMenu()
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('focusMode:changed', { focusMode })
        }
        const currentCfg = store.get('desktopConfig')
        applyDesktopConfig({
          ...currentCfg,
          opacity: focusMode ? 0.3 : currentCfg.opacity,
        })
        const petWin = getPetWindow()
        if (petWin && !petWin.isDestroyed() && typeof petWin.setMovable === 'function') {
          petWin.setMovable(!focusMode)
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Esquina',
      submenu: [
        {
          label: 'Superior izquierda',
          type: 'radio',
          checked: corner === 'top-left',
          click: () => mergeDesktopConfig({ corner: 'top-left' }),
        },
        {
          label: 'Superior derecha',
          type: 'radio',
          checked: corner === 'top-right',
          click: () => mergeDesktopConfig({ corner: 'top-right' }),
        },
        {
          label: 'Inferior izquierda',
          type: 'radio',
          checked: corner === 'bottom-left',
          click: () => mergeDesktopConfig({ corner: 'bottom-left' }),
        },
        {
          label: 'Inferior derecha',
          type: 'radio',
          checked: corner === 'bottom-right',
          click: () => mergeDesktopConfig({ corner: 'bottom-right' }),
        },
      ],
    },
    {
      label: 'Tamaño',
      submenu: [
        {
          label: 'Pequeño 64px',
          type: 'radio',
          checked: size === 64,
          click: () => mergeDesktopConfig({ size: 64 }),
        },
        {
          label: 'Normal 128px',
          type: 'radio',
          checked: size === 128,
          click: () => mergeDesktopConfig({ size: 128 }),
        },
        {
          label: 'Grande 192px',
          type: 'radio',
          checked: size === 192,
          click: () => mergeDesktopConfig({ size: 192 }),
        },
      ],
    },
    {
      label: 'Opacidad',
      submenu: [
        {
          label: '25%',
          type: 'radio',
          checked: opEq(opacity, 0.25),
          click: () => mergeDesktopConfig({ opacity: 0.25 }),
        },
        {
          label: '50%',
          type: 'radio',
          checked: opEq(opacity, 0.5),
          click: () => mergeDesktopConfig({ opacity: 0.5 }),
        },
        {
          label: '75%',
          type: 'radio',
          checked: opEq(opacity, 0.75),
          click: () => mergeDesktopConfig({ opacity: 0.75 }),
        },
        {
          label: '100%',
          type: 'radio',
          checked: opEq(opacity, 1),
          click: () => mergeDesktopConfig({ opacity: 1 }),
        },
      ],
    },
    { type: 'separator' },
    {
      label: 'Quitar del escritorio',
      click: () => hidePetWindow(),
    },
    {
      label: 'Abrir panel',
      click: () => {
        if (mainWindow) {
          mainWindow.show()
          mainWindow.focus()
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        appQuitting = true
        app.quit()
      },
    },
  ])
}

function getWindowIconNative() {
  const png = resolvePngIcon(ROOT)
  if (!png) return null
  const img = nativeImage.createFromPath(png)
  return img.isEmpty() ? null : img
}

function createTrayIcon() {
  const fromFile = getWindowIconNative()
  if (fromFile) {
    const { width } = fromFile.getSize()
    if (width > 24) {
      return fromFile.resize({ width: 16, height: 16 })
    }
    return fromFile
  }
  const png16 =
    'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAANElEQVQ4T2NkYGD4z0ABYBw1YGE0RhO4GjQ2QDQbUC+oGlQNrgZVo2rQNKgaXA2qRtWgadBkMAEA85QCIfs4k5UAAAAASUVORK5CYII='
  return nativeImage.createFromDataURL(`data:image/png;base64,${png16}`)
}

function setupTray() {
  if (tray) {
    try {
      tray.destroy()
    } catch (_) {}
    tray = null
  }
  tray = new Tray(createTrayIcon())
  tray.setToolTip('Pet Clicker')
  tray.setContextMenu(buildTrayMenu())
  tray.on('click', () => {
    if (!tray || tray.isDestroyed()) return
    tray.popUpContextMenu(buildTrayMenu())
  })
}

function createSplashWindow() {
  const win = new BrowserWindow({
    width: 420,
    height: 300,
    frame: false,
    resizable: false,
    center: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#0d0d0d',
    skipTaskbar: true,
    transparent: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })
  win.loadFile(path.join(ROOT, 'splash.html'))
  win.once('ready-to-show', () => win.show())
  return win
}

function createMainWindow(options = {}) {
  const { show = true } = options
  const icon = getWindowIconNative()

  mainWindow = new BrowserWindow({
    width: 800,
    height: 540,
    resizable: false,
    backgroundColor: '#0d0d0d',
    title: 'Pet Clicker',
    show,
    ...(icon ? { icon } : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (app.isPackaged) {
    mainWindow.loadFile(path.join(ROOT, 'dist', 'index.html'))
  } else {
    const devUrl = 'http://localhost:5173'
    const loadDev = () => {
      mainWindow.loadURL(devUrl).catch(() => {
        setTimeout(loadDev, 300)
      })
    }
    loadDev()
  }

  mainWindow.on('close', (e) => {
    if (!appQuitting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  return mainWindow
}

function maybeShowMacA11yDialog() {
  if (process.platform !== 'darwin') return
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (store.get('macAccessibilityHintShown', false)) return
  store.set('macAccessibilityHintShown', true)
  dialog
    .showMessageBox(mainWindow, {
      type: 'info',
      title: 'Permiso necesario',
      message: 'Pet Clicker necesita permiso de Accesibilidad para contar',
      detail:
        'Ve a Ajustes del Sistema > Privacidad > Accesibilidad y activa Pet Clicker.',
      buttons: ['Abrir Ajustes', 'Ahora no'],
    })
    .then(({ response }) => {
      if (response === 0) {
        shell.openExternal(
          'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
        )
      }
    })
}

function registerIpcHandlers() {
  ipcMain.handle('store:get', (_e, key) => store.get(key))
  ipcMain.handle('store:set', (_e, key, val) => {
    store.set(key, val)
    if (key === 'activePet') syncPetOverlay()
    return true
  })

  ipcMain.handle('pet:getOverlayUrls', () => getPetOverlayUrls())
  ipcMain.handle('stats:get', () => buildStatsPayload())
  ipcMain.handle('focusMode:get', () => focusMode)

  ipcMain.handle('desktop:applyConfig', (_e, partial) => {
    if (!partial || typeof partial !== 'object') return null
    const allowed = ['corner', 'size', 'opacity']
    const next = {}
    for (const k of allowed) {
      if (Object.prototype.hasOwnProperty.call(partial, k)) {
        next[k] = partial[k]
      }
    }
    if (Object.keys(next).length === 0) return null
    mergeDesktopConfig(next)
    return store.get('desktopConfig')
  })

  ipcMain.handle('registry:get', () => {
    try {
      const p = getRegistryJsonPath()
      const raw = fs.readFileSync(p, 'utf8')
      const data = JSON.parse(raw)
      if (!Array.isArray(data)) throw new Error('registry inválido')
      return data
    } catch (e) {
      console.error('[registry:get]', e)
      return []
    }
  })

  ipcMain.handle('pet:download', async (_e, url, petId) => {
    try {
      if (typeof petId !== 'string' || !/^[a-z0-9_-]+$/i.test(petId)) {
        throw new Error('ID de mascota no válido')
      }
      if (typeof url !== 'string') {
        throw new Error('URL no válida')
      }

      let buf
      if (url.startsWith('bundled:')) {
        const id = url.slice('bundled:'.length)
        if (id !== petId) {
          throw new Error('ID no coincide con el paquete')
        }
        const zipPath = resolveBundledZipPath(petId)
        if (!zipPath) {
          throw new Error(`ZIP incluido no encontrado: ${petId}.zip (ejecuta npm run pets:zip)`)
        }
        buf = fs.readFileSync(zipPath)
      } else if (/^https?:\/\//i.test(url)) {
        const res = await fetch(url)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        buf = Buffer.from(await res.arrayBuffer())
      } else {
        throw new Error('URL no válida (usa https:// o bundled:id)')
      }

      const zip = new AdmZip(buf)
      const dest = path.join(app.getPath('userData'), 'pets', petId)
      fs.mkdirSync(dest, { recursive: true })
      zip.extractAllTo(dest, true)
      return { success: true }
    } catch (err) {
      return { success: false, error: String(err.message || err) }
    }
  })

  ipcMain.on('desktop:show', () => showPetWindow())
  ipcMain.on('desktop:hide', () => hidePetWindow())
  ipcMain.on('focusMode:changed', (_e, payload) => {
    focusMode = !!(payload && payload.focusMode)
    store.set('focusMode', focusMode)
    refreshTrayMenu()
    const cfg = store.get('desktopConfig')
    applyDesktopConfig({
      ...cfg,
      opacity: focusMode ? 0.3 : cfg.opacity,
    })
    const petWin = getPetWindow()
    if (petWin && !petWin.isDestroyed() && typeof petWin.setMovable === 'function') {
      petWin.setMovable(!focusMode)
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('focusMode:changed', { focusMode })
    }
  })
  ipcMain.on('pet:pet', () => {
    const prev = getCurrentMultiplier()
    pettingMultiplierUntil = Date.now() + 5000
    pendingPoints += 1
    const next = getCurrentMultiplier()
    if (next !== prev) emitMultiplierChanged()
  })
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    app.setAppUserModelId('com.tuusuario.desktop-pets')
  }

  registerIpcHandlers()

  startInputTracker((payload) => {
    const points = Number(payload?.points) || 0
    const source = payload?.source
    const keyName = payload?.keyName
    const isModifier = !!payload?.isModifier

    sendPetAction()

    if (source === 'keyboard' && focusMode && !isFocusAllowedKey(keyName)) {
      return
    }

    const multiplier = getCurrentMultiplier()
    const appliedPoints = Math.max(0, Math.round(points * multiplier))
    pendingPoints += appliedPoints
    if (source === 'mouse') {
      pendingClicks += 1
    }
    if (source === 'keyboard') {
      pendingKeys += 1
      if (keyName) {
        pendingKeyCounts[keyName] = (pendingKeyCounts[keyName] || 0) + 1
      }
      if (isModifier) {
        modifierBuffer.push({ key: keyName, ts: Date.now() })
      }
    }
  })

  pointsFlushTimer = setInterval(flushPendingPoints, 500)
  dayChangeTimer = setInterval(() => {
    rotatePendingDailyIfNeeded()
    persistPendingDaily()
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('stats:updated', buildStatsPayload())
    }
  }, 60 * 1000)

  modifierSweepTimer = setInterval(() => {
    const now = Date.now()
    modifierBuffer = modifierBuffer.filter((entry) => now - entry.ts <= 5000)
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('modifiers:recent', {
        recentModifiers: modifierBuffer.map((entry) => entry.key),
      })
    }
  }, 5000)

  multiplierPollTimer = setInterval(() => emitMultiplierChanged(), 300)

  const minSplashMs = 1400
  const splashStarted = Date.now()
  const splash = createSplashWindow()

  createMainWindow({ show: false })

  let finishedSplash = false
  let splashFailSafe

  function finishSplashSequence() {
    if (finishedSplash) return
    finishedSplash = true
    if (splashFailSafe) clearTimeout(splashFailSafe)
    const elapsed = Date.now() - splashStarted
    const wait = Math.max(0, minSplashMs - elapsed)
    setTimeout(() => {
      if (splash && !splash.isDestroyed()) splash.close()
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.show()
        mainWindow.focus()
        mainWindow.webContents.send('stats:updated', buildStatsPayload())
        mainWindow.webContents.send('focusMode:changed', { focusMode })
        emitMultiplierChanged(true)
      }
      createPetWindow()
      const cfg = store.get('desktopConfig')
      applyDesktopConfig({
        ...cfg,
        opacity: focusMode ? 0.3 : cfg.opacity,
      })
      const petWin = getPetWindow()
      if (petWin && !petWin.isDestroyed() && typeof petWin.setMovable === 'function') {
        petWin.setMovable(!focusMode)
      }
      setupTray()
      setTimeout(() => maybeShowMacA11yDialog(), 400)
    }, wait)
  }

  splashFailSafe = setTimeout(() => finishSplashSequence(), 15000)
  mainWindow.webContents.once('did-finish-load', finishSplashSequence)
  mainWindow.webContents.on(
    'did-fail-load',
    (_e, code, _desc, url, isMainFrame) => {
      if (isMainFrame && url?.startsWith('http://localhost:5173')) {
        return
      }
    },
  )

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow({ show: true })
      if (!tray) setupTray()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    //
  }
})

app.on('before-quit', () => {
  appQuitting = true
  if (pointsFlushTimer) {
    clearInterval(pointsFlushTimer)
    pointsFlushTimer = null
  }
  if (dayChangeTimer) {
    clearInterval(dayChangeTimer)
    dayChangeTimer = null
  }
  if (modifierSweepTimer) {
    clearInterval(modifierSweepTimer)
    modifierSweepTimer = null
  }
  if (multiplierPollTimer) {
    clearInterval(multiplierPollTimer)
    multiplierPollTimer = null
  }
  flushPendingPoints()
  persistPendingDaily()
  stopInputTracker()
})
