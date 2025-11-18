const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  listDevices: () => ipcRenderer.invoke('list-devices'),
  sendCommand: (params) => ipcRenderer.invoke('send-command', params)
});
