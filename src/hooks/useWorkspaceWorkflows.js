import { useEffect } from 'react';
import { isDesktopApp, writeCatalogue } from '../services/imageLibrary/desktopBridge.js';
import { getAllRecords, getPendingDatabaseWriteCount, writeRecordCollections } from '../services/persistence/indexedDb.js';
import { makeComposition, CANVAS_SIZE } from '../services/composition/clubComposition.js';
import { getUnrecognisedGarmentColourWords } from '../utils/garmentColours.js';
import { defaultPlacement } from '../utils/placement.js';
import { normalizeWarp } from '../utils/warp.js';
import { APP_PAGE } from '../utils/appPages.js';

export function useWorkspaceInitialLoad({
  setClubs,
  setGarments,
  setLayoutPresets,
  setKnownGarmentColours,
  setWorkspaceLoaded,
  setActiveGarmentId,
  setActiveVariantId,
  setPlacementTarget,
  setUnrecognisedColourQueue,
  setStatus,
}) {
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [storedClubs, storedGarments, storedLayoutPresets, storedGarmentColours] = await Promise.all([
          getAllRecords('clubs'),
          getAllRecords('garments'),
          getAllRecords('layoutPresets'),
          getAllRecords('garmentColours'),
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
        setKnownGarmentColours(storedGarmentColours);
        setWorkspaceLoaded(true);

        // Start Page 1 with no club selected; the user chooses the shop to open.
        if (upgradedGarments.length) {
          const firstGarment = upgradedGarments[0];
          setActiveGarmentId(firstGarment.id);
          setPlacementTarget('badge');

          if (firstGarment.variants?.length) {
            setActiveVariantId(firstGarment.variants[0].id);
          }
        }

        const savedUnrecognisedColours = upgradedGarments.flatMap((garment) =>
          (garment.variants || []).flatMap((variant) =>
            getUnrecognisedGarmentColourWords(variant.name, storedGarmentColours).map(({ word, index }) => ({
              garmentId: garment.id,
              variantId: variant.id,
              variantName: variant.name,
              unknownWord: word,
              wordIndex: index,
              previewColor: variant.previewColor,
            }))
          )
        );
        setUnrecognisedColourQueue(savedUnrecognisedColours);
        if (savedUnrecognisedColours.length) {
          const firstPending = savedUnrecognisedColours[0];
          setActiveGarmentId(firstPending.garmentId);
          setActiveVariantId(firstPending.variantId);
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
}

export function usePortableCatalogueSync({
  garments,
  desktopLibraryInfo,
  workspaceLoaded,
  isRestoring,
  restoreInProgressRef,
  setLibraryHealth,
  setCatalogueHasIssues,
  setLibraryLog,
  setStatus,
}) {
  useEffect(() => {
    if (
      !workspaceLoaded ||
      !isDesktopApp() ||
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
        const result = await writeCatalogue(indexGarments);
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
}

export function useActiveProjectAutosave({
  activeGarment,
  activeGarmentLibrary,
  activeClub,
  isRestoring,
  restoreInProgressRef,
  autosaveVersionRef,
  autosavePendingRef,
  autosaveInFlightRef,
  setStatus,
}) {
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
}

export function useWorkspaceExitFlush({
  clubs,
  garments,
  layoutPresets,
  knownGarmentColours,
  autosaveVersionRef,
  autosavePendingRef,
  autosaveInFlightRef,
  projectActionCountRef,
}) {
  useEffect(() => {
    function flushWorkspaceOnExit() {
      const saveVersion = autosaveVersionRef.current;
      autosaveInFlightRef.current = true;

      writeRecordCollections({
        clubs,
        garments,
        layoutPresets,
        garmentColours: knownGarmentColours,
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
        getPendingDatabaseWriteCount() === 0 &&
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
          getPendingDatabaseWriteCount() > 0 ||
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
  }, [clubs, garments, layoutPresets, knownGarmentColours]);
}

export function useCanvasPreviewComposition({
  workflowPage,
  previewRef,
  previewRequestRef,
  activeClub,
  activeGarment,
  activeVariant,
  setPreviewReady,
  setStatus,
}) {
  useEffect(() => {
    let cancelled = false;
    const requestId = ++previewRequestRef.current;

    async function drawPreview() {
      if (workflowPage !== APP_PAGE.REVIEW_EXPORT) {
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
}

export function useAutomaticLibraryVerification({
  libraryHealth,
  desktopLibraryInfo,
  libraryAutoVerifyAttemptedRef,
  verifyDesktopLibrary,
}) {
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
}
