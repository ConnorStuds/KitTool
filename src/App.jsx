
import { useCallback, useMemo, useRef, useState } from 'react';
import StudioHeader from './components/layout/StudioHeader.jsx';
import WorkflowNavigation from './components/layout/WorkflowNavigation.jsx';
import LibraryLogDialog from './components/shared/LibraryLogDialog.jsx';
import OperationProgressModal from './components/shared/OperationProgressModal.jsx';
import AppDialog from './components/shared/AppDialog.jsx';
import ClubSetupScreen from './features/clubs/ClubSetupScreen.jsx';
import ClubSelectionScreen from './features/clubs/ClubSelectionScreen.jsx';
import StyleGuideScreen from './features/admin/StyleGuideScreen.jsx';
import GarmentSelectionScreen from './features/garments/GarmentSelectionScreen.jsx';
import EditorWorkspaceScreen from './features/editor/EditorWorkspaceScreen.jsx';
import CustomerShopPreviewScreen from './features/shop/CustomerShopPreviewScreen.jsx';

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
  chooseLibraryFolder,
  chooseRestoreLibraryFolder,
  isDesktopApp,
  openMasterBackup,
  restoreLibraryPackage,
  saveMasterBackup,
  verifyLibrary,
  writeCatalogue,
} from './services/imageLibrary/desktopBridge.js';
import { summarizeLibraryVerification } from './services/imageLibrary/verification.js';
import {
  deleteRecord,
  saveRecord,
  writeRecordCollections,
} from './services/persistence/indexedDb.js';
import { getValidWarp, normalizeWarp } from './utils/warp.js';
import {
  clonePlacementSnapshot,
  defaultPlacement,
} from './utils/placement.js';
import { downloadBlob } from './services/exports/download.js';
import {
  getActiveGarmentWithPlacement,
  getActiveShopGarments,
  getSelectedVariantsForGarment,
  getShopVariantSwatches,
} from './features/garments/selectors.js';
import { MAX_HISTORY_STEPS } from './utils/history.js';
import { APP_PAGE } from './utils/appPages.js';
import { useEditorInteractions } from './features/editor/useEditorInteractions.js';
import { useOperationProgress } from './hooks/useOperationProgress.js';
import { useAppDialogs } from './hooks/useAppDialogs.js';
import { useClubSetupWorkflow } from './features/clubs/useClubSetupWorkflow.js';
import { useGarmentManagement } from './features/garments/useGarmentManagement.js';
import { useShopWorkflow } from './features/clubs/useShopWorkflow.js';
import { useSponsorManagement } from './features/clubs/useSponsorManagement.js';
import { useClubShopExport } from './features/review-export/useClubShopExport.js';
import {
  createRestoredPlacementHistory,
  createWorkspaceBackupPayload,
  decodeBackupValue,
  getRestoredUnrecognisedColourQueue,
  normalizeRestoredBackupStores,
  validateBackupPayload,
} from './services/persistence/backup.js';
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

  const { operations, beginOperation } = useOperationProgress();
  const { dialogs, confirmAction, showMessage, resolveDialog } = useAppDialogs();
  const activeDialog = dialogs[0] || null;
  const blockingOperations = operations.filter((operation) => operation.blocking !== false);

  const [clubs, setClubs] = useState([]);
  const [garments, setGarments] = useState([]);
  const [knownGarmentColours, setKnownGarmentColours] = useState([]);
  const [unrecognisedColourQueue, setUnrecognisedColourQueue] = useState([]);
  const [bulkDeleteInProgress, setBulkDeleteInProgress] = useState(false);
  const bulkDeleteInProgressRef = useRef(false);
  const [manualColourName, setManualColourName] = useState('');
  const [manualColourHex, setManualColourHex] = useState('#808080');
  const [workflowPage, setWorkflowPage] = useState(APP_PAGE.CLUB_SELECTION);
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
        workflowPage !== APP_PAGE.REVIEW_EXPORT ||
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

  function beginRenameVariant(variant) {
    setEditingVariantId(variant.id);
    setEditingVariantName(variant.name || '');
  }

  function cancelRenameVariant() {
    setEditingVariantId('');
    setEditingVariantName('');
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

  const {
    toggleShopVariant,
    openGarmentForShop,
    openGarmentForReview,
    continueToGarments,
    continueToReview,
  } = useShopWorkflow({
    data: { activeClub, garments, activeGarmentId },
    actions: {
      setClubs,
      setStatus,
      setActiveGarmentId,
      setActiveVariantId,
      setPlacementTarget,
      setWarpEditMode,
      setEditingVariantId,
      setWorkflowPage,
      setPreviewReady,
    },
    refs: { returningReviewSelectionRef },
  });

  const { addSponsor, removeSponsor } = useSponsorManagement({
    data: { activeClub, desktopLibraryInfo, activeGarment, placementTarget },
    actions: {
      beginProjectAction,
      endProjectAction,
      beginOperation,
      setDesktopLibraryInfo,
      updateClub,
      updateGarment,
      setPlacementTarget,
      setWarpEditMode,
      setStatus,
    },
  });

  const { exportClubShopZip } = useClubShopExport({
    data: { activeClub, garments, exportSize, batchFormat },
    actions: { beginProjectAction, endProjectAction, setWorking, setStatus },
  });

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

  const {
    openClubSetup,
    updateClubDraft,
    uploadClubDraftImage,
    removeClubDraftImage,
    addClubDraftSponsors,
    updateClubDraftSponsor,
    removeClubDraftSponsor,
    updateClubDraftKit,
    addClubDraftKit,
    removeClubDraftKit,
    cancelClubSetup,
    saveClubSetup,
  } = useClubSetupWorkflow({
    data: { clubDraft, clubDraftSaving, clubs, garments, desktopLibraryInfo },
    actions: {
      setClubDraft,
      setClubDraftSaving,
      setDesktopLibraryInfo,
      setClubs,
      setActiveClubId,
      setWorkflowPage,
      setStatus,
      beginProjectAction,
      endProjectAction,
      beginOperation,
    },
  });

  const {
    createGarment,
    removeGarment,
    deleteSelectedGarments,
    removeGarmentVariant,
    addGarmentVariants,
    deleteUnrecognisedGarmentColour,
    deleteAllUnrecognisedGarmentColours,
    addManualGarmentColour,
    renameGarmentVariant,
  } = useGarmentManagement({
    data: {
      clubs,
      garments,
      knownGarmentColours,
      unrecognisedColourQueue,
      activeClub,
      activeClubId,
      activeGarment,
      activeGarmentLibrary,
      activeGarmentId,
      activeVariantId,
      garmentName,
      selectedGarmentIdsForDeletion,
      desktopLibraryInfo,
      manualColourName,
      manualColourHex,
      workflowPage,
    },
    actions: {
      setGarments,
      setClubs,
      setActiveGarmentId,
      setActiveVariantId,
      setGarmentName,
      setStatus,
      setHistoryStatus,
      setPlacementTarget,
      setWarpEditMode,
      setSelectedGarmentIdsForDeletion,
      setGarmentListEditOpen,
      setEditingVariantId,
      setEditingVariantName,
      setUnrecognisedColourQueue,
      setBulkDeleteInProgress,
      setDesktopLibraryInfo,
      setKnownGarmentColours,
      updateGarment,
      verifyDesktopLibrary,
      beginProjectAction,
      endProjectAction,
      beginOperation,
      confirmAction,
      showMessage,
      cancelRenameVariant,
    },
    refs: {
      autosaveVersionRef,
      autosavePendingRef,
      placementHistoryRef,
      bulkDeleteInProgressRef,
    },
  });

  async function removeClub(clubId) {
    const club = clubs.find((item) => item.id === clubId);
    if (!club) return;

    if (!(await confirmAction(
      `Delete "${club.name}" and its background, badge and sponsor logos?`,
      { title: 'Delete club', confirmLabel: 'Delete club' }
    ))) return;

    const operation = beginOperation(`Deleting ${club.name}…`);
    try {
      await deleteRecord('clubs', clubId);
      operation.update('Updating club list…');
      const remaining = clubs.filter((item) => item.id !== clubId);
      setClubs(remaining);

      if (activeClubId === clubId) {
        setActiveClubId(remaining[0]?.id || '');
        setPlacementTarget('badge');
        setWarpEditMode(false);
      }

      operation.update('Checking image library…');
      await verifyDesktopLibrary({ quiet: true });
      setStatus(`${club.name} deleted`);
    } catch (error) {
      console.error(error);
      setStatus('Could not delete club');
    } finally {
      operation.finish();
    }
  }

  const {
    currentTargetPlacement,
    updateTargetPlacement,
    enableLayerWarp,
    disableLayerWarp,
    resetLayerWarp,
    selectTarget,
    undoPlacement,
    redoPlacement,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handleWarpPointerDown,
    handleWarpPointerMove,
    handleWarpPointerUp,
    getWarpCanvasPoints,
    changePreviewZoom,
    resetPreviewZoom,
    saveLayoutPreset,
    applySavedLayoutPreset,
    deleteLayoutPreset,
    resetPlacement,
  } = useEditorInteractions({
    data: {
      activeGarment,
      activeVariant,
      activeClub,
      activeGarmentId,
      placementTarget,
      activeLayerImageSource,
      activeLayerPlacement,
      activeLayerWarp,
      activeLayerAspectRatio,
      layoutPresetName,
      warpEditMode,
    },
    actions: {
      updateGarment,
      setWarpEditMode,
      setStatus,
      setPlacementTarget,
      setPreviewZoom,
      setLayoutPresets,
      setLayoutPresetName,
      setHistoryStatus,
      beginOperation,
    },
    refs: {
      placementHistoryRef,
      dragRef,
      warpDragRef,
      previewRef,
      dragFrameRef,
      pendingDragPositionRef,
      warpFrameRef,
      pendingWarpPointRef,
    },
  });

  usePlacementHistoryShortcuts(undoPlacement, redoPlacement);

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


  async function createMasterBackup() {
    if (!isDesktopApp()) {
      setStatus('Master backups are available in the ClubKit desktop app');
      return;
    }
    beginProjectAction();
    let operation = null;
    setStatus('Preparing master backup...');
    const backupVersion = autosaveVersionRef.current;
    try {
      operation = beginOperation('Preparing master backup…');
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
      operation.update('Checking portable image library and packing all images…');
      const payload = await createWorkspaceBackupPayload({
        clubs,
        garments,
        layoutPresets,
        garmentColours: knownGarmentColours,
      });
      const masterProject = {
        format: 'club-kit-studio-master-backup',
        version: 1,
        createdAt: payload.createdAt,
        stores: payload.stores,
      };
      operation.update('Saving master backup file…');
      const result = await saveMasterBackup({
        projectJson: JSON.stringify(masterProject),
      });
      if (result?.cancelled) {
        setStatus('Master backup cancelled');
      } else {
        setStatus(`Master backup saved — ${clubs.length} clubs, ${garments.length} garments, ${result.assetCount} library images`);
      }
    } catch (error) {
      console.error('Master backup failed:', error);
      setStatus(error.message || 'Master backup failed — your current project is unchanged');
    } finally {
      endProjectAction();
      operation?.finish();
    }
  }

  async function restoreMasterBackup() {
    if (!isDesktopApp()) {
      setStatus('Master backups are available in the ClubKit desktop app');
      return;
    }
    beginProjectAction();
    let operation = null;
    setStatus('Opening master backup...');
    try {
      operation = beginOperation('Reading master backup…');
      const selected = await openMasterBackup();
      if (selected?.cancelled) {
        setStatus('Master restore cancelled — current project kept');
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(selected.projectJson);
      } catch {
        throw new Error('The master backup project data is not valid.');
      }
      if (parsed?.format !== 'club-kit-studio-master-backup' || parsed?.version !== 1) {
        throw new Error('This is not a supported ClubKit Studio master backup.');
      }
      validateBackupPayload({
        format: 'club-kit-studio-backup',
        version: parsed.version,
        stores: parsed.stores,
      });
      operation.finish();
      operation = null;

      const shouldReplace = await confirmAction(
        'Restore this master backup? This replaces the clubs, shop setups, garments, saved layouts and colour swatches on this PC. The image library will be restored into a new, empty folder so existing library images are protected.',
        { title: 'Restore master backup', confirmLabel: 'Restore everything' }
      );
      if (!shouldReplace) {
        setStatus('Master restore cancelled — current project kept');
        return;
      }

      const libraryChoice = await chooseRestoreLibraryFolder();
      if (!libraryChoice || libraryChoice.cancelled) {
        setStatus('Master restore cancelled — current project kept');
        return;
      }

      operation = beginOperation('Preparing master backup…');
      operation.update('Checking saved club and garment data…');
      const decoded = await decodeBackupValue(parsed.stores);
      const {
        restoredClubs,
        restoredGarments,
        restoredPresets,
        restoredGarmentColours,
      } = normalizeRestoredBackupStores(decoded);
      operation.finish();
      operation = null;

      const libraryChoice = await chooseRestoreLibraryFolder();
      if (!libraryChoice || libraryChoice.cancelled) {
        setStatus('Master restore cancelled — current project kept');
        return;
      }

      operation = beginOperation('Restoring master backup…');
      setIsRestoring(true);
      restoreInProgressRef.current = true;
      operation.update('Restoring portable image library…');
      const restoredLibrary = await restoreLibraryPackage(libraryChoice.rootPath);

      operation.update('Saving restored project data…');
      await writeRecordCollections({
        clubs: restoredClubs,
        garments: restoredGarments,
        layoutPresets: restoredPresets,
        garmentColours: restoredGarmentColours,
      }, true);
      await writeCatalogue(restoredGarments);
      autosaveVersionRef.current += 1;
      autosavePendingRef.current = false;

      setDesktopLibraryInfo(restoredLibrary);
      setClubs(restoredClubs);
      setGarments(restoredGarments);
      setLayoutPresets(restoredPresets);
      setKnownGarmentColours(restoredGarmentColours);
      const restoredUnrecognisedColours = getRestoredUnrecognisedColourQueue(
        restoredGarments,
        restoredGarmentColours
      );
      setUnrecognisedColourQueue(restoredUnrecognisedColours);
      setWorkflowPage(APP_PAGE.CLUB_SELECTION);

      const firstClub = restoredClubs[0];
      const firstGarment = restoredGarments[0];
      setActiveClubId(firstClub?.id || '');
      setActiveGarmentId(restoredUnrecognisedColours[0]?.garmentId || firstGarment?.id || '');
      setActiveVariantId(restoredUnrecognisedColours[0]?.variantId || firstGarment?.variants?.[0]?.id || '');
      setPlacementTarget('badge');
      setWarpEditMode(false);
      placementHistoryRef.current = createRestoredPlacementHistory(restoredClubs, restoredGarments);
      setHistoryStatus({ canUndo: false, canRedo: false });
      setStatus('Master backup restored successfully');
    } catch (error) {
      console.error('Master restore failed:', error);
      setStatus(error.message || 'Could not restore master backup');
    } finally {
      restoreInProgressRef.current = false;
      setIsRestoring(false);
      endProjectAction();
      operation?.finish();
    }
  }

  async function importWorkspaceBackup(file) {
    if (!file) return;

    beginProjectAction();
    let operation = null;
    setStatus('Reading project backup...');

    try {
      operation = beginOperation('Reading project backup…');
      const parsed = JSON.parse(await file.text());
      validateBackupPayload(parsed);
      operation.finish();
      operation = null;

      const shouldReplace = await confirmAction(
        'Restore this backup? This will replace all clubs, garments, saved layout presets and known colour swatches currently stored in this browser. Export a backup of the current library first if you need to keep it.',
        { title: 'Restore project backup', confirmLabel: 'Restore backup' }
      );
      if (!shouldReplace) {
        setStatus('Restore cancelled — current project kept');
        return;
      }

      operation = beginOperation('Restoring project backup…');
      operation.update('Preparing backup data…');
      setIsRestoring(true);
      restoreInProgressRef.current = true;
      operation.update('Preparing restored project data…');
      const decoded = await decodeBackupValue(parsed.stores);
      const {
        restoredClubs,
        restoredGarments,
        restoredPresets,
        restoredGarmentColours,
      } = normalizeRestoredBackupStores(decoded);

      operation.update('Saving restored project…');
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
      setWorkflowPage(APP_PAGE.CLUB_SELECTION);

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
      operation?.finish();
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
    }
  }

  function openCustomerShopPreview() {
    if (!activeClub) return;
    setWorkflowPage(APP_PAGE.CUSTOMER_SHOP_PREVIEW);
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
    <div className={`studio-shell ${workflowPage === APP_PAGE.REVIEW_EXPORT ? 'page-review' : ''} ${workflowPage === APP_PAGE.CUSTOMER_SHOP_PREVIEW ? 'page-customer-shop-preview' : ''} ${workflowPage === APP_PAGE.STYLE_GUIDE ? 'page-style-guide page-style-guide-11' : ''}`}>
      <div className="studio-app-content" inert={blockingOperations.length > 0 || Boolean(activeDialog)}>
      {workflowPage !== APP_PAGE.CUSTOMER_SHOP_PREVIEW && <StudioHeader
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
        createMasterBackup={createMasterBackup}
        restoreMasterBackup={restoreMasterBackup}
        backupFileInputRef={backupFileInputRef}
        setWorkflowPage={setWorkflowPage}
        importWorkspaceBackup={importWorkspaceBackup}
      />}

      {workflowPage !== APP_PAGE.CUSTOMER_SHOP_PREVIEW && <LibraryLogDialog
        libraryLogOpen={libraryLogOpen}
        setLibraryLogOpen={setLibraryLogOpen}
        libraryLog={libraryLog}
        verifyDesktopLibrary={verifyDesktopLibrary}
        projectActionBusy={projectActionBusy}
      />}

      {workflowPage !== APP_PAGE.CUSTOMER_SHOP_PREVIEW && <WorkflowNavigation
        workflowPage={workflowPage}
        workflowPreviewStep={workflowPage}
        returningReviewSelectionRef={returningReviewSelectionRef}
        activeClubId={activeClubId}
        activeGarmentId={activeGarmentId}
        activeVariantId={activeVariantId}
        setWorkflowPage={setWorkflowPage}
        activeClub={activeClub}
        continueToGarments={continueToGarments}
        continueToReview={continueToReview}
      />}

      {workflowPage === APP_PAGE.CLUB_SETUP ? (
        <ClubSetupScreen
        data={{ clubDraft, clubDraftSaving }}
        actions={{ cancelClubSetup, saveClubSetup, updateClubDraft, uploadClubDraftImage, removeClubDraftImage, addClubDraftSponsors, updateClubDraftSponsor, removeClubDraftSponsor, updateClubDraftKit, removeClubDraftKit, addClubDraftKit }}
        refs={{ clubBrandPreviewRef }}
      />
      ) : workflowPage === APP_PAGE.STYLE_GUIDE ? (
        <StyleGuideScreen workflowPage={workflowPage} setWorkflowPage={setWorkflowPage} />
      ) : workflowPage === APP_PAGE.CLUB_SELECTION ? (
        <ClubSelectionScreen
        data={{ activeClub, activeClubId, clubSearch, clubEditListOpen, filteredClubs, clubs }}
        actions={{ continueToGarments, setClubSearch, setClubEditListOpen, setActiveClubId, removeClub, openClubSetup }}
      />
      ) : workflowPage === APP_PAGE.GARMENT_SELECTION ? (
        <GarmentSelectionScreen
        data={{ garments, shopExportCount, garmentName, garmentSearch, filteredGarments, activeShopVariantIds, activeGarmentId, garmentPreviewUrls, garmentListEditOpen, selectedGarmentIdsForDeletion, activeGarment, selectedVariantIdsForActiveGarment, knownGarmentColours, variantPreviewUrls, variantListEditOpen, editingVariantId, editingVariantName, pendingUnrecognisedColour, manualColourName, manualColourHex, bulkDeleteInProgress, unrecognisedColourQueue }}
        actions={{ continueToReview, setGarmentName, createGarment, setGarmentSearch, openGarmentForShop, setGarmentListEditOpen, setSelectedGarmentIdsForDeletion, deleteSelectedGarments, addGarmentVariants, toggleShopVariant, setVariantListEditOpen, setEditingVariantId, setEditingVariantName, renameGarmentVariant, cancelRenameVariant, beginRenameVariant, removeGarmentVariant, setManualColourName, setManualColourHex, deleteUnrecognisedGarmentColour, addManualGarmentColour, deleteAllUnrecognisedGarmentColours }}
        refs={{ fileInputRef }}
      />
      ) : workflowPage === APP_PAGE.CUSTOMER_SHOP_PREVIEW ? (
        <CustomerShopPreviewScreen
          data={{ activeClub, activeShopGarments, working, batchFormat, exportSize }}
          actions={{ setWorkflowPage, setBatchFormat, setExportSize, exportClubShopZip }}
        />
      ) : (
      <EditorWorkspaceScreen
        data={{ leftOpen, clubs, clubsSectionOpen, clubSearch, filteredClubs, activeClubId, activeShopGarments, garmentsSectionOpen, garmentName, garmentSearch, filteredShopGarments, activeGarmentId, activeGarment, selectedVariantsForActiveGarment, activeVariantId, shopVariantSwatches, knownGarmentColours, previewZoom, historyStatus, showWarpHandles, warpOutline, warpCanvasPoints, previewReady, workflowPage, batchFormat, working, exportSize, activeClub, shopExportCount, rightOpen, sponsorLogosAccordionOpen, positionSizeAccordionOpen, layoutPresetName, layoutPresets, placementTarget, target, targetLabel, activeLayerWarp, activeLayerImageSource, warpEditMode }}
        actions={{ setLeftOpen, openClubSetup, setClubSearch, setActiveClubId, removeClub, setClubsSectionOpen, setGarmentName, createGarment, setGarmentSearch, openGarmentForReview, removeGarment, addGarmentVariants, setActiveVariantId, setGarmentsSectionOpen, changePreviewZoom, resetPreviewZoom, undoPlacement, redoPlacement, resetPlacement, handlePointerDown, handlePointerMove, handlePointerUp, handleWarpPointerMove, handleWarpPointerUp, handleWarpPointerDown, setBatchFormat, setExportSize, exportClubShopZip, setRightOpen, addSponsor, removeSponsor, setSponsorLogosAccordionOpen, setLayoutPresetName, saveLayoutPreset, applySavedLayoutPreset, deleteLayoutPreset, selectTarget, updateTargetPlacement, disableLayerWarp, enableLayerWarp, setWarpEditMode, resetLayerWarp, setPositionSizeAccordionOpen, openCustomerShopPreview }}
        refs={{ fileInputRef, canvasStageRef, previewRef }}
      />
      )}
      </div>
      <OperationProgressModal operations={blockingOperations} />
      <AppDialog dialog={activeDialog} onResolve={resolveDialog} />
    </div>
  );
}

export default App;
