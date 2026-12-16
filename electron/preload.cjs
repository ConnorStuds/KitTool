const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clubKitDesktop', Object.freeze({
  isDesktop: true,
  chooseLibraryFolder: () => ipcRenderer.invoke('library:choose-folder'),
}));
