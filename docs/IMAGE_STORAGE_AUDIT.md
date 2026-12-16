# Image Storage Audit — First Pass

Branch: `feature/portable-image-library`
Scope: read-only audit of the current `src/App.jsx`, `electron/main.cjs`, and `electron/preload.cjs` implementation. No app behaviour was changed for this audit.

## Findings

### Existing persistence

- IndexedDB database: `ClubKitStudio`, version 3.
- Existing object stores: `clubs`, `garments`, and `layoutPresets`.
- `fileToDataUrl()` converts selected files to data URLs for several club artwork paths.
- Garment variant uploads currently retain the selected `File`/Blob in the garment record as `variant.image`; thumbnails are separately generated as small WebP data URLs.
- Existing backup/restore serialises the current IndexedDB record collections. This needs regression coverage before any persistence shape is changed.

### Upload paths identified

1. **Garment colour variants**
   - Two UI upload locations call `addGarmentVariants()`.
   - The colour/display name is derived from the original `file.name`: remove extension, then take the final hyphen-separated segment.
   - This filename parsing happens before library storage and must remain unchanged.
   - On the current feature branch, `addGarmentVariants()` calls `addImageToDesktopLibrary(file, 'Garments')`.
   - When a desktop library is selected, the original file bytes are copied into the library and the project record also retains the File/Blob in IndexedDB. The record receives `libraryAssetId`, `libraryOriginalFilename`, and `libraryRelativePath`.
   - This is a transitional duplicate-storage arrangement, not yet a completed library-backed project workflow.

2. **Club badge**
   - Club setup calls `uploadClubDraftImage('badge', file)`.
   - It stores a data URL in the club draft. No library asset registration is currently performed.

3. **Club setup sponsor logos**
   - `addClubDraftSponsors()` stores each sponsor image as a data URL in the club draft.
   - The sponsor's editable display name is derived from the selected filename initially, but is a separate field.

4. **Sponsor logos added to an existing club**
   - `addSponsor()` stores the selected image as a data URL in the club record.
   - The initial sponsor display name is derived from the filename, but can be edited separately.

5. **Generated club backgrounds**
   - Existing project logic creates/stores generated background artwork in club records. This is derived artwork rather than a directly selected source upload and needs separate treatment in the asset inventory.

### Current desktop library implementation on this branch

- Electron main process handles folder selection, manifest creation, and `library:add-image`.
- `addImageAssetToLibrary()` stores the original filename unchanged inside a per-asset-ID directory and records SHA-256, MIME type, byte size, category, and relative path in the manifest.
- Duplicate filenames can coexist because each asset has its own directory.
- The renderer preload exposes `addImageAsset()`.
- Only garment variants currently call the library add operation. Badge and sponsor uploads do not.
- A selected library is remembered in Electron user data. If the selected folder is moved or becomes inaccessible, the app needs a deliberate re-link flow.
- The manifest currently records `thumbnailPath: null`; library thumbnails are not implemented yet.
- Every upload currently creates a new asset ID. Content-hash duplicate detection is not implemented.
- The renderer writes the library asset before the IndexedDB garment record. If the later IndexedDB save fails, the library can contain an unreferenced asset. A reconciliation/orphan-report mechanism is needed before relying on this for bulk workflows.

## Recommended next small job

Harden the existing **garment-only ingestion path** before expanding it to badges and sponsors:

1. Verify the selected library is still accessible before upload.
2. Make library-write failures visible and avoid reporting a successful garment save.
3. Avoid leaving silent orphan assets if the subsequent IndexedDB write fails; at minimum, report the asset as unreferenced and provide a safe reconciliation path (do not automatically delete originals).
4. Add focused tests or a repeatable manual test checklist for exact filename preservation, duplicate filenames, image byte/hash equality, colour-name parsing, project reopen, and IndexedDB backup/restore.

Only after that should badge/sponsor/background ingestion be added through the same common asset-ingestion function.

## Explicit non-goals for this audit

- No IndexedDB schema/version/store changes.
- No migration of existing images.
- No deletion or rewriting of current project image fields.
- No changes to filename-derived colour parsing.
- No change to `main`; all work remains on `feature/portable-image-library`.


## Follow-up implementation — sponsor ingestion

The sponsor upload paths have now been connected to the portable library on the working feature branch:

- Club-setup sponsor uploads copy each original image to `Images/Sponsors/<asset-id>/<original-filename>` before adding it to the draft.
- Sponsor uploads to an existing club use the same library category and preserve the exact source filename.
- Sponsor records retain their existing `name` and `image` fields for rendering and compatibility, and add optional `libraryAssetId`, `libraryOriginalFilename`, and `libraryRelativePath` references when a desktop library is active.
- Club-setup batches wait for every selected image operation to settle. If any fail, successful library copies are retained and reported, but the batch is not partially appended to the draft.
- If saving an existing club fails after its sponsor file was copied, the app reports that the library copy remains unlinked. It is not automatically deleted.
- Browser mode and desktop mode without a selected library retain the previous data-URL-only behaviour.
- No IndexedDB database version, store, or existing required record field was changed.

This is a source-code change only; no local build or runtime test has been run as part of this implementation.
