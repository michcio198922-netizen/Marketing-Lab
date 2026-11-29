const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', Object.freeze({
  loadData: () => ipcRenderer.invoke('data:load'),
  saveData: (data) => ipcRenderer.invoke('data:save', data),
  pickVideo: () => ipcRenderer.invoke('files:video'),
  copyText: (text) => ipcRenderer.invoke('clipboard:write', text),
  openLink: (url) => ipcRenderer.invoke('links:open', url),
  exportBackup: (data) => ipcRenderer.invoke('files:backup', data),
  importBackup: () => ipcRenderer.invoke('files:import'),
  exportCsv: (csv) => ipcRenderer.invoke('files:csv', csv)
}));
