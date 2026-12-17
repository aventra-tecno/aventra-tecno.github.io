const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  invoke: (ch, data) => ipcRenderer.invoke(ch, data),
  on: (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d)),
});
