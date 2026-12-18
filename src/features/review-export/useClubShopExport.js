import { createZipBlob } from '../../services/exports/zip.js';
import { createProductExportBlob } from '../../services/composition/clubComposition.js';
import { downloadBlob } from '../../services/exports/download.js';
import { buildProductFilename, cleanName } from '../../utils/filenames.js';
import { defaultPlacement } from '../../utils/placement.js';

export function useClubShopExport({ data, actions }) {
  const { activeClub, garments, exportSize, batchFormat } = data;
  const { beginProjectAction, endProjectAction, setWorking, setStatus } = actions;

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

  return { exportClubShopZip };
}
