import { fileToDataUrl } from '../images/canvas.js';
import { getUnrecognisedGarmentColourWords } from '../../utils/garmentColours.js';
import { clonePlacementSnapshot, defaultPlacement } from '../../utils/placement.js';
import { normalizeWarp } from '../../utils/warp.js';

export async function encodeBackupValue(value) {
  if (typeof Blob !== 'undefined' && value instanceof Blob) {
    return {
      __kitToolBlobBackup: true,
      dataUrl: await fileToDataUrl(value),
      name: typeof File !== 'undefined' && value instanceof File
        ? value.name
        : null,
      lastModified: typeof File !== 'undefined' && value instanceof File
        ? value.lastModified
        : null,
    };
  }

  if (Array.isArray(value)) {
    return Promise.all(value.map(encodeBackupValue));
  }

  if (value && typeof value === 'object') {
    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [
        key,
        await encodeBackupValue(item),
      ])
    );
    return Object.fromEntries(entries);
  }

  return value;
}

export async function decodeBackupValue(value) {
  if (Array.isArray(value)) {
    return Promise.all(value.map(decodeBackupValue));
  }

  if (value && typeof value === 'object') {
    if (value.__kitToolBlobBackup === true) {
      const dataUrl = String(value.dataUrl || '');
      const separator = dataUrl.indexOf(',');
      if (!dataUrl.startsWith('data:') || separator < 0) {
        throw new Error('A backed-up image is not valid');
      }

      const header = dataUrl.slice(0, separator);
      const base64 = dataUrl.slice(separator + 1);
      if (!header.includes(';base64')) {
        throw new Error('A backed-up image uses an unsupported encoding');
      }

      const mimeType = header.slice(5).split(';')[0] || 'application/octet-stream';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index += 1) {
        bytes[index] = binary.charCodeAt(index);
      }

      const blob = new Blob([bytes], { type: mimeType });
      if (value.name && typeof File !== 'undefined') {
        return new File([blob], value.name, {
          type: mimeType,
          lastModified: Number(value.lastModified) || Date.now(),
        });
      }
      return blob;
    }

    const entries = await Promise.all(
      Object.entries(value).map(async ([key, item]) => [
        key,
        await decodeBackupValue(item),
      ])
    );
    return Object.fromEntries(entries);
  }

  return value;
}

export function validateBackupPayload(parsed) {
  if (
    parsed?.format !== 'club-kit-studio-backup' ||
    parsed?.version !== 1 ||
    !parsed.stores ||
    !Array.isArray(parsed.stores.clubs) ||
    !Array.isArray(parsed.stores.garments) ||
    !Array.isArray(parsed.stores.layoutPresets) ||
    (parsed.stores.garmentColours !== undefined && !Array.isArray(parsed.stores.garmentColours))
  ) {
    throw new Error('This file is not a supported Club Kit Studio backup');
  }

  const hasValidIds = (records) =>
    records.every((record) =>
      record &&
      typeof record.id === 'string' &&
      record.id.trim().length > 0
    );

  if (
    !hasValidIds(parsed.stores.clubs) ||
    !hasValidIds(parsed.stores.garments) ||
    !hasValidIds(parsed.stores.layoutPresets) ||
    !hasValidIds(parsed.stores.garmentColours || [])
  ) {
    throw new Error('The backup contains an invalid project record');
  }

  return parsed.stores;
}

export function normalizeRestoredBackupStores(decoded) {
  const restoredClubs = decoded.clubs.map((club) => ({
    ...club,
    sponsors: Array.isArray(club.sponsors) ? club.sponsors : [],
    shopGarmentIds: Array.isArray(club.shopGarmentIds) ? club.shopGarmentIds : [],
    shopPlacements: club.shopPlacements && typeof club.shopPlacements === 'object'
      ? club.shopPlacements
      : {},
    shopVariantIds: club.shopVariantIds && typeof club.shopVariantIds === 'object'
      ? club.shopVariantIds
      : {},
  }));
  const restoredGarments = decoded.garments.map((garment) => {
    const base = defaultPlacement();
    const source = garment.placement || {};
    const mergedPlacement = {
      ...base,
      ...source,
      garment: { ...base.garment, ...(source.garment || {}) },
      badge: { ...base.badge, ...(source.badge || {}) },
      sponsors: Array.isArray(source.sponsors) ? source.sponsors : [],
    };
    mergedPlacement.badge.warp = normalizeWarp(mergedPlacement.badge.warp);

    return {
      ...garment,
      variants: Array.isArray(garment.variants) ? garment.variants : [],
      placement: mergedPlacement,
    };
  });
  const restoredPresets = decoded.layoutPresets;
  const restoredGarmentColours = Array.isArray(decoded.garmentColours)
    ? decoded.garmentColours
    : [];

  return {
    restoredClubs,
    restoredGarments,
    restoredPresets,
    restoredGarmentColours,
  };
}

export function getRestoredUnrecognisedColourQueue(restoredGarments, restoredGarmentColours) {
  return restoredGarments.flatMap((garment) =>
    (garment.variants || []).flatMap((variant) =>
      getUnrecognisedGarmentColourWords(variant.name, restoredGarmentColours).map(({ word, index }) => ({
        garmentId: garment.id,
        variantId: variant.id,
        variantName: variant.name,
        unknownWord: word,
        wordIndex: index,
        previewColor: variant.previewColor,
      }))
    )
  );
}

export function createRestoredPlacementHistory(restoredClubs, restoredGarments) {
  const firstGarment = restoredGarments[0];
  return {
    garmentId: `${restoredClubs[0]?.id || ''}:${firstGarment?.id || ''}`,
    past: [],
    future: [],
    snapshot: firstGarment
      ? clonePlacementSnapshot(
          restoredClubs[0]?.shopPlacements?.[firstGarment.id] || firstGarment.placement
        )
      : null,
    activeGroupKey: null,
    lastGroupKey: null,
    lastChangedAt: 0,
  };
}

export async function createWorkspaceBackupPayload(stores, createdAt = new Date().toISOString()) {
  return {
    format: 'club-kit-studio-backup',
    version: 1,
    createdAt,
    stores: await encodeBackupValue(stores),
  };
}
