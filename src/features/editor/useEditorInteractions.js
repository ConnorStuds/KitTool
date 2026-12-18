import { useCallback } from 'react';
import {
  applyLayoutPresetPlacement,
  createLayoutPresetPlacement,
  getTargetPlacement,
  updatePlacementField,
  updatePlacementPosition,
  updatePlacementWarp,
} from './placementOperations.js';
import {
  getCanvasPointerPosition,
  getWarpCanvasPoints as getWarpCanvasPointsForLayer,
  getWarpPointFromCanvasPosition,
} from './geometry.js';
import { MAX_HISTORY_STEPS } from '../../utils/history.js';
import { clonePlacementSnapshot, defaultPlacement } from '../../utils/placement.js';
import { createAutoWarp, normalizeWarp } from '../../utils/warp.js';
import { makeId } from '../../utils/ids.js';
import { CANVAS_SIZE } from '../../services/composition/clubComposition.js';
import { saveRecord, deleteRecord } from '../../services/persistence/indexedDb.js';

export function useEditorInteractions({ data, actions, refs }) {
  const {
    activeGarment,
    activeVariant,
    activeClub,
    warpEditMode,
    activeGarmentId,
    placementTarget,
    activeLayerImageSource,
    activeLayerPlacement,
    activeLayerWarp,
    activeLayerAspectRatio,
    layoutPresetName,
  } = data;
  const {
    updateGarment,
    setWarpEditMode,
    setStatus,
    setPlacementTarget,
    setPreviewZoom,
    setLayoutPresets,
    setLayoutPresetName,
    setHistoryStatus,
    beginOperation,
  } = actions;
  const {
    placementHistoryRef,
    dragRef,
    warpDragRef,
    previewRef,
    dragFrameRef,
    pendingDragPositionRef,
    warpFrameRef,
    pendingWarpPointRef,
  } = refs;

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
  }, [activeClub, activeGarment, updateGarment]);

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
    const operation = beginOperation('Deleting layout preset…');
    try {
      await deleteRecord('layoutPresets', presetId);
      setLayoutPresets((currentPresets) =>
        currentPresets.filter((preset) => preset.id !== presetId)
      );
      setStatus('Layout preset deleted');
    } catch (error) {
      console.error(error);
      setStatus('Could not delete layout preset');
    } finally {
      operation.finish();
    }
  }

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

  return {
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
  };
}
