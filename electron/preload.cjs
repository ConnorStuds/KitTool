const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('clubKitDesktop', Object.freeze({
  isDesktop: true,
  chooseLibraryFolder: () => ipcRenderer.invoke('library:choose-folder'),
  getCurrentLibrary: () => ipcRenderer.invoke('library:get-current'),
  verifyLibrary: () => ipcRenderer.invoke('library:verify'),
  addImageAsset: (asset) => ipcRenderer.invoke('library:add-image', asset),
  deleteImageAsset: (request) => ipcRenderer.invoke('library:delete-image', request),
  deleteImageAssets: (requests) => ipcRenderer.invoke('library:delete-images', requests),
  writeCatalogue: (garments) => ipcRenderer.invoke('library:write-catalogue', garments),
}));
