import backgroundElementBot from '../../assets/Background-Element-Bot.png';
import backgroundElementMid from '../../assets/Background-Element-Mid.png';
import backgroundElementTop from '../../assets/Background-Element-Top.png';
import { defaultPlacement, getTemplateBadgePlacement } from '../../utils/placement.js';
import { getValidWarp, normalizeWarp } from '../../utils/warp.js';
import {
  containImage,
  coverImage,
  drawWarpedImage,
  getContainedImageDimensions,
  loadImage,
  tintTemplateLayer,
} from '../images/canvas.js';

export const CANVAS_SIZE = 1200;

async export async function drawClubBackgroundTemplate(context, club) {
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

async export async function drawClubSetupBrandPreview(canvas, club) {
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

async export async function makeComposition(club, garment, variant) {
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

async export async function createProductExportBlob(club, garment, variant, size, format) {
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
