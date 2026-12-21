import {
  addImageFile,
  canDeleteImageAssets,
  deleteImageAssets,
  isDesktopApp,
} from '../../services/imageLibrary/desktopBridge.js';
import {
  deleteGarmentsAndSaveClubs,
  deleteRecord,
  saveRecord,
  writeGarmentColourBatch,
} from '../../services/persistence/indexedDb.js';
import {
  GARMENT_COLOUR_HEX,
  NEON_GARMENT_COLOUR_HEX,
  getGarmentColourSwatch,
  getUnrecognisedGarmentColourWords,
  replaceGarmentColourWord,
} from '../../utils/garmentColours.js';
import { defaultPlacement } from '../../utils/placement.js';
import { makeId } from '../../utils/ids.js';
import { loadImage } from '../../services/images/canvas.js';

export function useGarmentManagement({ data, actions, refs }) {
  const {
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
  } = data;
  const {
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
  } = actions;
  const {
    autosaveVersionRef,
    autosavePendingRef,
    placementHistoryRef,
    bulkDeleteInProgressRef,
  } = refs;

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
    if (!(await confirmAction(
      `Delete "${garment.name}" and all its colour images?`,
      { title: 'Delete garment', confirmLabel: 'Delete garment' }
    ))) return;

    const operation = beginOperation('Deleting ' + garment.name + '…');
    try {
      await deleteRecord('garments', garmentId);
      operation.update('Updating club references…');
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
      operation.update('Checking image library…');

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
    } finally {
      operation.finish();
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

    if (!(await confirmAction(
      `Delete ${confirmationLabel} and all associated colour images? This cannot be undone.`,
      { title: 'Delete selected garments', confirmLabel: 'Delete garments' }
    ))) return;

    const operation = beginOperation('Deleting ' + selectedIds.length + ' garment' + (selectedIds.length === 1 ? '' : 's') + '…');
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
      operation.update('Checking image library…');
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
    } finally {
      operation.finish();
    }
  }

  async function removeGarmentVariant(variantId, skipConfirmation = false) {
    if (!activeGarment) return false;
    const variant = activeGarment.variants?.find((item) => item.id === variantId);
    if (!variant) return false;
    if (!skipConfirmation && !(await confirmAction(
      `Delete the colour image "${variant.name}"?`,
      { title: 'Delete colour image', confirmLabel: 'Delete image' }
    ))) return false;

    const operation = beginOperation('Deleting ' + variant.name + '…');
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
      operation.update('Checking image library…');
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
    } finally {
      operation.finish();
    }
  }

  async function addGarmentVariants(files) {
    if (!activeGarment) return;

    const selectedFiles = Array.from(files || []).filter(
      (file) => file && file.type?.startsWith('image/')
    );
    if (!selectedFiles.length) return;

    beginProjectAction();
    const operation = beginOperation('Uploading ' + selectedFiles.length + ' garment image' + (selectedFiles.length === 1 ? '' : 's') + '…');
    let completedUploads = 0;
    operation.update('Preparing garment images…', 0);
    let libraryAssetsWritten = 0;

    const variantResults = await Promise.allSettled(selectedFiles.map(async (file) => {
      try {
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
      } finally {
        completedUploads += 1;
        operation.update('Uploading garment images (' + completedUploads + '/' + selectedFiles.length + ')…', completedUploads / selectedFiles.length * 100);
      }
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
      operation.finish();
      return;
    }

    const updatedGarment = {
      ...activeGarment,
      variants: [...(activeGarment.variants || []), ...variants],
    };

    operation.update('Saving garment colours…');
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
      operation.finish();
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
    const confirmed = await confirmAction(
      `Delete all ${queuedVariants.length} queued unrecognised colour image${queuedVariants.length === 1 ? '' : 's'}?\n\n`
      + 'Each colour will be removed from its project. Its exact local image-library file will also be deleted unless another project record still references it. Shared files will be kept. Garment listings with no colours left will also be removed.\n\n'
      + 'This action cannot be undone.',
      { title: 'Delete queued colour images', confirmLabel: 'Delete all' }
    );
    if (!confirmed) return;

    bulkDeleteInProgressRef.current = true;
    setBulkDeleteInProgress(true);
    beginProjectAction();
    const operation = beginOperation('Deleting queued colour images…');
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
        operation.update('Removing image-library files…');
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
            operation.update('Saving project changes…');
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
      operation.finish();
    }

    const successCount = report.filter((item) => item.line.startsWith('DELETED') || item.line.startsWith('REMOVED')).length;
    const failedCount = report.filter((item) => item.line.startsWith('FAILED')).length;
    setStatus(failedCount
      ? `Bulk delete finished: ${successCount} removed, ${failedCount} failed and still queued`
      : `Bulk delete finished: ${successCount} unrecognised colour image${successCount === 1 ? '' : 's'} removed`);
    if (report.length) {
      await showMessage(report.map((item) => item.line).join('\n\n'), {
        title: 'Bulk deletion report',
        confirmLabel: 'Close',
      });
    }
  }

  async function addManualGarmentColour() {
    const pending = unrecognisedColourQueue[0];
    const enteredName = String(manualColourName || '').trim();
    const colourKey = enteredName.toLowerCase();
    if (!pending) return;
    if (!/^(?!neon$)[a-z]+(?:[ -][a-z]+)*$/i.test(enteredName)) {
      setStatus('Enter a colour name using letters, spaces or hyphens');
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

    const displayName = enteredName
      .toLowerCase()
      .replace(/(^|[ -])[a-z]/g, (letter) => letter.toUpperCase());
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
    const originalColourWords = (targetVariant.name.match(/[a-z]+/gi) || [])
      .filter((word) => word.toLowerCase() !== 'neon');
    const replacementColourWords = (displayName.match(/[a-z]+/gi) || [])
      .filter((word) => word.toLowerCase() !== 'neon');
    let consumedFollowingWordCount = 0;
    while (
      replacementColourWords[consumedFollowingWordCount + 1] &&
      originalColourWords[pending.wordIndex + consumedFollowingWordCount + 1] &&
      replacementColourWords[consumedFollowingWordCount + 1].toLowerCase() ===
        originalColourWords[pending.wordIndex + consumedFollowingWordCount + 1].toLowerCase()
    ) {
      consumedFollowingWordCount += 1;
    }
    const replacedWordCount = consumedFollowingWordCount + 1;
    const correctedName = replaceGarmentColourWord(
      targetVariant.name,
      pending.wordIndex,
      displayName,
      replacedWordCount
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

    const operation = beginOperation('Saving verified colour…');
    beginProjectAction();
    try {
      if (newCustomColour) {
        operation.update('Saving new colour…');
        await saveRecord('garmentColours', newCustomColour);
      }
      operation.update('Updating garment…');
      await saveRecord('garments', {
        ...updatedGarment,
        placement: targetGarment.placement || defaultPlacement(),
      });
      if (newCustomColour) setKnownGarmentColours(nextKnownColours);
      updateGarment(updatedGarment);
      const addedColourWordCount = replacementColourWords.length;
      const lastReplacedWordIndex = pending.wordIndex + consumedFollowingWordCount;
      const wordIndexShift = addedColourWordCount - replacedWordCount;
      setUnrecognisedColourQueue((current) => current.slice(1).flatMap((item) => {
        if (item.variantId !== pending.variantId) return [item];
        if (
          item.wordIndex > pending.wordIndex &&
          item.wordIndex <= lastReplacedWordIndex
        ) return [];
        return [{
          ...item,
          variantName: correctedName,
          wordIndex: item.wordIndex > lastReplacedWordIndex
            ? item.wordIndex + wordIndexShift
            : item.wordIndex,
        }];
      }));
      setStatus(`Known colour saved: ${displayName}`);
    } catch (error) {
      console.error(error);
      setStatus('Could not save the known colour');
    } finally {
      endProjectAction();
      operation.finish();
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

  return {
    createGarment,
    removeGarment,
    deleteSelectedGarments,
    removeGarmentVariant,
    addGarmentVariants,
    deleteUnrecognisedGarmentColour,
    deleteAllUnrecognisedGarmentColours,
    addManualGarmentColour,
    renameGarmentVariant,
  };
}
