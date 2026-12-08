const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('carlogato', {
  isApp: true,
  version: ()=> ipcRenderer.invoke('app-version'),
  onUpdater: (cb)=> ipcRenderer.on('updater', (_e, d)=> cb(d)),
});
