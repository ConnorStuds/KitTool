import { useEffect } from 'react';
import { getCurrentLibrary, isDesktopApp } from '../services/imageLibrary/desktopBridge.js';
import { saveRecord } from '../services/persistence/indexedDb.js';
import { drawClubSetupBrandPreview } from '../services/composition/clubComposition.js';
import { loadImage } from '../services/images/canvas.js';
import { getColourInputHex } from '../utils/garmentColours.js';
import { clonePlacementSnapshot, defaultPlacement } from '../utils/placement.js';
import { APP_PAGE } from '../utils/appPages.js';

export function useAnimationFrameCleanup(dragFrameRef, warpFrameRef) {
  useEffect(() => () => {
    if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
    if (warpFrameRef.current !== null) window.cancelAnimationFrame(warpFrameRef.current);
  }, []);
}

export function usePendingColourInputEffect(pending, setManualColourName, setManualColourHex) {
  useEffect(() => {
    if (!pending) {
      setManualColourName('');
      setManualColourHex('#808080');
      return;
    }
    setManualColourName('');
    setManualColourHex(getColourInputHex(pending.previewColor));
  }, [pending?.variantId, pending?.wordIndex]);
}

export function usePendingColourSelectionEffect(
  pending,
  workflowPage,
  activeGarmentId,
  activeVariantId,
  setActiveGarmentId,
  setActiveVariantId
) {
  useEffect(() => {
    if (workflowPage !== APP_PAGE.GARMENT_SELECTION || !pending) return;
    if (activeGarmentId !== pending.garmentId) {
      setActiveGarmentId(pending.garmentId);
    }
    if (activeVariantId !== pending.variantId) {
      setActiveVariantId(pending.variantId);
    }
  }, [
    workflowPage,
    pending?.garmentId,
    pending?.variantId,
    activeGarmentId,
    activeVariantId,
  ]);
}

export function useDesktopLibraryLoadEffect(setDesktopLibraryInfo) {
  useEffect(() => {
    if (!isDesktopApp()) return undefined;
    let cancelled = false;

    getCurrentLibrary()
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
}

export function usePreviewWheelEffect(canvasStageRef, setPreviewZoom) {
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
}

export function useClubBrandPreviewEffect(workflowPage, clubDraft, clubBrandPreviewRef) {
  useEffect(() => {
    if (workflowPage !== APP_PAGE.CLUB_SETUP || !clubDraft || !clubBrandPreviewRef.current) {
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
}

export function useActiveLayerAspectRatioEffect(activeLayerImageSource, setActiveLayerAspectRatio) {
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
}

export function usePlacementHistoryResetEffect(
  activeHistoryKey,
  activeClub,
  garments,
  activeGarmentId,
  placementHistoryRef,
  setHistoryStatus
) {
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
}

export function useGarmentPreviewUrlsEffect(garments, setGarmentPreviewUrls) {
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
}

export function useVariantPreviewUrlsEffect(activeGarmentLibrary, setVariantPreviewUrls) {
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
}

export function useVariantEditResetEffect(
  activeGarmentId,
  setVariantListEditOpen,
  setEditingVariantId,
  setEditingVariantName
) {
  useEffect(() => {
    setVariantListEditOpen(false);
    setEditingVariantId('');
    setEditingVariantName('');
  }, [activeGarmentId]);
}

export function usePlacementHistoryShortcuts(undoPlacement, redoPlacement) {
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
}
