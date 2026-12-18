import { defaultPlacement, getTemplateBadgePlacement, readSkewValue } from '../../utils/placement.js';

export function getTargetPlacement(placement, target) {
  if (target === 'garment') return placement.garment;
  if (target === 'badge') return getTemplateBadgePlacement(placement.badge);
  if (target.startsWith('sponsor:')) {
    const sponsorId = target.split(':')[1];
    return placement.sponsors?.find((item) => item.id === sponsorId) || null;
  }
  return null;
}

export function updatePlacementField(current, target, field, numericValue) {
  const updatedPlacement = { ...current };
  if (target === 'garment') {
    if (field === 'x' || field === 'y') return null;
    updatedPlacement.garment = { ...current.garment, [field]: numericValue };
  } else if (target === 'badge') {
    updatedPlacement.badge = { ...getTemplateBadgePlacement(current.badge), [field]: numericValue };
  } else if (target.startsWith('sponsor:')) {
    const sponsorId = target.split(':')[1];
    updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
      item.id === sponsorId ? { ...item, [field]: numericValue } : item
    );
  }
  return updatedPlacement;
}

export function updatePlacementPosition(current, target, x, y) {
  if (target === 'garment') return null;
  const updatedPlacement = { ...current };
  if (target === 'badge') {
    updatedPlacement.badge = { ...getTemplateBadgePlacement(current.badge), x, y };
  } else if (target.startsWith('sponsor:')) {
    const sponsorId = target.split(':')[1];
    updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
      item.id === sponsorId ? { ...item, x, y } : item
    );
  }
  return updatedPlacement;
}

export function updatePlacementWarp(current, target, updatedWarp) {
  const updatedPlacement = { ...current };
  if (target === 'badge') {
    updatedPlacement.badge = { ...getTemplateBadgePlacement(current.badge), warp: updatedWarp };
  } else if (target.startsWith('sponsor:')) {
    const sponsorId = target.split(':')[1];
    updatedPlacement.sponsors = (current.sponsors || []).map((item) =>
      item.id === sponsorId ? { ...item, warp: updatedWarp } : item
    );
  } else {
    return null;
  }
  return updatedPlacement;
}

export function createLayoutPresetPlacement(current, clubSponsors) {
  const sponsors = (clubSponsors || []).map((sponsor, index) => {
    const position = current.sponsors?.find((item) => item.id === sponsor.id);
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
        ? { ...position.warp, points: position.warp.points?.map((point) => ({ ...point })) }
        : null,
    };
  }).filter(Boolean);
  const badge = {
    ...defaultPlacement().badge,
    ...(current.badge || {}),
    skewX: readSkewValue(current.badge, 'skewX'),
    skewY: readSkewValue(current.badge, 'skewY'),
    warp: current.badge?.warp
      ? { ...current.badge.warp, points: current.badge.warp.points?.map((point) => ({ ...point })) }
      : null,
  };
  return { badge, sponsors };
}

export function applyLayoutPresetPlacement(current, savedPlacement, clubSponsors) {
  const savedSponsors = savedPlacement.sponsors || [];
  const positionedSponsors = (clubSponsors || []).map((sponsor, index) => {
    const existing = current.sponsors?.find((item) => item.id === sponsor.id);
    const fallback = existing || { x: 600, y: 570 + index * 100, size: 190, rotation: 0 };
    const savedPosition = savedSponsors.find((item) => item.index === index);
    return {
      ...fallback,
      ...(savedPosition ? {
        x: savedPosition.x,
        y: savedPosition.y,
        size: savedPosition.size,
        rotation: savedPosition.rotation || 0,
        skewX: readSkewValue(savedPosition, 'skewX', readSkewValue(fallback, 'skewX')),
        skewY: readSkewValue(savedPosition, 'skewY', readSkewValue(fallback, 'skewY')),
        warp: savedPosition.warp
          ? { ...savedPosition.warp, points: savedPosition.warp.points?.map((point) => ({ ...point })) }
          : fallback.warp || null,
      } : {}),
      id: sponsor.id,
    };
  });
  return {
    ...current,
    badge: {
      ...defaultPlacement().badge,
      ...(current.badge || {}),
      ...(savedPlacement.badge || {}),
      skewX: readSkewValue(savedPlacement.badge, 'skewX', readSkewValue(current.badge, 'skewX')),
      skewY: readSkewValue(savedPlacement.badge, 'skewY', readSkewValue(current.badge, 'skewY')),
    },
    sponsors: positionedSponsors,
  };
}
