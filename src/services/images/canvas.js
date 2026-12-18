import { getValidWarp } from '../../utils/warp.js';

const imageCache = new Map();
const blobImageCache = new WeakMap();
const tintedTemplateCache = new WeakMap();

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function canvasToFile(canvas, filename, type = 'image/webp', quality = 0.94) {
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

export function loadImage(source) {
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

export function coverImage(context, image, width, height) {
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

export function getContainedImageDimensions(image, maxSize) {
  const scale = Math.min(maxSize / image.width, maxSize / image.height);
  return {
    width: image.width * scale,
    height: image.height * scale,
  };
}

export function containImage(context, image, x, y, width, height) {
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
export function drawImageTriangle(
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
export function drawWarpedImage(context, image, width, height, warp) {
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

export function tintTemplateLayer(image, colour) {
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
