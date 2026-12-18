
import { useCallback, useMemo, useRef, useState } from 'react';
import StudioHeader from './components/layout/StudioHeader.jsx';
import WorkflowNavigation from './components/layout/WorkflowNavigation.jsx';
import LibraryLogDialog from './components/shared/LibraryLogDialog.jsx';
import ClubSetupScreen from './features/clubs/ClubSetupScreen.jsx';
import ClubSelectionScreen from './features/clubs/ClubSelectionScreen.jsx';
import StyleGuideScreen from './features/admin/StyleGuideScreen.jsx';
import GarmentSelectionScreen from './features/garments/GarmentSelectionScreen.jsx';
import EditorWorkspaceScreen from './features/editor/EditorWorkspaceScreen.jsx';

import {
  useActiveProjectAutosave,
  useAutomaticLibraryVerification,
  useCanvasPreviewComposition,
  usePortableCatalogueSync,
  useWorkspaceExitFlush,
  useWorkspaceInitialLoad,
} from './hooks/useWorkspaceWorkflows.js';
import {
  useActiveLayerAspectRatioEffect,
  useAnimationFrameCleanup,
  useClubBrandPreviewEffect,
  useDesktopLibraryLoadEffect,
  useGarmentPreviewUrlsEffect,
  usePendingColourInputEffect,
  usePendingColourSelectionEffect,
  usePlacementHistoryResetEffect,
  usePlacementHistoryShortcuts,
  usePreviewWheelEffect,
  useVariantEditResetEffect,
  useVariantPreviewUrlsEffect,
} from './hooks/useStudioLifecycle.js';
import {
  addImageFile,
  canDeleteImageAssets,
  chooseLibraryFolder,
  deleteImageAssets,
  isDesktopApp,
  verifyLibrary,
} from './services/imageLibrary/desktopBridge.js';
import { summarizeLibraryVerification } from './services/imageLibrary/verification.js';
import {
  deleteGarmentsAndSaveClubs,
  deleteRecord,
  saveRecord,
  writeGarmentColourBatch,
  writeRecordCollections,
} from './services/persistence/indexedDb.js';
import {
  GARMENT_COLOUR_HEX,
  NEON_GARMENT_COLOUR_HEX,
  getGarmentColourSwatch,
  getUnrecognisedGarmentColourWords,
  getVariantColourSwatch,
  replaceGarmentColourWord,
} from './utils/garmentColours.js';
import {
  createAutoWarp,
  getValidWarp,
  normalizeWarp,
} from './utils/warp.js';
import {
  clonePlacementSnapshot,
  defaultPlacement,
  ensureSponsorPlacements,
} from './utils/placement.js';
import { buildProductFilename, cleanName } from './utils/filenames.js';
import { createZipBlob } from './services/exports/zip.js';
import { CANVAS_SIZE, createProductExportBlob, drawClubSetupBrandPreview } from './services/composition/clubComposition.js';
import { downloadBlob } from './services/exports/download.js';
import { getRangeProgress } from './utils/range.js';
import { makeId } from './utils/ids.js';
import { createDefaultKitColour } from './features/clubs/kitColours.js';
import {
  getActiveGarmentWithPlacement,
  getActiveShopGarments,
  getSelectedVariantsForGarment,
  getShopVariantSwatches,
} from './features/garments/selectors.js';
import { MAX_HISTORY_STEPS } from './utils/history.js';
import {
  getCanvasPointerPosition,
  getWarpCanvasPoints as getWarpCanvasPointsForLayer,
  getWarpPointFromCanvasPosition,
} from './features/editor/geometry.js';
import {
  applyLayoutPresetPlacement,
  createLayoutPresetPlacement,
  getTargetPlacement,
  updatePlacementField,
  updatePlacementPosition,
  updatePlacementWarp,
} from './features/editor/placementOperations.js';
import {
  createRestoredPlacementHistory,
  createWorkspaceBackupPayload,
  decodeBackupValue,
  getRestoredUnrecognisedColourQueue,
  normalizeRestoredBackupStores,
  validateBackupPayload,
} from './services/persistence/backup.js';
import {
  canvasToFile,
  fileToDataUrl,
  loadImage,
} from './services/images/canvas.js';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600-italic.css';
import '@fontsource-variable/bitcount-grid-double/wght.css';
import './index.css';
import './App.css';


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

  useAnimationFrameCleanup(dragFrameRef, warpFrameRef);

  const [clubs, setClubs] = useState([]);
  const [garments, setGarments] = useState([]);
  const [knownGarmentColours, setKnownGarmentColours] = useState([]);
  const [unrecognisedColourQueue, setUnrecognisedColourQueue] = useState([]);
  const [bulkDeleteInProgress, setBulkDeleteInProgress] = useState(false);
  const bulkDeleteInProgressRef = useRef(false);
  const [manualColourName, setManualColourName] = useState('');
  const [manualColourHex, setManualColourHex] = useState('#808080');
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
  const pendingUnrecognisedColour = unrecognisedColourQueue[0] || null;

  usePendingColourInputEffect(pendingUnrecognisedColour, setManualColourName, setManualColourHex);

  usePendingColourSelectionEffect(
    pendingUnrecognisedColour,
    workflowPage,
    activeGarmentId,
    activeVariantId,
    setActiveGarmentId,
    setActiveVariantId
  );

  useDesktopLibraryLoadEffect(setDesktopLibraryInfo);

  usePreviewWheelEffect(canvasStageRef, setPreviewZoom);

  useClubBrandPreviewEffect(workflowPage, clubDraft, clubBrandPreviewRef);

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

  useActiveLayerAspectRatioEffect(activeLayerImageSource, setActiveLayerAspectRatio);

  const activeHistoryKey = `${activeClubId}:${activeGarmentId}`;
  const activeShopVariantIds = activeClub?.shopVariantIds || {};
  const activeShopGarmentIds = activeClub?.shopGarmentIds || [];
  const activeShopGarments = useMemo(
    () => getActiveShopGarments(activeShopGarmentIds, activeShopVariantIds, garments),
    [activeShopGarmentIds, activeShopVariantIds, garments]
  );
  const filteredShopGarments = activeShopGarments;
  const activeGarmentLibrary = garments.find(
    (garment) => garment.id === activeGarmentId
  );
  const selectedVariantIdsForActiveGarment = activeGarmentLibrary
    ? (activeShopVariantIds[activeGarmentLibrary.id] || [])
    : [];
  const selectedVariantsForActiveGarment = getSelectedVariantsForGarment(
    activeGarmentLibrary,
    selectedVariantIdsForActiveGarment
  );
  // Resolve name-based swatches only when the selected variant collection changes.
  const shopVariantSwatches = useMemo(
    () => getShopVariantSwatches(
      activeGarmentLibrary,
      selectedVariantIdsForActiveGarment,
      knownGarmentColours
    ),
    [activeGarmentLibrary?.variants, selectedVariantIdsForActiveGarment, knownGarmentColours]
  );
  const [garmentPreviewUrls, setGarmentPreviewUrls] = useState({});
  const [variantPreviewUrls, setVariantPreviewUrls] = useState({});
  const [variantListEditOpen, setVariantListEditOpen] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState('');
  const [editingVariantName, setEditingVariantName] = useState('');

  useVariantEditResetEffect(
    activeGarmentId,
    setVariantListEditOpen,
    setEditingVariantId,
    setEditingVariantName
  );

  const activeGarment = useMemo(
    () => getActiveGarmentWithPlacement(activeGarmentLibrary, activeClub),
    [activeGarmentLibrary, activeClub]
  );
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

  usePlacementHistoryResetEffect(
    activeHistoryKey,
    activeClub,
    garments,
    activeGarmentId,
    placementHistoryRef,
    setHistoryStatus
  );

  useGarmentPreviewUrlsEffect(garments, setGarmentPreviewUrls);

  useVariantPreviewUrlsEffect(activeGarmentLibrary, setVariantPreviewUrls);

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

  useWorkspaceInitialLoad({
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
  });

  // Keep the portable catalogue index in step with the existing garment workflow.
  // The catalogue contains references and metadata only; original image data stays
  // in the image library and the existing IndexedDB records.
  usePortableCatalogueSync({
    garments,
    desktopLibraryInfo,
    workspaceLoaded,
    isRestoring,
    restoreInProgressRef,
    setLibraryHealth,
    setCatalogueHasIssues,
    setLibraryLog,
    setStatus,
  });

  useActiveProjectAutosave({
    activeGarment,
    activeGarmentLibrary,
    activeClub,
    isRestoring,
    restoreInProgressRef,
    autosaveVersionRef,
    autosavePendingRef,
    autosaveInFlightRef,
    setStatus,
  });

  // Browsers cannot await IndexedDB writes during tab/window shutdown.
  // Warn only while data is still saving, and make a final best-effort write
  // when the document is hidden or the page is being unloaded.
  useWorkspaceExitFlush({
    clubs,
    garments,
    layoutPresets,
    knownGarmentColours,
    autosaveVersionRef,
    autosavePendingRef,
    autosaveInFlightRef,
    projectActionCountRef,
  });

  // Keep the previous canvas visible until the latest composition is ready.
  useCanvasPreviewComposition({
    workflowPage,
    previewRef,
    previewRequestRef,
    activeClub,
    activeGarment,
    activeVariant,
    setPreviewReady,
    setStatus,
  });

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
        ? await addImageFile(file, 'Badges', desktopLibraryInfo)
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
      const libraryAsset = await addImageFile(file, 'Sponsors', desktopLibraryInfo);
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
      if (isDesktopApp() && desktopLibraryInfo) {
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
          backgroundLibraryAsset = await addImageFile(backgroundFile, 'Backgrounds', desktopLibraryInfo);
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

  async function removeGarmentVariant(variantId, skipConfirmation = false) {
    if (!activeGarment) return false;
    const variant = activeGarment.variants?.find((item) => item.id === variantId);
    if (!variant) return false;
    if (!skipConfirmation && !window.confirm(`Delete the colour image "${variant.name}"?`)) return false;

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
      return true;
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
      return false;
    }
  }

  async function addSponsor(file) {
    if (!activeClub || !file) return;

    beginProjectAction();
    try {
      const image = await fileToDataUrl(file);
      const libraryAsset = await addImageFile(file, 'Sponsors', desktopLibraryInfo);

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
      } catch {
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

      const libraryAsset = await addImageFile(file, 'Garments', desktopLibraryInfo);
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
        swatchColors: getGarmentColourSwatch(name, knownGarmentColours),
        createdAt: new Date().toISOString(),
      };
    }));

    const failedUploads = variantResults.filter((result) => result.status === 'rejected');
    const variants = variantResults
      .filter((result) => result.status === 'fulfilled')
      .map((result) => result.value);
    const unrecognisedUploads = variants.flatMap((variant) =>
      getUnrecognisedGarmentColourWords(variant.name, knownGarmentColours).map(({ word, index }) => ({
        garmentId: activeGarment.id,
        variantId: variant.id,
        variantName: variant.name,
        unknownWord: word,
        wordIndex: index,
        previewColor: variant.previewColor,
      }))
    );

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
      if (unrecognisedUploads.length) {
        setUnrecognisedColourQueue((current) => [...current, ...unrecognisedUploads]);
      }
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

  async function deleteUnrecognisedGarmentColour() {
    const pending = unrecognisedColourQueue[0];
    if (!pending) return;
    const deleted = await removeGarmentVariant(pending.variantId, true);
    if (deleted) {
      setUnrecognisedColourQueue((current) => current.filter(
        (item) => item.variantId !== pending.variantId
      ));
    }
  }

  async function deleteAllUnrecognisedGarmentColours() {
    if (bulkDeleteInProgressRef.current || !unrecognisedColourQueue.length) return;
    const queuedVariants = [...new Map(unrecognisedColourQueue.map((item) => [
      JSON.stringify([item.garmentId, item.variantId]), item,
    ])).values()];
    const confirmed = window.confirm(
      `Delete all ${queuedVariants.length} queued unrecognised colour image${queuedVariants.length === 1 ? '' : 's'}?\n\n`
      + 'Each colour will be removed from its project. Its exact local image-library file will also be deleted unless another project record still references it. Shared files will be kept. Garment listings with no colours left will also be removed.\n\n'
      + 'This action cannot be undone.'
    );
    if (!confirmed) return;

    bulkDeleteInProgressRef.current = true;
    setBulkDeleteInProgress(true);
    beginProjectAction();
    const workingGarments = [...garments];
    const workingClubs = [...clubs];
    const report = [];
    const candidates = [];
    const failedGarmentIds = new Set();

    try {
      for (const queuedItem of queuedVariants) {
        const garment = workingGarments.find((item) => item.id === queuedItem.garmentId);
        const variant = garment?.variants?.find((item) => item.id === queuedItem.variantId);
        const label = garment && variant ? `${garment.name} — ${variant.name}` : queuedItem.variantName || queuedItem.unknownWord || 'Queued colour';
        if (!garment || !variant) {
          failedGarmentIds.add(queuedItem.garmentId);
          report.push({ variantId: queuedItem.variantId, line: `FAILED — ${label}: queued project colour could not be found; it remains queued.` });
        } else if (!variant.libraryAssetId) {
          failedGarmentIds.add(garment.id);
          report.push({ variantId: variant.id, line: `FAILED — ${label}: no exact library asset ID is recorded; no file was guessed or deleted, and it remains queued.` });
        } else if (!isDesktopApp() || !desktopLibraryInfo || !canDeleteImageAssets()) {
          failedGarmentIds.add(garment.id);
          report.push({ variantId: variant.id, line: `FAILED — ${label}: desktop image library is unavailable; it remains queued.` });
        } else {
          candidates.push({ queuedItem, garment, variant, label, assetId: variant.libraryAssetId });
        }
      }

      let libraryResult = { results: [], assetCount: desktopLibraryInfo?.assetCount };
      if (candidates.length) {
        const removingVariantIds = new Set(candidates.map((item) => item.variant.id));
        const remainingVariants = workingGarments.flatMap((garment) =>
          (garment.variants || []).filter((variant) => !removingVariantIds.has(variant.id))
        );
        const referencedAssetIds = [
          ...remainingVariants.map((variant) => variant.libraryAssetId),
          ...workingClubs.flatMap((club) => [
            club.badgeLibraryAssetId, club.backgroundLibraryAssetId,
            ...(club.sponsors || []).map((sponsor) => sponsor.libraryAssetId),
          ]),
        ].filter((id) => typeof id === 'string' && id);
        const referencedAssetPaths = [
          ...remainingVariants.map((variant) => variant.libraryRelativePath),
          ...workingClubs.flatMap((club) => [
            club.badgeLibraryRelativePath, club.backgroundLibraryRelativePath,
            ...(club.sponsors || []).map((sponsor) => sponsor.libraryRelativePath),
          ]),
        ].filter((value) => typeof value === 'string' && value);
        try {
          libraryResult = await deleteImageAssets(
            [...new Set(candidates.map((item) => item.assetId))].map((assetId) => ({
              assetId,
              referencedAssetIds: [...new Set(referencedAssetIds)],
              referencedAssetPaths: [...new Set(referencedAssetPaths)],
            }))
          );
        } catch (error) {
          console.error('Could not process bulk image-library deletion:', error);
          libraryResult = {
            results: [...new Set(candidates.map((item) => item.assetId))].map((assetId) => ({
              assetId,
              status: 'failed',
              error: error.message || 'Unknown image-library error',
            })),
            assetCount: desktopLibraryInfo?.assetCount,
          };
        }

        const byAsset = new Map((libraryResult.results || []).map((item) => [item.assetId, item]));
        candidates.forEach((item) => {
          const result = byAsset.get(item.assetId);
          if (!result || !['deleted', 'already-missing', 'already-deleted', 'retained'].includes(result.status)) {
            failedGarmentIds.add(item.garment.id);
            report.push({ variantId: item.variant.id, line: `FAILED — ${item.label}: ${result?.error || 'image library did not confirm deletion'}; project colour unchanged and remains queued.` });
          } else {
            item.libraryStatus = result.status;
          }
        });

        const succeeded = candidates.filter((item) => item.libraryStatus);
        if (succeeded.length) {
          const removedVariantIds = new Set(succeeded.map((item) => item.variant.id));
          const affectedGarmentIds = new Set(succeeded.map((item) => item.garment.id));
          const deletedGarmentIds = [];
          const updatedGarments = [];
          workingGarments.forEach((garment) => {
            if (!affectedGarmentIds.has(garment.id)) return;
            const variants = (garment.variants || []).filter((variant) => !removedVariantIds.has(variant.id));
            if (!variants.length && !failedGarmentIds.has(garment.id)) deletedGarmentIds.push(garment.id);
            else updatedGarments.push({ ...garment, variants });
          });
          const deletedGarmentSet = new Set(deletedGarmentIds);
          const updatedClubs = workingClubs.flatMap((club) => {
            const shopVariantIds = { ...(club.shopVariantIds || {}) };
            let changed = false;
            const garmentKeys = new Set([...Object.keys(shopVariantIds), ...(club.shopGarmentIds || [])]);
            garmentKeys.forEach((garmentId) => {
              if (deletedGarmentSet.has(garmentId)) {
                if (Object.prototype.hasOwnProperty.call(shopVariantIds, garmentId)) changed = true;
                delete shopVariantIds[garmentId];
                return;
              }
              if (!affectedGarmentIds.has(garmentId)) return;
              const before = shopVariantIds[garmentId] || [];
              const after = before.filter((id) => !removedVariantIds.has(id));
              if (after.length !== before.length) changed = true;
              if (after.length) shopVariantIds[garmentId] = after;
              else if (Object.prototype.hasOwnProperty.call(shopVariantIds, garmentId)) {
                delete shopVariantIds[garmentId];
                changed = true;
              }
            });
            const shopGarmentIds = (club.shopGarmentIds || []).filter((id) => {
              if (deletedGarmentSet.has(id)) { changed = true; return false; }
              if (affectedGarmentIds.has(id) && !(shopVariantIds[id] || []).length) { changed = true; return false; }
              return true;
            });
            return changed ? [{ ...club, shopVariantIds, shopGarmentIds }] : [];
          });

          let projectSaved = false;
          try {
            await writeGarmentColourBatch(updatedGarments, deletedGarmentIds, updatedClubs);
            projectSaved = true;
          } catch (error) {
            console.error('Could not save bulk project colour deletion:', error);
            succeeded.forEach((item) => report.push({
              variantId: item.variant.id,
              line: `FAILED — ${item.label}: local image was ${item.libraryStatus === 'retained' ? 'kept as shared' : 'deleted or already absent'}, but project save failed; queue entry remains for retry.`,
            }));
          }

          if (projectSaved) {
            const nextGarments = workingGarments
              .filter((garment) => !deletedGarmentSet.has(garment.id))
              .map((garment) => updatedGarments.find((item) => item.id === garment.id) || garment);
            const nextClubs = workingClubs.map((club) => updatedClubs.find((item) => item.id === club.id) || club);
            setGarments(nextGarments);
            setClubs(nextClubs);
            setUnrecognisedColourQueue((current) => current.filter((item) => !removedVariantIds.has(item.variantId)));
            if (Number.isFinite(libraryResult.assetCount)) {
              setDesktopLibraryInfo((current) => current ? { ...current, assetCount: libraryResult.assetCount } : current);
            }
            if (deletedGarmentSet.has(activeGarmentId)) {
              const fallback = nextGarments[0];
              setActiveGarmentId(fallback?.id || '');
              setActiveVariantId(fallback?.variants?.[0]?.id || '');
            } else if (removedVariantIds.has(activeVariantId)) {
              const currentGarment = nextGarments.find((item) => item.id === activeGarmentId);
              setActiveVariantId(currentGarment?.variants?.[0]?.id || '');
            }
            succeeded.forEach((item) => report.push({
              variantId: item.variant.id,
              line: item.libraryStatus === 'retained'
                ? `REMOVED — ${item.label}: removed from project; image kept because another project or library entry references it.`
                : `DELETED — ${item.label}: removed from project and local image library.`,
            }));
            deletedGarmentIds.forEach((id) => {
              const garment = workingGarments.find((item) => item.id === id);
              report.push({ variantId: null, line: `GARMENT REMOVED — ${garment?.name || id}: no colours remained after batch deletion.` });
            });
          }
        }
      }
    } finally {
      bulkDeleteInProgressRef.current = false;
      setBulkDeleteInProgress(false);
      endProjectAction();
    }

    const successCount = report.filter((item) => item.line.startsWith('DELETED') || item.line.startsWith('REMOVED')).length;
    const failedCount = report.filter((item) => item.line.startsWith('FAILED')).length;
    setStatus(failedCount
      ? `Bulk delete finished: ${successCount} removed, ${failedCount} failed and still queued`
      : `Bulk delete finished: ${successCount} unrecognised colour image${successCount === 1 ? '' : 's'} removed`);
    if (report.length) window.alert(report.map((item) => item.line).join('\n\n'));
  }

  async function addManualGarmentColour() {
    const pending = unrecognisedColourQueue[0];
    const enteredName = String(manualColourName || '').trim();
    const colourKey = enteredName.toLowerCase();
    if (!pending) return;
    if (!/^[a-z]+$/i.test(enteredName)) {
      setStatus('Enter a single-word colour name using letters only');
      return;
    }
    if (!/^#[0-9a-f]{6}$/i.test(manualColourHex)) {
      setStatus('Choose a valid colour swatch');
      return;
    }

    const targetGarment = garments.find((garment) => garment.id === pending.garmentId);
    const targetVariant = targetGarment?.variants?.find((variant) => variant.id === pending.variantId);
    if (!targetGarment || !targetVariant) {
      setUnrecognisedColourQueue((current) => current.slice(1));
      return;
    }

    const displayName = enteredName.charAt(0).toUpperCase() + enteredName.slice(1).toLowerCase();
    const standardHex = GARMENT_COLOUR_HEX[colourKey]
      || (NEON_GARMENT_COLOUR_HEX[colourKey] || null);
    const existingCustom = knownGarmentColours.find(
      (colour) => String(colour.name || '').toLowerCase() === colourKey
    );
    const newCustomColour = !standardHex && !existingCustom
      ? {
          id: colourKey,
          name: displayName,
          hex: manualColourHex.toLowerCase(),
          createdAt: new Date().toISOString(),
        }
      : null;
    const nextKnownColours = newCustomColour
      ? [...knownGarmentColours, newCustomColour]
      : knownGarmentColours;
    const correctedName = replaceGarmentColourWord(
      targetVariant.name,
      pending.wordIndex,
      displayName
    );
    const swatchColors = getGarmentColourSwatch(correctedName, nextKnownColours);

    const updatedGarment = {
      ...(activeGarment?.id === targetGarment.id ? activeGarment : targetGarment),
      variants: targetGarment.variants.map((variant) => (
        variant.id === pending.variantId
          ? { ...variant, name: correctedName, swatchColors }
          : variant
      )),
    };

    beginProjectAction();
    try {
      if (newCustomColour) {
        await saveRecord('garmentColours', newCustomColour);
      }
      await saveRecord('garments', {
        ...updatedGarment,
        placement: targetGarment.placement || defaultPlacement(),
      });
      if (newCustomColour) setKnownGarmentColours(nextKnownColours);
      updateGarment(updatedGarment);
      setUnrecognisedColourQueue((current) => current.slice(1));
      setStatus(`Known colour saved: ${displayName}`);
    } catch (error) {
      console.error(error);
      setStatus('Could not save the known colour');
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
          ? { ...item, name, swatchColors: getGarmentColourSwatch(name, knownGarmentColours) }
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
    return getTargetPlacement(activeGarment.placement || defaultPlacement(), placementTarget);
  }

  function updateTargetPlacement(field, value) {
    if (!activeGarment) return;
    if (value === '' || value === null || !Number.isFinite(Number(value))) return;
    const current = activeGarment.placement || defaultPlacement();
    const updatedPlacement = updatePlacementField(current, placementTarget, field, Number(value));
    if (!updatedPlacement) return;
    updateGarment(
      { ...activeGarment, placement: updatedPlacement },
      { historyGroupKey: 'field:' + activeGarment.id + ':' + placementTarget + ':' + field }
    );
  }

  function updateTargetPosition(x, y) {
    if (!activeGarment) return;
    const current = activeGarment.placement || defaultPlacement();
    const updatedPlacement = updatePlacementPosition(current, placementTarget, x, y);
    if (!updatedPlacement) return;
    updateGarment(
      { ...activeGarment, placement: updatedPlacement },
      {
        historyGroupKey:
          placementHistoryRef.current.activeGroupKey ||
          'canvas:' + activeGarment.id + ':' + placementTarget,
      }
    );
  }

  function updateTargetWarp(updatedWarp) {
    if (!activeGarment) return;
    const current = activeGarment.placement || defaultPlacement();
    const updatedPlacement = updatePlacementWarp(current, placementTarget, updatedWarp);
    if (!updatedPlacement) return;
    updateGarment({ ...activeGarment, placement: updatedPlacement }, {
      historyGroupKey:
        placementHistoryRef.current.activeGroupKey ||
        'warp:' + activeGarment.id + ':' + placementTarget,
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
    return getCanvasPointerPosition(event.clientX, event.clientY, rect, CANVAS_SIZE);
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
    return getWarpCanvasPointsForLayer(activeLayerWarp, activeLayerPlacement, activeLayerAspectRatio);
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
    const normalizedPoint = getWarpPointFromCanvasPosition(
      position,
      activeLayerPlacement,
      activeLayerAspectRatio
    );

    pendingWarpPointRef.current = { pointIndex, ...normalizedPoint };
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

    const placement = createLayoutPresetPlacement(
      activeGarment.placement || defaultPlacement(),
      activeClub?.sponsors
    );
    const preset = {
      id: makeId(),
      name: name.slice(0, 60),
      createdAt: new Date().toISOString(),
      placement,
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
    const nextPlacement = applyLayoutPresetPlacement(
      current,
      preset.placement || {},
      activeClub?.sponsors
    );

    updateGarment({
      ...activeGarment,
      placement: nextPlacement,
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

  usePlacementHistoryShortcuts(undoPlacement, redoPlacement);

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
        garmentColours: knownGarmentColours,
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

  async function chooseDesktopLibraryFolder() {
    if (!isDesktopApp()) {
      setStatus('Image library folders are available in the desktop app');
      return;
    }

    try {
      const result = await chooseLibraryFolder();
      if (result?.cancelled) return;
      setDesktopLibraryInfo(result);
      setStatus(`Image library ready — ${result.assetCount} assets`);
    } catch (error) {
      console.error('Could not open the image library folder:', error);
      setStatus(error.message || 'Could not open the image library folder');
    }
  }

  async function verifyDesktopLibrary({ quiet = false } = {}) {
    if (!isDesktopApp() || !desktopLibraryInfo) {
      if (!quiet) setStatus('Choose an image library folder before checking it');
      return;
    }

    beginProjectAction();
    libraryAutoVerifyAttemptedRef.current = true;
    setLibraryHealth('working');
    if (!quiet) setStatus('Checking image library files...');
    try {
      const report = await verifyLibrary();
      const summary = summarizeLibraryVerification(report, catalogueHasIssues);
      setLibraryLog((current) => [
        ...summary.fileIssueEntries,
        ...current.filter((item) => item.source !== 'Library file'),
      ]);
      setLibraryHealth(summary.health);
      if (!quiet) {
        setStatus(
          summary.issueCount
            ? `Library check: ${summary.valid}/${report.assetCount} valid; ${summary.issueSummary}${summary.duplicateNote}`
            : `Library check passed: ${summary.valid}/${report.assetCount} files verified${summary.duplicateNote}`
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
  useAutomaticLibraryVerification({
    libraryHealth,
    desktopLibraryInfo,
    libraryAutoVerifyAttemptedRef,
    verifyDesktopLibrary,
  });

  async function backupWorkspace() {
    beginProjectAction();
    setStatus('Preparing project backup...');
    const backupVersion = autosaveVersionRef.current;

    try {
      await writeRecordCollections({
        clubs,
        garments,
        layoutPresets,
        garmentColours: knownGarmentColours,
      });
      if (backupVersion === autosaveVersionRef.current) {
        autosaveVersionRef.current += 1;
        autosavePendingRef.current = false;
      }

      const payload = await createWorkspaceBackupPayload({
        clubs,
        garments,
        layoutPresets,
        garmentColours: knownGarmentColours,
      });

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
      validateBackupPayload(parsed);

      const shouldReplace = window.confirm(
        'Restore this backup? This will replace all clubs, garments, saved layout presets and known colour swatches currently stored in this browser. Export a backup of the current library first if you need to keep it.'
      );
      if (!shouldReplace) {
        setStatus('Restore cancelled — current project kept');
        return;
      }

      setIsRestoring(true);
      restoreInProgressRef.current = true;
      const decoded = await decodeBackupValue(parsed.stores);
      const {
        restoredClubs,
        restoredGarments,
        restoredPresets,
        restoredGarmentColours,
      } = normalizeRestoredBackupStores(decoded);

      await writeRecordCollections({
        clubs: restoredClubs,
        garments: restoredGarments,
        layoutPresets: restoredPresets,
        garmentColours: restoredGarmentColours,
      }, true);
      autosaveVersionRef.current += 1;
      autosavePendingRef.current = false;

      setClubs(restoredClubs);
      setGarments(restoredGarments);
      setLayoutPresets(restoredPresets);
      setKnownGarmentColours(restoredGarmentColours);
      const restoredUnrecognisedColours = getRestoredUnrecognisedColourQueue(
        restoredGarments,
        restoredGarmentColours
      );
      setUnrecognisedColourQueue(restoredUnrecognisedColours);
      setWorkflowPage(1);

      const firstClub = restoredClubs[0];
      const firstGarment = restoredGarments[0];
      setActiveClubId(firstClub?.id || '');
      setActiveGarmentId(restoredUnrecognisedColours[0]?.garmentId || firstGarment?.id || '');
      setActiveVariantId(restoredUnrecognisedColours[0]?.variantId || firstGarment?.variants?.[0]?.id || '');
      setPlacementTarget('badge');
      setWarpEditMode(false);

      placementHistoryRef.current = createRestoredPlacementHistory(restoredClubs, restoredGarments);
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

  return (
    <div className={`studio-shell ${workflowPage === 3 ? 'page-review' : ''} ${workflowPage === 7 ? 'page-style-guide page-style-guide-7' : ''}`}>
      <StudioHeader
        desktopLibraryInfo={desktopLibraryInfo}
        libraryHealth={libraryHealth}
        verifyDesktopLibrary={verifyDesktopLibrary}
        projectActionBusy={projectActionBusy}
        setLibraryLogOpen={setLibraryLogOpen}
        libraryLog={libraryLog}
        saveWorkspace={saveWorkspace}
        isRestoring={isRestoring}
        chooseDesktopLibraryFolder={chooseDesktopLibraryFolder}
        backupWorkspace={backupWorkspace}
        backupFileInputRef={backupFileInputRef}
        setWorkflowPage={setWorkflowPage}
        importWorkspaceBackup={importWorkspaceBackup}
      />

      <LibraryLogDialog
        libraryLogOpen={libraryLogOpen}
        setLibraryLogOpen={setLibraryLogOpen}
        libraryLog={libraryLog}
        verifyDesktopLibrary={verifyDesktopLibrary}
        projectActionBusy={projectActionBusy}
      />

      <WorkflowNavigation
        workflowPage={workflowPage}
        returningReviewSelectionRef={returningReviewSelectionRef}
        activeClubId={activeClubId}
        activeGarmentId={activeGarmentId}
        activeVariantId={activeVariantId}
        setWorkflowPage={setWorkflowPage}
        activeClub={activeClub}
        continueToGarments={continueToGarments}
        continueToReview={continueToReview}
      />

      {workflowPage === 4 ? (
        <ClubSetupScreen
        data={{ clubDraft, clubDraftSaving }}
        actions={{ cancelClubSetup, saveClubSetup, updateClubDraft, uploadClubDraftImage, removeClubDraftImage, addClubDraftSponsors, updateClubDraftSponsor, removeClubDraftSponsor, updateClubDraftKit, removeClubDraftKit, addClubDraftKit }}
        refs={{ clubBrandPreviewRef }}
      />
      ) : workflowPage === 7 ? (
        <StyleGuideScreen workflowPage={workflowPage} setWorkflowPage={setWorkflowPage} />
      ) : workflowPage === 1 ? (
        <ClubSelectionScreen
        data={{ activeClub, activeClubId, clubSearch, clubEditListOpen, filteredClubs, clubs }}
        actions={{ continueToGarments, setClubSearch, setClubEditListOpen, setActiveClubId, removeClub, openClubSetup }}
      />
      ) : workflowPage === 2 ? (
        <GarmentSelectionScreen
        data={{ garments, shopExportCount, garmentName, garmentSearch, filteredGarments, activeShopVariantIds, activeGarmentId, garmentPreviewUrls, garmentListEditOpen, selectedGarmentIdsForDeletion, activeGarment, selectedVariantIdsForActiveGarment, knownGarmentColours, variantPreviewUrls, variantListEditOpen, editingVariantId, editingVariantName, pendingUnrecognisedColour, manualColourName, manualColourHex, bulkDeleteInProgress, unrecognisedColourQueue }}
        actions={{ continueToReview, setGarmentName, createGarment, setGarmentSearch, openGarmentForShop, setGarmentListEditOpen, setSelectedGarmentIdsForDeletion, deleteSelectedGarments, addGarmentVariants, toggleShopVariant, setVariantListEditOpen, setEditingVariantId, setEditingVariantName, renameGarmentVariant, cancelRenameVariant, beginRenameVariant, removeGarmentVariant, setManualColourName, setManualColourHex, deleteUnrecognisedGarmentColour, addManualGarmentColour, deleteAllUnrecognisedGarmentColours }}
        refs={{ fileInputRef }}
      />
        </main>
      ) : (
      <EditorWorkspaceScreen
        data={{ leftOpen, clubs, clubsSectionOpen, clubSearch, filteredClubs, activeClubId, activeShopGarments, garments, garmentsSectionOpen, garmentName, garmentSearch, filteredShopGarments, activeGarmentId, activeGarment, selectedVariantsForActiveGarment, activeVariantId, shopVariantSwatches, knownGarmentColours, previewZoom, historyStatus, placement, showWarpHandles, warpOutline, warpCanvasPoints, previewReady, workflowPage, batchFormat, working, exportSize, activeClub, shopExportCount, rightOpen, sponsorLogosAccordionOpen, positionSizeAccordionOpen, layoutPresetName, layoutPresets, placementTarget, targetLabel, activeLayerWarp, activeLayerImageSource, warpEditMode }}
        actions={{ setLeftOpen, openClubSetup, setClubSearch, setActiveClubId, removeClub, setClubsSectionOpen, setGarmentName, createGarment, setGarmentSearch, openGarmentForReview, removeGarment, addGarmentVariants, setActiveVariantId, setGarmentsSectionOpen, changePreviewZoom, resetPreviewZoom, undoPlacement, redoPlacement, resetPlacement, handlePointerDown, handlePointerMove, handlePointerUp, handleWarpPointerMove, handleWarpPointerUp, handleWarpPointerDown, setBatchFormat, setExportSize, exportClubShopZip, setRightOpen, addSponsor, removeSponsor, setSponsorLogosAccordionOpen, setLayoutPresetName, saveLayoutPreset, applySavedLayoutPreset, deleteLayoutPreset, selectTarget, updateTargetPlacement, disableLayerWarp, enableLayerWarp, setWarpEditMode, resetLayerWarp, setPositionSizeAccordionOpen }}
        refs={{ fileInputRef, canvasStageRef, previewRef }}
      />
      )}
    </div>
  );
}

export default App;
