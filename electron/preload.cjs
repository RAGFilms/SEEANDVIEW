const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Called when main process sends a file path to open
  onFileOpen: (callback) => ipcRenderer.on('open-file', (_, filePath) => callback(filePath)),
  // Read a local file by path, returns { data: ArrayBuffer, fileName: string }
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
});
