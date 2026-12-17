
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600-italic.css';
import '@fontsource-variable/bitcount-grid-double/wght.css';
import backgroundElementBot from './assets/Background-Element-Bot.png';
import backgroundElementMid from './assets/Background-Element-Mid.png';
import backgroundElementTop from './assets/Background-Element-Top.png';
import './index.css';
import './App.css';

const DB_NAME = 'ClubKitStudio';
const DB_VERSION = 3;
const CANVAS_SIZE = 1200;

let pendingDatabaseWrites = 0;

async function trackDatabaseWrite(operation) {
  pendingDatabaseWrites += 1;
  try {
    return await operation();
  } finally {
    pendingDatabaseWrites = Math.max(0, pendingDatabaseWrites - 1);
  }
}

const imageCache = new Map();
const blobImageCache = new WeakMap();
const tintedTemplateCache = new WeakMap();

const GARMENT_COLOUR_HEX = {
  red: '#e32636', scarlet: '#ff2400', crimson: '#dc143c', maroon: '#800000',
  orange: '#ff8c00', amber: '#ffbf00', yellow: '#ffd900', gold: '#d4af37',
  green: '#228b22', lime: '#84cc16', olive: '#808000', teal: '#008080',
  turquoise: '#40e0d0', cyan: '#00bcd4', blue: '#1769d2', navy: '#001f5b',
  royal: '#4169e1', sky: '#87ceeb', purple: '#800080', violet: '#8f00ff',
  pink: '#ff69b4', magenta: '#ff00ff', fuchsia: '#ff00ff',
  brown: '#8b4513', tan: '#d2b48c', beige: '#f5f5dc', cream: '#fffdd0',
  white: '#f5f5f5', ivory: '#fffff0', black: '#17191d', grey: '#92979f',
  gray: '#92979f', silver: '#c0c0c0', charcoal: '#41464e',
};

const NEON_GARMENT_COLOUR_HEX = {
  red: '#ff1744', orange: '#ff6d00', yellow: '#efff00', green: '#39ff14',
  lime: '#b7ff00', blue: '#00b7ff', pink: '#ff00a8', purple: '#d500f9',
  cyan: '#00ffff', magenta: '#ff00ff',
};

function getGarmentColourSwatch(name) {
  const words = String(name || '').toLowerCase().match(/[a-z]+/g) || [];
  const neon = words[0] === 'neon';
  const colourWords = words.filter((word) => word !== 'neon');
  const firstWord = colourWords[0];
  const secondWord = colourWords[1];
  const first = (neon && NEON_GARMENT_COLOUR_HEX[firstWord])
    || GARMENT_COLOUR_HEX[firstWord]
    || '#647080';
  const second = (secondWord && GARMENT_COLOUR_HEX[secondWord]) || first;
  return { first, second };
}

const makeId = () =>
  `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const defaultPlacement = () => ({
  garment: { x: 600, y: 600, scale: 1.29, rotation: 0 },
  badge: { x: 145, y: 145, size: 150, rotation: 0, skewX: 0, skewY: 0 },
  sponsors: [],
});

function clonePlacementSnapshot(placement) {
  return JSON.parse(JSON.stringify(placement || defaultPlacement()));
}

function createDefaultKitColour(name = 'Home') {
  return {
    id: makeId(),
    name,
    primary: '#263b30',
    secondary: '#ffffff',
  };
}

function ensureSponsorPlacements(placement, sponsors = []) {
  const base = clonePlacementSnapshot(placement);
  const sponsorIds = new Set(sponsors.map((sponsor) => sponsor.id));
  const positions = (base.sponsors || []).filter((position) =>
    sponsorIds.has(position.id)
  );

  sponsors.forEach((sponsor, index) => {
    if (!positions.some((position) => position.id === sponsor.id)) {
      positions.push({
        id: sponsor.id,
        x: 600,
        y: 570 + index * 100,
        size: 190,
        rotation: 0,
        skewX: 0,
        skewY: 0,
      });
    }
  });

  return { ...base, sponsors: positions };
}

function readSkewValue(position, axis, fallback = 0) {
  const value = Number(position?.[axis]);
  if (Number.isFinite(value)) return value;

  const fallbackValue = Number(fallback);
  return Number.isFinite(fallbackValue) ? fallbackValue : 0;
}

const MAX_HISTORY_STEPS = 80;

// Four manual corners: top-left, top-right, bottom-left, bottom-right.
function createAutoWarp() {
  return {
    enabled: true,
    columns: 2,
    rows: 2,
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
  };
}

function getValidWarp(warp) {
  if (
    !warp ||
    !Array.isArray(warp.points) ||
    warp.columns !== 2 ||
    warp.rows !== 2 ||
    warp.points.length !== 4
  ) {
    return null;
  }

  return warp;
}

// Converts previously saved 5x5 (or other rectangular) meshes into
// the new four-corner format without losing their outer corner positions.
function normalizeWarp(warp) {
  if (!warp || !Array.isArray(warp.points)) return warp || null;

  if (
    warp.columns === 2 &&
    warp.rows === 2 &&
    warp.points.length === 4
  ) {
    return {
      ...warp,
      enabled: warp.enabled !== false,
      columns: 2,
      rows: 2,
    };
  }

  const columns = Number(warp.columns);
  const rows = Number(warp.rows);

  if (
    Number.isInteger(columns) &&
    Number.isInteger(rows) &&
    columns >= 2 &&
    rows >= 2 &&
    warp.points.length === columns * rows
  ) {
    return {
      enabled: warp.enabled !== false,
      columns: 2,
      rows: 2,
      points: [
        warp.points[0],
        warp.points[columns - 1],
        warp.points[(rows - 1) * columns],
        warp.points[rows * columns - 1],
      ],
    };
  }

  return createAutoWarp();
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains('clubs')) {
        db.createObjectStore('clubs', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('garments')) {
        db.createObjectStore('garments', { keyPath: 'id' });
      }

      if (!db.objectStoreNames.contains('layoutPresets')) {
        db.createObjectStore('layoutPresets', { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getAllRecords(storeName) {
  const db = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const request = transaction.objectStore(storeName).getAll();

    request.onsuccess = () => {
      resolve(request.result || []);
      db.close();
    };

    request.onerror = () => {
      reject(request.error);
      db.close();
    };
  });
}

async function saveRecord(storeName, record) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');

      transaction.objectStore(storeName).put(record);

      transaction.oncomplete = () => {
        resolve(record);
        db.close();
      };

      transaction.onerror = () => {
        reject(transaction.error);
        db.close();
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error('Database save was cancelled'));
        db.close();
      };
    });
  });
}

async function deleteRecord(storeName, id) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      transaction.objectStore(storeName).delete(id);

      transaction.oncomplete = () => {
        resolve();
        db.close();
      };

      transaction.onerror = () => {
        reject(transaction.error);
        db.close();
      };

      transaction.onabort = () => {
        reject(transaction.error || new Error('Database deletion was cancelled'));
        db.close();
      };
    });
  });
}

async function deleteGarmentsAndSaveClubs(garmentIds, updatedClubs) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['garments', 'clubs'], 'readwrite');
      const garmentStore = transaction.objectStore('garments');
      const clubStore = transaction.objectStore('clubs');

      garmentIds.forEach((id) => garmentStore.delete(id));
      updatedClubs.forEach((club) => clubStore.put(club));

      transaction.oncomplete = () => {
        db.close();
        resolve();
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error('Could not delete garments'));
      };

      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error('Garment deletion was cancelled'));
      };
    });
  });
}

async function writeRecordCollections(recordsByStore, replaceExisting = false) {
  return trackDatabaseWrite(async () => {
    const db = await openDatabase();
    const storeNames = Object.keys(recordsByStore);

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(storeNames, 'readwrite');

      for (const storeName of storeNames) {
        const store = transaction.objectStore(storeName);
        if (replaceExisting) store.clear();

        for (const record of recordsByStore[storeName]) {
          store.put(record);
        }
      }

      transaction.oncomplete = () => {
        db.close();
        resolve();
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error || new Error('Could not save project data'));
      };

      transaction.onabort = () => {
        db.close();
        reject(transaction.error || new Error('Project data update was cancelled'));
      };
    });
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function canvasToFile(canvas, filename, type = 'image/webp', quality = 0.94) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not prepare the generated background image'));
        return;
      }
      resolve(new File([blob], filename, { type }));
    }, type, quality);
  });
}

function loadImage(source) {
  if (!source) {
    return Promise.reject(new Error('No image was supplied'));
  }

  const isBlob = source instanceof Blob;

  if (!isBlob && typeof source !== 'string') {
    return Promise.reject(new Error('Invalid image source'));
  }

  const cache = isBlob ? blobImageCache : imageCache;
  const cached = cache.get(source);

  if (cached) {
    return cached;
  }

  const imagePromise = new Promise((resolve, reject) => {
    const image = new Image();
    let objectUrl = null;

    image.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      cache.delete(source);
      reject(new Error('Could not load image'));
    };

    if (isBlob) {
      objectUrl = URL.createObjectURL(source);
      image.src = objectUrl;
    } else {
      image.src = source;
    }
  });

  cache.set(source, imagePromise);

  return imagePromise;
}

function coverImage(context, image, width, height) {
  const scale = Math.max(
    width / image.width,
    height / image.height
  );

  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;

  context.drawImage(
    image,
    (width - drawWidth) / 2,
    (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  );
}

function getContainedImageDimensions(image, maxSize) {
  const scale = Math.min(maxSize / image.width, maxSize / image.height);
  return {
    width: image.width * scale,
    height: image.height * scale,
  };
}

function containImage(context, image, x, y, width, height) {
  const scale = Math.min(
    width / image.width,
    height / image.height
  );

  const drawWidth = image.width * scale;
  const drawHeight = image.height * scale;

  context.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  );
}

// Draws one triangular section of an image onto a destination triangle.
function drawImageTriangle(
  context,
  image,
  sourceA,
  sourceB,
  sourceC,
  destinationA,
  destinationB,
  destinationC
) {
  const x1 = sourceA.x;
  const y1 = sourceA.y;
  const x2 = sourceB.x;
  const y2 = sourceB.y;
  const x3 = sourceC.x;
  const y3 = sourceC.y;

  const dx1 = destinationA.x;
  const dy1 = destinationA.y;
  const dx2 = destinationB.x;
  const dy2 = destinationB.y;
  const dx3 = destinationC.x;
  const dy3 = destinationC.y;

  const denominator =
    x1 * (y2 - y3) +
    x2 * (y3 - y1) +
    x3 * (y1 - y2);

  if (Math.abs(denominator) < 0.000001) return;

  const a =
    (
      dx1 * (y2 - y3) +
      dx2 * (y3 - y1) +
      dx3 * (y1 - y2)
    ) / denominator;

  const c =
    (
      dx1 * (x3 - x2) +
      dx2 * (x1 - x3) +
      dx3 * (x2 - x1)
    ) / denominator;

  const e =
    (
      dx1 * (x2 * y3 - x3 * y2) +
      dx2 * (x3 * y1 - x1 * y3) +
      dx3 * (x1 * y2 - x2 * y1)
    ) / denominator;

  const b =
    (
      dy1 * (y2 - y3) +
      dy2 * (y3 - y1) +
      dy3 * (y1 - y2)
    ) / denominator;

  const d =
    (
      dy1 * (x3 - x2) +
      dy2 * (x1 - x3) +
      dy3 * (x2 - x1)
    ) / denominator;

  const f =
    (
      dy1 * (x2 * y3 - x3 * y2) +
      dy2 * (x3 * y1 - x1 * y3) +
      dy3 * (x1 * y2 - x2 * y1)
    ) / denominator;

  context.save();

  context.beginPath();
  context.moveTo(dx1, dy1);
  context.lineTo(dx2, dy2);
  context.lineTo(dx3, dy3);
  context.closePath();
  context.clip();

  context.transform(a, b, c, d, e, f);
  context.drawImage(image, 0, 0);

  context.restore();
}

// The four-corner quadrilateral is rendered as two triangles.
function drawWarpedImage(context, image, width, height, warp) {
  const validWarp = getValidWarp(warp);

  if (!validWarp) {
    context.drawImage(
      image,
      -width / 2,
      -height / 2,
      width,
      height
    );
    return;
  }

  const [topLeft, topRight, bottomLeft, bottomRight] =
    validWarp.points;

  const destination = [
    {
      x: (topLeft.x - 0.5) * width,
      y: (topLeft.y - 0.5) * height,
    },
    {
      x: (topRight.x - 0.5) * width,
      y: (topRight.y - 0.5) * height,
    },
    {
      x: (bottomLeft.x - 0.5) * width,
      y: (bottomLeft.y - 0.5) * height,
    },
    {
      x: (bottomRight.x - 0.5) * width,
      y: (bottomRight.y - 0.5) * height,
    },
  ];

  const source = [
    { x: 0, y: 0 },
    { x: image.width, y: 0 },
    { x: 0, y: image.height },
    { x: image.width, y: image.height },
  ];

  drawImageTriangle(
    context,
    image,
    source[0],
    source[1],
    source[2],
    destination[0],
    destination[1],
    destination[2]
  );

  drawImageTriangle(
    context,
    image,
    source[1],
    source[3],
    source[2],
    destination[1],
    destination[3],
    destination[2]
  );
}

function getTemplateBadgePlacement(position) {
  const defaultBadge = defaultPlacement().badge;
  if (!position) return defaultBadge;

  const isLegacyDefault =
    Number(position.x) === 600 &&
    Number(position.y) === 350 &&
    Number(position.size) === 110 &&
    Number(position.rotation || 0) === 0 &&
    Number(position.skewX || 0) === 0 &&
    Number(position.skewY || 0) === 0;

  return isLegacyDefault
    ? { ...defaultBadge, ...(position.warp ? { warp: position.warp } : {}) }
    : position;
}

function tintTemplateLayer(image, colour) {
  let colourCache = tintedTemplateCache.get(image);
  if (!colourCache) {
    colourCache = new Map();
    tintedTemplateCache.set(image, colourCache);
  }

  const cacheKey = String(colour || '').trim().toLowerCase();
  const cachedLayer = colourCache.get(cacheKey);
  if (cachedLayer) return cachedLayer;

  const tintedCanvas = document.createElement('canvas');
  tintedCanvas.width = image.width;
  tintedCanvas.height = image.height;

  const tintedContext = tintedCanvas.getContext('2d');
  if (!tintedContext) return image;

  tintedContext.drawImage(image, 0, 0);
  tintedContext.globalCompositeOperation = 'multiply';
  tintedContext.fillStyle = colour;
  tintedContext.fillRect(0, 0, image.width, image.height);
  tintedContext.globalCompositeOperation = 'destination-in';
  tintedContext.drawImage(image, 0, 0);
  tintedContext.globalCompositeOperation = 'source-over';

  // Keep the cache bounded if users experiment with many kit colours.
  if (colourCache.size >= 24) {
    const oldestKey = colourCache.keys().next().value;
    colourCache.delete(oldestKey);
  }
  colourCache.set(cacheKey, tintedCanvas);
  return tintedCanvas;
}

async function drawClubBackgroundTemplate(context, club) {
  const kits = Array.isArray(club?.kitColours) ? club.kitColours : [];
  const firstKit = kits[0] || null;

  const primaryColour = firstKit?.primary || '#263b30';
  const secondaryColour = firstKit?.secondary || '#ffffff';

  // Draw in stack order: bottom first, then middle, then top.
  // Every source is a square image and uses the exact same destination bounds.
  const layers = [
    { source: backgroundElementBot, colour: primaryColour },
    { source: backgroundElementMid, colour: secondaryColour },
    { source: backgroundElementTop, colour: primaryColour },
  ];

  try {
    for (const layer of layers) {
      const image = await loadImage(layer.source);
      const tintedLayer = tintTemplateLayer(image, layer.colour);
      context.drawImage(tintedLayer, 0, 0, CANVAS_SIZE, CANVAS_SIZE);
    }
  } catch (error) {
    console.warn('Club background template could not be loaded:', error);
  }
}

async function drawClubSetupBrandPreview(canvas, club) {
  const context = canvas?.getContext('2d');
  if (!context) return;

  context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
  await drawClubBackgroundTemplate(context, club);

  if (!club?.badge) return;

  try {
    const badge = await loadImage(club.badge);
    const badgeSize = 168;
    const badgeInset = 36;
    const badgeX = badgeInset;
    const badgeY = badgeInset;

    // Draw the supplied PNG directly: preserve its original alpha channel.
    // Do not add a backing, shadow, circular mask, or generated fill.
    containImage(
      context,
      badge,
      badgeX,
      badgeY,
      badgeSize,
      badgeSize
    );
  } catch (error) {
    console.warn('Club badge preview could not be loaded:', error);
  }
}

async function makeComposition(club, garment, variant) {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;

  const context = canvas.getContext('2d');

  const hasBakedClubBackground = !!club?.backgroundIncludesTemplateBadge && !!club?.background;
  if (club?.background) {
    try {
      const background = await loadImage(club.background);
      coverImage(context, background, CANVAS_SIZE, CANVAS_SIZE);
    } catch (error) {
      console.warn('Background image could not be loaded:', error);
    }
  }

  // New club backgrounds already contain the generated artwork and background badge.
  // Older clubs retain the previous uploaded-background + generated-template behaviour.
  if (!hasBakedClubBackground) {
    await drawClubBackgroundTemplate(context, club);
  }

  const placement = garment?.placement || defaultPlacement();

  if (variant?.image) {
    try {
      const garmentImage = await loadImage(variant.image);
      const garmentPosition = {
        ...(placement.garment || defaultPlacement().garment),
        // Customer-facing product previews always keep the garment centred.
        x: CANVAS_SIZE / 2,
        y: CANVAS_SIZE / 2,
      };

      context.save();
      context.translate(garmentPosition.x, garmentPosition.y);
      context.rotate((garmentPosition.rotation || 0) * Math.PI / 180);

      const width = 900 * (garmentPosition.scale || 1);
      const height = 1050 * (garmentPosition.scale || 1);

      containImage(
        context,
        garmentImage,
        -width / 2,
        -height / 2,
        width,
        height
      );

      context.restore();
    } catch (error) {
      console.warn('Garment image could not be loaded:', error);
    }
  }

  if (club?.badge) {
    try {
      const badge = await loadImage(club.badge);
      const badgePosition = getTemplateBadgePlacement(placement.badge);

      context.save();
      context.translate(badgePosition.x, badgePosition.y);
      context.rotate((badgePosition.rotation || 0) * Math.PI / 180);
      const horizontalSkew = Math.tan((badgePosition.skewX || 0) * Math.PI / 180);
      const verticalSkew = Math.tan((badgePosition.skewY || 0) * Math.PI / 180);
      context.transform(1, verticalSkew, horizontalSkew, 1, 0, 0);

      const badgeSize = badgePosition.size || 150;
      const badgeDimensions = getContainedImageDimensions(badge, badgeSize);

      // Keep the badge PNG untouched so transparent pixels remain transparent.
      const warp = normalizeWarp(badgePosition.warp);

      if (warp?.enabled && getValidWarp(warp)) {
        drawWarpedImage(
          context,
          badge,
          badgeDimensions.width,
          badgeDimensions.height,
          warp
        );
      } else {
        context.drawImage(
          badge,
          -badgeDimensions.width / 2,
          -badgeDimensions.height / 2,
          badgeDimensions.width,
          badgeDimensions.height
        );
      }

      context.restore();
    } catch (error) {
      console.warn('Club badge could not be loaded:', error);
    }
  }

  for (const sponsor of club?.sponsors || []) {
    const sponsorPosition = placement.sponsors?.find(
      (item) => item.id === sponsor.id
    );

    if (!sponsorPosition) continue;

    try {
      const sponsorImage = await loadImage(sponsor.image);

      context.save();
      context.translate(sponsorPosition.x, sponsorPosition.y);
      context.rotate((sponsorPosition.rotation || 0) * Math.PI / 180);
      const horizontalSkew = Math.tan((sponsorPosition.skewX || 0) * Math.PI / 180);
      const verticalSkew = Math.tan((sponsorPosition.skewY || 0) * Math.PI / 180);
      context.transform(1, verticalSkew, horizontalSkew, 1, 0, 0);

      const size = sponsorPosition.size || 190;
      const sponsorDimensions = getContainedImageDimensions(sponsorImage, size);
      const sponsorWarp = normalizeWarp(sponsorPosition.warp);

      if (sponsorWarp?.enabled && getValidWarp(sponsorWarp)) {
        drawWarpedImage(
          context,
          sponsorImage,
          sponsorDimensions.width,
          sponsorDimensions.height,
          sponsorWarp
        );
      } else {
        containImage(
          context,
          sponsorImage,
          -size / 2,
          -size / 2,
          size,
          size
        );
      }

      context.restore();
    } catch (error) {
      console.warn('Sponsor image could not be loaded:', error);
    }
  }

  return canvas;
}

function getRangeProgress(value, min, max) {
  const numericValue = Number(value);
  const numericMin = Number(min);
  const numericMax = Number(max);

  if (
    !Number.isFinite(numericValue) ||
    !Number.isFinite(numericMin) ||
    !Number.isFinite(numericMax) ||
    numericMax <= numericMin
  ) {
    return '0%';
  }

  const percentage =
    ((numericValue - numericMin) / (numericMax - numericMin)) * 100;

  return `${Math.min(100, Math.max(0, percentage))}%`;
}

function cleanName(value) {
  const normalized = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

  const cleaned = normalized
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleaned || 'product';
}

function buildProductFilename(club, garment, variant, size, format) {
  return [
    cleanName(club?.name),
    cleanName(garment?.name),
    cleanName(variant?.name),
  ].join('-') + `-${size}x${size}.${format}`;
}

async function createProductExportBlob(club, garment, variant, size, format) {
  const canvas = await makeComposition(club, garment, variant);
  const outputCanvas = document.createElement('canvas');
  outputCanvas.width = size;
  outputCanvas.height = size;

  const outputContext = outputCanvas.getContext('2d');
  if (!outputContext) {
    throw new Error('Could not prepare the export canvas');
  }

  outputContext.drawImage(canvas, 0, 0, size, size);

  const mimeType = format === 'webp' ? 'image/webp' : 'image/png';
  return new Promise((resolve, reject) => {
    outputCanvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not create export file'));
      },
      mimeType,
      0.95
    );
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

async function encodeBackupValue(value) {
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

async function decodeBackupValue(value) {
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

const ZIP_CRC_TABLE = Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  }
  return crc >>> 0;
});

function calculateCrc32(bytes) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = ZIP_CRC_TABLE[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function createZipBlob(files) {
  if (!files.length) {
    throw new Error('There are no images to add to the ZIP');
  }
  if (files.length > 0xffff) {
    throw new Error('Too many images for one ZIP file');
  }

  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime =
    (now.getHours() << 11) |
    (now.getMinutes() << 5) |
    Math.floor(now.getSeconds() / 2);
  const dosDate =
    ((Math.max(1980, now.getFullYear()) - 1980) << 9) |
    ((now.getMonth() + 1) << 5) |
    now.getDate();

  const localParts = [];
  const centralParts = [];
  let localOffset = 0;

  for (const file of files) {
    const filenameBytes = encoder.encode(file.name);
    const data = new Uint8Array(await file.blob.arrayBuffer());

    if (
      filenameBytes.length > 0xffff ||
      data.length > 0xffffffff ||
      localOffset > 0xffffffff
    ) {
      throw new Error('An exported image is too large for this ZIP format');
    }

    const crc = calculateCrc32(data);
    const localHeader = new Uint8Array(30 + filenameBytes.length);
    const localView = new DataView(localHeader.buffer);

    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0x0800, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, dosTime, true);
    localView.setUint16(12, dosDate, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, filenameBytes.length, true);
    localView.setUint16(28, 0, true);
    localHeader.set(filenameBytes, 30);

    localParts.push(localHeader, data);

    const centralHeader = new Uint8Array(46 + filenameBytes.length);
    const centralView = new DataView(centralHeader.buffer);

    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0x0800, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, dosTime, true);
    centralView.setUint16(14, dosDate, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, filenameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    centralHeader.set(filenameBytes, 46);
    centralParts.push(centralHeader);

    localOffset += localHeader.length + data.length;
  }

  const centralSize = centralParts.reduce(
    (total, part) => total + part.length,
    0
  );
  if (localOffset > 0xffffffff || centralSize > 0xffffffff) {
    throw new Error('The selected images are too large for one ZIP file');
  }

  const endRecord = new Uint8Array(22);
  const endView = new DataView(endRecord.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, localOffset, true);
  endView.setUint16(20, 0, true);

  return new Blob(
    [...localParts, ...centralParts, endRecord],
    { type: 'application/zip' }
  );
}

function App() {
  const previewRef = useRef(null);
  const clubBrandPreviewRef = useRef(null);
  const canvasStageRef = useRef(null);
  const dragRef = useRef(null);
  const warpDragRef = useRef(null);
  const dragFrameRef = useRef(null);
  const pendingDragPositionRef = useRef(null);
  const warpFrameRef = useRef(null);
  const pendingWarpPointRef = useRef(null);
  const fileInputRef = useRef(null);
  const backupFileInputRef = useRef(null);
  const previewRequestRef = useRef(0);
  const returningReviewSelectionRef = useRef(null);
  const restoreInProgressRef = useRef(false);
  const projectActionCountRef = useRef(0);
  const autosavePendingRef = useRef(false);
  const autosaveInFlightRef = useRef(false);
  const autosaveVersionRef = useRef(0);
  const libraryAutoVerifyAttemptedRef = useRef(false);
  const placementHistoryRef = useRef({
    garmentId: '',
    past: [],
    future: [],
    snapshot: null,
    activeGroupKey: null,
    lastGroupKey: null,
    lastChangedAt: 0,
  });

  useEffect(() => () => {
    if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
    if (warpFrameRef.current !== null) window.cancelAnimationFrame(warpFrameRef.current);
  }, []);

  const [clubs, setClubs] = useState([]);
  const [garments, setGarments] = useState([]);
  const [workflowPage, setWorkflowPage] = useState(1);
  const [garmentListEditOpen, setGarmentListEditOpen] = useState(false);
  const [selectedGarmentIdsForDeletion, setSelectedGarmentIdsForDeletion] = useState([]);

  const [activeClubId, setActiveClubId] = useState('');
  const [activeGarmentId, setActiveGarmentId] = useState('');
  const [activeVariantId, setActiveVariantId] = useState('');

  const [clubDraft, setClubDraft] = useState(null);
  const [clubDraftSaving, setClubDraftSaving] = useState(false);
  const [garmentName, setGarmentName] = useState('');
  const [clubSearch, setClubSearch] = useState('');
  const [clubEditListOpen, setClubEditListOpen] = useState(false);
  const [garmentSearch, setGarmentSearch] = useState('');
  const [exportSize, setExportSize] = useState(1200);
  const [batchFormat, setBatchFormat] = useState('webp');
  const [batchVariantIds, setBatchVariantIds] = useState([]);
  const [layoutPresets, setLayoutPresets] = useState([]);
  const [layoutPresetName, setLayoutPresetName] = useState('');

  const [placementTarget, setPlacementTarget] = useState('badge');
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [clubsSectionOpen, setClubsSectionOpen] = useState(true);
  const [garmentsSectionOpen, setGarmentsSectionOpen] = useState(true);
  const [sponsorLogosAccordionOpen, setSponsorLogosAccordionOpen] = useState(false);
  const [positionSizeAccordionOpen, setPositionSizeAccordionOpen] = useState(true);

  const [, setStatus] = useState('');
  const [libraryHealth, setLibraryHealth] = useState('working');
  const [catalogueHasIssues, setCatalogueHasIssues] = useState(false);
  const [libraryLog, setLibraryLog] = useState([]);
  const [libraryLogOpen, setLibraryLogOpen] = useState(false);
  const [projectActionBusy, setProjectActionBusy] = useState(false);
  const [desktopLibraryInfo, setDesktopLibraryInfo] = useState(null);
  const [workspaceLoaded, setWorkspaceLoaded] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [historyStatus, setHistoryStatus] = useState({
    canUndo: false,
    canRedo: false,
  });
  const [working, setWorking] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);
  const [warpEditMode, setWarpEditMode] = useState(false);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [activeLayerAspectRatio, setActiveLayerAspectRatio] = useState(1);

  useEffect(() => {
    if (!window.clubKitDesktop?.isDesktop) return undefined;
    let cancelled = false;

    window.clubKitDesktop.getCurrentLibrary()
      .then((libraryInfo) => {
        if (!cancelled && libraryInfo) setDesktopLibraryInfo(libraryInfo);
      })
      .catch((error) => {
        console.error('Could not load the selected image library:', error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const stage = canvasStageRef.current;
    if (!stage) return undefined;

    function handlePreviewWheel(event) {
      event.preventDefault();

      const zoomFactor = Math.exp(-event.deltaY * 0.0012);
      setPreviewZoom((current) =>
        Math.min(
          2.5,
          Math.max(0.5, Math.round(current * zoomFactor * 100) / 100)
        )
      );
    }

    stage.addEventListener('wheel', handlePreviewWheel, { passive: false });
    return () => stage.removeEventListener('wheel', handlePreviewWheel);
  }, []);

  useEffect(() => {
    if (workflowPage !== 4 || !clubDraft || !clubBrandPreviewRef.current) {
      return undefined;
    }

    let cancelled = false;
    const canvas = clubBrandPreviewRef.current;

    async function renderClubBrandPreview() {
      try {
        await drawClubSetupBrandPreview(canvas, clubDraft);
      } catch (error) {
        if (!cancelled) {
          console.error('Club brand preview could not be rendered:', error);
        }
      }
    }

    renderClubBrandPreview();

    return () => {
      cancelled = true;
    };
  }, [workflowPage, clubDraft]);

  const activeClub = clubs.find((club) => club.id === activeClubId);

  const activeLayerSponsor = placementTarget.startsWith('sponsor:')
    ? activeClub?.sponsors?.find(
        (sponsor) => `sponsor:${sponsor.id}` === placementTarget
      )
    : null;
  const activeLayerImageSource =
    placementTarget === 'badge'
      ? activeClub?.badge
      : activeLayerSponsor?.image || null;

  useEffect(() => {
    let cancelled = false;
    if (!activeLayerImageSource) {
      setActiveLayerAspectRatio(1);
      return undefined;
    }
    loadImage(activeLayerImageSource)
      .then((image) => {
        if (!cancelled) {
          setActiveLayerAspectRatio(image.width / image.height);
        }
      })
      .catch(() => {
        if (!cancelled) setActiveLayerAspectRatio(1);
      });
    return () => { cancelled = true; };
  }, [activeLayerImageSource]);

  const activeHistoryKey = `${activeClubId}:${activeGarmentId}`;
  const activeShopVariantIds = activeClub?.shopVariantIds || {};
  const activeShopGarmentIds = activeClub?.shopGarmentIds || [];
  const activeShopGarments = useMemo(
    () => activeShopGarmentIds
      .map((id) => garments.find((garment) => garment.id === id))
      .filter((garment) => garment && (activeShopVariantIds[garment.id] || []).some(
        (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
      )),
    [activeShopGarmentIds, activeShopVariantIds, garments]
  );
  const filteredShopGarments = activeShopGarments;
  const activeGarmentLibrary = garments.find(
    (garment) => garment.id === activeGarmentId
  );
  const selectedVariantIdsForActiveGarment = activeGarmentLibrary
    ? (activeShopVariantIds[activeGarmentLibrary.id] || [])
    : [];
  const selectedVariantsForActiveGarment = activeGarmentLibrary
    ? (activeGarmentLibrary.variants || []).filter((variant) =>
        selectedVariantIdsForActiveGarment.includes(variant.id) && !!variant.image
      )
    : [];
  // Resolve name-based swatches only when the selected variant collection changes.
  const shopVariantSwatches = useMemo(
    () => new Map((activeGarmentLibrary?.variants || [])
      .filter((variant) =>
        selectedVariantIdsForActiveGarment.includes(variant.id) && !!variant.image
      )
      .map((variant) => [
        variant.id,
        variant.swatchColors || getGarmentColourSwatch(variant.name),
      ])),
    [activeGarmentLibrary?.variants, selectedVariantIdsForActiveGarment]
  );
  const [garmentPreviewUrls, setGarmentPreviewUrls] = useState({});
  const [variantPreviewUrls, setVariantPreviewUrls] = useState({});
  const [variantListEditOpen, setVariantListEditOpen] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState('');
  const [editingVariantName, setEditingVariantName] = useState('');

  useEffect(() => {
    setVariantListEditOpen(false);
    setEditingVariantId('');
    setEditingVariantName('');
  }, [activeGarmentId]);
  const activeGarment = useMemo(() => {
    if (!activeGarmentLibrary) return undefined;
    const shopPlacement = activeClub?.shopPlacements?.[activeGarmentLibrary.id];
    return {
      ...activeGarmentLibrary,
      placement: shopPlacement || activeGarmentLibrary.placement || defaultPlacement(),
    };
  }, [activeGarmentLibrary, activeClub]);
  const shopExportCount = activeShopGarments.reduce(
    (total, garment) => total + (activeShopVariantIds[garment.id] || []).filter(
      (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
    ).length,
    0
  );

  const activeVariant = activeGarment?.variants?.find(
    (variant) =>
      variant.id === activeVariantId &&
      (
        (workflowPage !== 3 && workflowPage !== 10) ||
        selectedVariantIdsForActiveGarment.includes(variant.id)
      )
  );

  useEffect(() => {
    if (placementHistoryRef.current.garmentId === activeHistoryKey) return;

    const selectedGarment = garments.find(
      (garment) => garment.id === activeGarmentId
    );
    placementHistoryRef.current = {
      garmentId: activeHistoryKey,
      past: [],
      future: [],
      snapshot: selectedGarment
        ? clonePlacementSnapshot(
            activeClub?.shopPlacements?.[activeGarmentId] || selectedGarment.placement
          )
        : null,
      activeGroupKey: null,
      lastGroupKey: null,
      lastChangedAt: 0,
    };
    setHistoryStatus({ canUndo: false, canRedo: false });
  }, [activeHistoryKey, activeClub, garments]);

  const extraBatchVariants = (activeGarment?.variants || []).filter(
    (variant) =>
      variant.id !== activeVariantId &&
      batchVariantIds.includes(variant.id)
  );
  const batchExportCount = activeVariant
    ? 1 + extraBatchVariants.length
    : 0;

  useEffect(() => {
    setBatchVariantIds([]);
  }, [activeGarmentId]);

  useEffect(() => {
    const nextUrls = {};
    const createdUrls = [];
    garments.forEach((garment) => {
      const firstImage = garment.variants?.find((variant) => variant.image)?.image;
      if (!firstImage) return;
      if (typeof firstImage === 'string') {
        nextUrls[garment.id] = firstImage;
      } else if (typeof Blob !== 'undefined' && firstImage instanceof Blob) {
        const objectUrl = URL.createObjectURL(firstImage);
        nextUrls[garment.id] = objectUrl;
        createdUrls.push(objectUrl);
      }
    });
    setGarmentPreviewUrls(nextUrls);
    return () => createdUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [garments]);

  useEffect(() => {
    let cancelled = false;
    const variants = activeGarmentLibrary?.variants || [];
    const nextUrls = {};
    variants.forEach((variant) => {
      if (variant.thumbnail) nextUrls[variant.id] = variant.thumbnail;
    });
    setVariantPreviewUrls(nextUrls);

    const variantsNeedingThumbnails = variants.filter(
      (variant) => variant.image && !variant.thumbnail
    );
    if (!variantsNeedingThumbnails.length) return () => { cancelled = true; };

    async function createVariantThumbnail(variant) {
      let bitmap;
      let image;
      try {
        if (typeof Blob !== 'undefined' && variant.image instanceof Blob) {
          bitmap = await createImageBitmap(variant.image);
        } else {
          image = await loadImage(variant.image);
        }
        const sourceWidth = bitmap?.width || image?.naturalWidth || image?.width || 1;
        const sourceHeight = bitmap?.height || image?.naturalHeight || image?.height || 1;
        const scale = Math.min(1, 96 / Math.max(sourceWidth, sourceHeight));
        const width = Math.max(1, Math.round(sourceWidth * scale));
        const height = Math.max(1, Math.round(sourceHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) return null;
        context.drawImage(bitmap || image, 0, 0, width, height);
        return canvas.toDataURL('image/webp', 0.68);
      } catch (error) {
        console.warn('Could not create garment colour thumbnail:', error);
        return null;
      } finally {
        bitmap?.close?.();
      }
    }

    async function generateMissingThumbnails() {
      const generated = {};
      for (const variant of variantsNeedingThumbnails) {
        const thumbnail = await createVariantThumbnail(variant);
        if (thumbnail) generated[variant.id] = thumbnail;
        if (cancelled) return;
      }
      if (cancelled || !Object.keys(generated).length) return;

      setVariantPreviewUrls((current) => ({ ...current, ...generated }));
      const updatedVariants = variants.map((variant) => (
        generated[variant.id]
          ? { ...variant, thumbnail: generated[variant.id] }
          : variant
      ));
      try {
        await saveRecord('garments', {
          ...activeGarmentLibrary,
          variants: updatedVariants,
          placement: activeGarmentLibrary.placement || defaultPlacement(),
        });
      } catch (error) {
        console.warn('Could not cache garment colour thumbnails:', error);
      }
    }

    generateMissingThumbnails();
    return () => { cancelled = true; };
  }, [activeGarmentLibrary]);

  useEffect(() => {
    if (!activeVariantId) return;
    setBatchVariantIds((current) =>
      current.filter((id) => id !== activeVariantId)
    );
  }, [activeVariantId]);

  const filteredClubs = clubs.filter((club) =>
    club.name?.toLowerCase().includes(clubSearch.trim().toLowerCase())
  );
  const filteredGarments = garments.filter((garment) =>
    garment.name?.toLowerCase().includes(garmentSearch.trim().toLowerCase())
  );

  const placement = activeGarment?.placement || defaultPlacement();
  const badgePlacement = placement.badge || defaultPlacement().badge;
  const activeLayerPlacement =
    placementTarget === 'badge'
      ? badgePlacement
      : placementTarget.startsWith('sponsor:')
        ? placement.sponsors?.find(
            (item) => `sponsor:${item.id}` === placementTarget
          ) || null
        : null;
  const activeLayerWarp = getValidWarp(
    normalizeWarp(activeLayerPlacement?.warp)
  );

  function beginProjectAction() {
    projectActionCountRef.current += 1;
    setProjectActionBusy(true);
  }

  function endProjectAction() {
    projectActionCountRef.current = Math.max(
      0,
      projectActionCountRef.current - 1
    );
    setProjectActionBusy(projectActionCountRef.current > 0);
  }

  async function toggleShopVariant(garment, variantId, checked) {
    if (!activeClub || !garment || !variantId) return;

    const currentMap = activeClub.shopVariantIds || {};
    const currentIds = currentMap[garment.id] || [];
    const nextIds = checked
      ? [...new Set([...currentIds, variantId])]
      : currentIds.filter((id) => id !== variantId);
    const nextMap = { ...currentMap };

    if (nextIds.length) nextMap[garment.id] = nextIds;
    else delete nextMap[garment.id];

    const nextGarmentIds = nextIds.length
      ? [...new Set([...(activeClub.shopGarmentIds || []), garment.id])]
      : (activeClub.shopGarmentIds || []).filter((id) => id !== garment.id);

    const nextPlacements = { ...(activeClub.shopPlacements || {}) };
    if (nextIds.length) {
      nextPlacements[garment.id] = ensureSponsorPlacements(
        nextPlacements[garment.id] || garment.placement || defaultPlacement(),
        activeClub.sponsors || []
      );
    }

    const updatedClub = {
      ...activeClub,
      shopGarmentIds: nextGarmentIds,
      shopVariantIds: nextMap,
      shopPlacements: nextPlacements,
    };

    setClubs((current) => current.map((club) =>
      club.id === updatedClub.id ? updatedClub : club
    ));

    try {
      await saveRecord('clubs', updatedClub);
      setStatus(checked
        ? `${garment.name} colour added to this shop`
        : `${garment.name} colour removed from this shop`
      );
    } catch (error) {
      console.error(error);
      setStatus('Could not update this club shop');
    }
  }

  function openGarmentForShop(garment) {
    if (!garment) return;
    const returningSelection = returningReviewSelectionRef.current;
    if (returningSelection?.clubId === activeClub?.id) {
      returningReviewSelectionRef.current = {
        clubId: activeClub.id,
        garmentId: garment.id,
        variantId: returningSelection.garmentId === garment.id
          ? returningSelection.variantId
          : '',
      };
    }
    setActiveGarmentId(garment.id);
    setActiveVariantId(garment.variants?.[0]?.id || '');
    setPlacementTarget('badge');
    setWarpEditMode(false);
    setEditingVariantId('');
  }

  function openGarmentForReview(garment, preferredVariantId = '') {
    if (!garment) return;
    const selectedIds = activeClub?.shopVariantIds?.[garment.id] || [];
    const preferredVariant = (garment.variants || []).find(
      (variant) => variant.id === preferredVariantId &&
        selectedIds.includes(variant.id) &&
        !!variant.image
    );
    const firstSelectedVariant = preferredVariant || (garment.variants || []).find(
      (variant) => selectedIds.includes(variant.id) && !!variant.image
    );
    setActiveGarmentId(garment.id);
    setActiveVariantId(firstSelectedVariant?.id || '');
    setPlacementTarget('badge');
    setWarpEditMode(false);
    setEditingVariantId('');
  }

  function beginRenameVariant(variant) {
    setEditingVariantId(variant.id);
    setEditingVariantName(variant.name || '');
  }

  function cancelRenameVariant() {
    setEditingVariantId('');
    setEditingVariantName('');
  }

  function continueToGarments() {
    if (!activeClub) return;
    setWorkflowPage(2);
    const currentGarmentExists = garments.some((item) => item.id === activeGarmentId);
    if (!currentGarmentExists && garments.length) {
      openGarmentForShop(garments[0]);
    }
  }

  function continueToReview() {
    if (!activeClub) return;
    const selectedGarments = (activeClub.shopGarmentIds || [])
      .map((id) => garments.find((item) => item.id === id))
      .filter((garment) => garment && (activeClub.shopVariantIds?.[garment.id] || []).some(
        (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
      ));
    if (!selectedGarments.length) {
      setActiveGarmentId('');
      setActiveVariantId('');
      setBatchVariantIds([]);
      setPreviewReady(false);
      setWorkflowPage(3);
      setStatus('Select a garment colour on Page 2 to populate the preview');
      return;
    }

    const returningSelection = returningReviewSelectionRef.current;
    const canRestoreSelection = returningSelection?.clubId === activeClub.id;
    const nextGarment = (canRestoreSelection && selectedGarments.find(
      (garment) => garment.id === returningSelection.garmentId
    )) || selectedGarments[0];

    openGarmentForReview(
      nextGarment,
      canRestoreSelection ? returningSelection.variantId : ''
    );
    returningReviewSelectionRef.current = null;
    setBatchVariantIds([]);
    setWorkflowPage(3);
  }

  const updateClub = useCallback(async (updatedClub) => {
    setClubs((current) =>
      current.map((club) =>
        club.id === updatedClub.id ? updatedClub : club
      )
    );

    try {
      await saveRecord('clubs', updatedClub);
    } catch (error) {
      console.error(error);
      setStatus('Could not save club changes');
    }
  }, []);

  const updateGarment = useCallback((updatedGarment, options = {}) => {
    const previousGarment = garments.find(
      (garment) => garment.id === updatedGarment.id
    );
    const libraryUpdatedGarment = previousGarment
      ? {
          ...updatedGarment,
          placement: previousGarment.placement || defaultPlacement(),
        }
      : updatedGarment;
    const libraryPlacement = previousGarment?.placement || defaultPlacement();
    const currentShopPlacement = previousGarment
      ? activeClub?.shopPlacements?.[updatedGarment.id] || libraryPlacement
      : null;
    const nextShopPlacement = previousGarment
      ? clonePlacementSnapshot(updatedGarment.placement)
      : null;
    const placementChanged = !!previousGarment &&
      JSON.stringify(currentShopPlacement) !== JSON.stringify(nextShopPlacement);

    if (previousGarment) {
      autosaveVersionRef.current += 1;
      autosavePendingRef.current = true;
      const history = placementHistoryRef.current;

      const updatedHistoryKey = `${activeClub?.id || ''}:${updatedGarment.id}`;
      if (history.garmentId !== updatedHistoryKey) {
        placementHistoryRef.current = {
          garmentId: updatedHistoryKey,
          past: [],
          future: [],
          snapshot: clonePlacementSnapshot(currentShopPlacement),
          activeGroupKey: null,
          lastGroupKey: null,
          lastChangedAt: 0,
        };
      }

      const activeHistory = placementHistoryRef.current;
      const before = activeHistory.snapshot ||
        clonePlacementSnapshot(currentShopPlacement);
      const after = clonePlacementSnapshot(updatedGarment.placement);

      if (JSON.stringify(before) !== JSON.stringify(after)) {
        if (options.skipHistory) {
          activeHistory.snapshot = after;
          activeHistory.activeGroupKey = null;
          activeHistory.lastGroupKey = null;
          activeHistory.lastChangedAt = 0;

          if (!options.preserveHistory) {
            activeHistory.past = [];
            activeHistory.future = [];
          }
        } else {
          const groupKey =
            options.historyGroupKey || activeHistory.activeGroupKey || null;
          const now = Date.now();
          const sameEditGroup =
            !!groupKey &&
            activeHistory.lastGroupKey === groupKey &&
            (
              activeHistory.activeGroupKey === groupKey ||
              now - activeHistory.lastChangedAt <= 850
            );

          if (!sameEditGroup) {
            activeHistory.past.push(before);
            if (activeHistory.past.length > MAX_HISTORY_STEPS) {
              activeHistory.past.shift();
            }
          }

          activeHistory.snapshot = after;
          activeHistory.future = [];
          activeHistory.lastGroupKey = groupKey;
          activeHistory.lastChangedAt = now;
        }

        setHistoryStatus({
          canUndo: activeHistory.past.length > 0,
          canRedo: activeHistory.future.length > 0,
        });
      }
    }

    setGarments((current) =>
      current.map((garment) =>
        garment.id === updatedGarment.id ? libraryUpdatedGarment : garment
      )
    );

    if (previousGarment && placementChanged && activeClub) {
      setClubs((current) => current.map((club) =>
        club.id === activeClub?.id
          ? {
              ...club,
              shopPlacements: {
                ...(club.shopPlacements || {}),
                [updatedGarment.id]: nextShopPlacement,
              },
            }
          : club
      ));
    }
  }, [garments, activeClub]);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [storedClubs, storedGarments, storedLayoutPresets] = await Promise.all([
          getAllRecords('clubs'),
          getAllRecords('garments'),
          getAllRecords('layoutPresets'),
        ]);

        if (cancelled) return;

        const upgradedClubs = storedClubs.map((club) => ({
          ...club,
          sponsors: club.sponsors || [],
          shopGarmentIds: Array.isArray(club.shopGarmentIds) ? club.shopGarmentIds : [],
          shopPlacements: club.shopPlacements && typeof club.shopPlacements === 'object'
            ? club.shopPlacements
            : {},
          shopVariantIds: club.shopVariantIds && typeof club.shopVariantIds === 'object'
            ? club.shopVariantIds
            : {},
        }));

        const upgradedGarments = storedGarments.map((garment) => {
          const storedGarmentPlacement = garment.placement?.garment || {};
          const storedScale = Number(storedGarmentPlacement.scale);
          // Migrate only the old default size. Keep any user-adjusted scale intact.
          const migratedScale =
            !Number.isFinite(storedScale) ||
            Math.abs(storedScale - 1.03) < 0.0001
              ? 1.29
              : storedScale;

          const mergedPlacement = {
            ...defaultPlacement(),
            ...(garment.placement || {}),
            garment: {
              ...defaultPlacement().garment,
              ...storedGarmentPlacement,
              scale: migratedScale,
            },
            badge: {
              ...defaultPlacement().badge,
              ...(garment.placement?.badge || {}),
            },
            sponsors: garment.placement?.sponsors || [],
          };

          mergedPlacement.badge.warp = normalizeWarp(
            mergedPlacement.badge.warp
          );

          return {
            ...garment,
            variants: garment.variants || [],
            placement: mergedPlacement,
          };
        });

        setClubs(upgradedClubs);
        setGarments(upgradedGarments);
        setLayoutPresets(storedLayoutPresets);
        setWorkspaceLoaded(true);

        if (upgradedClubs.length) {
          setActiveClubId(upgradedClubs[0].id);
        }

        if (upgradedGarments.length) {
          const firstGarment = upgradedGarments[0];

          setActiveGarmentId(firstGarment.id);
          setPlacementTarget('badge');

          if (firstGarment.variants?.length) {
            setActiveVariantId(firstGarment.variants[0].id);
          }
        }

        setStatus('Your studio is ready');
      } catch (error) {
        console.error(error);
        setStatus('Could not load your saved studio data');
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the portable catalogue index in step with the existing garment workflow.
  // The catalogue contains references and metadata only; original image data stays
  // in the image library and the existing IndexedDB records.
  useEffect(() => {
    if (
      !workspaceLoaded ||
      !window.clubKitDesktop?.isDesktop ||
      !desktopLibraryInfo ||
      isRestoring ||
      restoreInProgressRef.current
    ) return undefined;

    setLibraryHealth('working');
    const timer = window.setTimeout(async () => {
      try {
        const indexGarments = garments.map((garment) => ({
          id: garment.id,
          name: garment.name,
          createdAt: garment.createdAt,
          variants: (garment.variants || []).map((variant) => ({
            id: variant.id,
            name: variant.name,
            libraryAssetId: variant.libraryAssetId || null,
            libraryOriginalFilename: variant.libraryOriginalFilename || null,
            previewColor: variant.previewColor,
            swatchColors: variant.swatchColors,
            createdAt: variant.createdAt,
          })),
        }));
        const result = await window.clubKitDesktop.writeCatalogue(indexGarments);
        const hasUnresolvedReferences = result.unresolvedCount > 0;
        setCatalogueHasIssues(hasUnresolvedReferences);
        const unresolvedEntries = (result.unresolvedReferences || []).map((item) => ({
          source: 'Catalogue reference',
          status: item.reason,
          name: item.originalFilename || item.imageAssetId || 'Image reference',
          details: `Garment ${item.garmentId}; variant ${item.variantId}`,
        }));
        setLibraryLog((current) => [
          ...current.filter((item) => item.source === 'Library file'),
          ...unresolvedEntries,
        ]);
        if (hasUnresolvedReferences) {
          console.warn(`Catalogue index saved with ${result.unresolvedCount} unresolved image reference(s).`);
          setLibraryHealth('error');
        } else {
          setLibraryHealth('ok');
        }
      } catch (error) {
        console.error('Could not refresh the portable garment catalogue:', error);
        setLibraryLog((current) => [
          ...current.filter((item) => item.source !== 'Catalogue index'),
          { source: 'Catalogue index', status: 'refresh-failed', name: 'catalogue.json', details: error.message || 'Could not refresh the catalogue index.' },
        ]);
        setLibraryHealth('error');
        setStatus('Garments are saved, but the library catalogue index could not be refreshed');
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [garments, desktopLibraryInfo, workspaceLoaded, isRestoring]);

  useEffect(() => {
    if (!activeGarment || !activeGarmentLibrary || !activeClub || isRestoring || restoreInProgressRef.current) return;

    const saveVersion = ++autosaveVersionRef.current;
    autosavePendingRef.current = true;

    const timer = window.setTimeout(async () => {
      if (restoreInProgressRef.current) return;

      autosaveInFlightRef.current = true;
      try {
        await writeRecordCollections({
          clubs: [activeClub],
          garments: [activeGarmentLibrary],
        });
        if (saveVersion === autosaveVersionRef.current) {
          autosavePendingRef.current = false;
        }
      } catch (error) {
        console.error(error);
        autosavePendingRef.current = true;
        setStatus('Could not save club shop changes');
      } finally {
        autosaveInFlightRef.current = false;
      }
    }, 160);

    return () => window.clearTimeout(timer);
  }, [activeGarment, activeGarmentLibrary, activeClub, isRestoring]);

  // Browsers cannot await IndexedDB writes during tab/window shutdown.
  // Warn only while data is still saving, and make a final best-effort write
  // when the document is hidden or the page is being unloaded.
  useEffect(() => {
    function flushWorkspaceOnExit() {
      const saveVersion = autosaveVersionRef.current;
      autosaveInFlightRef.current = true;

      writeRecordCollections({
        clubs,
        garments,
        layoutPresets,
      })
        .then(() => {
          if (saveVersion === autosaveVersionRef.current) {
            autosavePendingRef.current = false;
          }
        })
        .catch((error) => {
          console.error('Final workspace save failed:', error);
          autosavePendingRef.current = true;
        })
        .finally(() => {
          autosaveInFlightRef.current = false;
        });
    }

    function handleBeforeUnload(event) {
      if (
        !autosavePendingRef.current &&
        !autosaveInFlightRef.current &&
        pendingDatabaseWrites === 0 &&
        projectActionCountRef.current === 0
      ) {
        return;
      }

      event.preventDefault();
      event.returnValue = '';
    }

    function handleVisibilityChange() {
      if (
        document.visibilityState === 'hidden' &&
        (
          autosavePendingRef.current ||
          autosaveInFlightRef.current ||
          pendingDatabaseWrites > 0 ||
          projectActionCountRef.current > 0
        )
      ) {
        flushWorkspaceOnExit();
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload);
    window.addEventListener('pagehide', flushWorkspaceOnExit);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('pagehide', flushWorkspaceOnExit);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [clubs, garments, layoutPresets]);

  // Keep the previous canvas visible until the latest composition is ready.
  useEffect(() => {
    let cancelled = false;
    const requestId = ++previewRequestRef.current;

    async function drawPreview() {
      if (workflowPage !== 3 && workflowPage !== 10) {
        setPreviewReady(false);
        return;
      }

      const canvas = previewRef.current;
      if (!canvas) {
        setPreviewReady(false);
        return;
      }

      const context = canvas.getContext('2d');

      if (!activeClub || !activeGarment || !activeVariant?.image) {
        context.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        setPreviewReady(false);
        return;
      }

      try {
        const composition = await makeComposition(
          activeClub,
          activeGarment,
          activeVariant
        );

        if (
          cancelled ||
          requestId !== previewRequestRef.current ||
          !previewRef.current
        ) {
          return;
        }

        const currentContext = previewRef.current.getContext('2d');
        currentContext.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        currentContext.drawImage(composition, 0, 0);
        setPreviewReady(true);
      } catch (error) {
        if (cancelled) return;

        console.error(error);
        setStatus('Preview could not be generated');
      }
    }

    drawPreview();

    return () => {
      cancelled = true;
    };
  }, [activeClub, activeGarment, activeVariant, workflowPage]);

  function openClubSetup(club = null) {
    const defaultKitColours = [createDefaultKitColour()];
    setClubDraft(club
      ? {
          ...club,
          sponsors: Array.isArray(club.sponsors) ? club.sponsors.map((sponsor) => ({ ...sponsor })) : [],
          kitColours: Array.isArray(club.kitColours) && club.kitColours.length
            ? club.kitColours.map((kit) => ({ ...kit }))
            : defaultKitColours,
        }
      : {
          id: null,
          name: '',
          background: '',
          badge: '',
          sponsors: [],
          kitColours: defaultKitColours,
          shopGarmentIds: [],
          shopPlacements: {},
          shopVariantIds: {},
          createdAt: null,
        }
    );
    setWorkflowPage(4);
  }

  function updateClubDraft(field, value) {
    setClubDraft((current) => current ? { ...current, [field]: value } : current);
  }

  async function uploadClubDraftImage(field, file) {
    if (!file || !file.type?.startsWith('image/')) return;
    try {
      // Read the preview first. If the portable-library write fails, keep the
      // current draft image unchanged rather than showing an unregistered badge.
      const image = await fileToDataUrl(file);
      const libraryAsset = field === 'badge'
        ? await addImageToDesktopLibrary(file, 'Badges')
        : null;

      setClubDraft((current) => current ? {
        ...current,
        [field]: image,
        ...(field === 'badge' ? {
          badgeLibraryAssetId: libraryAsset?.id || null,
          badgeLibraryOriginalFilename: libraryAsset?.originalFilename || null,
          badgeLibraryRelativePath: libraryAsset?.relativePath || null,
        } : {}),
      } : current);

      if (libraryAsset) {
        setDesktopLibraryInfo((current) => current
          ? { ...current, assetCount: current.assetCount + 1 }
          : current
        );
        setStatus('Club badge added to the image library');
      }
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Could not add the selected badge image');
    }
  }

  function removeClubDraftImage(field) {
    if (field === 'badge') {
      setClubDraft((current) => current ? {
        ...current,
        [field]: '',
        badgeLibraryAssetId: null,
        badgeLibraryOriginalFilename: null,
        badgeLibraryRelativePath: null,
      } : current);
      return;
    }
    updateClubDraft(field, '');
  }

  async function addClubDraftSponsors(files) {
    const selectedFiles = Array.from(files || []).filter(
      (file) => file && file.type?.startsWith('image/')
    );
    if (!selectedFiles.length) return;

    const results = await Promise.allSettled(selectedFiles.map(async (file) => {
      const image = await fileToDataUrl(file);
      const libraryAsset = await addImageToDesktopLibrary(file, 'Sponsors');
      return {
        id: makeId(),
        name: file.name.replace(/\.[^/.]+$/, ''),
        image,
        ...(libraryAsset ? {
          libraryAssetId: libraryAsset.id,
          libraryOriginalFilename: libraryAsset.originalFilename,
          libraryRelativePath: libraryAsset.relativePath,
        } : {}),
      };
    }));
    const sponsors = results
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.value);
    const failed = results.filter((result) => result.status === 'rejected');

    if (sponsors.length) {
      setClubDraft((current) => current
        ? { ...current, sponsors: [...(current.sponsors || []), ...sponsors] }
        : current
      );
      const libraryCount = sponsors.filter((sponsor) => sponsor.libraryAssetId).length;
      if (libraryCount) {
        setDesktopLibraryInfo((current) => current
          ? { ...current, assetCount: current.assetCount + libraryCount }
          : current
        );
      }
    }

    if (failed.length) {
      console.error('One or more sponsor uploads failed:', failed.map((result) => result.reason));
      setStatus(
        sponsors.some((sponsor) => sponsor.libraryAssetId)
          ? 'Some sponsor uploads failed. Successfully saved library files were kept; check the club setup before continuing.'
          : failed[0].reason?.message || 'One or more sponsor images could not be saved'
      );
    } else if (sponsors.length) {
      setStatus('Sponsor logos added');
    }
  }

  function updateClubDraftSponsor(sponsorId, name) {
    setClubDraft((current) => current ? {
      ...current,
      sponsors: (current.sponsors || []).map((sponsor) =>
        sponsor.id === sponsorId ? { ...sponsor, name } : sponsor
      ),
    } : current);
  }

  function removeClubDraftSponsor(sponsorId) {
    setClubDraft((current) => current ? {
      ...current,
      sponsors: (current.sponsors || []).filter((sponsor) => sponsor.id !== sponsorId),
    } : current);
  }

  function updateClubDraftKit(kitId, field, value) {
    setClubDraft((current) => current ? {
      ...current,
      kitColours: (current.kitColours || []).map((kit) =>
        kit.id === kitId ? { ...kit, [field]: value } : kit
      ),
    } : current);
  }

  function addClubDraftKit() {
    setClubDraft((current) => {
      if (!current) return current;
      const kits = current.kitColours || [];
      const standardNames = ['Home', 'Away', 'Third'];
      const name = standardNames.find((candidate) =>
        !kits.some((kit) => String(kit.name || '').toLowerCase() === candidate.toLowerCase())
      ) || `Kit ${kits.length + 1}`;
      return {
        ...current,
        kitColours: [...kits, createDefaultKitColour(name)],
      };
    });
  }

  function removeClubDraftKit(kitId) {
    setClubDraft((current) => {
      if (!current || (current.kitColours || []).length <= 1) return current;
      return {
        ...current,
        kitColours: current.kitColours.filter((kit) => kit.id !== kitId),
      };
    });
  }

  function cancelClubSetup() {
    setClubDraft(null);
    setWorkflowPage(1);
  }

  async function saveClubSetup() {
    if (!clubDraft || clubDraftSaving) return;
    const name = String(clubDraft.name || '').trim();
    if (!name) {
      setStatus('Enter a club name before saving');
      return;
    }

    setClubDraftSaving(true);
    beginProjectAction();
    try {
      const existingClub = clubDraft.id
        ? clubs.find((club) => club.id === clubDraft.id)
        : null;
      const kitColours = (clubDraft.kitColours || []).map((kit, index) => ({
        id: kit.id || makeId(),
        name: String(kit.name || '').trim() || `Kit ${index + 1}`,
        primary: kit.primary || '#263b30',
        secondary: kit.secondary || '#ffffff',
      }));
        const generatedBackgroundCanvas = document.createElement('canvas');
      generatedBackgroundCanvas.width = CANVAS_SIZE;
      generatedBackgroundCanvas.height = CANVAS_SIZE;
      await drawClubSetupBrandPreview(generatedBackgroundCanvas, {
        ...clubDraft,
        kitColours,
      });
      const generatedBackground = generatedBackgroundCanvas.toDataURL('image/webp', 0.94);
      let backgroundLibraryAsset = null;

      // Reuse the library reference if the generated background has not changed.
      if (window.clubKitDesktop?.isDesktop && desktopLibraryInfo) {
        if (
          existingClub?.background === generatedBackground
          && existingClub?.backgroundLibraryAssetId
        ) {
          backgroundLibraryAsset = {
            id: existingClub.backgroundLibraryAssetId,
            originalFilename: existingClub.backgroundLibraryOriginalFilename,
            relativePath: existingClub.backgroundLibraryRelativePath,
            reused: true,
          };
        } else {
          const backgroundFile = await canvasToFile(
            generatedBackgroundCanvas,
            `${cleanName(name)}-background.webp`
          );
          backgroundLibraryAsset = await addImageToDesktopLibrary(backgroundFile, 'Backgrounds');
          if (!backgroundLibraryAsset) {
            throw new Error('The generated club background could not be saved to the selected image library.');
          }
        }
      }

      const nextClub = {
        ...(existingClub || {}),
        ...clubDraft,
        id: existingClub?.id || makeId(),
        name,
        // Store the generated artwork, including its background badge, as one fixed image.
        background: generatedBackground,
        backgroundIncludesTemplateBadge: true,
        ...(backgroundLibraryAsset ? {
          backgroundLibraryAssetId: backgroundLibraryAsset.id,
          backgroundLibraryOriginalFilename: backgroundLibraryAsset.originalFilename,
          backgroundLibraryRelativePath: backgroundLibraryAsset.relativePath,
        } : {}),
        badge: clubDraft.badge || '',
        sponsors: (clubDraft.sponsors || []).filter((sponsor) => sponsor.image).map((sponsor) => ({
          ...sponsor,
          name: String(sponsor.name || '').trim() || 'Sponsor',
        })),
        kitColours: kitColours.length ? kitColours : [createDefaultKitColour()],
        shopGarmentIds: existingClub?.shopGarmentIds || clubDraft.shopGarmentIds || [],
        shopPlacements: { ...(existingClub?.shopPlacements || clubDraft.shopPlacements || {}) },
        shopVariantIds: existingClub?.shopVariantIds || clubDraft.shopVariantIds || {},
        createdAt: existingClub?.createdAt || clubDraft.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Keep each selected shop garment's sponsor placement records in step with the setup artwork.
      const placementGarmentIds = new Set([
        ...Object.keys(nextClub.shopPlacements),
        ...(nextClub.shopGarmentIds || []),
      ]);
      placementGarmentIds.forEach((garmentId) => {
        const garment = garments.find((item) => item.id === garmentId);
        const sourcePlacement = nextClub.shopPlacements[garmentId] ||
          garment?.placement ||
          defaultPlacement();
        nextClub.shopPlacements[garmentId] = ensureSponsorPlacements(
          sourcePlacement,
          nextClub.sponsors
        );
      });

      await saveRecord('clubs', nextClub);
      if (backgroundLibraryAsset && !backgroundLibraryAsset.reused) {
        setDesktopLibraryInfo((current) => current
          ? { ...current, assetCount: current.assetCount + 1 }
          : current
        );
      }
      setClubs((current) => existingClub
        ? current.map((club) => club.id === nextClub.id ? nextClub : club)
        : [...current, nextClub]
      );
      setActiveClubId(nextClub.id);
      setClubDraft(null);
      setWorkflowPage(1);
      setStatus(existingClub ? `${name} updated` : `${name} created`);
    } catch (error) {
      console.error(error);
      setStatus('Could not save club setup');
    } finally {
      setClubDraftSaving(false);
      endProjectAction();
    }
  }

  async function removeClub(clubId) {
    const club = clubs.find((item) => item.id === clubId);
    if (!club) return;

    if (!window.confirm(
      `Delete "${club.name}" and its background, badge and sponsor logos?`
    )) return;

    try {
      await deleteRecord('clubs', clubId);
      const remaining = clubs.filter((item) => item.id !== clubId);
      setClubs(remaining);

      if (activeClubId === clubId) {
        setActiveClubId(remaining[0]?.id || '');
        setPlacementTarget('badge');
        setWarpEditMode(false);
      }

      await verifyDesktopLibrary({ quiet: true });
      setStatus(`${club.name} deleted`);
    } catch (error) {
      console.error(error);
      setStatus('Could not delete club');
    }
  }

  async function createGarment() {
    const name = garmentName.trim();

    if (!name) {
      setStatus('Enter a garment name first');
      return;
    }

    const garment = {
      id: makeId(),
      name,
      variants: [],
      placement: defaultPlacement(),
      createdAt: new Date().toISOString(),
    };

    try {
      await saveRecord('garments', garment);
      setGarments((current) => [...current, garment]);
      setActiveGarmentId(garment.id);
      setActiveVariantId('');
      setGarmentName('');
      setPlacementTarget('badge');
      setWarpEditMode(false);
      setStatus(`${name} added`);
    } catch (error) {
      console.error(error);
      setStatus('Could not create garment');
    }
  }

  async function removeGarment(garmentId) {
    const garment = garments.find((item) => item.id === garmentId);
    if (!garment) return;
    if (!window.confirm(`Delete "${garment.name}" and all its colour images?`)) return;

    try {
      await deleteRecord('garments', garmentId);
      const remaining = garments.filter((item) => item.id !== garmentId);
      setGarments(remaining);

      const updatedClubs = clubs.map((club) => {
        const nextShopVariantIds = { ...(club.shopVariantIds || {}) };
        delete nextShopVariantIds[garmentId];
        const nextShopPlacements = { ...(club.shopPlacements || {}) };
        delete nextShopPlacements[garmentId];
        return {
          ...club,
          shopGarmentIds: (club.shopGarmentIds || []).filter((id) => id !== garmentId),
          shopVariantIds: nextShopVariantIds,
          shopPlacements: nextShopPlacements,
        };
      });
      setClubs(updatedClubs);
      await Promise.all(updatedClubs.map((club) => saveRecord('clubs', club)));

      if (activeGarmentId === garmentId) {
        const nextGarment = remaining[0];
        setActiveGarmentId(nextGarment?.id || '');
        setActiveVariantId(nextGarment?.variants?.[0]?.id || '');
        setPlacementTarget('badge');
        setWarpEditMode(false);
      }

      await verifyDesktopLibrary({ quiet: true });
      setStatus(`${garment.name} deleted`);
    } catch (error) {
      console.error(error);
      setStatus('Could not delete garment');
    }
  }

  async function deleteSelectedGarments() {
    const selectedIds = selectedGarmentIdsForDeletion.filter((id) =>
      garments.some((garment) => garment.id === id)
    );
    if (!selectedIds.length) return;

    const selectedNames = garments
      .filter((garment) => selectedIds.includes(garment.id))
      .map((garment) => garment.name);
    const confirmationLabel = selectedNames.length === 1
      ? `"${selectedNames[0]}"`
      : `${selectedNames.length} garments`;

    if (!window.confirm(`Delete ${confirmationLabel} and all associated colour images? This cannot be undone.`)) return;

    const originalGarments = garments;
    const originalClubs = clubs;
    const originalActiveGarmentId = activeGarmentId;
    const originalActiveVariantId = activeVariantId;
    const deletedActiveGarment = selectedIds.includes(activeGarmentId);
    const remaining = garments.filter((garment) => !selectedIds.includes(garment.id));
    const updatedClubs = clubs.map((club) => {
      const nextShopVariantIds = { ...(club.shopVariantIds || {}) };
      const nextShopPlacements = { ...(club.shopPlacements || {}) };
      selectedIds.forEach((id) => {
        delete nextShopVariantIds[id];
        delete nextShopPlacements[id];
      });
      return {
        ...club,
        shopGarmentIds: (club.shopGarmentIds || []).filter((id) => !selectedIds.includes(id)),
        shopVariantIds: nextShopVariantIds,
        shopPlacements: nextShopPlacements,
      };
    });
    const affectedClubs = updatedClubs.filter((club, index) =>
      JSON.stringify(club) !== JSON.stringify(originalClubs[index])
    );

    // Invalidate any scheduled autosave of the garment being removed, then
    // update the React state before waiting for IndexedDB.
    autosaveVersionRef.current += 1;
    autosavePendingRef.current = false;
    setGarments(remaining);
    setClubs(updatedClubs);
    setSelectedGarmentIdsForDeletion([]);
    setGarmentListEditOpen(false);
    setEditingVariantId('');
    setEditingVariantName('');
    setBatchVariantIds([]);

    if (deletedActiveGarment) {
      const clubAfterDeletion = updatedClubs.find((club) => club.id === activeClubId);
      const nextClubGarment = (clubAfterDeletion?.shopGarmentIds || [])
        .map((id) => remaining.find((garment) => garment.id === id))
        .find(Boolean);
      const nextGarment = nextClubGarment || remaining[0];
      setActiveGarmentId(nextGarment?.id || '');
      setActiveVariantId(nextGarment?.variants?.[0]?.id || '');
      setPlacementTarget('badge');
      setWarpEditMode(false);
      placementHistoryRef.current = {
        garmentId: nextGarment ? `${activeClubId}:${nextGarment.id}` : '',
        past: [],
        future: [],
        snapshot: null,
        activeGroupKey: null,
        lastGroupKey: null,
        lastChangedAt: 0,
      };
      setHistoryStatus({ canUndo: false, canRedo: false });
    }

    setStatus(`Deleting ${selectedIds.length} garment${selectedIds.length === 1 ? '' : 's'}…`);

    try {
      // One IndexedDB transaction keeps garment deletion and club-reference
      // cleanup atomic, instead of opening a transaction for every record.
      await deleteGarmentsAndSaveClubs(selectedIds, affectedClubs);
      await verifyDesktopLibrary({ quiet: true });
      setStatus(`${selectedIds.length} garment${selectedIds.length === 1 ? '' : 's'} deleted`);
    } catch (error) {
      console.error(error);
      // Restore the previous visible state if the database transaction fails.
      setGarments(originalGarments);
      setClubs(originalClubs);
      setActiveGarmentId(originalActiveGarmentId);
      setActiveVariantId(originalActiveVariantId);
      setStatus('Could not delete the selected garments');
    }
  }

  async function removeGarmentVariant(variantId) {
    if (!activeGarment) return;
    const variant = activeGarment.variants?.find((item) => item.id === variantId);
    if (!variant) return;
    if (!window.confirm(`Delete the colour image "${variant.name}"?`)) return;

    const originalGarment = activeGarment;
    const originalActiveVariantId = activeVariantId;
    const remainingVariants = activeGarment.variants.filter((item) => item.id !== variantId);
    const updatedGarment = { ...activeGarment, variants: remainingVariants };
    const linkedClub = activeClub?.shopVariantIds?.[activeGarment.id]?.includes(variantId)
      ? activeClub
      : null;
    let updatedClub = null;

    if (linkedClub) {
      const remainingShopVariantIds = linkedClub.shopVariantIds[activeGarment.id]
        .filter((id) => id !== variantId);
      const nextShopVariantIds = { ...(linkedClub.shopVariantIds || {}) };
      if (remainingShopVariantIds.length) {
        nextShopVariantIds[activeGarment.id] = remainingShopVariantIds;
      } else {
        delete nextShopVariantIds[activeGarment.id];
      }
      updatedClub = {
        ...linkedClub,
        shopVariantIds: nextShopVariantIds,
        shopGarmentIds: remainingShopVariantIds.length
          ? (linkedClub.shopGarmentIds || [])
          : (linkedClub.shopGarmentIds || []).filter((id) => id !== activeGarment.id),
      };
    }

    // Update the visible list immediately; IndexedDB writes happen after the UI responds.
    updateGarment(updatedGarment);
    setBatchVariantIds((current) => current.filter((id) => id !== variantId));
    if (activeVariantId === variantId) {
      setActiveVariantId(remainingVariants[0]?.id || '');
    }
    if (updatedClub) {
      setClubs((current) => current.map((club) =>
        club.id === updatedClub.id ? updatedClub : club
      ));
    }
    setStatus(`Deleting ${variant.name}…`);

    try {
      await saveRecord('garments', {
        ...updatedGarment,
        placement: activeGarmentLibrary?.placement || defaultPlacement(),
      });
      if (updatedClub) await saveRecord('clubs', updatedClub);
      await verifyDesktopLibrary({ quiet: true });
      setStatus(`${variant.name} deleted`);
    } catch (error) {
      console.error(error);
      // Restore the previous visible state if persistence fails.
      updateGarment(originalGarment);
      if (linkedClub) {
        setClubs((current) => current.map((club) =>
          club.id === linkedClub.id ? linkedClub : club
        ));
      }
      setActiveVariantId(originalActiveVariantId);
      setStatus('Could not delete colour image');
    }
  }

  async function addSponsor(file) {
    if (!activeClub || !file) return;

    beginProjectAction();
    try {
      const image = await fileToDataUrl(file);
      const libraryAsset = await addImageToDesktopLibrary(file, 'Sponsors');

      const sponsor = {
        id: makeId(),
        name: file.name.replace(/\.[^/.]+$/, ''),
        image,
        ...(libraryAsset ? {
          libraryAssetId: libraryAsset.id,
          libraryOriginalFilename: libraryAsset.originalFilename,
          libraryRelativePath: libraryAsset.relativePath,
        } : {}),
      };
      if (libraryAsset) {
        setDesktopLibraryInfo((current) => current
          ? { ...current, assetCount: current.assetCount + 1 }
          : current
        );
      }

      const updatedClub = {
        ...activeClub,
        sponsors: [...(activeClub.sponsors || []), sponsor],
      };

      const currentPlacement =
        activeGarment?.placement || defaultPlacement();

      const sponsorPlacement = {
        id: sponsor.id,
        x: 600,
        y: 570 + (updatedClub.sponsors.length - 1) * 100,
        size: 190,
        rotation: 0,
        skewX: 0,
        skewY: 0,
      };

      await updateClub(updatedClub);

      if (activeGarment) {
        const updatedGarment = {
          ...activeGarment,
          placement: {
            ...currentPlacement,
            sponsors: [
              ...(currentPlacement.sponsors || []),
              sponsorPlacement,
            ],
          },
        };

        updateGarment(updatedGarment, { skipHistory: true });
      }

      setPlacementTarget(`sponsor:${sponsor.id}`);
      setWarpEditMode(false);
      setStatus('Sponsor logo added');
    } catch (error) {
      console.error(error);
      setStatus('Sponsor upload failed');
    } finally {
      endProjectAction();
    }
  }

  async function removeSponsor(sponsorId) {
    if (!activeClub) return;

    const updatedClub = {
      ...activeClub,
      sponsors: (activeClub.sponsors || []).filter(
        (sponsor) => sponsor.id !== sponsorId
      ),
    };

    await updateClub(updatedClub);

    if (activeGarment) {
      const updatedGarment = {
        ...activeGarment,
        placement: {
          ...activeGarment.placement,
          sponsors: (activeGarment.placement?.sponsors || []).filter(
            (item) => item.id !== sponsorId
          ),
        },
      };

      updateGarment(updatedGarment, { skipHistory: true });
    }

    if (placementTarget === `sponsor:${sponsorId}`) {
      setPlacementTarget('garment');
      setWarpEditMode(false);
    }

    setStatus('Sponsor removed');
  }

  async function addGarmentVariants(files) {
    if (!activeGarment) return;

    const selectedFiles = Array.from(files || []).filter(
      (file) => file && file.type?.startsWith('image/')
    );
    if (!selectedFiles.length) return;

    beginProjectAction();
    let libraryAssetsWritten = 0;

    const variantResults = await Promise.allSettled(selectedFiles.map(async (file) => {
      const baseName = file.name.replace(/\.[^.]+$/, '').trim();
      const finalNamePart = baseName.split('-').pop()?.trim();
      const name = finalNamePart
        ? finalNamePart.charAt(0).toUpperCase() + finalNamePart.slice(1)
        : baseName || 'New Colour';

      let previewColor = '#303741';
      try {
        const bitmap = await createImageBitmap(file);
        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = 1;
        sampleCanvas.height = 1;
        const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
        sampleContext.drawImage(
          bitmap,
          Math.floor(bitmap.width / 2),
          Math.floor(bitmap.height / 2),
          1,
          1,
          0,
          0,
          1,
          1
        );
        const [red, green, blue] = sampleContext.getImageData(0, 0, 1, 1).data;
        previewColor = `rgb(${red}, ${green}, ${blue})`;
        bitmap.close?.();
      } catch (error) {
        try {
          const image = await loadImage(file);
          const sampleCanvas = document.createElement('canvas');
          sampleCanvas.width = 1;
          sampleCanvas.height = 1;
          const sampleContext = sampleCanvas.getContext('2d', { willReadFrequently: true });
          sampleContext.drawImage(
            image,
            Math.floor(image.width / 2),
            Math.floor(image.height / 2),
            1,
            1,
            0,
            0,
            1,
            1
          );
          const [red, green, blue] = sampleContext.getImageData(0, 0, 1, 1).data;
          previewColor = `rgb(${red}, ${green}, ${blue})`;
        } catch (fallbackError) {
          console.warn('Could not sample garment colour image:', fallbackError);
        }
      }

      const libraryAsset = await addImageToDesktopLibrary(file, 'Garments');
      if (libraryAsset) libraryAssetsWritten += 1;

      return {
        id: makeId(),
        name,
        image: file,
        ...(libraryAsset ? {
          libraryAssetId: libraryAsset.id,
          libraryOriginalFilename: libraryAsset.originalFilename,
          libraryRelativePath: libraryAsset.relativePath,
        } : {}),
        previewColor,
        swatchColors: getGarmentColourSwatch(name),
        createdAt: new Date().toISOString(),
      };
    }));

    const failedUploads = variantResults.filter((result) => result.status === 'rejected');
    const variants = variantResults
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.value);

    if (libraryAssetsWritten > 0) {
      setDesktopLibraryInfo((current) => current
        ? { ...current, assetCount: current.assetCount + libraryAssetsWritten }
        : current
      );
    }

    if (failedUploads.length) {
      console.error('One or more garment image uploads failed:', failedUploads.map((result) => result.reason));
      setStatus(
        libraryAssetsWritten > 0
          ? `Upload incomplete. ${libraryAssetsWritten} image(s) were copied to the library but are not linked to this project; the files have been kept.`
          : failedUploads[0].reason?.message || 'Could not add garment colour images'
      );
      endProjectAction();
      return;
    }

    const updatedGarment = {
      ...activeGarment,
      variants: [...(activeGarment.variants || []), ...variants],
    };

    try {
      await saveRecord('garments', {
        ...updatedGarment,
        placement: activeGarmentLibrary?.placement || defaultPlacement(),
      });
      updateGarment(updatedGarment);
      setActiveVariantId(variants[variants.length - 1].id);
      setStatus(
        variants.length === 1
          ? 'Garment colour added'
          : `${variants.length} garment colours added`
      );
    } catch (error) {
      console.error(error);
      setStatus(
        libraryAssetsWritten > 0
          ? `Project save failed. ${libraryAssetsWritten} image(s) were copied to the library but are not linked to this project; the files have been kept.`
          : 'Could not save garment colours'
      );
    } finally {
      endProjectAction();
    }
  }

  async function renameGarmentVariant(variantId, enteredName) {
    if (!activeGarment || workflowPage !== 2) return;

    const name = String(enteredName || '').trim();
    if (!name) {
      setStatus('Colour name cannot be empty');
      return false;
    }

    const updatedGarment = {
      ...activeGarment,
      variants: activeGarment.variants.map((item) =>
        item.id === variantId
          ? { ...item, name, swatchColors: getGarmentColourSwatch(name) }
          : item
      ),
    };

    beginProjectAction();
    try {
      await saveRecord('garments', {
        ...updatedGarment,
        placement: activeGarmentLibrary?.placement || defaultPlacement(),
      });
      updateGarment(updatedGarment);
      setStatus(`Colour renamed to "${name}"`);
      cancelRenameVariant();
      return true;
    } catch (error) {
      console.error(error);
      setStatus('Could not rename garment colour');
      return false;
    } finally {
      endProjectAction();
    }
  }

  function currentTargetPlacement() {
    if (!activeGarment) return null;

    const current = activeGarment.placement || defaultPlacement();

    if (placementTarget === 'garment') {
      return current.garment;
    }

    if (placementTarget === 'badge') {
      return getTemplateBadgePlacement(current.badge);
    }

    if (placementTarget.startsWith('sponsor:')) {
      const sponsorId = placementTarget.split(':')[1];

      return current.sponsors?.find(
        (item) => item.id === sponsorId
      ) || null;
    }

    return null;
  }

  function updateTargetPlacement(field, value) {
    if (!activeGarment) return;

    if (value === '' || value === null || !Number.isFinite(Number(value))) return;

    const current = activeGarment.placement || defaultPlacement();
    const numericValue = Number(value);
    const updatedPlacement = { ...current };

    if (placementTarget === 'garment') {
      if (field === 'x' || field === 'y') return;
      updatedPlacement.garment = {
        ...current.garment,
        [field]: numericValue,
      };
    } else if (placementTarget === 'badge') {
      updatedPlacement.badge = {
        ...getTemplateBadgePlacement(current.badge),
        [field]: numericValue,
      };
    } else if (placementTarget.startsWith('sponsor:')) {
      const sponsorId = placementTarget.split(':')[1];

      updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
        item.id === sponsorId
          ? { ...item, [field]: numericValue }
          : item
      );
    }

    updateGarment(
      {
        ...activeGarment,
        placement: updatedPlacement,
      },
      { historyGroupKey: `field:${activeGarment.id}:${placementTarget}:${field}` }
    );
  }

  function updateTargetPosition(x, y) {
    if (!activeGarment) return;

    const current = activeGarment.placement || defaultPlacement();
    const updatedPlacement = { ...current };

    if (placementTarget === 'garment') return;

    if (placementTarget === 'badge') {
      updatedPlacement.badge = {
        ...getTemplateBadgePlacement(current.badge),
        x,
        y,
      };
    } else if (placementTarget.startsWith('sponsor:')) {
      const sponsorId = placementTarget.split(':')[1];

      updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
        item.id === sponsorId
          ? { ...item, x, y }
          : item
      );
    }

    updateGarment(
      {
        ...activeGarment,
        placement: updatedPlacement,
      },
      {
        historyGroupKey:
          placementHistoryRef.current.activeGroupKey ||
          `canvas:${activeGarment.id}:${placementTarget}`,
      }
    );
  }

  function updateTargetWarp(updatedWarp) {
    if (!activeGarment) return;

    const current = activeGarment.placement || defaultPlacement();
    const updatedPlacement = { ...current };

    if (placementTarget === 'badge') {
      updatedPlacement.badge = {
        ...getTemplateBadgePlacement(current.badge),
        warp: updatedWarp,
      };
    } else if (placementTarget.startsWith('sponsor:')) {
      const sponsorId = placementTarget.split(':')[1];
      updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
        item.id === sponsorId ? { ...item, warp: updatedWarp } : item
      );
    } else {
      return;
    }

    updateGarment({
      ...activeGarment,
      placement: updatedPlacement,
    }, {
      historyGroupKey:
        placementHistoryRef.current.activeGroupKey ||
        `warp:${activeGarment.id}:${placementTarget}`,
    });
  }

  function enableLayerWarp() {
    if (!activeLayerImageSource) return;
    updateTargetWarp(createAutoWarp());
    setWarpEditMode(true);
    setStatus('Badge Warp enabled for selected artwork');
  }

  function disableLayerWarp() {
    if (!activeLayerPlacement?.warp) return;

    updateTargetWarp({
      ...normalizeWarp(activeLayerPlacement.warp),
      enabled: false,
    });

    setWarpEditMode(false);
    setStatus('Badge Warp switched off');
  }

  function resetLayerWarp() {
    updateTargetWarp(createAutoWarp());
    setWarpEditMode(true);
    setStatus('Artwork corners reset');
  }

  function updateWarpPoint(index, x, y) {
    if (!activeGarment || !activeLayerWarp) return;

    const updatedPoints = activeLayerWarp.points.map((point, pointIndex) =>
      pointIndex === index ? { x, y } : point
    );

    updateTargetWarp({
      ...activeLayerWarp,
      points: updatedPoints,
    });
  }

  function selectTarget(target) {
    setPlacementTarget(target);
    setWarpEditMode(false);
  }

  function beginHistoryGroup(groupKey) {
    placementHistoryRef.current.activeGroupKey = groupKey;
  }

  function endHistoryGroup(groupKey) {
    const history = placementHistoryRef.current;
    if (!groupKey || history.activeGroupKey === groupKey) {
      history.activeGroupKey = null;
      history.lastGroupKey = null;
      history.lastChangedAt = 0;
    }
  }

  const undoPlacement = useCallback(() => {
    const history = placementHistoryRef.current;
    if (
      !activeGarment ||
      history.garmentId !== `${activeClub?.id || ''}:${activeGarment.id}` ||
      history.past.length === 0
    ) {
      return;
    }

    const previous = history.past.pop();
    history.future.push(clonePlacementSnapshot(history.snapshot));
    history.snapshot = clonePlacementSnapshot(previous);
    history.activeGroupKey = null;
    history.lastGroupKey = null;
    history.lastChangedAt = 0;
    dragRef.current = null;
    warpDragRef.current = null;

    updateGarment(
      { ...activeGarment, placement: clonePlacementSnapshot(previous) },
      { skipHistory: true, preserveHistory: true }
    );
    setHistoryStatus({
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    });
    setStatus('Undo applied');
  }, [activeClub, activeGarment, updateGarment]);

  const redoPlacement = useCallback(() => {
    const history = placementHistoryRef.current;
    if (
      !activeGarment ||
      history.garmentId !== `${activeClub?.id || ''}:${activeGarment.id}` ||
      history.future.length === 0
    ) {
      return;
    }

    const next = history.future.pop();
    history.past.push(clonePlacementSnapshot(history.snapshot));
    if (history.past.length > MAX_HISTORY_STEPS) history.past.shift();
    history.snapshot = clonePlacementSnapshot(next);
    history.activeGroupKey = null;
    history.lastGroupKey = null;
    history.lastChangedAt = 0;
    dragRef.current = null;
    warpDragRef.current = null;

    updateGarment(
      { ...activeGarment, placement: clonePlacementSnapshot(next) },
      { skipHistory: true, preserveHistory: true }
    );
    setHistoryStatus({
      canUndo: history.past.length > 0,
      canRedo: history.future.length > 0,
    });
    setStatus('Redo applied');
  }, [activeGarment, updateGarment]);

  function getPointerPosition(event) {
    const canvas = previewRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_SIZE,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_SIZE,
    };
  }

  function handlePointerDown(event) {
    if (!activeGarment || !activeVariant || warpEditMode || placementTarget === 'garment') return;

    const position = getPointerPosition(event);
    const target = currentTargetPlacement();

    if (!position || !target) return;

    const historyGroupKey = `canvas:${activeGarment.id}:${placementTarget}`;
    beginHistoryGroup(historyGroupKey);

    dragRef.current = {
      startX: position.x,
      startY: position.y,
      originalX: target.x,
      originalY: target.y,
      historyGroupKey,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(event) {
    if (!dragRef.current) return;

    const position = getPointerPosition(event);
    if (!position) return;

    pendingDragPositionRef.current = position;
    if (dragFrameRef.current !== null) return;

    dragFrameRef.current = window.requestAnimationFrame(() => {
      dragFrameRef.current = null;
      const latestPosition = pendingDragPositionRef.current;
      pendingDragPositionRef.current = null;
      const drag = dragRef.current;
      if (!drag || !latestPosition) return;

      updateTargetPosition(
        drag.originalX + latestPosition.x - drag.startX,
        drag.originalY + latestPosition.y - drag.startY
      );
    });
  }

  function handlePointerUp() {
    if (dragFrameRef.current !== null) {
      window.cancelAnimationFrame(dragFrameRef.current);
      dragFrameRef.current = null;
    }

    const latestPosition = pendingDragPositionRef.current;
    const drag = dragRef.current;
    pendingDragPositionRef.current = null;
    if (drag && latestPosition) {
      updateTargetPosition(
        drag.originalX + latestPosition.x - drag.startX,
        drag.originalY + latestPosition.y - drag.startY
      );
    }

    if (drag?.historyGroupKey) {
      endHistoryGroup(drag.historyGroupKey);
    }
    dragRef.current = null;
  }

  function getWarpCanvasPoints() {
    if (!activeLayerWarp || !activeLayerPlacement) return [];

    const rotation = (activeLayerPlacement.rotation || 0) * Math.PI / 180;
    const cosine = Math.cos(rotation);
    const sine = Math.sin(rotation);
    const size = activeLayerPlacement.size || 110;
    const width = size * Math.min(1, activeLayerAspectRatio);
    const height = size * Math.min(1, 1 / activeLayerAspectRatio);
    const horizontalSkew = Math.tan((activeLayerPlacement.skewX || 0) * Math.PI / 180);
    const verticalSkew = Math.tan((activeLayerPlacement.skewY || 0) * Math.PI / 180);

    return activeLayerWarp.points.map((point) => {
      const localX = (point.x - 0.5) * width;
      const localY = (point.y - 0.5) * height;
      const skewedX = localX + horizontalSkew * localY;
      const skewedY = verticalSkew * localX + localY;

      return {
        x:
          activeLayerPlacement.x +
          skewedX * cosine -
          skewedY * sine,
        y:
          activeLayerPlacement.y +
          skewedX * sine +
          skewedY * cosine,
      };
    });
  }

  function handleWarpPointerDown(event, pointIndex) {
    event.stopPropagation();

    if (!activeLayerWarp) return;

    const historyGroupKey = `warp:${activeGarmentId}`;
    beginHistoryGroup(historyGroupKey);

    warpDragRef.current = {
      pointIndex,
      pointerId: event.pointerId,
      historyGroupKey,
    };

    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleWarpPointerMove(event) {
    if (!warpDragRef.current || !activeLayerWarp || !activeLayerPlacement) return;

    const position = getPointerPosition(event);
    if (!position) return;

    const { pointIndex } = warpDragRef.current;
    const rotation = (activeLayerPlacement.rotation || 0) * Math.PI / 180;
    const cosine = Math.cos(rotation);
    const sine = Math.sin(rotation);
    const size = activeLayerPlacement.size || 110;
    const width = size * Math.min(1, activeLayerAspectRatio);
    const height = size * Math.min(1, 1 / activeLayerAspectRatio);
    const horizontalSkew = Math.tan((activeLayerPlacement.skewX || 0) * Math.PI / 180);
    const verticalSkew = Math.tan((activeLayerPlacement.skewY || 0) * Math.PI / 180);

    const worldX = position.x - activeLayerPlacement.x;
    const worldY = position.y - activeLayerPlacement.y;
    const rotatedX = worldX * cosine + worldY * sine;
    const rotatedY = -worldX * sine + worldY * cosine;
    const determinant = 1 - horizontalSkew * verticalSkew;
    const localX = (rotatedX - horizontalSkew * rotatedY) / determinant;
    const localY = (-verticalSkew * rotatedX + rotatedY) / determinant;
    const normalizedX = Math.max(-0.25, Math.min(1.25, localX / width + 0.5));
    const normalizedY = Math.max(-0.25, Math.min(1.25, localY / height + 0.5));

    pendingWarpPointRef.current = { pointIndex, x: normalizedX, y: normalizedY };
    if (warpFrameRef.current !== null) return;

    warpFrameRef.current = window.requestAnimationFrame(() => {
      warpFrameRef.current = null;
      const pendingPoint = pendingWarpPointRef.current;
      pendingWarpPointRef.current = null;
      if (pendingPoint) {
        updateWarpPoint(pendingPoint.pointIndex, pendingPoint.x, pendingPoint.y);
      }
    });
  }

  function handleWarpPointerUp() {
    if (warpFrameRef.current !== null) {
      window.cancelAnimationFrame(warpFrameRef.current);
      warpFrameRef.current = null;
    }

    const pendingPoint = pendingWarpPointRef.current;
    pendingWarpPointRef.current = null;
    if (pendingPoint) {
      updateWarpPoint(pendingPoint.pointIndex, pendingPoint.x, pendingPoint.y);
    }

    if (warpDragRef.current?.historyGroupKey) {
      endHistoryGroup(warpDragRef.current.historyGroupKey);
    }
    warpDragRef.current = null;
  }
  function handleWarpPointerUp() {
    if (warpDragRef.current?.historyGroupKey) {
      endHistoryGroup(warpDragRef.current.historyGroupKey);
    }
    warpDragRef.current = null;
  }

  function changePreviewZoom(amount) {
    setPreviewZoom((current) =>
      Math.min(
        2.5,
        Math.max(0.5, Math.round((current + amount) * 100) / 100)
      )
    );
  }

  function resetPreviewZoom() {
    setPreviewZoom(1);
  }

  async function saveLayoutPreset() {
    if (!activeGarment) {
      setStatus('Choose a garment before saving a layout');
      return;
    }

    const name = layoutPresetName.trim();
    if (!name) {
      setStatus('Enter a name for this layout preset');
      return;
    }

    const current = activeGarment.placement || defaultPlacement();
    const sponsors = (activeClub?.sponsors || []).map((sponsor, index) => {
      const position = current.sponsors?.find(
        (item) => item.id === sponsor.id
      );

      if (!position) return null;

      return {
        index,
        x: position.x,
        y: position.y,
        size: position.size,
        rotation: position.rotation || 0,
        skewX: readSkewValue(position, 'skewX'),
        skewY: readSkewValue(position, 'skewY'),
        warp: position.warp
          ? {
              ...position.warp,
              points: position.warp.points?.map((point) => ({ ...point })),
            }
          : null,
      };
    }).filter(Boolean);

    const badge = {
      ...defaultPlacement().badge,
      ...(current.badge || {}),
      skewX: readSkewValue(current.badge, 'skewX'),
      skewY: readSkewValue(current.badge, 'skewY'),
      warp: current.badge?.warp
        ? {
            ...current.badge.warp,
            points: current.badge.warp.points?.map((point) => ({ ...point })),
          }
        : null,
    };

    const preset = {
      id: makeId(),
      name: name.slice(0, 60),
      createdAt: new Date().toISOString(),
      placement: {
        badge,
        sponsors,
      },
    };

    try {
      await saveRecord('layoutPresets', preset);
      setLayoutPresets((currentPresets) => [...currentPresets, preset]);
      setLayoutPresetName('');
      setStatus(`Layout preset "${preset.name}" saved`);
    } catch (error) {
      console.error(error);
      setStatus('Could not save layout preset');
    }
  }

  function applySavedLayoutPreset(preset) {
    if (!activeGarment) return;

    const current = activeGarment.placement || defaultPlacement();
    const savedPlacement = preset.placement || {};
    const savedSponsors = savedPlacement.sponsors || [];
    const sponsors = activeClub?.sponsors || [];

    const positionedSponsors = sponsors.map((sponsor, index) => {
      const existing = current.sponsors?.find(
        (item) => item.id === sponsor.id
      );
      const fallback = existing || {
        x: 600,
        y: 570 + index * 100,
        size: 190,
        rotation: 0,
      };
      const savedPosition = savedSponsors.find(
        (item) => item.index === index
      );

      return {
        ...fallback,
        ...(savedPosition
          ? {
              x: savedPosition.x,
              y: savedPosition.y,
              size: savedPosition.size,
              rotation: savedPosition.rotation || 0,
              skewX: readSkewValue(
                savedPosition,
                'skewX',
                readSkewValue(fallback, 'skewX')
              ),
              skewY: readSkewValue(
                savedPosition,
                'skewY',
                readSkewValue(fallback, 'skewY')
              ),
              warp: savedPosition.warp
                ? {
                    ...savedPosition.warp,
                    points: savedPosition.warp.points?.map((point) => ({ ...point })),
                  }
                : fallback.warp || null,
            }
          : {}),
        id: sponsor.id,
      };
    });

    updateGarment({
      ...activeGarment,
      placement: {
        ...current,
        badge: {
          ...defaultPlacement().badge,
          ...(current.badge || {}),
          ...(savedPlacement.badge || {}),
          skewX: readSkewValue(
            savedPlacement.badge,
            'skewX',
            readSkewValue(current.badge, 'skewX')
          ),
          skewY: readSkewValue(
            savedPlacement.badge,
            'skewY',
            readSkewValue(current.badge, 'skewY')
          ),
        },
        sponsors: positionedSponsors,
      },
    });

    setPlacementTarget('badge');
    setWarpEditMode(false);
    setStatus(`Layout preset "${preset.name}" applied`);
  }

  async function deleteLayoutPreset(presetId) {
    try {
      await deleteRecord('layoutPresets', presetId);
      setLayoutPresets((currentPresets) =>
        currentPresets.filter((preset) => preset.id !== presetId)
      );
      setStatus('Layout preset deleted');
    } catch (error) {
      console.error(error);
      setStatus('Could not delete layout preset');
    }
  }

  useEffect(() => {
    function handleHistoryShortcut(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const target = event.target;
      const targetTag = target?.tagName;
      const textInputTypes = ['text', 'number', 'search', 'email', 'url', 'password'];
      const isTextEditor =
        targetTag === 'TEXTAREA' ||
        targetTag === 'SELECT' ||
        (targetTag === 'INPUT' && textInputTypes.includes(target.type)) ||
        target?.isContentEditable;
      if (isTextEditor) return;

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undoPlacement();
      } else if (
        (key === 'z' && event.shiftKey) ||
        key === 'y'
      ) {
        event.preventDefault();
        redoPlacement();
      }
    }

    window.addEventListener('keydown', handleHistoryShortcut);
    return () => window.removeEventListener('keydown', handleHistoryShortcut);
  }, [undoPlacement, redoPlacement]);

  function resetPlacement() {
    if (!activeGarment) return;

    const updatedGarment = {
      ...activeGarment,
      placement: defaultPlacement(),
    };

    updateGarment(updatedGarment);
    setPlacementTarget('badge');
    setWarpEditMode(false);
    setStatus('Positioning reset');
  }

  async function saveWorkspace(showStatus = true, manageBusy = true) {
    if (manageBusy) beginProjectAction();
    const saveVersion = autosaveVersionRef.current;

    try {
      await writeRecordCollections({
        clubs,
        garments,
        layoutPresets,
      });
      if (saveVersion === autosaveVersionRef.current) {
        autosaveVersionRef.current += 1;
        autosavePendingRef.current = false;
      }

      if (showStatus) setStatus('All studio data saved locally');
      return true;
    } catch (error) {
      console.error(error);
      setStatus('Save failed — your workspace is still open');
      return false;
    } finally {
      if (manageBusy) endProjectAction();
    }
  }

  async function addImageToDesktopLibrary(file, category) {
    if (!window.clubKitDesktop?.isDesktop || !desktopLibraryInfo) return null;
    const bytes = new Uint8Array(await file.arrayBuffer());
    return window.clubKitDesktop.addImageAsset({
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      category,
      bytes,
    });
  }
  async function chooseDesktopLibraryFolder() {
    if (!window.clubKitDesktop?.isDesktop) {
      setStatus('Image library folders are available in the desktop app');
      return;
    }

    try {
      const result = await window.clubKitDesktop.chooseLibraryFolder();
      if (result?.cancelled) return;
      setDesktopLibraryInfo(result);
      setStatus(`Image library ready — ${result.assetCount} assets`);
    } catch (error) {
      console.error('Could not open the image library folder:', error);
      setStatus(error.message || 'Could not open the image library folder');
    }
  }

  async function verifyDesktopLibrary({ quiet = false } = {}) {
    if (!window.clubKitDesktop?.isDesktop || !desktopLibraryInfo) {
      if (!quiet) setStatus('Choose an image library folder before checking it');
      return;
    }

    beginProjectAction();
    libraryAutoVerifyAttemptedRef.current = true;
    setLibraryHealth('working');
    if (!quiet) setStatus('Checking image library files...');
    try {
      const report = await window.clubKitDesktop.verifyLibrary();
      const counts = report.counts || {};
      const valid = (counts.valid || 0) + (counts['valid-duplicate-content'] || 0);
      const duplicateContent = counts['valid-duplicate-content'] || 0;
      const issueEntries = Object.entries(counts).filter(([status]) =>
        !['valid', 'valid-duplicate-content'].includes(status)
      );
      const issueCount = issueEntries.reduce((total, [, count]) => total + count, 0);
      const issueSummary = issueEntries.map(([status, count]) => `${status}: ${count}`).join(', ');
      const duplicateNote = duplicateContent ? `; ${duplicateContent} duplicate-content match(es) to review` : '';
      const fileIssueEntries = (report.results || [])
        .filter((item) => !['valid', 'valid-duplicate-content'].includes(item.status))
        .map((item) => ({
          source: 'Library file',
          status: item.status,
          name: item.filename || item.id || 'Unknown asset',
          details: item.expectedBytes !== undefined
            ? `Expected ${item.expectedBytes} bytes; found ${item.actualBytes} bytes.`
            : item.id ? `Asset ID: ${item.id}` : 'The library could not validate this entry.',
        }));
      setLibraryLog((current) => [
        ...fileIssueEntries,
        ...current.filter((item) => item.source !== 'Library file'),
      ]);
      setLibraryHealth(issueCount || catalogueHasIssues ? 'error' : 'ok');
      if (!quiet) {
        setStatus(
          issueCount
            ? `Library check: ${valid}/${report.assetCount} valid; ${issueSummary}${duplicateNote}`
            : `Library check passed: ${valid}/${report.assetCount} files verified${duplicateNote}`
        );
      }
    } catch (error) {
      console.error('Image library verification failed:', error);
      setLibraryLog((current) => [
        ...current.filter((item) => item.source !== 'Verification'),
        { source: 'Verification', status: 'verification-failed', name: 'Library check', details: error.message || 'Could not verify the image library.' },
      ]);
      setLibraryHealth('error');
      if (!quiet) setStatus(error.message || 'Could not verify the image library');
    } finally {
      endProjectAction();
    }
  }

  // When the health indicator first turns red, run one quiet integrity check.
  // If the check still finds a problem, leave it red without retrying continuously;
  // clicking the red indicator lets the user run another check.
  useEffect(() => {
    if (libraryHealth !== 'error') {
      if (libraryHealth === 'ok') libraryAutoVerifyAttemptedRef.current = false;
      return undefined;
    }
    if (!desktopLibraryInfo || libraryAutoVerifyAttemptedRef.current) return undefined;
    libraryAutoVerifyAttemptedRef.current = true;
    const timer = window.setTimeout(() => {
      verifyDesktopLibrary({ quiet: true });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [libraryHealth, desktopLibraryInfo]);

  async function backupWorkspace() {
    beginProjectAction();
    setStatus('Preparing project backup...');
    const backupVersion = autosaveVersionRef.current;

    try {
      await writeRecordCollections({
        clubs,
        garments,
        layoutPresets,
      });
      if (backupVersion === autosaveVersionRef.current) {
        autosaveVersionRef.current += 1;
        autosavePendingRef.current = false;
      }

      const payload = {
        format: 'club-kit-studio-backup',
        version: 1,
        createdAt: new Date().toISOString(),
        stores: await encodeBackupValue({
          clubs,
          garments,
          layoutPresets,
        }),
      };

      const backupBlob = new Blob(
        [JSON.stringify(payload)],
        { type: 'application/json' }
      );
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      downloadBlob(backupBlob, `club-kit-studio-backup-${timestamp}.json`);
      setStatus('Project backup downloaded');
    } catch (error) {
      console.error(error);
      setStatus('Backup failed — your local project is unchanged');
    } finally {
      endProjectAction();
    }
  }

  async function importWorkspaceBackup(file) {
    if (!file) return;

    beginProjectAction();
    setStatus('Reading project backup...');

    try {
      const parsed = JSON.parse(await file.text());
      if (
        parsed?.format !== 'club-kit-studio-backup' ||
        parsed?.version !== 1 ||
        !parsed.stores ||
        !Array.isArray(parsed.stores.clubs) ||
        !Array.isArray(parsed.stores.garments) ||
        !Array.isArray(parsed.stores.layoutPresets)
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
        !hasValidIds(parsed.stores.layoutPresets)
      ) {
        throw new Error('The backup contains an invalid project record');
      }

      const shouldReplace = window.confirm(
        'Restore this backup? This will replace all clubs, garments and saved layout presets currently stored in this browser. Export a backup of the current library first if you need to keep it.'
      );
      if (!shouldReplace) {
        setStatus('Restore cancelled — current project kept');
        return;
      }

      setIsRestoring(true);
      restoreInProgressRef.current = true;
      const decoded = await decodeBackupValue(parsed.stores);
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

      await writeRecordCollections({
        clubs: restoredClubs,
        garments: restoredGarments,
        layoutPresets: restoredPresets,
      }, true);
      autosaveVersionRef.current += 1;
      autosavePendingRef.current = false;

      setClubs(restoredClubs);
      setGarments(restoredGarments);
      setLayoutPresets(restoredPresets);
      setWorkflowPage(1);

      const firstClub = restoredClubs[0];
      const firstGarment = restoredGarments[0];
      setActiveClubId(firstClub?.id || '');
      setActiveGarmentId(firstGarment?.id || '');
      setActiveVariantId(firstGarment?.variants?.[0]?.id || '');
      setPlacementTarget('badge');
      setWarpEditMode(false);

      placementHistoryRef.current = {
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
      setHistoryStatus({ canUndo: false, canRedo: false });
      setStatus('Backup restored successfully');
    } catch (error) {
      console.error(error);
      setStatus(error.message || 'Could not restore project backup');
    } finally {
      restoreInProgressRef.current = false;
      setIsRestoring(false);
      endProjectAction();
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
    }
  }

  async function exportImage(format) {
    if (!activeClub || !activeGarment || !activeVariant) {
      setStatus('Choose a club, garment and garment image first');
      return;
    }

    setWorking(true);
    setStatus('Preparing your product image...');

    try {
      const blob = await createProductExportBlob(
        activeClub,
        activeGarment,
        activeVariant,
        exportSize,
        format
      );
      const filename = buildProductFilename(
        activeClub,
        activeGarment,
        activeVariant,
        exportSize,
        format
      );

      downloadBlob(blob, filename);
      setStatus(`${format.toUpperCase()} exported successfully`);
    } catch (error) {
      console.error(error);
      setStatus('Export failed');
    } finally {
      setWorking(false);
    }
  }

  async function exportClubShopZip() {
    if (!activeClub) {
      setStatus('Choose a club before exporting its shop');
      return;
    }

    const exportGarments = (activeClub.shopGarmentIds || [])
      .map((id) => garments.find((garment) => garment.id === id))
      .filter(Boolean);
    const exportJobs = exportGarments.flatMap((garment) => {
      const selectedIds = activeClub.shopVariantIds?.[garment.id] || [];
      return (garment.variants || [])
        .filter((variant) => selectedIds.includes(variant.id) && !!variant.image)
        .map((variant) => ({ garment, variant }));
    });

    if (!exportJobs.length) {
      setStatus('This club shop has no garment colour images to export');
      return;
    }

    beginProjectAction();
    setWorking(true);
    setStatus(`Preparing ${exportJobs.length} shop images...`);

    try {
      const files = [];
      const usedFilenames = new Set();

      for (let index = 0; index < exportJobs.length; index += 1) {
        const { garment, variant } = exportJobs[index];
        setStatus(
          `Preparing ${garment.name} · ${variant.name} (${index + 1}/${exportJobs.length})...`
        );

        const garmentForClub = {
          ...garment,
          placement:
            activeClub.shopPlacements?.[garment.id] ||
            garment.placement ||
            defaultPlacement(),
        };
        const blob = await createProductExportBlob(
          activeClub,
          garmentForClub,
          variant,
          exportSize,
          batchFormat
        );

        const baseFilename = buildProductFilename(
          activeClub,
          garmentForClub,
          variant,
          exportSize,
          batchFormat
        );
        let filename = baseFilename;
        let suffix = 2;

        while (usedFilenames.has(filename)) {
          const extensionIndex = baseFilename.lastIndexOf('.');
          filename =
            `${baseFilename.slice(0, extensionIndex)}-${suffix}${baseFilename.slice(extensionIndex)}`;
          suffix += 1;
        }

        usedFilenames.add(filename);
        files.push({ name: filename, blob });
      }

      setStatus('Building full club shop ZIP...');
      const zipBlob = await createZipBlob(files);
      const zipFilename = `${cleanName(activeClub.name)}-shop-images.zip`;
      downloadBlob(zipBlob, zipFilename);
      setStatus(`Exported ${files.length} images for ${activeClub.name}`);
    } catch (error) {
      console.error(error);
      setStatus('Club shop export failed — no library items were changed');
    } finally {
      setWorking(false);
      endProjectAction();
    }
  }

  async function exportSelectedZip() {
    if (!activeClub || !activeGarment || !activeVariant) {
      setStatus('Choose a club, garment and colour first');
      return;
    }

    const variantsToExport = [activeVariant, ...extraBatchVariants];
    if (variantsToExport.length < 2) {
      setStatus('Tick at least one extra colour to create a ZIP');
      return;
    }

    setWorking(true);
    setStatus(`Preparing ${variantsToExport.length} product images...`);

    try {
      const files = [];
      const usedFilenames = new Set();

      for (let index = 0; index < variantsToExport.length; index += 1) {
        const variant = variantsToExport[index];
        setStatus(
          `Preparing ${variant.name} (${index + 1}/${variantsToExport.length})...`
        );

        const blob = await createProductExportBlob(
          activeClub,
          activeGarment,
          variant,
          exportSize,
          batchFormat
        );

        const baseFilename = buildProductFilename(
          activeClub,
          activeGarment,
          variant,
          exportSize,
          batchFormat
        );
        let filename = baseFilename;
        let suffix = 2;

        while (usedFilenames.has(filename)) {
          const extensionIndex = baseFilename.lastIndexOf('.');
          filename =
            `${baseFilename.slice(0, extensionIndex)}-${suffix}${baseFilename.slice(extensionIndex)}`;
          suffix += 1;
        }

        usedFilenames.add(filename);
        files.push({ name: filename, blob });
      }

      setStatus('Building ZIP archive...');
      const zipBlob = await createZipBlob(files);
      const zipFilename = `${cleanName(activeClub.name)}-${cleanName(activeGarment.name)}-images.zip`;

      downloadBlob(zipBlob, zipFilename);
      setBatchVariantIds([]);
      setStatus(`Exported ${files.length} images to ${zipFilename}`);
    } catch (error) {
      console.error(error);
      setStatus('ZIP export failed — your colour selections have been kept');
    } finally {
      setWorking(false);
    }
  }

  const target = currentTargetPlacement();

  const targetLabel =
    placementTarget === 'garment'
      ? 'Garment'
      : placementTarget === 'badge'
        ? 'Club badge'
        : activeClub?.sponsors?.find(
            (sponsor) => `sponsor:${sponsor.id}` === placementTarget
          )?.name || 'Sponsor';

  const showWarpHandles =
    (placementTarget === 'badge' || placementTarget.startsWith('sponsor:')) &&
    warpEditMode &&
    activeLayerWarp?.enabled &&
    !!activeLayerImageSource;

  const warpCanvasPoints = showWarpHandles
    ? getWarpCanvasPoints()
    : [];

  const warpOutline = warpCanvasPoints.length === 4
    ? [
        warpCanvasPoints[0],
        warpCanvasPoints[1],
        warpCanvasPoints[3],
        warpCanvasPoints[2],
        warpCanvasPoints[0],
      ].map((point) => `${point.x},${point.y}`).join(' ')
    : '';

  const isWorkshopPreviewPage = workflowPage >= 8 && workflowPage <= 10;
  const workflowPreviewStep = isWorkshopPreviewPage ? workflowPage - 7 : workflowPage;

  return (
    <div className={`studio-shell ${(workflowPage === 3 || workflowPage === 10) ? 'page-review' : ''} ${workflowPage === 7 ? 'page-style-guide page-style-guide-7' : workflowPage >= 8 && workflowPage <= 11 ? 'page-style-guide page-style-guide-8' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <div className="brand-copy">
            <div className="brand-name">CLUB KIT STUDIO</div>
          </div>
        </div>

        <div className="topbar-right">
          {window.clubKitDesktop?.isDesktop && desktopLibraryInfo && (
            <div className="library-health-wrap">
              <button
                type="button"
                className={`library-health-indicator library-health-${libraryHealth}`}
                onClick={() => {
                  if (libraryHealth === 'error') verifyDesktopLibrary({ quiet: true });
                }}
                disabled={libraryHealth !== 'error' || projectActionBusy}
                aria-label={libraryHealth === 'error' ? 'Verify image library' : 'Image library status'}
                title={
                  libraryHealth === 'ok'
                    ? 'Portable image library is up to date'
                    : libraryHealth === 'error'
                      ? 'A portable image library issue was detected'
                      : 'Portable image library is updating'
                }
              >
                <span className="library-health-dot" />
                {libraryHealth === 'ok' ? 'LIBRARY UP TO DATE' : libraryHealth === 'error' ? 'LIBRARY ISSUE' : 'LIBRARY WORKING'}
              </button>
              <div className="library-health-hover-menu">
                <button type="button" onClick={() => setLibraryLogOpen(true)}>
                  Open library log
                  {libraryLog.length > 0 && <span>{libraryLog.length}</span>}
                </button>
              </div>
            </div>
          )}
          <details className="project-actions">
            <summary
              className="project-actions-trigger"
              aria-label="Open project actions"
              title="Save, backup or restore project data"
            >
              <span className="project-action-icon">☰</span>
              <span>Project</span>
              <span className="project-actions-chevron" aria-hidden="true">▾</span>
            </summary>
            <div className="project-actions-menu" aria-label="Project actions">
              <button
                type="button"
                className="project-action-button project-save-button"
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  saveWorkspace();
                }}
                disabled={projectActionBusy || isRestoring}
                title="Save all studio data locally"
              >
                <span className="project-action-icon">✓</span>
                <span>Save</span>
              </button>
              {window.clubKitDesktop?.isDesktop && (
                <button
                  type="button"
                  className="project-action-button"
                  onClick={(event) => {
                    event.currentTarget.closest('details')?.removeAttribute('open');
                    chooseDesktopLibraryFolder();
                  }}
                  disabled={projectActionBusy || isRestoring}
                  title="Choose or create your portable image library folder"
                >
                  <span className="project-action-icon">▣</span>
                  <span>{desktopLibraryInfo ? 'Change image library' : 'Choose image library'}</span>
                </button>
              )}
              {window.clubKitDesktop?.isDesktop && desktopLibraryInfo && (
                <button
                  type="button"
                  className="project-action-button"
                  onClick={(event) => {
                    event.currentTarget.closest('details')?.removeAttribute('open');
                    verifyDesktopLibrary();
                  }}
                  disabled={projectActionBusy || isRestoring}
                  title="Check that library files exist and match their recorded hashes"
                >
                  <span className="project-action-icon">✓</span>
                  <span>Verify image library</span>
                </button>
              )}
              <button
                type="button"
                className="project-action-button"
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  backupWorkspace();
                }}
                disabled={projectActionBusy || isRestoring}
                title="Download a full project backup"
              >
                <span className="project-action-icon">↓</span>
                <span>Backup</span>
              </button>
              <button
                type="button"
                className="project-action-button"
                onClick={(event) => {
                  event.currentTarget.closest('details')?.removeAttribute('open');
                  backupFileInputRef.current?.click();
                }}
                disabled={projectActionBusy || isRestoring}
                title="Restore a project backup"
              >
                <span className="project-action-icon">↑</span>
                <span>Restore</span>
              </button>
              <div className="project-actions-version">STUDIO 1.4</div>
            </div>
          </details>
          <input
            ref={backupFileInputRef}
            className="project-backup-input"
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              const selectedFile = event.target.files?.[0];
              if (selectedFile) importWorkspaceBackup(selectedFile);
            }}
            aria-label="Choose a project backup to restore"
          />
          
        </div>
      </header>

      {libraryLogOpen && (
        <div className="library-log-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setLibraryLogOpen(false);
        }}>
          <section className="library-log-panel" role="dialog" aria-modal="true" aria-labelledby="library-log-title">
            <div className="library-log-heading">
              <div><span className="eyebrow">IMAGE LIBRARY</span><h2 id="library-log-title">Library log</h2></div>
              <button type="button" onClick={() => setLibraryLogOpen(false)} aria-label="Close library log">×</button>
            </div>
            {libraryLog.length ? (
              <div className="library-log-list">
                {libraryLog.map((entry, index) => (
                  <article className="library-log-entry" key={`${entry.source}-${entry.status}-${entry.name}-${index}`}>
                    <div className="library-log-entry-top"><strong>{entry.name}</strong><span>{entry.status}</span></div>
                    <small>{entry.source}</small><p>{entry.details}</p>
                  </article>
                ))}
              </div>
            ) : <p className="library-log-empty">No library problems are currently recorded.</p>}
            <div className="library-log-actions">
              <button type="button" onClick={() => verifyDesktopLibrary({ quiet: true })} disabled={projectActionBusy}>Run check again</button>
              <button type="button" onClick={() => setLibraryLogOpen(false)}>Close</button>
            </div>
          </section>
        </div>
      )}

      <nav
        className={`workflow-steps ${workflowPage >= 4 && !isWorkshopPreviewPage ? 'club-setup-nav-hidden' : ''}`}
        aria-label="Club shop workflow"
      >
        {(isWorkshopPreviewPage ? workflowPreviewStep > 1 : workflowPage > 1) && (
          <button
            type="button"
            className="workflow-back-button"
            onClick={() => {
              if (isWorkshopPreviewPage) {
                setWorkflowPage((current) => Math.max(8, current - 1));
                return;
              }
              if (workflowPage === 3) {
                returningReviewSelectionRef.current = {
                  clubId: activeClubId,
                  garmentId: activeGarmentId,
                  variantId: activeVariantId,
                };
              } else {
                returningReviewSelectionRef.current = null;
              }
              setWorkflowPage((current) => Math.max(1, current - 1));
            }}
            aria-label="Go back one step"
          >
            <span aria-hidden="true">←</span>
            Back
          </button>
        )}
        <button
          type="button"
          className={`workflow-step ${workflowPreviewStep === 1 ? 'active' : workflowPreviewStep > 1 ? 'complete' : ''}`}
          aria-current={workflowPreviewStep === 1 ? 'step' : undefined}
          onClick={() => {
            if (isWorkshopPreviewPage) {
              setWorkflowPage(8);
              return;
            }
            returningReviewSelectionRef.current = null;
            setWorkflowPage(1);
          }}
        >
          <span>1</span><strong>Choose club</strong>
        </button>
        <div className={`workflow-step-line ${workflowPreviewStep > 1 ? 'complete' : ''}`} />
        <button
          type="button"
          className={`workflow-step ${workflowPreviewStep === 2 ? 'active' : workflowPreviewStep > 2 ? 'complete' : ''}`}
          disabled={!isWorkshopPreviewPage && !activeClub}
          aria-current={workflowPreviewStep === 2 ? 'step' : undefined}
          onClick={() => {
            if (isWorkshopPreviewPage) {
              setWorkflowPage(9);
              return;
            }
            if (workflowPage === 3) {
              returningReviewSelectionRef.current = {
                clubId: activeClubId,
                garmentId: activeGarmentId,
                variantId: activeVariantId,
              };
            }
            continueToGarments();
          }}
        >
          <span>2</span><strong>Choose garments</strong>
        </button>
        <div className={`workflow-step-line ${workflowPreviewStep > 2 ? 'complete' : ''}`} />
        <button
          type="button"
          className={`workflow-step ${workflowPreviewStep === 3 ? 'active' : ''}`}
          disabled={!isWorkshopPreviewPage && (!activeClub || workflowPage === 3)}
          aria-current={workflowPreviewStep === 3 ? 'step' : undefined}
          onClick={() => {
            if (isWorkshopPreviewPage) {
              setWorkflowPage(10);
              return;
            }
            continueToReview();
          }}
        >
          <span>3</span><strong>Review &amp; export</strong>
        </button>
      </nav>

      {workflowPage === 4 ? (
        <main className="club-setup-stage">
          <div className="club-setup-header">
            <div>
              <span className="eyebrow">CLUB PRESET</span>
              <h1>{clubDraft?.id ? 'EDIT CLUB SETUP' : 'NEW CLUB SETUP'}</h1>
              <p>Set up the club identity, artwork, sponsors and kit colours.</p>
            </div>
            <div className="club-setup-header-actions">
              <button
                type="button"
                className="workflow-secondary-button"
                onClick={cancelClubSetup}
                disabled={clubDraftSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="workflow-primary-button"
                onClick={saveClubSetup}
                disabled={clubDraftSaving || !clubDraft?.name?.trim()}
              >
                {clubDraftSaving ? 'Saving…' : 'Save Club'}
              </button>
            </div>
          </div>

          {clubDraft && (
            <div className="club-setup-grid">
              <div className="club-setup-form-list">
                <section className="club-setup-card club-setup-details">
                <div className="club-setup-card-heading">
                  <span>01</span>
                  <div>
                    <h2>Club details</h2>
                    <p>Give this club preset a name.</p>
                  </div>
                </div>
                <label className="club-setup-field">
                  <span>CLUB NAME</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={clubDraft.name || ''}
                    onChange={(event) => updateClubDraft('name', event.target.value)}
                    placeholder="Enter club name..."
                    autoFocus
                  />
                </label>
              </section>

              <section className="club-setup-card club-setup-artwork">
                <div className="club-setup-card-heading">
                  <span>02</span>
                  <div>
                    <h2>Club artwork</h2>
                    <p>Your background is generated from the first kit's colours. Add the club badge and sponsor logos.</p>
                  </div>
                </div>

                <div className="club-setup-upload-grid">
                  <div className="club-setup-upload-wrap">
                    <label className="club-setup-upload-card">
                      {clubDraft.badge ? (
                        <img className="club-setup-badge-preview" src={clubDraft.badge} alt="Club badge preview" />
                      ) : (
                        <span className="club-setup-upload-placeholder"> <span aria-hidden="true">◇</span>Club badge</span>
                      )}
                      <span className="club-setup-upload-caption">
                        <strong>{clubDraft.badge ? 'Replace badge' : 'Upload badge'}</strong>
                        <small>{clubDraft.badge ? 'Image selected' : 'Club crest or logo'}</small>
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          if (file) uploadClubDraftImage('badge', file);
                          event.target.value = '';
                        }}
                      />
                    </label>
                    {clubDraft.badge && (
                      <button type="button" className="club-setup-remove-image" onClick={() => removeClubDraftImage('badge')}>
                        Remove badge
                      </button>
                    )}
                  </div>
                </div>

                <div className="club-setup-sponsors-heading">
                  <div>
                    <h3>Sponsor logos</h3>
                    <p>{(clubDraft.sponsors || []).length} sponsors added</p>
                  </div>
                  <label className="club-setup-add-sponsor">
                    + Add sponsors
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => {
                        const files = Array.from(event.target.files || []);
                        if (files.length) addClubDraftSponsors(files);
                        event.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {(clubDraft.sponsors || []).length ? (
                  <div className="club-setup-sponsor-list">
                    {clubDraft.sponsors.map((sponsor) => (
                      <div className="club-setup-sponsor-row" key={sponsor.id}>
                        <img src={sponsor.image} alt="" />
                        <input
                          type="text"
                          value={sponsor.name || ''}
                          maxLength={60}
                          onChange={(event) => updateClubDraftSponsor(sponsor.id, event.target.value)}
                          aria-label="Sponsor name"
                        />
                        <button
                          type="button"
                          onClick={() => removeClubDraftSponsor(sponsor.id)}
                          title="Remove sponsor"
                          aria-label={`Remove ${sponsor.name || 'sponsor'}`}
                        >×</button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="club-setup-empty">No sponsors added yet. You can add as many as you need.</p>
                )}
              </section>

              <section className="club-setup-card club-setup-kits">
                <div className="club-setup-card-heading">
                  <span>03</span>
                  <div>
                    <h2>Team colours</h2>
                    <p>Start with one kit. Add Away, Third or any extra kits when needed.</p>
                  </div>
                </div>

                <div className="club-setup-kit-list">
                  {(clubDraft.kitColours?.length ? clubDraft.kitColours : [createDefaultKitColour()]).map((kit, index) => (
                    <article className="club-setup-kit-card" key={kit.id}>
                      <div className="club-setup-kit-heading">
                        <span className="club-setup-kit-number">{index + 1}</span>
                        <input
                          type="text"
                          value={kit.name || ''}
                          maxLength={30}
                          onChange={(event) => updateClubDraftKit(kit.id, 'name', event.target.value)}
                          aria-label={`Kit ${index + 1} name`}
                        />
                        {clubDraft.kitColours.length > 1 && (
                          <button
                            type="button"
                            className="club-setup-remove-kit"
                            onClick={() => removeClubDraftKit(kit.id)}
                            title="Remove kit"
                            aria-label={`Remove ${kit.name || 'kit'}`}
                          >×</button>
                        )}
                      </div>
                      <div className="club-setup-kit-colours">
                        <label>
                          <span>PRIMARY COLOUR</span>
                          <span className="club-setup-colour-input">
                            <input
                              type="color"
                              value={kit.primary || '#263b30'}
                              onChange={(event) => updateClubDraftKit(kit.id, 'primary', event.target.value)}
                            />
                            <code>{(kit.primary || '#263b30').toUpperCase()}</code>
                          </span>
                        </label>
                        <label>
                          <span>SECONDARY COLOUR</span>
                          <span className="club-setup-colour-input">
                            <input
                              type="color"
                              value={kit.secondary || '#ffffff'}
                              onChange={(event) => updateClubDraftKit(kit.id, 'secondary', event.target.value)}
                            />
                            <code>{(kit.secondary || '#ffffff').toUpperCase()}</code>
                          </span>
                        </label>
                      </div>
                    </article>
                  ))}
                </div>

                <button
                  type="button"
                  className="club-setup-add-kit"
                  onClick={addClubDraftKit}
                >
                  + Add another kit
                </button>
                </section>
              </div>

              <aside className="club-brand-preview-panel" aria-live="polite">
                <div className="club-brand-preview-heading">
                  <h2>Club branding</h2>
                  <span className="eyebrow club-brand-preview-label">LIVE PREVIEW</span>
                </div>

                <div className="club-brand-preview-hero club-brand-preview-generated">
                  <canvas
                    ref={clubBrandPreviewRef}
                    className="club-brand-preview-canvas"
                    width={CANVAS_SIZE}
                    height={CANVAS_SIZE}
                    role="img"
                    aria-label="Square club background preview with the club badge in the top-left corner"
                  />
                </div>

                <section className="club-brand-preview-section">
                  <div className="club-brand-preview-section-heading">
                    <h3>Sponsors</h3>
                    <span>{(clubDraft.sponsors || []).length}</span>
                  </div>
                  {(clubDraft.sponsors || []).length ? (
                    <div className="club-brand-preview-sponsors">
                      {clubDraft.sponsors.map((sponsor) => (
                        <div className="club-brand-preview-sponsor" key={sponsor.id}>
                          <div>
                            <img src={sponsor.image} alt="" />
                          </div>
                          <small>{sponsor.name || 'Sponsor'}</small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="club-brand-preview-empty">Sponsor logos will appear here as you add them.</p>
                  )}
                </section>

                <section className="club-brand-preview-section club-brand-preview-kits">
                  <div className="club-brand-preview-section-heading">
                    <h3>Team colours</h3>
                    <span>{(clubDraft.kitColours || []).length} {(clubDraft.kitColours || []).length === 1 ? 'kit' : 'kits'}</span>
                  </div>
                  {(clubDraft.kitColours || []).map((kit, index) => (
                    <div className="club-brand-preview-kit" key={kit.id}>
                      <div
                        className="club-brand-preview-shirt"
                        style={{
                          '--kit-primary': kit.primary || '#263b30',
                          '--kit-secondary': kit.secondary || '#ffffff',
                        }}
                        aria-hidden="true"
                      >
                        <span />
                      </div>
                      <div className="club-brand-preview-kit-copy">
                        <strong>{kit.name || `Kit ${index + 1}`}</strong>
                        <div className="club-brand-preview-swatches">
                          <span style={{ backgroundColor: kit.primary || '#263b30' }} />
                          <span style={{ backgroundColor: kit.secondary || '#ffffff' }} />
                        </div>
                      </div>
                      <small>{(kit.primary || '#263b30').toUpperCase()} / {(kit.secondary || '#ffffff').toUpperCase()}</small>
                    </div>
                  ))}
                </section>

              </aside>
            </div>
          )}
        </main>
      ) : workflowPage === 7 ? (
        <main className={`workflow-stage style-guide-stage style-guide-stage-${workflowPage}`}>
          <header className="style-guide-heading">
            <div>
              <span className="eyebrow">MONOLITH / DESIGN SYSTEM</span>
              <h1>MONOLITH</h1>
              <p>The locked visual reference: near-black planes, quiet typography, deliberate negative space and precise lime focus keylines.</p>
            </div>
            <div className="style-guide-heading-actions">
              <nav className="style-guide-variant-switcher" aria-label="Monolith workshop pages">
<button type="button" className={`style-guide-variant-button ${workflowPage===7?'active':''}`} onClick={()=>setWorkflowPage(7)}>01 <span>Monolith</span></button>
<button type="button" className={`style-guide-variant-button ${workflowPage===8?'active':''}`} onClick={()=>setWorkflowPage(8)}>02 <span>Page 1</span></button>
<button type="button" className={`style-guide-variant-button ${workflowPage===9?'active':''}`} onClick={()=>setWorkflowPage(9)}>03 <span>Page 2</span></button>
<button type="button" className={`style-guide-variant-button ${workflowPage===10?'active':''}`} onClick={()=>setWorkflowPage(10)}>04 <span>Page 3</span></button>
<button type="button" className={`style-guide-variant-button ${workflowPage===11?'active':''}`} onClick={()=>setWorkflowPage(11)}>05 <span>Page 4</span></button>
              </nav>
              <button type="button" className="workflow-secondary-button" onClick={() => setWorkflowPage(1)}>
                ← Back to Page 1
              </button>
            </div>
          </header>

          {/* Typography inventory: these are the existing CSS text treatments, not separate saved user presets. */}
          <section className="style-guide-section">
            <div className="style-guide-section-heading">
              <div><span className="eyebrow">01 / TYPE SYSTEM</span><h2>Current text styles</h2></div>
              <p>No independent text-preset records currently exist. These samples identify the typography treatments already used by the app.</p>
            </div>
            <div className="style-guide-type-grid">
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-01 · BRAND WORDMARK</span>
                <div className="style-guide-wordmark">CLUB KIT STUDIO</div>
                <p>Bitcount Grid Double · lime accent · reserved for the app identity.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-02 · PAGE TITLE</span>
                <div className="style-guide-page-title">CHOOSE YOUR CLUB SHOP</div>
                <p>Large Poppins heading · medium weight · primary page hierarchy.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-03 · PANEL TITLE</span>
                <div className="style-guide-panel-title">Select Garments</div>
                <p>Poppins bold · compact title for cards and panels.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-04 · SECTION HEADING</span>
                <div className="style-guide-section-title">Club details</div>
                <p>Poppins bold · sub-section title within a larger panel.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-05 · EYEBROW / OVERLINE</span>
                <div className="style-guide-eyebrow">CLUB PRESET · LIVE PREVIEW</div>
                <p>Uppercase, tracked, lime or muted green utility label.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-06 · BODY COPY</span>
                <div className="style-guide-body">Open an existing club shop or create a new club preset to get started.</div>
                <p>Regular/light Poppins · readable supporting description.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-07 · HELPER / CAPTION</span>
                <div className="style-guide-helper">Your background is generated from the first kit's colours.</div>
                <p>Small muted green copy for hints, empty states and secondary context.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-08 · FIELD LABEL</span>
                <div className="style-guide-field-label">PRIMARY COLOUR</div>
                <p>Uppercase, compact and tracked · used above inputs and controls.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-09 · CONTROL / BUTTON</span>
                <button type="button" className="workflow-primary-button">Save changes <span aria-hidden="true">→</span></button>
                <p>Compact semibold Poppins · clear action contrast.</p>
              </article>
              <article className="style-guide-type-sample">
                <span className="style-guide-token">TYPE-10 · DATA / CODE</span>
                <code className="style-guide-code">#B5CC46 · 1200 × 1200</code>
                <p>Monospaced or tabular data for values, dimensions and colour codes.</p>
              </article>
            </div>
          </section>

          {/* Each sample below reuses an existing app panel class; the note records its current purpose. */}
          <section className="style-guide-section">
            <div className="style-guide-section-heading">
              <div><span className="eyebrow">02 / PANEL LIBRARY</span><h2>Existing panel types</h2></div>
              <p>Panel surfaces follow screen position: left-side panels keep the highlight at the upper-left; right-side panels mirror it to the upper-right. These examples show the shared panel family.</p>
            </div>
            <div className="style-guide-panel-grid">
              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-01</span><h3>Club Library Panel</h3><code>workflow-club-list-panel</code></div>
                <div className="workflow-club-list-panel style-guide-live-panel">
                  <div className="workflow-club-list-toolbar"><input className="workflow-club-search" value="Search club shops..." readOnly aria-label="Search example"/><span className="workflow-count">2 clubs</span></div>
                  <div className="workflow-club-grid">
                    <article className="workflow-club-card selected"><div className="workflow-club-select"><span className="workflow-club-avatar">N</span><span className="workflow-club-copy"><strong>Northside FC</strong><small>4 garments in shop</small></span><span className="workflow-selected-mark">✓</span></div></article>
                    <article className="workflow-club-card"><div className="workflow-club-select"><span className="workflow-club-avatar">R</span><span className="workflow-club-copy"><strong>Riverside United</strong><small>2 garments in shop</small></span></div></article>
                  </div>
                </div>
                <p className="style-guide-note"><strong>Note:</strong> Large Page 1 content container for browsing and selecting existing clubs. Preserve the approved Luminous bevel treatment.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-02</span><h3>Action / Create Panel</h3><code>workflow-create-panel-compact</code></div>
                <aside className="workflow-create-panel workflow-create-panel-compact style-guide-live-panel">
                  <div><h2>NEW CLUB</h2><p>Create a new club preset to add it to your club shops.</p></div>
                  <button type="button" className="workflow-secondary-button workflow-create-launch">START</button>
                </aside>
                <p className="style-guide-note"><strong>Note:</strong> Compact companion panel for a single primary action. Should visually belong to the same family as the Club Library Panel.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-03</span><h3>Standard Content Card</h3><code>workflow-card</code></div>
                <section className="workflow-card style-guide-live-panel">
                  <div className="workflow-card-heading"><div><h2>Select Garments</h2><p>Choose the garments you want for this club.</p></div><span className="workflow-count">6 in library</span></div>
                  <div className="style-guide-inline-row"><span className="workflow-garment-icon">◈</span><strong>Training Shirt</strong><span className="workflow-garment-count selected">3 colours selected</span></div>
                </section>
                <p className="style-guide-note"><strong>Note:</strong> General-purpose Page 2 card used for garment library and detail content. Candidate for a shared standard panel token.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-04</span><h3>Garment Row Card</h3><code>workflow-garment-card</code></div>
                <article className="workflow-garment-card focused style-guide-live-panel">
                  <span className="workflow-garment-icon">◈</span><span><strong>Training Shirt</strong></span><span className="workflow-garment-count selected">In shop</span>
                </article>
                <p className="style-guide-note"><strong>Note:</strong> Repeated selectable row, not a full content container. Keep its density and selected state distinct from standard cards.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-05</span><h3>Inline Management Panel</h3><code>workflow-garment-edit-panel</code></div>
                <div className="workflow-garment-edit-panel style-guide-live-panel">
                  <div className="workflow-garment-edit-heading"><strong>MANAGE GARMENT LIST</strong><span>2 selected</span></div>
                  <div className="style-guide-inline-row"><span className="style-guide-check">✓</span><span>Training Shirt</span><span className="workflow-garment-edit-count">3 colours</span></div>
                  <div className="style-guide-inline-row"><span className="style-guide-check">✓</span><span>Match Shorts</span><span className="workflow-garment-edit-count">2 colours</span></div>
                </div>
                <p className="style-guide-note"><strong>Note:</strong> Nested, denser utility surface inside another card. Should read as a subordinate level, not compete with its parent.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-06</span><h3>Setup Form Card</h3><code>club-setup-card</code></div>
                <section className="club-setup-card style-guide-live-panel">
                  <div className="club-setup-card-heading"><span>01</span><div><h2>Club details</h2><p>Give this club preset a name.</p></div></div>
                  <label className="club-setup-field"><span>CLUB NAME</span><input value="Northside FC" readOnly aria-label="Club name example"/></label>
                </section>
                <p className="style-guide-note"><strong>Note:</strong> Numbered form section used during club setup. Its hierarchy comes from the step marker, heading and field spacing.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-07</span><h3>Live Preview Panel</h3><code>club-brand-preview-panel</code></div>
                <aside className="club-brand-preview-panel style-guide-live-panel">
                  <div className="club-brand-preview-heading"><h2>Club branding</h2><span className="eyebrow club-brand-preview-label">LIVE PREVIEW</span></div>
                  <div className="club-brand-preview-hero club-brand-preview-generated style-guide-preview-placeholder"><span>PREVIEW CANVAS</span></div>
                  <div className="club-brand-preview-section-heading"><h3>Team colours</h3><span>2 kits</span></div>
                </aside>
                <p className="style-guide-note"><strong>Note:</strong> Sticky preview surface pairing live visual output with supporting information. The canvas itself keeps its white background.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-08</span><h3>Dialog / Utility Panel</h3><code>library-log-panel</code></div>
                <section className="library-log-panel style-guide-dialog-sample">
                  <div className="library-log-heading"><div><span className="eyebrow">IMAGE LIBRARY</span><h2>Library log</h2></div><span className="style-guide-close">×</span></div>
                  <div className="library-log-list"><div className="library-log-entry"><div className="library-log-entry-top"><strong>Example asset check</strong><span>ISSUE</span></div><small>Images / Garments</small><p>A missing file would be described here with enough context to diagnose it.</p></div></div>
                  <div className="library-log-actions"><button type="button">Close</button></div>
                </section>
                <p className="style-guide-note"><strong>Note:</strong> Elevated utility/dialog surface. Retain stronger separation from the page and a clear header/footer structure.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-09</span><h3>Empty State Panel</h3><code>workflow-empty</code></div>
                <div className="workflow-empty compact style-guide-empty-sample"><strong>No club shops yet</strong><span>Set up your first club to start its shop.</span></div>
                <p className="style-guide-note"><strong>Note:</strong> Not a content card; a dashed empty-state boundary used when a collection has no items.</p>
              </article>
            </div>
            <p className="style-guide-note"><strong>PRODUCT IMAGE RULE:</strong> Keep garment and colourway thumbnail image wells, their immediate parent rows/cards, and the product-preview canvas on a flat near-black <code>#090b09</code> surface with no gradient. This applies to the garment and colourway rows in the library and edit lists as well as the image holders themselves. Do not carry the panel gradient into either the image well or its thumbnail-row/card parent. Larger surrounding panels remain separate: left-side panels keep the Luminous highlight at upper-left; right-side panels mirror it to upper-right.</p>
          </section>
          <section className="style-guide-section style-guide-control-section">
            <div className="style-guide-section-heading">
              <div><span className="eyebrow">03 / CONTROL LIBRARY</span><h2>Interactive elements</h2></div>
              <p>Reference examples for the control families used by the workflow. Samples show representative normal, selected, focus and disabled states without triggering app actions.</p>
            </div>
            <div className="style-guide-panel-grid style-guide-control-grid">
              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-01</span><h3>Text entry</h3><code>search · text · number</code></div>
                <div className="style-guide-control-fields">
                  <label className="style-guide-control-field"><span className="style-guide-field-label">SEARCH / TEXT</span><input className="workflow-club-search style-guide-control-input is-focused" type="search" value="Search club shops..." readOnly aria-label="Search field example"/></label>
                  <label className="style-guide-control-field"><span className="style-guide-field-label">CLUB NAME</span><input className="style-guide-control-input" type="text" value="Northside FC" readOnly aria-label="Text field example"/></label>
                  <label className="style-guide-control-field"><span className="style-guide-field-label">PRECISE VALUE</span><input className="precision-number style-guide-control-input style-guide-control-number" type="number" value="1200" readOnly aria-label="Number field example"/></label>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Near-black fill, fine dark green-grey border, 2px corners, pale text, muted placeholder and a quiet focus border. Preserve each field's own dimensions.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-02</span><h3>Selection controls</h3><code>select · checkbox</code></div>
                <div className="style-guide-control-fields">
                  <label className="style-guide-control-field"><span className="style-guide-field-label">EDITING LAYER</span><select className="style-guide-control-select" defaultValue="badge" aria-label="Select example"><option value="badge">Club badge</option><option value="sponsor">Sponsor logo</option></select></label>
                  <label className="style-guide-control-check"><input type="checkbox" defaultChecked disabled/><span>Include in this shop</span></label>
                  <label className="style-guide-control-check"><input type="checkbox" disabled/><span>Optional setting</span></label>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Use the same restrained palette and lime accent, but retain the correct native interaction and a clear checked/unchecked state.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-03</span><h3>Range and colour</h3><code>range · colour input</code></div>
                <div className="style-guide-control-fields">
                  <label className="style-guide-control-field"><span className="style-guide-field-label">LAYER SIZE</span><input className="style-guide-control-range" type="range" min="30" max="350" defaultValue="210" aria-label="Range example"/></label>
                  <label className="style-guide-control-colour"><span className="style-guide-field-label">KIT COLOUR</span><input type="color" defaultValue="#b5cc46" aria-label="Colour picker example"/><code>#B5CC46</code></label>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Sliders use a slim track and the brand lime for progress/thumb emphasis. Colour inputs show the actual colour clearly and remain distinct from text fields.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-04</span><h3>File upload</h3><code>upload-dropzone</code></div>
                <label className="upload-dropzone style-guide-control-upload">
                  <span className="upload-plus">+</span><strong>Upload garment colour</strong><small>PNG, JPG or WebP image</small>
                  <input type="file" accept="image/*" disabled aria-label="Disabled upload example"/>
                </label>
                <p className="style-guide-note"><strong>Rule:</strong> A clear, spacious drop target with a fine dashed boundary, simple upload symbol and concise file guidance. Keep uploaded image previews on their separate flat surface.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-05</span><h3>Action buttons</h3><code>primary · secondary · Hero · utility · destructive</code></div>
                <div className="style-guide-control-buttons">
                  <button type="button" className="workflow-primary-button">Save changes</button>
                  <button type="button" className="workflow-secondary-button">Cancel</button>
                  <button type="button" className="style-guide-control-hero"><span>START</span></button>
                  <button type="button" className="toolbar-button">Undo</button>
                  <button type="button" className="style-guide-control-danger">×</button>
                  <button type="button" className="workflow-primary-button" disabled>Unavailable</button>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Keep primary, secondary, Hero, utility and destructive actions distinct. Hover/press effects are subtle; the shimmer belongs only to Hero. Disabled actions must remain visibly unavailable.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-06</span><h3>Workflow navigation</h3><code>workflow-step · progress line</code></div>
                <div className="style-guide-control-steps">
                  <span className="workflow-step complete"><span>1</span><strong>Choose club</strong></span>
                  <div className="workflow-step-line complete"/>
                  <span className="workflow-step active"><span>2</span><strong>Garments</strong></span>
                  <div className="workflow-step-line"/>
                  <span className="workflow-step"><span>3</span><strong>Review</strong></span>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Completed and active steps use the lime accent; future steps stay muted. Keep step labels readable and the connecting line understated.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-07</span><h3>Counts and status</h3><code>count · selected · library health</code></div>
                <div className="style-guide-control-status">
                  <span className="workflow-count">6 in library</span>
                  <span className="workflow-garment-count selected">3 selected</span>
                  <span className="library-health-indicator library-health-ok"><i className="library-health-dot"/>READY</span>
                  <span className="library-health-indicator library-health-working"><i className="library-health-dot"/>WORKING</span>
                  <span className="library-health-indicator library-health-error"><i className="library-health-dot"/>ISSUE</span>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Small counts remain quiet and pill-shaped. Health states use green for ready, amber for working and red for an issue, always with a text label as well as colour.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-08</span><h3>Accordion panel toggle</h3><code>accordion-panel-toggle</code></div>
                <div className="style-guide-control-accordion-wrap">
                  <section className="panel-section inspector-panel style-guide-control-accordion-panel">
                    <h3 className="inspector-accordion-title">POSITION &amp; SIZE</h3>
                    <div className="inspector-accordion-content" id="style-guide-accordion-content">
                      <p>Expandable settings and secondary controls sit within the parent panel without creating another full panel level.</p>
                    </div>
                  </section>
                  <button
                    type="button"
                    className="accordion-panel-toggle"
                    aria-expanded={true}
                    aria-controls="style-guide-accordion-content"
                    aria-label="Collapse Position and Size example"
                  >
                    <span aria-hidden="true" />
                  </button>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Keep the trigger outside, directly below and flush against its panel edge. Use a 22px-high button at 95% of the panel width, centered beneath it. Draw the lime chevron with CSS and position its own visible shape at the exact horizontal and vertical centre; rotate the same shape 180° for the opposite state instead of relying on font glyph metrics. Retain the flat <code>#090b09</code> finish, <code>1px #30362c</code> border, <code>2px</code> corners, restrained hover/press feedback and visible keyboard focus ring.</p>
              </article>
              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-09</span><h3>On / off toggle</h3><code>badge-warp-toggle</code></div>
                <div className="style-guide-control-toggle-row">
                  <button type="button" className="badge-warp-toggle enabled"><span>Badge Warp</span><strong>ON</strong></button>
                  <button type="button" className="badge-warp-toggle"><span>Badge Warp</span><strong>OFF</strong></button>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Keep a clear label and explicit ON/OFF state. Enabled uses the lime accent; disabled remains readable and subdued.</p>
              </article>

              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-10</span><h3>Menu / popover</h3><code>project-actions</code></div>
                <div className="style-guide-control-menu-wrap">
                  <details className="project-actions style-guide-control-project-menu" open>
                    <summary className="project-actions-trigger"><span className="project-action-icon">☰</span><span>Project</span><span className="project-actions-chevron">▾</span></summary>
                    <div className="project-actions-menu">
                      <button type="button" className="project-action-button"><span>✓</span><span>Save</span></button>
                      <button type="button" className="project-action-button"><span>▣</span><span>Choose image library</span></button>
                      <button type="button" className="project-action-button"><span>↶</span><span>Restore backup</span></button>
                    </div>
                  </details>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Anchor the menu to its trigger, keep the surface distinct from the page, align actions consistently and close it after an action is chosen.</p>
              </article>
            </div>
            <p className="style-guide-note"><strong>TEXT FIELD STANDARD:</strong> The Page 1 club-list search field is the reference for mock Pages 2 and 3: <code>#090b09</code> fill, <code>#30362c</code> border, <code>2px</code> corners, <code>#f0f1ec</code> text, <code>#777f70</code> placeholder and a restrained <code>#454c3e</code> focus border. Keep role-specific dimensions.</p>
          <section className="style-guide-section style-guide-media-section">
            <div className="style-guide-section-heading">
              <div><span className="eyebrow">04 / IMAGE &amp; MEDIA</span><h2>Artwork surfaces</h2></div>
              <p>Image wells, product canvases, badges and colour swatches are media elements, not structural panels. Keep their surfaces and fit behaviour distinct.</p>
            </div>
            <div className="style-guide-panel-grid style-guide-media-grid">
              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">MEDIA-01</span><h3>Garment thumbnail and product canvas</h3><code>workflow-garment-icon · product-canvas</code></div>
                <div className="style-guide-media-surfaces">
                  <div className="style-guide-media-thumbnail"><span>◈</span><small>GARMENT THUMBNAIL</small></div>
                  <div className="style-guide-media-canvas"><span>◈</span><small>PRODUCT PREVIEW</small></div>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Both surfaces stay flat near-black <code>#090b09</code>, with no panel gradient or ambient glow. Contain artwork without cropping; keep transparent image backgrounds transparent.</p>
              </article>
              <article className="style-guide-sample">
                <div className="style-guide-sample-meta"><span className="style-guide-token">MEDIA-02</span><h3>Club identity and kit swatches</h3><code>club avatar · colour swatches</code></div>
                <div className="style-guide-media-brand">
                  <span className="workflow-club-avatar">N</span>
                  <div className="style-guide-media-brand-copy"><strong>Northside FC</strong><small>Club badge / identity</small></div>
                  <div className="style-guide-media-swatches"><i/><i/><i/></div>
                </div>
                <p className="style-guide-note"><strong>Rule:</strong> Keep avatars circular and legible at small sizes. Swatches are simple, accurately coloured chips; they do not inherit the panel gradient.</p>
              </article>
            </div>
          </section>

            <p className="style-guide-note"><strong>PANEL GEOMETRY &amp; EXCEPTIONS:</strong> Structural Monolith panels use square <code>2px</code> corners, a fine muted lime/green rim and subtle edge glow over the approved Luminous bevel. Right-side panels mirror the upper-left highlight to the upper-right. This does not apply to intentionally pill-shaped counters, circular avatars or flat near-black product image wells and canvas.</p>
          </section>
          <section className="style-guide-section style-guide-motion-section">
            <div className="style-guide-section-heading">
              <div><span className="eyebrow">05 / MOTION SYSTEM</span><h2>Page entry</h2></div>
              <p>The default opening treatment for app pages: quiet, brief and consistent. Use it for the page heading and main content, not every individual control.</p>
            </div>
            <article className="style-guide-motion-demo" aria-label="Page entry animation example">
              <div className="style-guide-motion-heading">
                <span className="style-guide-token">MOTION-01 · PAGE HEADING</span>
                <strong>CHOOSE YOUR CLUB SHOP</strong>
                <small>Fade in · settle upward 4px · 240ms</small>
              </div>
              <div className="style-guide-motion-content">
                <span className="style-guide-token">MAIN CONTENT · 35MS LATER</span>
                <div className="style-guide-motion-lines"><i /><i /><i /></div>
                <small>Fade in · settle upward 4px · 280ms</small>
              </div>
            </article>
            <p className="style-guide-note"><strong>Standard:</strong> ease-out, one-time entrance; heading first, content just behind. No bounce, glow or looping. Disable the animation when <code>prefers-reduced-motion: reduce</code> is active.</p>
            <div className="style-guide-shimmer-reference">
              <div>
                <span className="style-guide-token">MOTION-02 · ACTION SHIMMER</span>
                <p>One narrow highlight sweeps across the action in about 4 seconds, then rests before repeating on a 10-second cycle.</p>
              </div>
              <button type="button" className="style-guide-shimmer-demo"><span>START</span></button>
            </div>
            <p className="style-guide-note"><strong>Standard:</strong> use sparingly on a primary start action. Keep the highlight soft, preserve the button's normal contrast, and disable it for reduced-motion preferences.</p>
          </section>
          <footer className="style-guide-footer">
            <strong>WORKING RULE</strong>
            <span>Agree the named treatments here first. Then apply them across the app in focused passes, verify each pass, and only after that remove CSS selectors proven to be unused.</span>
          </footer>
        </main>
      ) : workflowPage === 8 ? (
        <>
          
          <main className="workflow-stage club-stage monolith-live-copy" inert>
          <header className="workflow-club-page-heading">
            <button type="button" className="style-guide-launch" onClick={() => setWorkflowPage(7)}>
              <span aria-hidden="true">✳</span> MONOLITH WORKSHOP
            </button>
            <h1>CHOOSE YOUR CLUB SHOP</h1>
            <p>Open an existing club shop or create a new club preset to get started.</p>
          </header>

          <div className="workflow-club-content">
            <section className="workflow-club-list-area" aria-label="Existing club shops">
              <div className="workflow-club-list-panel">
                <div className="workflow-club-list-toolbar">
                  <input
                    className="workflow-club-search"
                    type="search"
                    value={clubSearch}
                    onChange={(event) => setClubSearch(event.target.value)}
                    placeholder="Search club shops..."
                    aria-label="Search club shops by name"
                  />
                  <button
                    type="button"
                    className="workflow-club-library-edit"
                    onClick={() => setClubEditListOpen(true)}
                    aria-haspopup="dialog"
                    aria-expanded={clubEditListOpen}
                  >EDIT CLUBS</button>
                  
                  <button
                    type="button"
                    key={activeClubId || 'no-active-club'}
                    className="workflow-primary-button workflow-continue-button workflow-garment-continue workflow-page-one-continue-hidden"
                    disabled={!activeClub}
                    onClick={continueToGarments}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="workflow-garment-continue-label">Continue<br />to garments</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
                <div className="workflow-club-list-scroll">
                  {filteredClubs.length ? (
                    <div className="workflow-club-grid">
                      {filteredClubs.map((club) => (
                        <article
                          className={`workflow-club-card ${activeClubId === club.id ? 'selected' : ''}`}
                          key={club.id}
                        >
                          <button
                            type="button"
                            className="workflow-club-select"
                            onClick={() => setActiveClubId(club.id)}
                          >
                            <span className="workflow-club-avatar">
                              {club.badge
                                ? <img src={club.badge} alt="" />
                                : club.name?.slice(0, 1).toUpperCase() || 'C'}
                            </span>
                            <span className="workflow-club-copy">
                              <strong>{club.name}</strong>
                              <small>{Object.values(club.shopVariantIds || {}).filter((ids) => Array.isArray(ids) && ids.length).length} garments in shop</small>
                            </span>
                            {activeClubId === club.id && <span className="workflow-selected-mark">✓</span>}
                          </button>
                          <button
                            type="button"
                            className="workflow-card-delete"
                            onClick={() => removeClub(club.id)}
                            title={`Delete ${club.name}`}
                            aria-label={`Delete ${club.name}`}
                          ><span className="workflow-delete-x" aria-hidden="true" /></button>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="workflow-empty compact">
                      <strong>{clubs.length ? 'No matching club shops' : 'No club shops yet'}</strong>
                      <span>{clubs.length ? 'Try another club name.' : 'Set up your first club to start its shop.'}</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <aside className="workflow-create-panel workflow-create-panel-compact">
              <h2>NEW CLUB</h2>
              <p>Create a new club preset to add it to your club shops.</p>
              <button
                type="button"
                className="workflow-secondary-button workflow-create-launch monolith-button-hero"
                onClick={() => openClubSetup()}
              >
                <span className="workflow-create-launch-label">START</span>
              </button>
            </aside>
          </div>
        


</main>
          <footer className="monolith-preview-page-footer">01 / CHOOSE YOUR CLUB SHOP <span>VISUAL WORKSHOP COPY · LIVE DATA UNCHANGED</span></footer>
        </>
      ) : workflowPage === 9 ? (
        <>
          
          <main className="workflow-stage garment-stage monolith-live-copy" inert>
          <div className="workflow-page-heading workflow-garment-heading">
            <div>
              <h1>SELECT YOUR BASE GARMENTS</h1>
              <p>Select the garments you want for this club</p>
            </div>
            <div className="workflow-heading-actions workflow-garment-heading-actions">
              <button
                type="button"
                className={`workflow-primary-button workflow-garment-continue ${activeShopGarments.length ? 'has-selection continue-ready' : ''}`}
                disabled={!activeClub || activeShopGarments.length === 0}
                onClick={continueToReview}
              >
                <span className="workflow-garment-continue-label">Customise<br />Garments</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          <div className="workflow-garment-layout">
            <section className="workflow-card workflow-garment-library">
              <div className="workflow-card-heading">
                <div>
                  <h2>Select Garments</h2>
                </div>
                <span className="workflow-count">{garments.length} in library</span>
              </div>

              <div className="workflow-tools-row">
                <div className="workflow-garment-create-row">
                  <input
                    className="workflow-new-garment-input"
                    value={garmentName}
                    onChange={(event) => setGarmentName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') createGarment();
                    }}
                    placeholder="New garment name"
                    aria-label="New garment name"
                  />
                  <button type="button" className="workflow-secondary-button" onClick={createGarment}>
                    + Add New Garment
                  </button>
                </div>
                <input
                  className="workflow-search"
                  type="search"
                  value={garmentSearch}
                  onChange={(event) => setGarmentSearch(event.target.value)}
                  placeholder="Search garments..."
                  aria-label="Search garment library"
                />
              </div>

              <div className="workflow-garment-list">
                {filteredGarments.map((garment) => {
                  const selectedColourCount = (activeShopVariantIds[garment.id] || []).filter(
                    (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
                  ).length;
                  const isInShop = selectedColourCount > 0;
                  const isFocused = activeGarmentId === garment.id;
                  return (
                    <article
                      className={`workflow-garment-card ${isInShop ? 'in-shop' : ''} ${isFocused ? 'focused' : ''}`}
                      key={garment.id}
                    >
                      <button
                        type="button"
                        className="workflow-garment-focus"
                        onClick={() => openGarmentForShop(garment)}
                      >
                        <span className="workflow-garment-icon">
                          {garmentPreviewUrls[garment.id]
                            ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                            : '◈'}
                        </span>
                        <span>
                          <strong>{garment.name}</strong>
                        </span>
                        {isFocused && <span className="workflow-selected-mark">✓</span>}
                      </button>
                      <span className={`workflow-garment-count ${isInShop ? 'selected' : ''}`}>
                        {isInShop
                          ? `${selectedColourCount} colours selected`
                          : 'Choose colours'}
                      </span>
                    </article>
                  );
                })}
                {!garments.length && (
                  <div className="workflow-empty compact">
                    <strong>Your garment library is empty</strong>
                    <span>Create your first garment above.</span>
                  </div>
                )}
                {!!garments.length && !filteredGarments.length && (
                  <div className="workflow-empty compact">
                    <strong>No matching garments</strong>
                    <span>Try another search term.</span>
                  </div>
                )}
              </div>

              <div className="workflow-garment-list-editor">
                <button
                  type="button"
                  className="workflow-garment-edit-list-button"
                  onClick={() => {
                    setGarmentListEditOpen((open) => !open);
                    setSelectedGarmentIdsForDeletion([]);
                  }}
                  aria-expanded={garmentListEditOpen}
                >
                  {garmentListEditOpen ? 'Close edit list' : 'Edit list'}
                </button>

                {garmentListEditOpen && (
                  <div className="workflow-garment-edit-panel">
                    <div className="workflow-garment-edit-heading">
                      <strong>MANAGE GARMENT LIST</strong>
                      <button
                        type="button"
                        className="workflow-garment-select-all"
                        onClick={() => setSelectedGarmentIdsForDeletion(
                          selectedGarmentIdsForDeletion.length === garments.length
                            ? []
                            : garments.map((garment) => garment.id)
                        )}
                      >
                        {selectedGarmentIdsForDeletion.length === garments.length ? 'Clear selection' : 'Select all'}
                      </button>
                    </div>
                    <div className="workflow-garment-edit-items">
                      {garments.map((garment) => (
                        <label className="workflow-garment-edit-item" key={garment.id}>
                          <input
                            type="checkbox"
                            checked={selectedGarmentIdsForDeletion.includes(garment.id)}
                            onChange={(event) => setSelectedGarmentIdsForDeletion((current) =>
                              event.target.checked
                                ? [...current, garment.id]
                                : current.filter((id) => id !== garment.id)
                            )}
                          />
                          <span className="workflow-garment-edit-thumb">
                            {garmentPreviewUrls[garment.id]
                              ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                              : '◈'}
                          </span>
                          <span className="workflow-garment-edit-name">{garment.name}</span>
                          <span className="workflow-garment-edit-count">
                            {garment.variants?.length || 0} colours
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="workflow-garment-edit-actions">
                      <span>{selectedGarmentIdsForDeletion.length} selected</span>
                      <button
                        type="button"
                        className="workflow-garment-delete-selected"
                        disabled={!selectedGarmentIdsForDeletion.length}
                        onClick={deleteSelectedGarments}
                      >
                        Delete selected
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <aside className="workflow-card workflow-garment-detail">
              {activeGarment ? (
                <>
                  <div className="workflow-card-heading">
                    <div>
                      <h2>{activeGarment.name}</h2>
                      <p>Choose the garment colours below</p>
                    </div>
                  </div>
                  <label className="upload-dropzone garment-upload-dropzone workflow-upload-dropzone">
                    <span className="upload-plus">+</span>
                    <strong>Upload garment colours</strong>
                    <small>Select one or more PNG, JPG or WebP images</small>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => {
                        addGarmentVariants(event.target.files);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  <div className="workflow-variant-heading">
                    <strong>COLOUR IMAGES</strong>
                    <span>{activeGarment.variants?.length || 0}</span>
                  </div>
                  <div className="workflow-variant-list">
                    {(activeGarment.variants || []).map((variant) => {
                      const selected = selectedVariantIdsForActiveGarment.includes(variant.id);
                      return (
                        <div className={`workflow-variant-row ${selected ? 'selected' : ''}`} key={variant.id}>
                          <div
                            className="workflow-colour-choice"
                            role="checkbox"
                            aria-checked={selected}
                            aria-label={`${selected ? 'Remove' : 'Include'} ${variant.name} in this club shop`}
                            tabIndex={0}
                            onClick={(event) => {
                              if (event.target.closest('input, button')) return;
                              toggleShopVariant(activeGarment, variant.id, !selected);
                            }}
                            onKeyDown={(event) => {
                              if (event.target.closest('input, button')) return;
                              if (event.key === ' ' || event.key === 'Enter') {
                                event.preventDefault();
                                toggleShopVariant(activeGarment, variant.id, !selected);
                              }
                            }}
                          >
                            <span className="workflow-colour-image">
                              {variantPreviewUrls[variant.id]
                                ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                : <span aria-hidden="true">◈</span>}
                            </span>
                            <strong>{variant.name}</strong>
                          </div>
                        </div>
                      );
                    })}
                    {!activeGarment.variants?.length && (
                      <p className="empty-message compact">No colours uploaded yet.</p>
                    )}
                  </div>
                  <div className="workflow-variant-list-editor">
                    <button
                      type="button"
                      className="workflow-garment-edit-list-button"
                      onClick={() => {
                        setVariantListEditOpen((open) => !open);
                        setEditingVariantId('');
                        setEditingVariantName('');
                      }}
                      aria-expanded={variantListEditOpen}
                    >
                      {variantListEditOpen ? 'Close edit list' : 'Edit colour list'}
                    </button>
                    {variantListEditOpen && (
                      <div className="workflow-garment-edit-panel workflow-variant-edit-panel">
                        <div className="workflow-garment-edit-heading">
                          <strong>MANAGE COLOURS</strong>
                          <span>{activeGarment.variants?.length || 0} colours</span>
                        </div>
                        <div className="workflow-garment-edit-items">
                          {(activeGarment.variants || []).map((variant) => {
                            const editing = editingVariantId === variant.id;
                            return (
                              <div className="workflow-variant-edit-item" key={variant.id}>
                                <span className="workflow-garment-edit-thumb">
                                  {variantPreviewUrls[variant.id]
                                    ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                    : '◈'}
                                </span>
                                {editing ? (
                                  <input
                                    className="workflow-colour-name-input"
                                    type="text"
                                    maxLength={60}
                                    value={editingVariantName}
                                    onChange={(event) => setEditingVariantName(event.target.value)}
                                    onKeyDown={(event) => {
                                      if (event.key === 'Enter') renameGarmentVariant(variant.id, editingVariantName);
                                      if (event.key === 'Escape') cancelRenameVariant();
                                    }}
                                    aria-label={`New name for ${variant.name}`}
                                    autoFocus
                                  />
                                ) : (
                                  <span className="workflow-garment-edit-name">{variant.name}</span>
                                )}
                                {editing ? (
                                  <>
                                    <button
                                      type="button"
                                      className="workflow-inline-save"
                                      onClick={() => renameGarmentVariant(variant.id, editingVariantName)}
                                      disabled={!editingVariantName.trim()}
                                    >Save</button>
                                    <button
                                      type="button"
                                      className="workflow-inline-cancel"
                                      onClick={cancelRenameVariant}
                                    >Cancel</button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="variant-rename-button"
                                    onClick={() => beginRenameVariant(variant)}
                                    title={`Rename ${variant.name}`}
                                    aria-label={`Rename ${variant.name}`}
                                  >✎</button>
                                )}
                                <button
                                  type="button"
                                  className="remove-button variant-delete-button"
                                  onClick={() => removeGarmentVariant(variant.id)}
                                  title={`Delete ${variant.name}`}
                                  aria-label={`Delete ${variant.name}`}
                                >×</button>
                              </div>
                            );
                          })}
                          {!activeGarment.variants?.length && (
                            <p className="empty-message compact">No colours to manage.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="workflow-empty">
                  <strong>Select a garment</strong>
                  <span>Choose a garment from the library to manage its colour images.</span>
                </div>
              )}
            </aside>
          </div>
        </main>
          <footer className="monolith-preview-page-footer">02 / SELECT YOUR BASE GARMENTS <span>VISUAL WORKSHOP COPY · LIVE DATA UNCHANGED</span></footer>
        </>
      ) : workflowPage === 10 ? (
        <>
          
          <main className="studio-main monolith-live-copy" inert>
        <section className={`sidebar sidebar-left ${leftOpen ? '' : 'collapsed'}`}>
          <div className="sidebar-heading">
            {leftOpen && (
              <div className="sidebar-title-wrap">
                <h2>SHOP ITEMS</h2>
              </div>
            )}

            <button
              className="edge-collapse-button edge-collapse-left"
              onClick={() => setLeftOpen((value) => !value)}
              title={leftOpen ? 'Collapse library' : 'Expand library'}
              aria-label={leftOpen ? 'Collapse library' : 'Expand library'}
            >
              {leftOpen ? '‹' : '›'}
            </button>
          </div>

          {leftOpen && (
            <div className="sidebar-content">
              <section className="panel-section library-accordion">
                <div className="section-title-row library-section-heading">
                  <h3>CLUBS</h3>
                  <span className="count-pill">{clubs.length}</span>
                </div>
                <div className="library-section-content" id="shop-items-clubs-content" hidden={!clubsSectionOpen}>

                <div className="create-row club-library-create">
                  <button
                    type="button"
                    className="club-library-setup-button"
                    onClick={() => openClubSetup()}
                  >
                    + Set up new club
                  </button>
                </div>

                <input
                  className="library-search"
                  type="search"
                  value={clubSearch}
                  onChange={(event) => setClubSearch(event.target.value)}
                  placeholder="Search clubs..."
                  aria-label="Search clubs"
                />

                <div className="library-list club-library-list">
                  {filteredClubs.map((club) => (
                    <div className={`club-library-item ${activeClubId === club.id ? 'selected' : ''}`} key={club.id}>
                      <button
                        className={`library-item club-select-button ${activeClubId === club.id ? 'selected' : ''}`}
                        onClick={() => setActiveClubId(club.id)}
                      >
                        <span className="club-avatar">
                          {club.name?.slice(0, 1).toUpperCase() || 'C'}
                        </span>
                        <span className="library-item-copy">
                          <strong>{club.name}</strong>

                        </span>
                        {activeClubId === club.id && <span className="selected-mark">●</span>}
                      </button>
                      <button
                        className="remove-button library-delete-button"
                        onClick={() => removeClub(club.id)}
                        title={`Delete ${club.name}`}
                        aria-label={`Delete ${club.name}`}
                      >×</button>
                    </div>
                  ))}

                  {!clubs.length && (
                    <p className="empty-message">
                      Create a club to start building your product images.
                    </p>
                  )}
                  {!!clubs.length && !filteredClubs.length && (
                    <p className="empty-message compact">No clubs match that search.</p>
                  )}
                  </div>
                </div>
              </section>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={clubsSectionOpen}
                aria-controls="shop-items-clubs-content"
                aria-label={clubsSectionOpen ? 'Collapse clubs section' : 'Expand clubs section'}
                onClick={() => setClubsSectionOpen((value) => !value)}
              >
                <span aria-hidden="true">{clubsSectionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="sidebar-divider" />

              <section className="panel-section garment-library-section library-accordion">
                <div className="section-title-row library-section-heading">
                  <h3>SHOP GARMENTS</h3>
                  <span className="count-pill">{activeShopGarments.length}</span>
                </div>
                <div className="library-section-content" id="shop-items-garments-content" hidden={!garmentsSectionOpen}>

                <div className="create-row">
                  <input
                    value={garmentName}
                    onChange={(event) => setGarmentName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') createGarment();
                    }}
                    placeholder="New garment name"
                  />
                  <button className="add-button" onClick={createGarment}>+</button>
                </div>

                <input
                  className="library-search"
                  type="search"
                  value={garmentSearch}
                  onChange={(event) => setGarmentSearch(event.target.value)}
                  placeholder="Search garments..."
                  aria-label="Search garments"
                />

                <div className="library-list garment-library-list">
                  {filteredShopGarments.map((garment) => (
                    <div className={`garment-library-item ${activeGarmentId === garment.id ? 'selected' : ''}`} key={garment.id}>
                      <button
                        className="library-item garment-select-button"
                        onClick={() => openGarmentForReview(garment)}
                      >
                        <span className="library-item-copy">
                          <strong>{garment.name}</strong>
                          <small>{(garment.variants || []).length} colour images</small>
                        </span>
                        {activeGarmentId === garment.id && <span className="selected-mark">●</span>}
                      </button>
                      <button
                        className="remove-button library-delete-button"
                        onClick={() => removeGarment(garment.id)}
                        title={`Delete ${garment.name}`}
                        aria-label={`Delete ${garment.name}`}
                      >×</button>
                    </div>
                  ))}
                  {!activeShopGarments.length && (
                    <p className="empty-message">
                      This club shop has no garments yet. Go back to Choose Garments to add some.
                    </p>
                  )}
                  {!!activeShopGarments.length && !filteredShopGarments.length && (
                    <p className="empty-message compact">No garments available in this shop.</p>
                  )}
                </div>

                <div className="garment-colour-heading">
                  <strong>{activeGarment ? `COLOURS · ${activeGarment.name}` : 'COLOURS'}</strong>
                  <span className="count-pill">{selectedVariantsForActiveGarment.length}</span>
                </div>

                {!activeGarment ? (
                  <p className="empty-message compact">Select a garment to add and manage its colours.</p>
                ) : (
                  <>
                    <label className="upload-dropzone garment-upload-dropzone">
                      <span className="upload-plus">+</span>
                      <strong>Upload garment colours</strong>
                      <small>Select one or more PNG, JPG or WebP images</small>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(event) => {
                          addGarmentVariants(event.target.files);
                          event.target.value = '';
                        }}
                      />
                    </label>

                    {!!activeGarment.variants?.length && (
                      <>
                        <div className="batch-colour-list-heading">
                          <span>COLOUR</span>
                        </div>
                        <div className="variant-list">
                        {selectedVariantsForActiveGarment.map((variant) => (
                            <div className={`variant-library-item ${activeVariantId === variant.id ? 'selected' : ''}`} key={variant.id}>
                              <button
                                className="variant-item"
                                onClick={() => setActiveVariantId(variant.id)}
                              >
                                <span className="variant-item-name">{variant.name}</span>
                                <span
                                  className="variant-name-swatch"
                                  aria-hidden="true"
                                  style={{
                                    background: (() => {
                                      const swatch = shopVariantSwatches.get(variant.id)
                                        || getGarmentColourSwatch(variant.name);
                                      return swatch.first === swatch.second
                                        ? swatch.first
                                        : `linear-gradient(135deg, ${swatch.first} 0 50%, ${swatch.second} 50% 100%)`;
                                    })(),
                                  }}
                                />
                                {activeVariantId === variant.id && <span className="variant-check">✓</span>}
                              </button>
                            </div>
                          ))}
                        </div>

                      </>
                    )}
                    {!activeGarment.variants?.length && (
                      <p className="empty-message compact">No colours uploaded for this garment yet.</p>
                    )}
                  </>
                )}
                  </div>
                </section>
                <button
                  type="button"
                  className="accordion-panel-toggle"
                  aria-expanded={garmentsSectionOpen}
                  aria-controls="shop-items-garments-content"
                  aria-label={garmentsSectionOpen ? 'Collapse shop garments section' : 'Expand shop garments section'}
                  onClick={() => setGarmentsSectionOpen((value) => !value)}
                >
                  <span aria-hidden="true">{garmentsSectionOpen ? '⌃' : '⌄'}</span>
                </button>
            </div>
          )}

          {!leftOpen && (
            <div className="collapsed-icons">
              <span title="Clubs">♧</span>
              <span title="Garments">◈</span>
            </div>
          )}
        </section>

        <section className="workspace">
          <div className="preview-area">
            <div className="preview-heading">
              <div>
                <h1>Product preview</h1>
              </div>

              <div className="preview-heading-actions">
                <div className="preview-zoom-controls">
                  <button
                    className="zoom-button"
                    onClick={() => changePreviewZoom(-0.1)}
                    disabled={previewZoom <= 0.5}
                    title="Zoom out"
                    aria-label="Zoom out"
                  >
                    −
                  </button>
                  <button
                    className="zoom-level"
                    onClick={resetPreviewZoom}
                    title="Reset zoom"
                  >
                    {Math.round(previewZoom * 100)}%
                  </button>
                  <button
                    className="zoom-button"
                    onClick={() => changePreviewZoom(0.1)}
                    disabled={previewZoom >= 2.5}
                    title="Zoom in"
                    aria-label="Zoom in"
                  >
                    +
                  </button>
                </div>
                <div className="toolbar-actions">
                  <button
                    className="toolbar-button history-button"
                    onClick={undoPlacement}
                    disabled={!activeGarment || !historyStatus.canUndo}
                    title="Undo (Ctrl/Cmd + Z)"
                    aria-label="Undo last placement change"
                  >
                    ↶ <span>Undo</span>
                  </button>
                  <button
                    className="toolbar-button history-button"
                    onClick={redoPlacement}
                    disabled={!activeGarment || !historyStatus.canRedo}
                    title="Redo (Ctrl/Cmd + Shift + Z or Ctrl + Y)"
                    aria-label="Redo placement change"
                  >
                    ↷ <span>Redo</span>
                  </button>
                  <button
                    className="toolbar-button"
                    onClick={resetPlacement}
                    disabled={!activeGarment}
                    aria-label="Reset position"
                  >
                    ↺ <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="canvas-stage" ref={canvasStageRef}>
              <div
                className="canvas-wrap"
                style={{
                  position: 'relative',
                  transform: `scale(${previewZoom})`,
                  transformOrigin: 'center center',
                }}
              >
                <canvas
                  ref={previewRef}
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  className="product-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                />

                {showWarpHandles && (
                  <svg
                    viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                    preserveAspectRatio="none"
                    className="warp-overlay"
                    onPointerMove={handleWarpPointerMove}
                    onPointerUp={handleWarpPointerUp}
                    onPointerCancel={handleWarpPointerUp}
                  >
                    <polyline
                      points={warpOutline}
                      fill="none"
                      stroke="#e3222b"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />

                    {warpCanvasPoints.map((point, index) => (
                      <circle
                        key={`handle-${index}`}
                        cx={point.x}
                        cy={point.y}
                        r="9"
                        fill="#ffffff"
                        stroke="#e3222b"
                        strokeWidth="3"
                        vectorEffect="non-scaling-stroke"
                        style={{
                          pointerEvents: 'auto',
                          cursor: 'grab',
                          touchAction: 'none',
                        }}
                        onPointerDown={(event) =>
                          handleWarpPointerDown(event, index)
                        }
                      />
                    ))}
                  </svg>
                )}

                {!previewReady && (
                  <div className={`canvas-empty ${(workflowPage === 3 || workflowPage === 10) ? 'canvas-empty-shop' : ''}`}>
                    <div className="empty-symbol">◈</div>
                    {(workflowPage === 3 || workflowPage === 10) ? (
                      activeShopGarments.length ? (
                        <>
                          <h3>Loading garment preview</h3>
                          <p>Your first selected shop image is being prepared.</p>
                        </>
                      ) : (
                        <>
                          <h3>Select a garment to get started</h3>
                          <p>Return to Choose Garments and tick at least one colour image for this club. Your selected garment will appear here.</p>
                        </>
                      )
                    ) : (
                      <>
                        <h3>Your product preview</h3>
                        <p>
                          Select a club, add a garment image and your design will
                          appear here.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            
          </div>

          <div className="preview-export-panel">
            <strong className="preview-export-title">Export</strong>
            <div className="preview-export-controls">
              <label className="batch-format-control">
                <span>FORMAT</span>
                <select
                  value={batchFormat}
                  onChange={(event) => setBatchFormat(event.target.value)}
                  aria-label="Export format"
                  disabled={working}
                >
                  <option value="webp">WebP</option>
                  <option value="png">PNG</option>
                </select>
              </label>
              <label className="export-size-control">
                <span>SIZE</span>
                <select
                  value={exportSize}
                  onChange={(event) => setExportSize(Number(event.target.value))}
                  aria-label="Export resolution"
                  disabled={working}
                >
                  <option value="1200">1200 × 1200</option>
                  <option value="1000">1000 × 1000</option>
                  <option value="800">800 × 800</option>
                  <option value="700">700 × 700</option>
                  <option value="600">600 × 600</option>
                  <option value="500">500 × 500</option>
                </select>
              </label>
              <button
                className="export-button export-primary preview-export-button"
                disabled={working || !activeClub || shopExportCount < 1}
                onClick={exportClubShopZip}
                title="Export all selected shop images as a ZIP"
              >
                {working ? 'Preparing…' : 'Export'}
              </button>
            </div>
          </div>
        </section>

        <section className={`sidebar sidebar-right ${rightOpen ? '' : 'collapsed'}`}>
          <div className="sidebar-heading">
            {rightOpen && (
              <div className="sidebar-title-wrap">
                <h2>DESIGN CONTROLS</h2>
              </div>
            )}

            <button
              className="edge-collapse-button edge-collapse-right"
              onClick={() => setRightOpen((value) => !value)}
              title={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
              aria-label={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
            >
              {rightOpen ? '›' : '‹'}
            </button>
          </div>

          {rightOpen && (
            <div className="sidebar-content inspector-content">
              <div className="panel-section inspector-panel">
                <h3 className="inspector-accordion-title">SPONSOR LOGOS</h3>
                <div className="inspector-accordion" id="sponsor-logos-content" hidden={!sponsorLogosAccordionOpen}>
                  <div className="inspector-accordion-content">
                {!activeClub ? (
                  <p className="empty-message">
                    Select or create a club first.
                  </p>
                ) : (
                  <>
                    <div className="upload-card add-sponsor-upload-card">
                      <div className="upload-card-copy">
                        <strong>Sponsor logos</strong>
                        <small>
                          {activeClub.sponsors?.length
                            ? `${activeClub.sponsors.length} logos uploaded`
                            : 'Add a sponsor logo'}
                        </small>
                      </div>
                      <label className="small-upload-button add-sponsor-upload-button">
                        + Add logo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(event) =>
                            addSponsor(event.target.files?.[0])
                          }
                        />
                      </label>
                    </div>

                    {(activeClub.sponsors || []).map((sponsor) => (
                      <div className="sponsor-row" key={sponsor.id}>
                        <img src={sponsor.image} alt="" />
                        <span>{sponsor.name}</span>
                        <button
                          className="remove-button"
                          onClick={() => removeSponsor(sponsor.id)}
                          title="Remove sponsor"
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    {!activeClub.sponsors?.length && (
                      <p className="empty-message compact">
                        Sponsor logos will appear here.
                      </p>
                    )}
                  </>
                )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={sponsorLogosAccordionOpen}
                aria-controls="sponsor-logos-content"
                aria-label={sponsorLogosAccordionOpen ? 'Collapse sponsor logos' : 'Expand sponsor logos'}
                onClick={() => setSponsorLogosAccordionOpen((value) => !value)}
              >
                <span aria-hidden="true">{sponsorLogosAccordionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="panel-section positioning-section inspector-panel">
                <h3 className="inspector-accordion-title">POSITION & SIZE</h3>
                <div className="inspector-accordion" id="position-size-content" hidden={!positionSizeAccordionOpen}>
                  <div className="inspector-accordion-content">
                {!activeGarment ? (
                  <p className="empty-message">
                    Choose a garment to edit its position.
                  </p>
                ) : (
                  <>
                    <div className="layout-presets">
                      <div className="layout-presets-heading">
                        <span>MY LAYOUT PRESETS</span>
                      </div>
                      <div className="layout-preset-save-row">
                        <input
                          className="layout-preset-name"
                          type="text"
                          maxLength={60}
                          value={layoutPresetName}
                          onChange={(event) => setLayoutPresetName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') saveLayoutPreset();
                          }}
                          placeholder="Name this layout..."
                          aria-label="Name for new layout preset"
                        />
                        <button
                          type="button"
                          className="layout-preset-save-button"
                          disabled={!layoutPresetName.trim()}
                          onClick={saveLayoutPreset}
                        >
                          Save preset as
                        </button>
                      </div>
                      {layoutPresets.length ? (
                        <div className="layout-preset-list">
                          {layoutPresets.map((preset) => (
                            <div className="layout-preset-item" key={preset.id}>
                              <button
                                type="button"
                                className="layout-preset-apply"
                                onClick={() => applySavedLayoutPreset(preset)}
                                title={`Apply ${preset.name}`}
                              >
                                <strong>{preset.name}</strong>
                              </button>
                              <button
                                type="button"
                                className="layout-preset-delete"
                                onClick={() => deleteLayoutPreset(preset.id)}
                                title={`Delete ${preset.name}`}
                                aria-label={`Delete layout preset ${preset.name}`}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="layout-preset-empty">
                          No saved layouts yet. Arrange the kit, then save it here.
                        </p>
                      )}
                    </div>

                    <label className="field-label">EDITING LAYER</label>
                    <select
                      className="layer-select"
                      value={placementTarget}
                      onChange={(event) => selectTarget(event.target.value)}
                    >
                      <option value="badge">Club badge</option>
                      {(activeClub?.sponsors || []).map((sponsor) => (
                        <option
                          key={sponsor.id}
                          value={`sponsor:${sponsor.id}`}
                        >
                          Sponsor: {sponsor.name}
                        </option>
                      ))}
                    </select>

                    {target && (
                      <>
                        <div className="editing-layer-label">
                          <span className="editing-dot" />
                          Editing {targetLabel}
                        </div>

                        <div className="range-control range-x-position">
                          <div className="range-heading">
                            <label>Horizontal position</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="0"
                              max="1200"
                              step="1"
                              value={target.x}
                              onChange={(event) =>
                                updateTargetPlacement('x', event.target.value)
                              }
                              aria-label="Horizontal position in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1200"
                            step="1"
                            disabled={placementTarget === 'garment'}
                            style={{ '--range-progress': getRangeProgress(target.x, 0, 1200) }}
                            value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.x}
                            onChange={(event) =>
                              updateTargetPlacement('x', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-y-position">
                          <div className="range-heading">
                            <label>Vertical position</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="0"
                              max="1200"
                              step="1"
                              disabled={placementTarget === 'garment'}
                              value={target.y}
                              onChange={(event) =>
                                updateTargetPlacement('y', event.target.value)
                              }
                              aria-label="Vertical position in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1200"
                            step="1"
                            disabled={placementTarget === 'garment'}
                            style={{ '--range-progress': getRangeProgress(target.y, 0, 1200) }}
                            value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.y}
                            onChange={(event) =>
                              updateTargetPlacement('y', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-layer-size">
                          <div className="range-heading">
                            <label>Layer size</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="30"
                              max="350"
                              step="1"
                              value={target.size}
                              onChange={(event) =>
                                updateTargetPlacement('size', event.target.value)
                              }
                              aria-label="Layer size in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="30"
                            max="350"
                            step="1"
                            style={{ '--range-progress': getRangeProgress(target.size, 30, 350) }}
                            value={target.size}
                            onChange={(event) =>
                              updateTargetPlacement('size', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-rotation">
                          <div className="range-heading">
                            <label>Rotation</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="-180"
                              max="180"
                              step="1"
                              value={target.rotation || 0}
                              onChange={(event) =>
                                updateTargetPlacement(
                                  'rotation',
                                  event.target.value
                                )
                              }
                              aria-label="Layer rotation in degrees"
                            />
                          </div>
                          <input
                            type="range"
                            min="-180"
                            max="180"
                            step="1"
                            style={{ '--range-progress': getRangeProgress(target.rotation || 0, -180, 180) }}
                            value={target.rotation || 0}
                            onChange={(event) =>
                              updateTargetPlacement(
                                'rotation',
                                event.target.value
                              )
                            }
                          />
                        </div>
                        {placementTarget !== 'garment' && (
                          <>
                            <div className="range-control range-horizontal-skew">
                              <div className="range-heading">
                                <label>Horizontal skew</label>
                                <output>{Math.round(target.skewX || 0)}°</output>
                              </div>
                              <input
                                type="range"
                                min="-35"
                                max="35"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.skewX || 0, -35, 35) }}
                                value={target.skewX || 0}
                                onChange={(event) =>
                                  updateTargetPlacement('skewX', event.target.value)
                                }
                                aria-label="Horizontal artwork skew in degrees"
                              />
                            </div>
                            <div className="range-control range-vertical-skew">
                              <div className="range-heading">
                                <label>Vertical skew</label>
                                <output>{Math.round(target.skewY || 0)}°</output>
                              </div>
                              <input
                                type="range"
                                min="-35"
                                max="35"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.skewY || 0, -35, 35) }}
                                value={target.skewY || 0}
                                onChange={(event) =>
                                  updateTargetPlacement('skewY', event.target.value)
                                }
                                aria-label="Vertical artwork skew in degrees"
                              />
                            </div>
                          </>
                        )}

                        {(placementTarget === 'badge' || placementTarget.startsWith('sponsor:')) && (
                          <section className="badge-warp-section" aria-label="Badge Warp settings">
                            <div className="badge-warp-section-heading">BADGE WARP</div>
                            <div className="warp-panel badge-warp-panel">
                              <div className="badge-warp-control-row">
                              <button
                                type="button"
                                className={`badge-warp-toggle ${activeLayerWarp?.enabled ? 'enabled' : ''}`}
                                disabled={!activeLayerImageSource && !activeLayerWarp?.enabled}
                                onClick={() =>
                                  activeLayerWarp?.enabled
                                    ? disableLayerWarp()
                                    : enableLayerWarp()
                                }
                                aria-pressed={!!activeLayerWarp?.enabled}
                                title={activeLayerWarp?.enabled ? 'Turn Badge Warp off' : 'Turn Badge Warp on'}
                              >
                                <span>Badge Warp</span>
                                <strong>{activeLayerWarp?.enabled ? 'ON' : 'OFF'}</strong>
                              </button>
                              <button
                                type="button"
                                className={`toolbar-button badge-warp-action ${warpEditMode ? 'warp-editing' : ''}`}
                                disabled={!activeLayerWarp?.enabled}
                                onClick={() => setWarpEditMode((value) => !value)}
                              >
                                {warpEditMode ? 'Finish editing' : 'Edit corners'}
                              </button>
                              <button
                                type="button"
                                className="toolbar-button badge-warp-action"
                                disabled={!activeLayerWarp?.enabled}
                                onClick={resetLayerWarp}
                              >
                                Reset
                              </button>
                            </div>
                            {activeLayerWarp?.enabled && warpEditMode && (
                              <p className="warp-edit-hint badge-warp-hint">
                                Drag the four preview corners to shape the artwork.
                              </p>
                            )}
                            </div>
                          </section>
                        )}
                      </>
                    )}
                  </>
                )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={positionSizeAccordionOpen}
                aria-controls="position-size-content"
                aria-label={positionSizeAccordionOpen ? 'Collapse position and size' : 'Expand position and size'}
                onClick={() => setPositionSizeAccordionOpen((value) => !value)}
              >
                <span aria-hidden="true">{positionSizeAccordionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="inspector-note">
                <span>✥</span>
                <p>
                  Tip: You can drag the selected layer directly on the product
                  preview for quick positioning.
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
          <footer className="monolith-preview-page-footer">03 / REVIEW & EXPORT <span>VISUAL WORKSHOP COPY · LIVE DATA UNCHANGED</span></footer>
        </>) : workflowPage === 11 ? (
        <main className="club-setup-stage monolith-page-preview monolith-setup-preview">
          <div className="workflow-steps monolith-preview-steps" aria-label="Three-stage workflow preview"><div className="workflow-step active"><span>1</span><strong>Choose club</strong></div><div className="workflow-step-line" /><div className="workflow-step"><span>2</span><strong>Choose garments</strong></div><div className="workflow-step-line" /><div className="workflow-step"><span>3</span><strong>Review &amp; export</strong></div></div>
          <header className="club-setup-header">
            <div><span className="eyebrow">WORKFLOW / CLUB PRESET</span><h1>NEW CLUB SETUP</h1><p>Set up the club identity, artwork, sponsors and kit colours.</p></div>
            <div className="club-setup-header-actions"><span className="workflow-secondary-button monolith-static-action">CANCEL</span><span className="workflow-primary-button monolith-static-action">SAVE CLUB</span></div>
          </header>
          <div className="club-setup-grid">
            <div className="club-setup-form-list">
              <section className="club-setup-card monolith-preview-card"><div className="club-setup-card-heading"><span>01</span><div><h2>Club details</h2><p>Give this club preset a name.</p></div></div><div className="club-setup-field"><span>CLUB NAME</span><strong>{clubDraft?.name||activeClub?.name||'Northside FC'}</strong></div></section>
              <section className="club-setup-card monolith-preview-card"><div className="club-setup-card-heading"><span>02</span><div><h2>Club artwork</h2><p>Add the club badge and sponsor logos.</p></div></div><div className="club-setup-upload-grid"><div className="club-setup-upload-card">{(clubDraft?.badge||activeClub?.badge)?<img className="club-setup-badge-preview" src={clubDraft?.badge||activeClub?.badge} alt=""/>:<span className="club-setup-upload-placeholder">◇ Club badge</span>}<span className="club-setup-upload-caption"><strong>UPLOAD BADGE</strong><small>Club crest or logo</small></span></div></div><div className="club-setup-sponsors-heading"><div><h3>Sponsor logos</h3><p>{(clubDraft?.sponsors||activeClub?.sponsors||[]).length} sponsors added</p></div><span className="workflow-secondary-button">+ ADD SPONSORS</span></div><div className="club-setup-sponsor-list">{(clubDraft?.sponsors||activeClub?.sponsors||[]).map(sp=><div className="club-setup-sponsor-row" key={sp.id}><img src={sp.image} alt=""/><strong>{sp.name}</strong></div>)}{!(clubDraft?.sponsors||activeClub?.sponsors||[]).length&&<p className="club-setup-empty">No sponsors added yet. You can add as many as you need.</p>}</div></section>
              <section className="club-setup-card monolith-preview-card"><div className="club-setup-card-heading"><span>03</span><div><h2>Team colours</h2><p>Start with one kit. Add Away, Third or any extra kits when needed.</p></div></div><div className="club-setup-kit-list">{(clubDraft?.kitColours||activeClub?.kitColours||[{id:'preview-kit',name:'Home',primary:'#263b30',secondary:'#ffffff'}]).map((kit,index)=><article className="club-setup-kit-card" key={kit.id}><div className="club-setup-kit-heading"><span className="club-setup-kit-number">{index+1}</span><strong>{kit.name||`Kit ${index+1}`}</strong></div><div className="club-setup-kit-colours"><div><span>PRIMARY COLOUR</span><strong><i style={{background:kit.primary||'#263b30'}}/>{(kit.primary||'#263b30').toUpperCase()}</strong></div><div><span>SECONDARY COLOUR</span><strong><i style={{background:kit.secondary||'#ffffff'}}/>{(kit.secondary||'#ffffff').toUpperCase()}</strong></div></div></article>)}</div><span className="workflow-secondary-button monolith-static-action">+ ADD ANOTHER KIT</span></section>
            </div>
            <aside className="club-brand-preview-panel monolith-preview-card"><div className="club-brand-preview-heading"><h2>Club branding</h2><span className="eyebrow club-brand-preview-label">LIVE PREVIEW</span></div><div className="club-brand-preview-hero club-brand-preview-generated style-guide-preview-placeholder"><span>PREVIEW CANVAS</span></div><div className="club-brand-preview-section-heading"><h3>Team colours</h3><span>{(clubDraft?.kitColours||activeClub?.kitColours||[]).length} kits</span></div></aside>
          </div>
          <footer className="monolith-preview-page-footer">PAGE 4 / CLUB PRESET SETUP <span>VISUAL WORKSHOP COPY · LIVE DATA UNCHANGED</span></footer>
        </main>
      ) : workflowPage === 1 ? (
        <main className="workflow-stage club-stage">
          <header className="workflow-club-page-heading">
            <button type="button" className="style-guide-launch" onClick={() => setWorkflowPage(7)}>
              <span aria-hidden="true">✳</span> MONOLITH WORKSHOP
            </button>
            <h1>CHOOSE YOUR CLUB SHOP</h1>
            <p>Open an existing club shop or create a new club preset to get started.</p>
          </header>

          <div className="workflow-club-content">
            <section className="workflow-club-list-area" aria-label="Existing club shops">
              <div className="workflow-club-list-panel">
                <div className="workflow-club-list-toolbar">
                  <input
                    className="workflow-club-search"
                    type="search"
                    value={clubSearch}
                    onChange={(event) => setClubSearch(event.target.value)}
                    placeholder="Search club shops..."
                    aria-label="Search club shops by name"
                  />
                  
                  <button
                    type="button"
                    key={activeClubId || 'no-active-club'}
                    className="workflow-primary-button workflow-continue-button workflow-garment-continue workflow-page-one-continue-hidden"
                    disabled={!activeClub}
                    onClick={continueToGarments}
                    aria-hidden="true"
                    tabIndex={-1}
                  >
                    <span className="workflow-garment-continue-label">Continue<br />to garments</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </div>
                <div className="workflow-club-list-scroll">
                  {filteredClubs.length ? (
                    <div className="workflow-club-grid">
                      {filteredClubs.map((club) => (
                        <article
                          className={`workflow-club-card ${activeClubId === club.id ? 'selected' : ''}`}
                          key={club.id}
                        >
                          <button
                            type="button"
                            className="workflow-club-select"
                            onClick={() => setActiveClubId(club.id)}
                          >
                            <span className="workflow-club-avatar">
                              {club.badge
                                ? <img src={club.badge} alt="" />
                                : club.name?.slice(0, 1).toUpperCase() || 'C'}
                            </span>
                            <span className="workflow-club-copy">
                              <strong>{club.name}</strong>
                              <small>{Object.values(club.shopVariantIds || {}).filter((ids) => Array.isArray(ids) && ids.length).length} garments in shop</small>
                            </span>
                            {activeClubId === club.id && <span className="workflow-selected-mark">✓</span>}
                          </button>
                          <button
                            type="button"
                            className="workflow-card-edit"
                            onClick={() => openClubSetup(club)}
                            title={`Edit ${club.name} setup`}
                            aria-label={`Edit ${club.name} setup`}
                          >Edit</button>
                          <button
                            type="button"
                            className="workflow-card-delete"
                            onClick={() => removeClub(club.id)}
                            title={`Delete ${club.name}`}
                            aria-label={`Delete ${club.name}`}
                          >×</button>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="workflow-empty compact">
                      <strong>{clubs.length ? 'No matching club shops' : 'No club shops yet'}</strong>
                      <span>{clubs.length ? 'Try another club name.' : 'Set up your first club to start its shop.'}</span>
                    </div>
                  )}
                </div>
              </div>
            </section>

            <aside className="workflow-create-panel workflow-create-panel-compact">
              <h2>NEW CLUB</h2>
              <p>Create a new club preset to add it to your club shops.</p>
              <button
                type="button"
                className="workflow-secondary-button workflow-create-launch"
                onClick={() => openClubSetup()}
              >
                START
              </button>
            </aside>
          </div>
          {clubEditListOpen && (
            <div className="club-edit-dialog-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setClubEditListOpen(false);
            }}>
              <section className="club-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="club-edit-dialog-title">
                <div className="club-edit-dialog-heading">
                  <div>
                    <span className="eyebrow">CLUB LIBRARY</span>
                    <h2 id="club-edit-dialog-title">EDIT A CLUB</h2>
                  </div>
                  <button type="button" className="club-edit-dialog-close" onClick={() => setClubEditListOpen(false)} aria-label="Close club editor list"><span aria-hidden="true" /></button>
                </div>
                {clubs.length ? (
                  <div className="club-edit-dialog-list">
                    {clubs.map((club) => (
                      <button
                        type="button"
                        className="club-edit-dialog-item"
                        key={club.id}
                        onClick={() => {
                          setClubEditListOpen(false);
                          openClubSetup(club);
                        }}
                      >
                        <span>{club.name || 'Unnamed club'}</span>
                        <span aria-hidden="true">EDIT <b>→</b></span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="club-edit-dialog-empty">There are no clubs to edit yet.</p>
                )}
              </section>
            </div>
          )}
        </main>
      ) : workflowPage === 2 ? (
        <main className="workflow-stage garment-stage">
          <div className="workflow-page-heading workflow-garment-heading">
            <div>
              <h1>SELECT YOUR BASE GARMENTS</h1>
              <p>Select the garments you want for this club</p>
            </div>
            <div className="workflow-heading-actions workflow-garment-heading-actions">
              <button
                type="button"
                className={`workflow-primary-button workflow-garment-continue ${activeShopGarments.length ? 'has-selection continue-ready' : ''}`}
                disabled={!activeClub || activeShopGarments.length === 0}
                onClick={continueToReview}
              >
                <span className="workflow-garment-continue-label">Customise<br />Garments</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </div>

          <div className="workflow-garment-layout">
            <section className="workflow-card workflow-garment-library">
              <div className="workflow-card-heading">
                <div>
                  <h2>Select Garments</h2>
                </div>
                <span className="workflow-count">{garments.length} in library</span>
              </div>

              <div className="workflow-tools-row">
                <div className="workflow-garment-create-row">
                  <input
                    className="workflow-new-garment-input"
                    value={garmentName}
                    onChange={(event) => setGarmentName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') createGarment();
                    }}
                    placeholder="New garment name"
                    aria-label="New garment name"
                  />
                  <button type="button" className="workflow-secondary-button" onClick={createGarment}>
                    + Add New Garment
                  </button>
                </div>
                <input
                  className="workflow-search"
                  type="search"
                  value={garmentSearch}
                  onChange={(event) => setGarmentSearch(event.target.value)}
                  placeholder="Search garments..."
                  aria-label="Search garment library"
                />
              </div>

              <div className="workflow-garment-list">
                {filteredGarments.map((garment) => {
                  const selectedColourCount = (activeShopVariantIds[garment.id] || []).filter(
                    (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
                  ).length;
                  const isInShop = selectedColourCount > 0;
                  const isFocused = activeGarmentId === garment.id;
                  return (
                    <article
                      className={`workflow-garment-card ${isInShop ? 'in-shop' : ''} ${isFocused ? 'focused' : ''}`}
                      key={garment.id}
                    >
                      <button
                        type="button"
                        className="workflow-garment-focus"
                        onClick={() => openGarmentForShop(garment)}
                      >
                        <span className="workflow-garment-icon">
                          {garmentPreviewUrls[garment.id]
                            ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                            : '◈'}
                        </span>
                        <span>
                          <strong>{garment.name}</strong>
                        </span>
                        {isFocused && <span className="workflow-selected-mark">✓</span>}
                      </button>
                      <span className={`workflow-garment-count ${isInShop ? 'selected' : ''}`}>
                        {isInShop
                          ? `${selectedColourCount} colours selected`
                          : 'Choose colours'}
                      </span>
                    </article>
                  );
                })}
                {!garments.length && (
                  <div className="workflow-empty compact">
                    <strong>Your garment library is empty</strong>
                    <span>Create your first garment above.</span>
                  </div>
                )}
                {!!garments.length && !filteredGarments.length && (
                  <div className="workflow-empty compact">
                    <strong>No matching garments</strong>
                    <span>Try another search term.</span>
                  </div>
                )}
              </div>

              <div className="workflow-garment-list-editor">
                <button
                  type="button"
                  className="workflow-garment-edit-list-button"
                  onClick={() => {
                    setGarmentListEditOpen((open) => !open);
                    setSelectedGarmentIdsForDeletion([]);
                  }}
                  aria-expanded={garmentListEditOpen}
                >
                  {garmentListEditOpen ? 'Close edit list' : 'Edit list'}
                </button>

                {garmentListEditOpen && (
                  <div className="workflow-garment-edit-panel">
                    <div className="workflow-garment-edit-heading">
                      <strong>MANAGE GARMENT LIST</strong>
                      <button
                        type="button"
                        className="workflow-garment-select-all"
                        onClick={() => setSelectedGarmentIdsForDeletion(
                          selectedGarmentIdsForDeletion.length === garments.length
                            ? []
                            : garments.map((garment) => garment.id)
                        )}
                      >
                        {selectedGarmentIdsForDeletion.length === garments.length ? 'Clear selection' : 'Select all'}
                      </button>
                    </div>
                    <div className="workflow-garment-edit-items">
                      {garments.map((garment) => (
                        <label className="workflow-garment-edit-item" key={garment.id}>
                          <input
                            type="checkbox"
                            checked={selectedGarmentIdsForDeletion.includes(garment.id)}
                            onChange={(event) => setSelectedGarmentIdsForDeletion((current) =>
                              event.target.checked
                                ? [...current, garment.id]
                                : current.filter((id) => id !== garment.id)
                            )}
                          />
                          <span className="workflow-garment-edit-thumb">
                            {garmentPreviewUrls[garment.id]
                              ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                              : '◈'}
                          </span>
                          <span className="workflow-garment-edit-name">{garment.name}</span>
                          <span className="workflow-garment-edit-count">
                            {garment.variants?.length || 0} colours
                          </span>
                        </label>
                      ))}
                    </div>
                    <div className="workflow-garment-edit-actions">
                      <span>{selectedGarmentIdsForDeletion.length} selected</span>
                      <button
                        type="button"
                        className="workflow-garment-delete-selected"
                        disabled={!selectedGarmentIdsForDeletion.length}
                        onClick={deleteSelectedGarments}
                      >
                        Delete selected
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <aside className="workflow-card workflow-garment-detail">
              {activeGarment ? (
                <>
                  <div className="workflow-card-heading">
                    <div>
                      <h2>{activeGarment.name}</h2>
                      <p>Choose the garment colours below</p>
                    </div>
                  </div>
                  <label className="upload-dropzone garment-upload-dropzone workflow-upload-dropzone">
                    <span className="upload-plus">+</span>
                    <strong>Upload garment colours</strong>
                    <small>Select one or more PNG, JPG or WebP images</small>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => {
                        addGarmentVariants(event.target.files);
                        event.target.value = '';
                      }}
                    />
                  </label>
                  <div className="workflow-variant-heading">
                    <strong>COLOUR IMAGES</strong>
                    <span>{activeGarment.variants?.length || 0}</span>
                  </div>
                  <div className="workflow-variant-list">
                    {(activeGarment.variants || []).map((variant) => {
                      const selected = selectedVariantIdsForActiveGarment.includes(variant.id);
                      return (
                        <div className={`workflow-variant-row ${selected ? 'selected' : ''}`} key={variant.id}>
                          <div
                            className="workflow-colour-choice"
                            role="checkbox"
                            aria-checked={selected}
                            aria-label={`${selected ? 'Remove' : 'Include'} ${variant.name} in this club shop`}
                            tabIndex={0}
                            onClick={(event) => {
                              if (event.target.closest('input, button')) return;
                              toggleShopVariant(activeGarment, variant.id, !selected);
                            }}
                            onKeyDown={(event) => {
                              if (event.target.closest('input, button')) return;
                              if (event.key === ' ' || event.key === 'Enter') {
                                event.preventDefault();
                                toggleShopVariant(activeGarment, variant.id, !selected);
                              }
                            }}
                          >
                            <span className="workflow-colour-image">
                              {variantPreviewUrls[variant.id]
                                ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                : <span aria-hidden="true">◈</span>}
                            </span>
                            <strong>{variant.name}</strong>
                          </div>
                        </div>
                      );
                    })}
                    {!activeGarment.variants?.length && (
                      <p className="empty-message compact">No colours uploaded yet.</p>
                    )}
                  </div>
                  <div className="workflow-variant-list-editor">
                    <button
                      type="button"
                      className="workflow-garment-edit-list-button"
                      onClick={() => {
                        setVariantListEditOpen((open) => !open);
                        setEditingVariantId('');
                        setEditingVariantName('');
                      }}
                      aria-expanded={variantListEditOpen}
                    >
                      {variantListEditOpen ? 'Close edit list' : 'Edit colour list'}
                    </button>
                    {variantListEditOpen && (
                      <div className="workflow-garment-edit-panel workflow-variant-edit-panel">
                        <div className="workflow-garment-edit-heading">
                          <strong>MANAGE COLOURS</strong>
                          <span>{activeGarment.variants?.length || 0} colours</span>
                        </div>
                        <div className="workflow-garment-edit-items">
                          {(activeGarment.variants || []).map((variant) => {
                            const editing = editingVariantId === variant.id;
                            return (
                              <div className="workflow-variant-edit-item" key={variant.id}>
                                <span className="workflow-garment-edit-thumb">
                                  {variantPreviewUrls[variant.id]
                                    ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                    : '◈'}
                                </span>
                                {editing ? (
                                  <input
                                    className="workflow-colour-name-input"
                                    type="text"
                                    maxLength={60}
                                    value={editingVariantName}
                                    onChange={(event) => setEditingVariantName(event.target.value)}
                                    onKeyDown={(event) => {
                                      if (event.key === 'Enter') renameGarmentVariant(variant.id, editingVariantName);
                                      if (event.key === 'Escape') cancelRenameVariant();
                                    }}
                                    aria-label={`New name for ${variant.name}`}
                                    autoFocus
                                  />
                                ) : (
                                  <span className="workflow-garment-edit-name">{variant.name}</span>
                                )}
                                {editing ? (
                                  <>
                                    <button
                                      type="button"
                                      className="workflow-inline-save"
                                      onClick={() => renameGarmentVariant(variant.id, editingVariantName)}
                                      disabled={!editingVariantName.trim()}
                                    >Save</button>
                                    <button
                                      type="button"
                                      className="workflow-inline-cancel"
                                      onClick={cancelRenameVariant}
                                    >Cancel</button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    className="variant-rename-button"
                                    onClick={() => beginRenameVariant(variant)}
                                    title={`Rename ${variant.name}`}
                                    aria-label={`Rename ${variant.name}`}
                                  >✎</button>
                                )}
                                <button
                                  type="button"
                                  className="remove-button variant-delete-button"
                                  onClick={() => removeGarmentVariant(variant.id)}
                                  title={`Delete ${variant.name}`}
                                  aria-label={`Delete ${variant.name}`}
                                >×</button>
                              </div>
                            );
                          })}
                          {!activeGarment.variants?.length && (
                            <p className="empty-message compact">No colours to manage.</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="workflow-empty">
                  <strong>Select a garment</strong>
                  <span>Choose a garment from the library to manage its colour images.</span>
                </div>
              )}
            </aside>
          </div>
        </main>
      ) : (
      <main className="studio-main">
        <section className={`sidebar sidebar-left ${leftOpen ? '' : 'collapsed'}`}>
          <div className="sidebar-heading">
            {leftOpen && (
              <div className="sidebar-title-wrap">
                <h2>SHOP ITEMS</h2>
              </div>
            )}

            <button
              className="edge-collapse-button edge-collapse-left"
              onClick={() => setLeftOpen((value) => !value)}
              title={leftOpen ? 'Collapse library' : 'Expand library'}
              aria-label={leftOpen ? 'Collapse library' : 'Expand library'}
            >
              {leftOpen ? '‹' : '›'}
            </button>
          </div>

          {leftOpen && (
            <div className="sidebar-content">
              <section className="panel-section library-accordion">
                <div className="section-title-row library-section-heading">
                  <h3>CLUBS</h3>
                  <span className="count-pill">{clubs.length}</span>
                </div>
                <div className="library-section-content" id="shop-items-clubs-content" hidden={!clubsSectionOpen}>

                <div className="create-row club-library-create">
                  <button
                    type="button"
                    className="club-library-setup-button"
                    onClick={() => openClubSetup()}
                  >
                    + Set up new club
                  </button>
                </div>

                <input
                  className="library-search"
                  type="search"
                  value={clubSearch}
                  onChange={(event) => setClubSearch(event.target.value)}
                  placeholder="Search clubs..."
                  aria-label="Search clubs"
                />

                <div className="library-list club-library-list">
                  {filteredClubs.map((club) => (
                    <div className={`club-library-item ${activeClubId === club.id ? 'selected' : ''}`} key={club.id}>
                      <button
                        className={`library-item club-select-button ${activeClubId === club.id ? 'selected' : ''}`}
                        onClick={() => setActiveClubId(club.id)}
                      >
                        <span className="club-avatar">
                          {club.name?.slice(0, 1).toUpperCase() || 'C'}
                        </span>
                        <span className="library-item-copy">
                          <strong>{club.name}</strong>

                        </span>
                        {activeClubId === club.id && <span className="selected-mark">●</span>}
                      </button>
                      <button
                        className="remove-button library-delete-button"
                        onClick={() => removeClub(club.id)}
                        title={`Delete ${club.name}`}
                        aria-label={`Delete ${club.name}`}
                      >×</button>
                    </div>
                  ))}

                  {!clubs.length && (
                    <p className="empty-message">
                      Create a club to start building your product images.
                    </p>
                  )}
                  {!!clubs.length && !filteredClubs.length && (
                    <p className="empty-message compact">No clubs match that search.</p>
                  )}
                  </div>
                </div>
              </section>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={clubsSectionOpen}
                aria-controls="shop-items-clubs-content"
                aria-label={clubsSectionOpen ? 'Collapse clubs section' : 'Expand clubs section'}
                onClick={() => setClubsSectionOpen((value) => !value)}
              >
                <span aria-hidden="true">{clubsSectionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="sidebar-divider" />

              <section className="panel-section garment-library-section library-accordion">
                <div className="section-title-row library-section-heading">
                  <h3>SHOP GARMENTS</h3>
                  <span className="count-pill">{activeShopGarments.length}</span>
                </div>
                <div className="library-section-content" id="shop-items-garments-content" hidden={!garmentsSectionOpen}>

                <div className="create-row">
                  <input
                    value={garmentName}
                    onChange={(event) => setGarmentName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') createGarment();
                    }}
                    placeholder="New garment name"
                  />
                  <button className="add-button" onClick={createGarment}>+</button>
                </div>

                <input
                  className="library-search"
                  type="search"
                  value={garmentSearch}
                  onChange={(event) => setGarmentSearch(event.target.value)}
                  placeholder="Search garments..."
                  aria-label="Search garments"
                />

                <div className="library-list garment-library-list">
                  {filteredShopGarments.map((garment) => (
                    <div className={`garment-library-item ${activeGarmentId === garment.id ? 'selected' : ''}`} key={garment.id}>
                      <button
                        className="library-item garment-select-button"
                        onClick={() => openGarmentForReview(garment)}
                      >
                        <span className="library-item-copy">
                          <strong>{garment.name}</strong>
                          <small>{(garment.variants || []).length} colour images</small>
                        </span>
                        {activeGarmentId === garment.id && <span className="selected-mark">●</span>}
                      </button>
                      <button
                        className="remove-button library-delete-button"
                        onClick={() => removeGarment(garment.id)}
                        title={`Delete ${garment.name}`}
                        aria-label={`Delete ${garment.name}`}
                      >×</button>
                    </div>
                  ))}
                  {!activeShopGarments.length && (
                    <p className="empty-message">
                      This club shop has no garments yet. Go back to Choose Garments to add some.
                    </p>
                  )}
                  {!!activeShopGarments.length && !filteredShopGarments.length && (
                    <p className="empty-message compact">No garments available in this shop.</p>
                  )}
                </div>

                <div className="garment-colour-heading">
                  <strong>{activeGarment ? `COLOURS · ${activeGarment.name}` : 'COLOURS'}</strong>
                  <span className="count-pill">{selectedVariantsForActiveGarment.length}</span>
                </div>

                {!activeGarment ? (
                  <p className="empty-message compact">Select a garment to add and manage its colours.</p>
                ) : (
                  <>
                    <label className="upload-dropzone garment-upload-dropzone">
                      <span className="upload-plus">+</span>
                      <strong>Upload garment colours</strong>
                      <small>Select one or more PNG, JPG or WebP images</small>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(event) => {
                          addGarmentVariants(event.target.files);
                          event.target.value = '';
                        }}
                      />
                    </label>

                    {!!activeGarment.variants?.length && (
                      <>
                        <div className="batch-colour-list-heading">
                          <span>COLOUR</span>
                        </div>
                        <div className="variant-list">
                        {selectedVariantsForActiveGarment.map((variant) => (
                            <div className={`variant-library-item ${activeVariantId === variant.id ? 'selected' : ''}`} key={variant.id}>
                              <button
                                className="variant-item"
                                onClick={() => setActiveVariantId(variant.id)}
                              >
                                <span className="variant-item-name">{variant.name}</span>
                                <span
                                  className="variant-name-swatch"
                                  aria-hidden="true"
                                  style={{
                                    background: (() => {
                                      const swatch = shopVariantSwatches.get(variant.id)
                                        || getGarmentColourSwatch(variant.name);
                                      return swatch.first === swatch.second
                                        ? swatch.first
                                        : `linear-gradient(135deg, ${swatch.first} 0 50%, ${swatch.second} 50% 100%)`;
                                    })(),
                                  }}
                                />
                                {activeVariantId === variant.id && <span className="variant-check">✓</span>}
                              </button>
                            </div>
                          ))}
                        </div>

                      </>
                    )}
                    {!activeGarment.variants?.length && (
                      <p className="empty-message compact">No colours uploaded for this garment yet.</p>
                    )}
                  </>
                )}
                  </div>
                </section>
                <button
                  type="button"
                  className="accordion-panel-toggle"
                  aria-expanded={garmentsSectionOpen}
                  aria-controls="shop-items-garments-content"
                  aria-label={garmentsSectionOpen ? 'Collapse shop garments section' : 'Expand shop garments section'}
                  onClick={() => setGarmentsSectionOpen((value) => !value)}
                >
                  <span aria-hidden="true">{garmentsSectionOpen ? '⌃' : '⌄'}</span>
                </button>
            </div>
          )}

          {!leftOpen && (
            <div className="collapsed-icons">
              <span title="Clubs">♧</span>
              <span title="Garments">◈</span>
            </div>
          )}
        </section>

        <section className="workspace">
          <div className="preview-area">
            <div className="preview-heading">
              <div>
                <h1>Product preview</h1>
              </div>

              <div className="preview-heading-actions">
                <div className="preview-zoom-controls">
                  <button
                    className="zoom-button"
                    onClick={() => changePreviewZoom(-0.1)}
                    disabled={previewZoom <= 0.5}
                    title="Zoom out"
                    aria-label="Zoom out"
                  >
                    −
                  </button>
                  <button
                    className="zoom-level"
                    onClick={resetPreviewZoom}
                    title="Reset zoom"
                  >
                    {Math.round(previewZoom * 100)}%
                  </button>
                  <button
                    className="zoom-button"
                    onClick={() => changePreviewZoom(0.1)}
                    disabled={previewZoom >= 2.5}
                    title="Zoom in"
                    aria-label="Zoom in"
                  >
                    +
                  </button>
                </div>
                <div className="toolbar-actions">
                  <button
                    className="toolbar-button history-button"
                    onClick={undoPlacement}
                    disabled={!activeGarment || !historyStatus.canUndo}
                    title="Undo (Ctrl/Cmd + Z)"
                    aria-label="Undo last placement change"
                  >
                    ↶ <span>Undo</span>
                  </button>
                  <button
                    className="toolbar-button history-button"
                    onClick={redoPlacement}
                    disabled={!activeGarment || !historyStatus.canRedo}
                    title="Redo (Ctrl/Cmd + Shift + Z or Ctrl + Y)"
                    aria-label="Redo placement change"
                  >
                    ↷ <span>Redo</span>
                  </button>
                  <button
                    className="toolbar-button"
                    onClick={resetPlacement}
                    disabled={!activeGarment}
                    aria-label="Reset position"
                  >
                    ↺ <span>Reset</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="canvas-stage" ref={canvasStageRef}>
              <div
                className="canvas-wrap"
                style={{
                  position: 'relative',
                  transform: `scale(${previewZoom})`,
                  transformOrigin: 'center center',
                }}
              >
                <canvas
                  ref={previewRef}
                  width={CANVAS_SIZE}
                  height={CANVAS_SIZE}
                  className="product-canvas"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                />

                {showWarpHandles && (
                  <svg
                    viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                    preserveAspectRatio="none"
                    className="warp-overlay"
                    onPointerMove={handleWarpPointerMove}
                    onPointerUp={handleWarpPointerUp}
                    onPointerCancel={handleWarpPointerUp}
                  >
                    <polyline
                      points={warpOutline}
                      fill="none"
                      stroke="#e3222b"
                      strokeWidth="2"
                      vectorEffect="non-scaling-stroke"
                      pointerEvents="none"
                    />

                    {warpCanvasPoints.map((point, index) => (
                      <circle
                        key={`handle-${index}`}
                        cx={point.x}
                        cy={point.y}
                        r="9"
                        fill="#ffffff"
                        stroke="#e3222b"
                        strokeWidth="3"
                        vectorEffect="non-scaling-stroke"
                        style={{
                          pointerEvents: 'auto',
                          cursor: 'grab',
                          touchAction: 'none',
                        }}
                        onPointerDown={(event) =>
                          handleWarpPointerDown(event, index)
                        }
                      />
                    ))}
                  </svg>
                )}

                {!previewReady && (
                  <div className={`canvas-empty ${workflowPage === 3 ? 'canvas-empty-shop' : ''}`}>
                    <div className="empty-symbol">◈</div>
                    {workflowPage === 3 ? (
                      activeShopGarments.length ? (
                        <>
                          <h3>Loading garment preview</h3>
                          <p>Your first selected shop image is being prepared.</p>
                        </>
                      ) : (
                        <>
                          <h3>Select a garment to get started</h3>
                          <p>Return to Choose Garments and tick at least one colour image for this club. Your selected garment will appear here.</p>
                        </>
                      )
                    ) : (
                      <>
                        <h3>Your product preview</h3>
                        <p>
                          Select a club, add a garment image and your design will
                          appear here.
                        </p>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            
          </div>

          <div className="preview-export-panel">
            <strong className="preview-export-title">Export</strong>
            <div className="preview-export-controls">
              <label className="batch-format-control">
                <span>FORMAT</span>
                <select
                  value={batchFormat}
                  onChange={(event) => setBatchFormat(event.target.value)}
                  aria-label="Export format"
                  disabled={working}
                >
                  <option value="webp">WebP</option>
                  <option value="png">PNG</option>
                </select>
              </label>
              <label className="export-size-control">
                <span>SIZE</span>
                <select
                  value={exportSize}
                  onChange={(event) => setExportSize(Number(event.target.value))}
                  aria-label="Export resolution"
                  disabled={working}
                >
                  <option value="1200">1200 × 1200</option>
                  <option value="1000">1000 × 1000</option>
                  <option value="800">800 × 800</option>
                  <option value="700">700 × 700</option>
                  <option value="600">600 × 600</option>
                  <option value="500">500 × 500</option>
                </select>
              </label>
              <button
                className="export-button export-primary preview-export-button"
                disabled={working || !activeClub || shopExportCount < 1}
                onClick={exportClubShopZip}
                title="Export all selected shop images as a ZIP"
              >
                {working ? 'Preparing…' : 'Export'}
              </button>
            </div>
          </div>
        </section>

        <section className={`sidebar sidebar-right ${rightOpen ? '' : 'collapsed'}`}>
          <div className="sidebar-heading">
            {rightOpen && (
              <div className="sidebar-title-wrap">
                <h2>DESIGN CONTROLS</h2>
              </div>
            )}

            <button
              className="edge-collapse-button edge-collapse-right"
              onClick={() => setRightOpen((value) => !value)}
              title={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
              aria-label={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
            >
              {rightOpen ? '›' : '‹'}
            </button>
          </div>

          {rightOpen && (
            <div className="sidebar-content inspector-content">
              <div className="panel-section inspector-panel">
                <h3 className="inspector-accordion-title">SPONSOR LOGOS</h3>
                <div className="inspector-accordion" id="sponsor-logos-content" hidden={!sponsorLogosAccordionOpen}>
                  <div className="inspector-accordion-content">
                {!activeClub ? (
                  <p className="empty-message">
                    Select or create a club first.
                  </p>
                ) : (
                  <>
                    <div className="upload-card add-sponsor-upload-card">
                      <div className="upload-card-copy">
                        <strong>Sponsor logos</strong>
                        <small>
                          {activeClub.sponsors?.length
                            ? `${activeClub.sponsors.length} logos uploaded`
                            : 'Add a sponsor logo'}
                        </small>
                      </div>
                      <label className="small-upload-button add-sponsor-upload-button">
                        + Add logo
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(event) =>
                            addSponsor(event.target.files?.[0])
                          }
                        />
                      </label>
                    </div>

                    {(activeClub.sponsors || []).map((sponsor) => (
                      <div className="sponsor-row" key={sponsor.id}>
                        <img src={sponsor.image} alt="" />
                        <span>{sponsor.name}</span>
                        <button
                          className="remove-button"
                          onClick={() => removeSponsor(sponsor.id)}
                          title="Remove sponsor"
                        >
                          ×
                        </button>
                      </div>
                    ))}

                    {!activeClub.sponsors?.length && (
                      <p className="empty-message compact">
                        Sponsor logos will appear here.
                      </p>
                    )}
                  </>
                )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={sponsorLogosAccordionOpen}
                aria-controls="sponsor-logos-content"
                aria-label={sponsorLogosAccordionOpen ? 'Collapse sponsor logos' : 'Expand sponsor logos'}
                onClick={() => setSponsorLogosAccordionOpen((value) => !value)}
              >
                <span aria-hidden="true">{sponsorLogosAccordionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="panel-section positioning-section inspector-panel">
                <h3 className="inspector-accordion-title">POSITION & SIZE</h3>
                <div className="inspector-accordion" id="position-size-content" hidden={!positionSizeAccordionOpen}>
                  <div className="inspector-accordion-content">
                {!activeGarment ? (
                  <p className="empty-message">
                    Choose a garment to edit its position.
                  </p>
                ) : (
                  <>
                    <div className="layout-presets">
                      <div className="layout-presets-heading">
                        <span>MY LAYOUT PRESETS</span>
                      </div>
                      <div className="layout-preset-save-row">
                        <input
                          className="layout-preset-name"
                          type="text"
                          maxLength={60}
                          value={layoutPresetName}
                          onChange={(event) => setLayoutPresetName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') saveLayoutPreset();
                          }}
                          placeholder="Name this layout..."
                          aria-label="Name for new layout preset"
                        />
                        <button
                          type="button"
                          className="layout-preset-save-button"
                          disabled={!layoutPresetName.trim()}
                          onClick={saveLayoutPreset}
                        >
                          Save preset as
                        </button>
                      </div>
                      {layoutPresets.length ? (
                        <div className="layout-preset-list">
                          {layoutPresets.map((preset) => (
                            <div className="layout-preset-item" key={preset.id}>
                              <button
                                type="button"
                                className="layout-preset-apply"
                                onClick={() => applySavedLayoutPreset(preset)}
                                title={`Apply ${preset.name}`}
                              >
                                <strong>{preset.name}</strong>
                              </button>
                              <button
                                type="button"
                                className="layout-preset-delete"
                                onClick={() => deleteLayoutPreset(preset.id)}
                                title={`Delete ${preset.name}`}
                                aria-label={`Delete layout preset ${preset.name}`}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="layout-preset-empty">
                          No saved layouts yet. Arrange the kit, then save it here.
                        </p>
                      )}
                    </div>

                    <label className="field-label">EDITING LAYER</label>
                    <select
                      className="layer-select"
                      value={placementTarget}
                      onChange={(event) => selectTarget(event.target.value)}
                    >
                      <option value="badge">Club badge</option>
                      {(activeClub?.sponsors || []).map((sponsor) => (
                        <option
                          key={sponsor.id}
                          value={`sponsor:${sponsor.id}`}
                        >
                          Sponsor: {sponsor.name}
                        </option>
                      ))}
                    </select>

                    {target && (
                      <>
                        <div className="editing-layer-label">
                          <span className="editing-dot" />
                          Editing {targetLabel}
                        </div>

                        <div className="range-control range-x-position">
                          <div className="range-heading">
                            <label>Horizontal position</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="0"
                              max="1200"
                              step="1"
                              value={target.x}
                              onChange={(event) =>
                                updateTargetPlacement('x', event.target.value)
                              }
                              aria-label="Horizontal position in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1200"
                            step="1"
                            disabled={placementTarget === 'garment'}
                            style={{ '--range-progress': getRangeProgress(target.x, 0, 1200) }}
                            value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.x}
                            onChange={(event) =>
                              updateTargetPlacement('x', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-y-position">
                          <div className="range-heading">
                            <label>Vertical position</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="0"
                              max="1200"
                              step="1"
                              disabled={placementTarget === 'garment'}
                              value={target.y}
                              onChange={(event) =>
                                updateTargetPlacement('y', event.target.value)
                              }
                              aria-label="Vertical position in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="0"
                            max="1200"
                            step="1"
                            disabled={placementTarget === 'garment'}
                            style={{ '--range-progress': getRangeProgress(target.y, 0, 1200) }}
                            value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.y}
                            onChange={(event) =>
                              updateTargetPlacement('y', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-layer-size">
                          <div className="range-heading">
                            <label>Layer size</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="30"
                              max="350"
                              step="1"
                              value={target.size}
                              onChange={(event) =>
                                updateTargetPlacement('size', event.target.value)
                              }
                              aria-label="Layer size in pixels"
                            />
                          </div>
                          <input
                            type="range"
                            min="30"
                            max="350"
                            step="1"
                            style={{ '--range-progress': getRangeProgress(target.size, 30, 350) }}
                            value={target.size}
                            onChange={(event) =>
                              updateTargetPlacement('size', event.target.value)
                            }
                          />
                        </div>

                        <div className="range-control range-rotation">
                          <div className="range-heading">
                            <label>Rotation</label>
                            <input
                              className="precision-number"
                              type="number"
                              min="-180"
                              max="180"
                              step="1"
                              value={target.rotation || 0}
                              onChange={(event) =>
                                updateTargetPlacement(
                                  'rotation',
                                  event.target.value
                                )
                              }
                              aria-label="Layer rotation in degrees"
                            />
                          </div>
                          <input
                            type="range"
                            min="-180"
                            max="180"
                            step="1"
                            style={{ '--range-progress': getRangeProgress(target.rotation || 0, -180, 180) }}
                            value={target.rotation || 0}
                            onChange={(event) =>
                              updateTargetPlacement(
                                'rotation',
                                event.target.value
                              )
                            }
                          />
                        </div>
                        {placementTarget !== 'garment' && (
                          <>
                            <div className="range-control range-horizontal-skew">
                              <div className="range-heading">
                                <label>Horizontal skew</label>
                                <output>{Math.round(target.skewX || 0)}°</output>
                              </div>
                              <input
                                type="range"
                                min="-35"
                                max="35"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.skewX || 0, -35, 35) }}
                                value={target.skewX || 0}
                                onChange={(event) =>
                                  updateTargetPlacement('skewX', event.target.value)
                                }
                                aria-label="Horizontal artwork skew in degrees"
                              />
                            </div>
                            <div className="range-control range-vertical-skew">
                              <div className="range-heading">
                                <label>Vertical skew</label>
                                <output>{Math.round(target.skewY || 0)}°</output>
                              </div>
                              <input
                                type="range"
                                min="-35"
                                max="35"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.skewY || 0, -35, 35) }}
                                value={target.skewY || 0}
                                onChange={(event) =>
                                  updateTargetPlacement('skewY', event.target.value)
                                }
                                aria-label="Vertical artwork skew in degrees"
                              />
                            </div>
                          </>
                        )}

                        {(placementTarget === 'badge' || placementTarget.startsWith('sponsor:')) && (
                          <section className="badge-warp-section" aria-label="Badge Warp settings">
                            <div className="badge-warp-section-heading">BADGE WARP</div>
                            <div className="warp-panel badge-warp-panel">
                              <div className="badge-warp-control-row">
                              <button
                                type="button"
                                className={`badge-warp-toggle ${activeLayerWarp?.enabled ? 'enabled' : ''}`}
                                disabled={!activeLayerImageSource && !activeLayerWarp?.enabled}
                                onClick={() =>
                                  activeLayerWarp?.enabled
                                    ? disableLayerWarp()
                                    : enableLayerWarp()
                                }
                                aria-pressed={!!activeLayerWarp?.enabled}
                                title={activeLayerWarp?.enabled ? 'Turn Badge Warp off' : 'Turn Badge Warp on'}
                              >
                                <span>Badge Warp</span>
                                <strong>{activeLayerWarp?.enabled ? 'ON' : 'OFF'}</strong>
                              </button>
                              <button
                                type="button"
                                className={`toolbar-button badge-warp-action ${warpEditMode ? 'warp-editing' : ''}`}
                                disabled={!activeLayerWarp?.enabled}
                                onClick={() => setWarpEditMode((value) => !value)}
                              >
                                {warpEditMode ? 'Finish editing' : 'Edit corners'}
                              </button>
                              <button
                                type="button"
                                className="toolbar-button badge-warp-action"
                                disabled={!activeLayerWarp?.enabled}
                                onClick={resetLayerWarp}
                              >
                                Reset
                              </button>
                            </div>
                            {activeLayerWarp?.enabled && warpEditMode && (
                              <p className="warp-edit-hint badge-warp-hint">
                                Drag the four preview corners to shape the artwork.
                              </p>
                            )}
                            </div>
                          </section>
                        )}
                      </>
                    )}
                  </>
                )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="accordion-panel-toggle"
                aria-expanded={positionSizeAccordionOpen}
                aria-controls="position-size-content"
                aria-label={positionSizeAccordionOpen ? 'Collapse position and size' : 'Expand position and size'}
                onClick={() => setPositionSizeAccordionOpen((value) => !value)}
              >
                <span aria-hidden="true">{positionSizeAccordionOpen ? '⌃' : '⌄'}</span>
              </button>

              <div className="inspector-note">
                <span>✥</span>
                <p>
                  Tip: You can drag the selected layer directly on the product
                  preview for quick positioning.
                </p>
              </div>
            </div>
          )}
        </section>
      </main>
      )}
    </div>
  );
}

export default App;
