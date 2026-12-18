import { saveRecord } from '../../services/persistence/indexedDb.js';
import { defaultPlacement, ensureSponsorPlacements } from '../../utils/placement.js';
import { APP_PAGE } from '../../utils/appPages.js';

export function useShopWorkflow({ data, actions, refs }) {
  const { activeClub, garments, activeGarmentId } = data;
  const {
    setClubs,
    setStatus,
    setActiveGarmentId,
    setActiveVariantId,
    setPlacementTarget,
    setWarpEditMode,
    setEditingVariantId,
    setWorkflowPage,
    setPreviewReady,
  } = actions;
  const { returningReviewSelectionRef } = refs;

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

  function continueToGarments() {
    if (!activeClub) return;
    setWorkflowPage(APP_PAGE.GARMENT_SELECTION);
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
      setPreviewReady(false);
      setWorkflowPage(APP_PAGE.REVIEW_EXPORT);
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
    setWorkflowPage(APP_PAGE.REVIEW_EXPORT);
  }

  return {
    toggleShopVariant,
    openGarmentForShop,
    openGarmentForReview,
    continueToGarments,
    continueToReview,
  };
}
