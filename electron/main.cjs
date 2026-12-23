const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID, createHash } = require('node:crypto');

const LIBRARY_FORMAT = 'clubkitstudio-image-library';
const LIBRARY_VERSION = 1;
const LIBRARY_DIRECTORIES = [
  'Images/Garments',
  'Images/Badges',
  'Images/Sponsors',
  'Images/Backgrounds',
  'Images/Other',
  'Thumbnails',
];

function assertTrustedRenderer(event) {
  const url = event.senderFrame?.url || '';
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error('Library access is only available to the ClubKitStudio window.');
  }

  const isDevelopmentApp = parsed.protocol === 'http:'
    && parsed.hostname === '127.0.0.1'
    && parsed.port === '5173';
  const isPackagedApp = parsed.protocol === 'file:';
  if (event.senderFrame !== event.sender.mainFrame || (!isDevelopmentApp && !isPackagedApp)) {
    throw new Error('Untrusted window cannot access the image library.');
  }
}

async function readOrCreateLibraryManifest(rootPath) {
  const manifestPath = path.join(rootPath, 'manifest.json');
  let manifest;

  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    manifest = JSON.parse(raw);
    if (
      manifest?.format !== LIBRARY_FORMAT
      || manifest?.formatVersion !== LIBRARY_VERSION
      || typeof manifest.libraryId !== 'string'
      || !Array.isArray(manifest.assets)
    ) {
      throw new Error('This folder contains an unsupported or invalid ClubKitStudio library manifest.');
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const now = new Date().toISOString();
    manifest = {
      format: LIBRARY_FORMAT,
      formatVersion: LIBRARY_VERSION,
      libraryId: randomUUID(),
      createdAt: now,
      updatedAt: now,
      assets: [],
    };
    const temporaryPath = path.join(rootPath, `.manifest-${randomUUID()}.tmp`);
    await fs.writeFile(temporaryPath, JSON.stringify(manifest, null, 2), { flag: 'wx' });
    await fs.rename(temporaryPath, manifestPath);
  }

  return manifest;
}

async function readExistingLibraryManifest(rootPath) {
  const manifestPath = path.join(rootPath, 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  if (
    manifest?.format !== LIBRARY_FORMAT
    || manifest?.formatVersion !== LIBRARY_VERSION
    || typeof manifest.libraryId !== 'string'
    || !Array.isArray(manifest.assets)
  ) {
    throw new Error('This folder contains an unsupported or invalid ClubKitStudio library manifest.');
  }
  return manifest;
}
async function saveSelectedLibraryPath(rootPath) {
  const settingsPath = path.join(app.getPath('userData'), 'library-location.json');
  const temporaryPath = settingsPath + '.' + randomUUID() + '.tmp';
  await fs.mkdir(path.dirname(settingsPath), { recursive: true });
  await fs.writeFile(temporaryPath, JSON.stringify({ rootPath }, null, 2), { flag: 'wx' });
  await fs.rename(temporaryPath, settingsPath);
}

async function getSelectedLibraryPath() {
  const settingsPath = path.join(app.getPath('userData'), 'library-location.json');
  try {
    const settings = JSON.parse(await fs.readFile(settingsPath, 'utf8'));
    return typeof settings.rootPath === 'string' ? path.resolve(settings.rootPath) : null;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

let libraryWriteQueue = Promise.resolve();
let pendingMasterBackupPackage = null;

function queueLibraryWrite(operation) {
  const next = libraryWriteQueue.then(operation, operation);
  libraryWriteQueue = next.catch(() => {});
  return next;
}

function validateOriginalFilename(filename) {
  if (
    typeof filename !== 'string'
    || !filename.trim()
    || filename === '.'
    || filename === '..'
    || /[\\\\/\\0]/.test(filename)
  ) {
    throw new Error('The selected image has an invalid filename.');
  }
  return filename;
}

async function addImageAssetToLibrary(rootPath, asset) {
  return queueLibraryWrite(async () => {
    const manifest = await readExistingLibraryManifest(rootPath);
    const category = ['Garments', 'Badges', 'Sponsors', 'Backgrounds', 'Other'].includes(asset.category)
      ? asset.category
      : 'Other';
    const originalFilename = validateOriginalFilename(asset.filename);
    const bytes = Buffer.from(asset.bytes);
    if (!bytes.length) throw new Error('The selected image file is empty.');
    if (bytes.length > 250 * 1024 * 1024) throw new Error('Images larger than 250 MB cannot be added to the library.');
    const id = randomUUID();
    const relativePath = path.posix.join('Images', category, id, originalFilename);
    const assetDirectory = path.join(rootPath, 'Images', category, id);
    const destination = path.join(assetDirectory, originalFilename);
    const temporaryPath = path.join(assetDirectory, '.asset-' + id + '.tmp');
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    await fs.mkdir(assetDirectory, { recursive: true });
    let manifestTemporaryPath = null;
    try {
      await fs.writeFile(temporaryPath, bytes, { flag: 'wx' });
      await fs.rename(temporaryPath, destination);
      const now = new Date().toISOString();
      const entry = {
        id,
        originalFilename,
        relativePath,
        category,
        mimeType: typeof asset.mimeType === 'string' ? asset.mimeType : 'application/octet-stream',
        sizeBytes: bytes.length,
        sha256,
        thumbnailPath: null,
        addedAt: now,
      };
      const nextManifest = { ...manifest, updatedAt: now, assets: [...manifest.assets, entry] };
      const manifestPath = path.join(rootPath, 'manifest.json');
      manifestTemporaryPath = path.join(rootPath, '.manifest-' + randomUUID() + '.tmp');
      await fs.writeFile(manifestTemporaryPath, JSON.stringify(nextManifest, null, 2), { flag: 'wx' });
      await fs.rename(manifestTemporaryPath, manifestPath);
      return entry;
    } catch (error) {
      // Each new asset has a unique directory. If its manifest entry cannot be
      // committed, remove the unregistered file and temporary files as well.
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      if (manifestTemporaryPath) {
        await fs.rm(manifestTemporaryPath, { force: true }).catch(() => {});
      }
      await fs.rm(assetDirectory, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  });
}


async function writeGarmentCatalogue(rootPath, garments) {
  return queueLibraryWrite(async () => {
    if (!Array.isArray(garments)) throw new Error('Invalid garment catalogue data.');
    const manifest = await readExistingLibraryManifest(rootPath);
    const manifestAssetIds = new Set(
      manifest.assets
        .map((asset) => asset?.id)
        .filter((id) => typeof id === 'string' && id)
    );
    const cataloguePath = path.join(rootPath, 'catalogue.json');
    let previousCatalogue = null;
    try {
      previousCatalogue = JSON.parse(await fs.readFile(cataloguePath, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const unresolvedReferences = [];
    const safeGarments = garments.map((garment) => {
      const garmentId = typeof garment?.id === 'string' ? garment.id : '';
      if (!garmentId) throw new Error('A garment is missing its stable ID.');
      const variants = (Array.isArray(garment.variants) ? garment.variants : []).map((variant) => {
        const variantId = typeof variant?.id === 'string' ? variant.id : '';
        if (!variantId) throw new Error(`A variant in garment "${garmentId}" is missing its stable ID.`);
        const suppliedAssetId = typeof variant.libraryAssetId === 'string' && variant.libraryAssetId
          ? variant.libraryAssetId
          : null;
        const assetExists = suppliedAssetId && manifestAssetIds.has(suppliedAssetId);
        if (!assetExists) {
          unresolvedReferences.push({
            garmentId,
            variantId,
            reason: suppliedAssetId ? 'asset-not-in-manifest' : 'missing-library-asset-id',
            imageAssetId: suppliedAssetId,
            originalFilename: typeof variant.libraryOriginalFilename === 'string' ? variant.libraryOriginalFilename : null,
          });
        }
        return {
          id: variantId,
          name: typeof variant.name === 'string' ? variant.name : '',
          imageAssetId: assetExists ? suppliedAssetId : null,
          originalFilename: typeof variant.libraryOriginalFilename === 'string'
            ? variant.libraryOriginalFilename
            : null,
          ...(typeof variant.previewColor === 'string' ? { previewColor: variant.previewColor } : {}),
          ...(Array.isArray(variant.swatchColors)
            ? { swatchColors: variant.swatchColors.filter((color) => typeof color === 'string') }
            : {}),
          ...(typeof variant.createdAt === 'string' ? { createdAt: variant.createdAt } : {}),
        };
      });
      return {
        id: garmentId,
        name: typeof garment.name === 'string' ? garment.name : '',
        variants,
        ...(typeof garment.createdAt === 'string' ? { createdAt: garment.createdAt } : {}),
      };
    });

    const now = new Date().toISOString();
    const catalogue = {
      format: 'clubkitstudio-garment-catalogue',
      formatVersion: 1,
      catalogueId: previousCatalogue?.format === 'clubkitstudio-garment-catalogue'
        && previousCatalogue?.formatVersion === 1
        && typeof previousCatalogue.catalogueId === 'string'
        ? previousCatalogue.catalogueId
        : randomUUID(),
      createdAt: typeof previousCatalogue?.createdAt === 'string'
        ? previousCatalogue.createdAt
        : now,
      updatedAt: now,
      sourceLibraryId: manifest.libraryId,
      complete: unresolvedReferences.length === 0,
      garments: safeGarments,
      unresolvedReferences,
    };

    const temporaryPath = path.join(rootPath, `.catalogue-${randomUUID()}.tmp`);
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(catalogue, null, 2), { flag: 'wx' });
      await fs.rename(temporaryPath, cataloguePath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }

    return {
      catalogueId: catalogue.catalogueId,
      garmentCount: safeGarments.length,
      variantCount: safeGarments.reduce((count, garment) => count + garment.variants.length, 0),
      unresolvedCount: unresolvedReferences.length,
      unresolvedReferences,
      complete: catalogue.complete,
    };
  });
}


async function deleteImageAssetFromLibrary(rootPath, assetId, referencedAssetIds, referencedAssetPaths) {
  return queueLibraryWrite(async () => {
    if (typeof assetId !== 'string' || !assetId.trim()) {
      throw new Error('A valid image-library asset ID is required.');
    }
    if (
      !Array.isArray(referencedAssetIds)
      || referencedAssetIds.some((id) => typeof id !== 'string')
      || !Array.isArray(referencedAssetPaths)
      || referencedAssetPaths.some((assetPath) => typeof assetPath !== 'string')
    ) {
      throw new Error('The remaining project image references are invalid.');
    }

    const manifest = await readExistingLibraryManifest(rootPath);
    const assetIndex = manifest.assets.findIndex((asset) => asset?.id === assetId);
    if (assetIndex < 0) return { status: 'already-deleted', assetId, assetCount: manifest.assets.length };

    if (referencedAssetIds.includes(assetId)) {
      return { status: 'retained', assetId, reason: 'referenced', assetCount: manifest.assets.length };
    }

    const asset = manifest.assets[assetIndex];
    const relativePath = asset.relativePath;
    if (
      typeof relativePath !== 'string'
      || !relativePath
      || path.posix.isAbsolute(relativePath)
      || relativePath.includes('\\')
      || relativePath.split('/').some((part) => !part || part === '.' || part === '..')
    ) {
      throw new Error('The image-library asset has an unsafe relative path; the file was retained.');
    }

    if (referencedAssetPaths.includes(relativePath)) {
      return { status: 'retained', assetId, reason: 'referenced-path', assetCount: manifest.assets.length };
    }

    if (manifest.assets.some((item) =>
      item?.id !== assetId && item?.relativePath === relativePath
    )) {
      return { status: 'retained', assetId, reason: 'shared-library-entry', assetCount: manifest.assets.length };
    }

    const realRoot = await fs.realpath(rootPath);
    const absolutePath = path.resolve(realRoot, ...relativePath.split('/'));
    const relativeFromRoot = path.relative(realRoot, absolutePath);
    if (
      relativeFromRoot.startsWith('..' + path.sep)
      || relativeFromRoot === '..'
      || path.isAbsolute(relativeFromRoot)
    ) {
      throw new Error('The image-library asset resolves outside the selected library; the file was retained.');
    }

    let fileWasPresent = false;
    try {
      const linkStats = await fs.lstat(absolutePath);
      if (linkStats.isSymbolicLink() || !linkStats.isFile()) {
        throw new Error('The image-library asset is not a regular file; the file was retained.');
      }
      const realAssetPath = await fs.realpath(absolutePath);
      const realRelative = path.relative(realRoot, realAssetPath);
      if (
        realRelative.startsWith('..' + path.sep)
        || realRelative === '..'
        || path.isAbsolute(realRelative)
      ) {
        throw new Error('The image-library asset resolves outside the selected library; the file was retained.');
      }
      await fs.rm(absolutePath);
      fileWasPresent = true;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    const nextManifest = {
      ...manifest,
      updatedAt: new Date().toISOString(),
      assets: manifest.assets.filter((item) => item?.id !== assetId),
    };
    const manifestPath = path.join(rootPath, 'manifest.json');
    const temporaryPath = path.join(rootPath, '.manifest-' + randomUUID() + '.tmp');
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(nextManifest, null, 2), { flag: 'wx' });
      await fs.rename(temporaryPath, manifestPath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true }).catch(() => {});
      throw error;
    }

    return {
      status: fileWasPresent ? 'deleted' : 'already-missing',
      assetId,
      relativePath,
      assetCount: nextManifest.assets.length,
    };
  });
}



async function deleteImageAssetsFromLibrary(rootPath, requests) {
  return queueLibraryWrite(async () => {
    if (!Array.isArray(requests) || requests.some((request) => !request || typeof request !== 'object')) {
      throw new Error('A valid list of image-library deletion requests is required.');
    }
    const manifest = await readExistingLibraryManifest(rootPath);
    const results = [];
    const removedAssetIds = new Set();

    for (const request of requests) {
      const { assetId, referencedAssetIds, referencedAssetPaths } = request;
      try {
        if (typeof assetId !== 'string' || !assetId.trim()) throw new Error('A valid image-library asset ID is required.');
        if (!Array.isArray(referencedAssetIds) || referencedAssetIds.some((id) => typeof id !== 'string')
          || !Array.isArray(referencedAssetPaths) || referencedAssetPaths.some((value) => typeof value !== 'string')) {
          throw new Error('The remaining project image references are invalid.');
        }
        const assetIndex = manifest.assets.findIndex((asset) => asset?.id === assetId);
        if (assetIndex < 0) { results.push({ assetId, status: 'already-deleted' }); continue; }
        if (referencedAssetIds.includes(assetId)) { results.push({ assetId, status: 'retained', reason: 'referenced' }); continue; }

        const relativePath = manifest.assets[assetIndex].relativePath;
        if (typeof relativePath !== 'string' || !relativePath || path.posix.isAbsolute(relativePath)
          || relativePath.includes('\\') || relativePath.split('/').some((part) => !part || part === '.' || part === '..')) {
          throw new Error('The image-library asset has an unsafe relative path; the file was retained.');
        }
        if (referencedAssetPaths.includes(relativePath)) { results.push({ assetId, status: 'retained', reason: 'referenced-path' }); continue; }
        if (manifest.assets.some((item) => item?.id !== assetId && item?.relativePath === relativePath)) {
          results.push({ assetId, status: 'retained', reason: 'shared-library-entry' }); continue;
        }

        const realRoot = await fs.realpath(rootPath);
        const absolutePath = path.resolve(realRoot, ...relativePath.split('/'));
        const relativeFromRoot = path.relative(realRoot, absolutePath);
        if (relativeFromRoot.startsWith('..' + path.sep) || relativeFromRoot === '..' || path.isAbsolute(relativeFromRoot)) {
          throw new Error('The image-library asset resolves outside the selected library; the file was retained.');
        }
        let fileWasPresent = false;
        try {
          const linkStats = await fs.lstat(absolutePath);
          if (linkStats.isSymbolicLink() || !linkStats.isFile()) throw new Error('The image-library asset is not a regular file; the file was retained.');
          const realAssetPath = await fs.realpath(absolutePath);
          const realRelative = path.relative(realRoot, realAssetPath);
          if (realRelative.startsWith('..' + path.sep) || realRelative === '..' || path.isAbsolute(realRelative)) {
            throw new Error('The image-library asset resolves outside the selected library; the file was retained.');
          }
          await fs.rm(absolutePath);
          fileWasPresent = true;
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
        removedAssetIds.add(assetId);
        results.push({ assetId, status: fileWasPresent ? 'deleted' : 'already-missing', relativePath });
      } catch (error) {
        results.push({ assetId: typeof assetId === 'string' ? assetId : null, status: 'failed', error: error.message || 'Unknown image-library deletion error' });
      }
    }

    let nextManifest = manifest;
    if (removedAssetIds.size) {
      nextManifest = { ...manifest, updatedAt: new Date().toISOString(),
        assets: manifest.assets.filter((asset) => !removedAssetIds.has(asset?.id)) };
      const manifestPath = path.join(rootPath, 'manifest.json');
      const temporaryPath = path.join(rootPath, '.manifest-' + randomUUID() + '.tmp');
      try {
        await fs.writeFile(temporaryPath, JSON.stringify(nextManifest, null, 2), { flag: 'wx' });
        await fs.rename(temporaryPath, manifestPath);
      } catch (error) {
        await fs.rm(temporaryPath, { force: true }).catch(() => {});
        throw error;
      }
    }
    return { results, assetCount: nextManifest.assets.length };
  });
}


async function verifyLibraryIntegrity(rootPath) {
  return queueLibraryWrite(async () => {
    const manifest = await readExistingLibraryManifest(rootPath);
    const realRoot = await fs.realpath(rootPath);
    const results = [];
    const hashes = new Map();

    for (const asset of manifest.assets) {
      const relativePath = asset?.relativePath;
      if (
        typeof relativePath !== 'string'
        || !relativePath
        || path.posix.isAbsolute(relativePath)
        || relativePath.includes('\\')
      ) {
        results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'invalid-path' });
        continue;
      }

      const absolutePath = path.resolve(realRoot, ...relativePath.split('/'));
      const relativeFromRoot = path.relative(realRoot, absolutePath);
      if (
        relativeFromRoot.startsWith('..' + path.sep)
        || relativeFromRoot === '..'
        || path.isAbsolute(relativeFromRoot)
      ) {
        results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'invalid-path' });
        continue;
      }

      try {
        const realAssetPath = await fs.realpath(absolutePath);
        const realRelative = path.relative(realRoot, realAssetPath);
        if (
          realRelative.startsWith('..' + path.sep)
          || realRelative === '..'
          || path.isAbsolute(realRelative)
        ) {
          results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'invalid-path' });
          continue;
        }

        const stats = await fs.stat(realAssetPath);
        if (!stats.isFile()) {
          results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'not-a-file' });
          continue;
        }
        if (stats.size !== asset.sizeBytes) {
          results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'size-mismatch', expectedBytes: asset.sizeBytes, actualBytes: stats.size });
          continue;
        }

        const digest = createHash('sha256');
        const fileBytes = await fs.readFile(realAssetPath);
        const actualHash = digest.update(fileBytes).digest('hex');
        if (actualHash !== asset.sha256) {
          results.push({ id: asset?.id || null, filename: asset?.originalFilename || null, status: 'hash-mismatch' });
          continue;
        }

        const previous = hashes.get(actualHash);
        if (previous) {
          results.push({ id: asset.id, filename: asset.originalFilename, status: 'valid-duplicate-content', duplicateOf: previous });
        } else {
          hashes.set(actualHash, asset.id);
          results.push({ id: asset.id, filename: asset.originalFilename, status: 'valid' });
        }
      } catch (error) {
        results.push({
          id: asset?.id || null,
          filename: asset?.originalFilename || null,
          status: error.code === 'ENOENT' ? 'missing' : 'unreadable',
        });
      }
    }

    const counts = results.reduce((summary, item) => {
      summary[item.status] = (summary[item.status] || 0) + 1;
      return summary;
    }, {});
    return {
      libraryId: manifest.libraryId,
      assetCount: manifest.assets.length,
      checkedAt: new Date().toISOString(),
      counts,
      results,
    };
  });
}


const MASTER_ZIP_CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  return crc >>> 0;
});

function zipCrc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = MASTER_ZIP_CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createStoredZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = Buffer.from(entry.bytes);
    if (!name.length || name.length > 0xffff || data.length > 0xffffffff || offset > 0xffffffff) {
      throw new Error('A master backup entry is too large for the archive format.');
    }
    const crc = zipCrc32(data);
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    name.copy(local, 30);
    localParts.push(local, data);

    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    centralParts.push(central);
    offset += local.length + data.length;
  }

  const centralDirectory = Buffer.concat(centralParts);
  if (offset > 0xffffffff || centralDirectory.length > 0xffffffff || entries.length > 0xffff) {
    throw new Error('The master backup is too large for the supported archive format.');
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  return Buffer.concat([...localParts, centralDirectory, end]);
}

function readStoredZip(buffer) {
  const bytes = Buffer.from(buffer);
  const minimum = Math.max(0, bytes.length - 0xffff - 22);
  let endOffset = -1;
  for (let offset = bytes.length - 22; offset >= minimum; offset -= 1) {
    if (bytes.readUInt32LE(offset) === 0x06054b50) { endOffset = offset; break; }
  }
  if (endOffset < 0) throw new Error('This is not a valid ClubKit master backup archive.');
  const entryCount = bytes.readUInt16LE(endOffset + 10);
  const directorySize = bytes.readUInt32LE(endOffset + 12);
  const directoryOffset = bytes.readUInt32LE(endOffset + 16);
  if (directoryOffset + directorySize > endOffset) throw new Error('The master backup archive directory is damaged.');

  const files = new Map();
  let cursor = directoryOffset;
  for (let index = 0; index < entryCount; index += 1) {
    if (bytes.readUInt32LE(cursor) !== 0x02014b50) throw new Error('The master backup archive directory is invalid.');
    const method = bytes.readUInt16LE(cursor + 10);
    const crc = bytes.readUInt32LE(cursor + 16);
    const compressedSize = bytes.readUInt32LE(cursor + 20);
    const size = bytes.readUInt32LE(cursor + 24);
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const extraLength = bytes.readUInt16LE(cursor + 30);
    const commentLength = bytes.readUInt16LE(cursor + 32);
    const localOffset = bytes.readUInt32LE(cursor + 42);
    const name = bytes.subarray(cursor + 46, cursor + 46 + nameLength).toString('utf8');
    cursor += 46 + nameLength + extraLength + commentLength;
    if (!name || name.startsWith('/') || name.includes('\\') || name.split('/').some((part) => part === '..' || part === '.')) {
      throw new Error('The master backup contains an unsafe file path.');
    }
    if (method !== 0 || compressedSize !== size) throw new Error('This master backup uses an unsupported compression method.');
    if (bytes.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('The master backup contains a damaged file entry.');
    const localNameLength = bytes.readUInt16LE(localOffset + 26);
    const localExtraLength = bytes.readUInt16LE(localOffset + 28);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const data = bytes.subarray(dataOffset, dataOffset + size);
    if (data.length !== size || zipCrc32(data) !== crc) throw new Error(`The master backup file "${name}" failed its integrity check.`);
    if (files.has(name)) throw new Error('The master backup contains duplicate file paths.');
    files.set(name, Buffer.from(data));
  }
  return files;
}

function validateLibraryPackage(manifest, assets) {
  if (manifest?.format !== LIBRARY_FORMAT || manifest?.formatVersion !== LIBRARY_VERSION
    || typeof manifest.libraryId !== 'string' || !Array.isArray(manifest.assets) || !Array.isArray(assets)) {
    throw new Error('The master backup does not contain a supported image library.');
  }
  const supplied = new Map(assets.map((asset) => [asset.relativePath, Buffer.from(asset.bytes || [])]));
  if (supplied.size !== assets.length || supplied.size !== manifest.assets.length) {
    throw new Error('The master backup image list does not match its library manifest.');
  }
  for (const asset of manifest.assets) {
    const relativePath = asset?.relativePath;
    if (typeof relativePath !== 'string' || !relativePath.startsWith('Images/')
      || path.posix.isAbsolute(relativePath) || relativePath.includes('\\')
      || relativePath.split('/').some((part) => !part || part === '.' || part === '..')) {
      throw new Error('The master backup contains an unsafe image path.');
    }
    const data = supplied.get(relativePath);
    if (!data || data.length !== asset.sizeBytes
      || createHash('sha256').update(data).digest('hex') !== asset.sha256) {
      throw new Error(`The backed-up image "${asset.originalFilename || relativePath}" failed its integrity check.`);
    }
  }
  return supplied;
}



ipcMain.handle('library:export-package', async (event) => {
  assertTrustedRenderer(event);
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before creating a master backup.');
  const report = await verifyLibraryIntegrity(rootPath);
  const invalid = report.results.filter((item) => !['valid', 'valid-duplicate-content'].includes(item.status));
  if (invalid.length) throw new Error(`The image library has ${invalid.length} issue(s). Run Verify image library and fix them before creating a master backup.`);
  const manifest = await readExistingLibraryManifest(rootPath);
  const realRoot = await fs.realpath(rootPath);
  const assets = [];
  for (const asset of manifest.assets) {
    const absolutePath = path.resolve(realRoot, ...asset.relativePath.split('/'));
    const realPath = await fs.realpath(absolutePath);
    const relative = path.relative(realRoot, realPath);
    if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
      throw new Error('An image-library asset resolves outside the selected library.');
    }
    assets.push({ relativePath: asset.relativePath, bytes: new Uint8Array(await fs.readFile(realPath)) });
  }
  return { manifest, assets };
});

ipcMain.handle('master-backup:save', async (event, packageData) => {
  assertTrustedRenderer(event);
  if (!packageData || typeof packageData.projectJson !== 'string') throw new Error('Invalid master backup data.');
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before creating a master backup.');
  const report = await verifyLibraryIntegrity(rootPath);
  const invalid = report.results.filter((item) => !['valid', 'valid-duplicate-content'].includes(item.status));
  if (invalid.length) throw new Error(`The image library has ${invalid.length} issue(s). Run Verify image library and fix them before creating a master backup.`);
  const manifest = await readExistingLibraryManifest(rootPath);
  const realRoot = await fs.realpath(rootPath);
  const assetFiles = [];
  for (const asset of manifest.assets) {
    const absolutePath = path.resolve(realRoot, ...asset.relativePath.split('/'));
    const realPath = await fs.realpath(absolutePath);
    const relative = path.relative(realRoot, realPath);
    if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
      throw new Error('An image-library asset resolves outside the selected library.');
    }
    assetFiles.push({ relativePath: asset.relativePath, bytes: await fs.readFile(realPath) });
  }
  const supplied = validateLibraryPackage(manifest, assetFiles);
  const entries = [
    { name: 'backup.json', bytes: Buffer.from(packageData.projectJson, 'utf8') },
    { name: 'library/manifest.json', bytes: Buffer.from(JSON.stringify(manifest), 'utf8') },
    ...[...supplied.entries()].map(([relativePath, bytes]) => ({ name: `library/${relativePath}`, bytes })),
  ];
  const archive = createStoredZip(entries);
  const result = await dialog.showSaveDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Save ClubKit Studio master backup',
    defaultPath: `club-kit-studio-master-backup-${new Date().toISOString().slice(0, 10)}.clubkitbackup`,
    filters: [{ name: 'ClubKit Studio Master Backup', extensions: ['clubkitbackup'] }],
  });
  if (result.canceled || !result.filePath) return { cancelled: true };
  const temporaryPath = result.filePath + '.' + randomUUID() + '.tmp';
  try {
    await fs.writeFile(temporaryPath, archive, { flag: 'wx' });
    await fs.rename(temporaryPath, result.filePath);
  } catch (error) {
    await fs.rm(temporaryPath, { force: true }).catch(() => {});
    throw error;
  }
  return { cancelled: false, filePath: result.filePath, assetCount: supplied.size, sizeBytes: archive.length };
});

ipcMain.handle('master-backup:open', async (event) => {
  assertTrustedRenderer(event);
  const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Choose a ClubKit Studio master backup',
    buttonLabel: 'Open master backup',
    properties: ['openFile'],
    filters: [{ name: 'ClubKit Studio Master Backup', extensions: ['clubkitbackup'] }],
  });
  if (result.canceled || !result.filePaths[0]) return { cancelled: true };
  pendingMasterBackupPackage = null;
  const archive = readStoredZip(await fs.readFile(result.filePaths[0]));
  const project = archive.get('backup.json');
  const manifestBytes = archive.get('library/manifest.json');
  if (!project || !manifestBytes) throw new Error('This file is missing required master backup data.');
  let manifest;
  try { manifest = JSON.parse(manifestBytes.toString('utf8')); } catch { throw new Error('The master backup image manifest is invalid.'); }
  const assets = [];
  for (const [name, bytes] of archive.entries()) {
    if (!name.startsWith('library/Images/')) continue;
    assets.push({ relativePath: name.slice('library/'.length), bytes: new Uint8Array(bytes) });
  }
  validateLibraryPackage(manifest, assets);
  pendingMasterBackupPackage = { manifest, assets };
  return { cancelled: false, projectJson: project.toString('utf8'), assetCount: assets.length };
});

async function assertRestoreDirectoryHasNoFiles(directoryPath) {
  let entries;
  try {
    entries = await fs.readdir(directoryPath, { withFileTypes: true });
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink() || !entry.isDirectory()) {
      throw new Error('The selected image library folder must be empty. Choose a new folder to protect existing files.');
    }
    await assertRestoreDirectoryHasNoFiles(path.join(directoryPath, entry.name));
  }
}

ipcMain.handle('library:choose-restore-folder', async (event) => {
  assertTrustedRenderer(event);
  const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Choose a new, empty folder for the restored image library',
    buttonLabel: 'Use this restore folder',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths[0]) return { cancelled: true };
  const rootPath = path.resolve(result.filePaths[0]);
  await fs.mkdir(rootPath, { recursive: true });
  return { cancelled: false, rootPath };
});

ipcMain.handle('library:restore-package', async (event, destinationPath) => {
  assertTrustedRenderer(event);
  if (typeof destinationPath !== 'string' || !destinationPath.trim()) {
    throw new Error('Choose a destination folder for the restored image library.');
  }
  const rootPath = path.resolve(destinationPath);
  return queueLibraryWrite(async () => {
    const current = await readOrCreateLibraryManifest(rootPath);
    if (current.assets.length) throw new Error('The selected image library already contains assets. Choose a new, empty folder to protect existing images.');
    const packageData = pendingMasterBackupPackage;
    if (!packageData) throw new Error('Open a master backup before restoring its image library.');
    const supplied = validateLibraryPackage(packageData.manifest, packageData.assets);
    const rootStats = await fs.readdir(rootPath);
    const allowed = new Set(['manifest.json', 'Images', 'Thumbnails']);
    if (rootStats.some((name) => !allowed.has(name))) throw new Error('The selected image library folder is not empty. Choose a new, empty folder.');
    for (const directoryName of ['Images', 'Thumbnails']) {
      try {
        const stats = await fs.lstat(path.join(rootPath, directoryName));
        if (stats.isSymbolicLink() || !stats.isDirectory()) throw new Error('The selected image library folder contains an unsafe directory entry.');
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await assertRestoreDirectoryHasNoFiles(path.join(rootPath, directoryName));
    }

    const createdFiles = [];
    let temporaryManifest = null;
    try {
      for (const relativeDirectory of LIBRARY_DIRECTORIES) await fs.mkdir(path.join(rootPath, relativeDirectory), { recursive: true });
      for (const [relativePath, bytes] of supplied) {
        const destination = path.resolve(rootPath, ...relativePath.split('/'));
        const relative = path.relative(rootPath, destination);
        if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
          throw new Error('An image path is outside the selected library.');
        }
        await fs.mkdir(path.dirname(destination), { recursive: true });
        await fs.writeFile(destination, bytes, { flag: 'wx' });
        createdFiles.push(destination);
      }
      temporaryManifest = path.join(rootPath, `.manifest-${randomUUID()}.tmp`);
      await fs.writeFile(temporaryManifest, JSON.stringify(packageData.manifest, null, 2), { flag: 'wx' });
      await fs.rename(temporaryManifest, path.join(rootPath, 'manifest.json'));
      await saveSelectedLibraryPath(rootPath);
    } catch (error) {
      for (const filePath of createdFiles.reverse()) await fs.rm(filePath, { force: true }).catch(() => {});
      if (temporaryManifest) await fs.rm(temporaryManifest, { force: true }).catch(() => {});
      const rollbackManifest = path.join(rootPath, `.manifest-rollback-${randomUUID()}.tmp`);
      await fs.writeFile(rollbackManifest, JSON.stringify(current, null, 2), { flag: 'wx' }).catch(() => {});
      await fs.rename(rollbackManifest, path.join(rootPath, 'manifest.json')).catch(async () => {
        await fs.rm(rollbackManifest, { force: true }).catch(() => {});
      });
      throw error;
    }

    pendingMasterBackupPackage = null;
    return { rootPath, libraryId: packageData.manifest.libraryId, assetCount: packageData.manifest.assets.length, formatVersion: packageData.manifest.formatVersion };
  });
});

ipcMain.handle('library:verify', async (event) => {
  assertTrustedRenderer(event);
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before checking it.');
  return verifyLibraryIntegrity(rootPath);
});

ipcMain.handle('library:write-catalogue', async (event, garments) => {
  assertTrustedRenderer(event);
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before indexing the catalogue.');
  return writeGarmentCatalogue(rootPath, garments);
});

ipcMain.handle('library:add-image', async (event, asset) => {
  assertTrustedRenderer(event);
  if (!asset || typeof asset !== 'object' || !(asset.bytes instanceof Uint8Array)) {
    throw new Error('Invalid image data supplied to the image library.');
  }
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before adding images.');
  await readExistingLibraryManifest(rootPath);
  return addImageAssetToLibrary(rootPath, asset);
});
ipcMain.handle('library:delete-image', async (event, request) => {
  assertTrustedRenderer(event);
  if (!request || typeof request !== 'object') {
    throw new Error('Invalid image-library deletion request.');
  }
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before deleting images.');
  return deleteImageAssetFromLibrary(rootPath, request.assetId, request.referencedAssetIds, request.referencedAssetPaths);
});
ipcMain.handle('library:delete-images', async (event, requests) => {
  assertTrustedRenderer(event);
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) throw new Error('Choose an image library folder before deleting images.');
  return deleteImageAssetsFromLibrary(rootPath, requests);
});
ipcMain.handle('library:get-current', async (event) => {
  assertTrustedRenderer(event);
  const rootPath = await getSelectedLibraryPath();
  if (!rootPath) return null;
  try {
    const stats = await fs.stat(rootPath);
    if (!stats.isDirectory()) return null;
    const manifest = await readExistingLibraryManifest(rootPath);
    return { rootPath, libraryId: manifest.libraryId, assetCount: manifest.assets.length, formatVersion: manifest.formatVersion };
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EACCES') return null;
    throw error;
  }
});
ipcMain.handle('library:choose-folder', async (event) => {
  assertTrustedRenderer(event);
  const result = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
    title: 'Choose ClubKitStudio image library folder',
    buttonLabel: 'Use this library folder',
    properties: ['openDirectory', 'createDirectory'],
  });

  if (result.canceled || !result.filePaths[0]) {
    return { cancelled: true };
  }

  const rootPath = path.resolve(result.filePaths[0]);
  await fs.mkdir(rootPath, { recursive: true });
  for (const relativeDirectory of LIBRARY_DIRECTORIES) {
    await fs.mkdir(path.join(rootPath, relativeDirectory), { recursive: true });
  }

  const manifest = await readOrCreateLibraryManifest(rootPath);
  await saveSelectedLibraryPath(rootPath);
  return {
    cancelled: false,
    rootPath,
    libraryId: manifest.libraryId,
    assetCount: manifest.assets.length,
    formatVersion: manifest.formatVersion,
  };
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 950,
    minWidth: 1000,
    minHeight: 700,
    title: 'Club Kit Studio',
    backgroundColor: '#17191f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.loadURL('http://127.0.0.1:5173');
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
