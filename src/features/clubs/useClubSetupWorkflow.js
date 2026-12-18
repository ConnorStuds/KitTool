import { addImageFile, isDesktopApp } from '../../services/imageLibrary/desktopBridge.js';
import { saveRecord } from '../../services/persistence/indexedDb.js';
import { canvasToFile, fileToDataUrl } from '../../services/images/canvas.js';
import { CANVAS_SIZE, drawClubSetupBrandPreview } from '../../services/composition/clubComposition.js';
import { createDefaultKitColour } from './kitColours.js';
import { defaultPlacement, ensureSponsorPlacements } from '../../utils/placement.js';
import { cleanName } from '../../utils/filenames.js';
import { makeId } from '../../utils/ids.js';
import { APP_PAGE } from '../../utils/appPages.js';

export function useClubSetupWorkflow({ data, actions }) {
  const {
    clubDraft,
    clubDraftSaving,
    clubs,
    garments,
    desktopLibraryInfo,
  } = data;
  const {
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
  } = actions;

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
    setWorkflowPage(APP_PAGE.CLUB_SETUP);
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

    const operation = beginOperation('Uploading ' + selectedFiles.length + ' sponsor logo' + (selectedFiles.length === 1 ? '' : 's') + '…');
    let completedUploads = 0;
    operation.update('Preparing sponsor logos…', 0);
    let results;
    try {
      results = await Promise.allSettled(selectedFiles.map(async (file) => {
        try {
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
        } finally {
          completedUploads += 1;
          operation.update('Uploading sponsor logos (' + completedUploads + '/' + selectedFiles.length + ')…', completedUploads / selectedFiles.length * 100);
        }
      }));
    } finally {
      operation.finish();
    }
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
    setWorkflowPage(APP_PAGE.CLUB_SELECTION);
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
    const operation = beginOperation('Preparing club setup…');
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
        operation.update('Generating club background…');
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
          operation.update('Uploading club background…');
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

      operation.update('Saving club setup…');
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
      setWorkflowPage(APP_PAGE.CLUB_SELECTION);
      setStatus(existingClub ? `${name} updated` : `${name} created`);
    } catch (error) {
      console.error(error);
      setStatus('Could not save club setup');
    } finally {
      setClubDraftSaving(false);
      endProjectAction();
      operation.finish();
    }
  }

  return {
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
  };
}
