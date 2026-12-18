import { getVariantColourSwatch } from '../../utils/garmentColours.js';
import { defaultPlacement } from '../../utils/placement.js';

export function getActiveShopGarments(shopGarmentIds, shopVariantIds, garments) {
  return shopGarmentIds
    .map((id) => garments.find((garment) => garment.id === id))
    .filter((garment) => garment && (shopVariantIds[garment.id] || []).some(
      (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
    ));
}

export function getSelectedVariantsForGarment(garment, selectedVariantIds) {
  return garment
    ? (garment.variants || []).filter((variant) =>
        selectedVariantIds.includes(variant.id) && !!variant.image
      )
    : [];
}

export function getShopVariantSwatches(garment, selectedVariantIds, knownGarmentColours) {
  return new Map((garment?.variants || [])
    .filter((variant) => selectedVariantIds.includes(variant.id) && !!variant.image)
    .map((variant) => [
      variant.id,
      getVariantColourSwatch(variant, knownGarmentColours),
    ]));
}

export function getActiveGarmentWithPlacement(garment, club) {
  if (!garment) return undefined;
  const shopPlacement = club?.shopPlacements?.[garment.id];
  return {
    ...garment,
    placement: shopPlacement || garment.placement || defaultPlacement(),
  };
}
