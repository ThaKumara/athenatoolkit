const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('athena', {
  detect: () => ipcRenderer.invoke('zb:detect'),
  install: () => ipcRenderer.invoke('zb:install'),
  pick: () => ipcRenderer.invoke('zb:pick'),
  blDetect: () => ipcRenderer.invoke('bl:detect'),
  blInstall: () => ipcRenderer.invoke('bl:install'),
  blPick: () => ipcRenderer.invoke('bl:pick'),
  manual: () => ipcRenderer.invoke('zb:manual'),
  onFiles: cb => ipcRenderer.on('zb:files', (_, f) => cb(f)),
  onUpdate: cb => ipcRenderer.on('up:ready', (_, v) => cb(v)),
  installUpdate: () => ipcRenderer.send('up:install'),
  ready: () => ipcRenderer.send('zb:ready')
});
