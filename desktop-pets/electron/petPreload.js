const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('petAPI', {
  getOverlayUrls: () => ipcRenderer.invoke('pet:getOverlayUrls'),
  onPetAction: (cb) => {
    const listener = () => cb()
    ipcRenderer.on('pet:action', listener)
    return () => ipcRenderer.removeListener('pet:action', listener)
  },
  onDesktopConfig: (cb) => {
    const listener = (_e, cfg) => cb(cfg)
    ipcRenderer.on('desktop:config', listener)
    return () => ipcRenderer.removeListener('desktop:config', listener)
  },
  onPetReload: (cb) => {
    const listener = (_e, payload) => cb(payload)
    ipcRenderer.on('pet:reload', listener)
    return () => ipcRenderer.removeListener('pet:reload', listener)
  },
  sendPetting: () => ipcRenderer.send('pet:pet'),
})
