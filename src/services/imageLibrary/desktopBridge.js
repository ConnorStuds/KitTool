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
