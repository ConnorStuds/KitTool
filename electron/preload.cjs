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
  exportLibraryPackage: () => ipcRenderer.invoke('library:export-package'),
  chooseRestoreLibraryFolder: () => ipcRenderer.invoke('library:choose-restore-folder'),
  restoreLibraryPackage: (destinationPath) => ipcRenderer.invoke('library:restore-package', destinationPath),
  saveMasterBackup: (packageData) => ipcRenderer.invoke('master-backup:save', packageData),
  openMasterBackup: () => ipcRenderer.invoke('master-backup:open'),
}));
