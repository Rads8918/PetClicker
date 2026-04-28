const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  storeGet: (key) => ipcRenderer.invoke('store:get', key),
  storeSet: (key, val) => ipcRenderer.invoke('store:set', key, val),
  registryGet: () => ipcRenderer.invoke('registry:get'),
  petDownload: (url, petId) => ipcRenderer.invoke('pet:download', url, petId),
  onPointsUpdated: (cb) => {
    const listener = (_evt, payload) => cb(payload)
    ipcRenderer.on('points:updated', listener)
    return () => ipcRenderer.removeListener('points:updated', listener)
  },
  onStatsUpdate: (cb) => {
    const listener = (_evt, payload) => cb(payload)
    ipcRenderer.on('stats:updated', listener)
    return () => ipcRenderer.removeListener('stats:updated', listener)
  },
  statsGet: () => ipcRenderer.invoke('stats:get'),
  onMultiplierChanged: (cb) => {
    const listener = (_evt, payload) => cb(payload)
    ipcRenderer.on('multiplier:changed', listener)
    return () => ipcRenderer.removeListener('multiplier:changed', listener)
  },
  onFocusModeChanged: (cb) => {
    const listener = (_evt, payload) => cb(payload)
    ipcRenderer.on('focusMode:changed', listener)
    return () => ipcRenderer.removeListener('focusMode:changed', listener)
  },
  focusModeGet: () => ipcRenderer.invoke('focusMode:get'),
  focusModeSet: (focusMode) => ipcRenderer.send('focusMode:changed', { focusMode }),
  onRecentModifiers: (cb) => {
    const listener = (_evt, payload) => cb(payload)
    ipcRenderer.on('modifiers:recent', listener)
    return () => ipcRenderer.removeListener('modifiers:recent', listener)
  },
  showDesktop: () => ipcRenderer.send('desktop:show'),
  hideDesktop: () => ipcRenderer.send('desktop:hide'),
  desktopApplyConfig: (partial) =>
    ipcRenderer.invoke('desktop:applyConfig', partial),
})
