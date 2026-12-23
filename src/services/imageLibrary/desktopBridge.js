const desktopBridge = typeof window !== 'undefined'
  ? window.clubKitDesktop
  : null;

export function isDesktopApp() {
  return Boolean(desktopBridge?.isDesktop);
}

export function canDeleteImageAssets() {
  return isDesktopApp() && typeof desktopBridge.deleteImageAssets === 'function';
}

export function getCurrentLibrary() {
  return desktopBridge.getCurrentLibrary();
}

export function writeCatalogue(garments) {
  return desktopBridge.writeCatalogue(garments);
}

export function deleteImageAssets(requests) {
  return desktopBridge.deleteImageAssets(requests);
}

export function addImageAsset(asset) {
  return desktopBridge.addImageAsset(asset);
}

export function chooseLibraryFolder() {
  return desktopBridge.chooseLibraryFolder();
}

export function verifyLibrary() {
  return desktopBridge.verifyLibrary();
}

export async function addImageFile(file, category, libraryInfo) {
  if (!isDesktopApp() || !libraryInfo) return null;

  const bytes = new Uint8Array(await file.arrayBuffer());
  return addImageAsset({
    filename: file.name,
    mimeType: file.type || 'application/octet-stream',
    category,
    bytes,
  });
}

export function exportLibraryPackage() {
  return desktopBridge.exportLibraryPackage();
}

export function restoreLibraryPackage(packageData) {
  return desktopBridge.restoreLibraryPackage(packageData);
}

export function saveMasterBackup(packageData) {
  return desktopBridge.saveMasterBackup(packageData);
}

export function openMasterBackup() {
  return desktopBridge.openMasterBackup();
}

export function chooseRestoreLibraryFolder() {
  return desktopBridge.chooseRestoreLibraryFolder();
}
