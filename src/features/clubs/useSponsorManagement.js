import { addImageFile } from '../../services/imageLibrary/desktopBridge.js';
import { fileToDataUrl } from '../../services/images/canvas.js';
import { defaultPlacement } from '../../utils/placement.js';
import { makeId } from '../../utils/ids.js';

export function useSponsorManagement({ data, actions }) {
  const { activeClub, desktopLibraryInfo, activeGarment, placementTarget } = data;
  const {
    beginProjectAction,
    endProjectAction,
    beginOperation,
    setDesktopLibraryInfo,
    updateClub,
    updateGarment,
    setPlacementTarget,
    setWarpEditMode,
    setStatus,
  } = actions;

  async function addSponsor(file) {
    if (!activeClub || !file) return;

    beginProjectAction();
    const operation = beginOperation('Uploading sponsor logo…');
    try {
      const image = await fileToDataUrl(file);
      operation.update('Saving sponsor logo to the library…');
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

      operation.update('Saving sponsor details…');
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
      operation.finish();
    }
  }

  async function removeSponsor(sponsorId) {
    if (!activeClub) return;

    const operation = beginOperation('Removing sponsor logo…');
    try {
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

      if (placementTarget === 'sponsor:' + sponsorId) {
        setPlacementTarget('garment');
        setWarpEditMode(false);
      }

      setStatus('Sponsor removed');
    } finally {
      operation.finish();
    }
  }

  return { addSponsor, removeSponsor };
}
