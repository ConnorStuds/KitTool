export const defaultPlacement = () => ({
  garment: { x: 600, y: 600, scale: 1.29, rotation: 0 },
  badge: { x: 145, y: 145, size: 150, rotation: 0, skewX: 0, skewY: 0 },
  sponsors: [],
});

export function clonePlacementSnapshot(placement) {
  return JSON.parse(JSON.stringify(placement || defaultPlacement()));
}

export function ensureSponsorPlacements(placement, sponsors = []) {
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

export function readSkewValue(position, axis, fallback = 0) {
  const value = Number(position?.[axis]);
  if (Number.isFinite(value)) return value;

  const fallbackValue = Number(fallback);
  return Number.isFinite(fallbackValue) ? fallbackValue : 0;
}

export function getTemplateBadgePlacement(position) {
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
