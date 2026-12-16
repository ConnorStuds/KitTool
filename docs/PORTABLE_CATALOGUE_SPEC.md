# Portable Garment Catalogue Format — Design Baseline

Status: design only. This document defines the next portable-data layer; it does not implement catalogue import/export or change IndexedDB.

## Why the catalogue is separate from the image manifest

The image library and garment catalogue solve different problems:

- `manifest.json` is the inventory of physical image files. It records stable asset IDs, exact original filenames, relative paths, categories, MIME types, sizes, hashes, and timestamps.
- `catalogue.json` is the structured list of garments and their variants. It records what each catalogue item is called and which image asset IDs belong to it.
- Club projects remain separate. Club badges, sponsor selections, generated club backgrounds, placements, shop selections, and other club-specific state belong to project/club records, not to the global garment catalogue.

This separation lets a library be copied or shared without accidentally transferring or overwriting a user's clubs and designs.

## Proposed folder layout

```text
KitStudioLib/
  manifest.json
  catalogue.json
  Images/
    Garments/<asset-id>/<original-filename>
    Badges/<asset-id>/<original-filename>
    Sponsors/<asset-id>/<original-filename>
    Backgrounds/<asset-id>/<original-filename>
    Other/<asset-id>/<original-filename>
  Thumbnails/
    <asset-id>.webp
```

## Catalogue file shape

The version-1 catalogue is UTF-8 JSON. The first exporter must reflect fields that actually exist in current saved records rather than inventing catalogue metadata:

```json
{
  "format": "clubkitstudio-garment-catalogue",
  "formatVersion": 1,
  "catalogueId": "stable-catalogue-uuid",
  "createdAt": "ISO-8601 timestamp",
  "updatedAt": "ISO-8601 timestamp",
  "garments": [
    {
      "id": "existing-garment-id",
      "name": "Example Match Shirt",
      "variants": [
        {
          "id": "existing-variant-id",
          "name": "Red",
          "imageAssetId": "asset-id-from-manifest",
          "originalFilename": "Example-Shirt-Red.png",
          "previewColor": "#...",
          "swatchColors": []
        }
      ]
    }
  ]
}
```

Current IndexedDB garment records contain a stable `id`, `name`, `variants`, and designer `placement`. Each current variant contains a stable `id`, editable `name`, original image data in `image`, optional library reference fields (`libraryAssetId`, `libraryOriginalFilename`, `libraryRelativePath`), and display metadata such as `previewColor` and `swatchColors`.

The portable catalogue exporter should:
- Preserve existing garment and variant IDs exactly.
- Export only the portable image reference (`libraryAssetId` as `imageAssetId`) and original filename; never serialize the Blob/File/data URL from `image`.
- Keep editable variant display names separate from original filenames. Do not rerun filename parsing during export.
- Include `previewColor` and `swatchColors` as optional presentation metadata where present.
- Exclude designer placement and other live editor state from the global catalogue.
- Report variants with no library asset ID or a missing manifest reference rather than silently dropping them or pretending they are portable.
- Leave description, category, tags, and additional image roles for a later catalogue-editor stage; do not populate them with guessed values.

This first export is an index of the data the app already has. It is not yet a full catalogue editor or import workflow.

## Image-to-catalogue relationships

- A garment catalogue item has a stable garment ID.
- Each colour/variant has its own stable variant ID.
- Each variant points to its original image through `imageAssetId`, which must match an asset ID in `manifest.json`.
- Additional views (front, back, side, detail) can later be represented as named image roles, each referencing an asset ID. Do not infer view roles from filenames alone.
- The original filename is retained for traceability and existing colour-name parsing, but the asset ID is the authoritative relationship.
- Do not store absolute paths such as `D:\\KitStudioLib\\...` in portable catalogue data. Resolve the manifest's safe relative path against whichever library folder is currently selected.

## Sponsor, badge, and background relationships

Sponsor logos, club badges, and generated club backgrounds are stored in the image inventory under their respective categories. Their current club records retain asset IDs and the existing image data needed by the app.

These are not global garment catalogue entries. Club/project transfer should later package the relevant club metadata and referenced assets as a separate operation.

## Import/export safety

- Validate both format identifiers and supported versions before reading.
- Validate every referenced asset ID against the manifest.
- Validate safe relative paths, file presence, byte size, and SHA-256 before accepting assets.
- Show a preview of garments, variants, missing references, duplicates, and conflicts before import.
- Imports are additive by default. Never silently replace a garment, variant, image, club, or project with a matching display name.
- Preserve stable IDs when copying an unchanged catalogue. Resolve ID conflicts explicitly when combining catalogues.
- Keep original image bytes and filenames unchanged.
- Never delete unreferenced images automatically; report them for review.
- Do not change IndexedDB schema/version or existing backup/restore formats as part of the first catalogue implementation. Add migration only after a dry-run, backup, rollback plan, and regression tests.

## Current indexing behaviour

The first catalogue index is maintained automatically by the existing garment workflow. It adds no new controls.

- When saved garment or variant records change, the desktop app refreshes `catalogue.json` in the selected library after a short debounce.
- Existing create, edit, rename, and delete actions remain the only way to manage catalogue entries.
- The index preserves existing garment and variant IDs and contains metadata plus asset references only. It never embeds image bytes, data URLs, Blob/File objects, absolute paths, or editor placement state.
- Variants without a library asset ID, or whose ID is absent from `manifest.json`, remain visible in the index with a null image reference and an explicit unresolved-reference entry.
- The app retains the existing catalogue ID and creation timestamp when refreshing the same library.
- Index refresh is best-effort and must not block or roll back the existing IndexedDB garment save. A refresh failure is reported separately.
- `complete` means all variant image references resolve to manifest asset IDs; it does not replace Verify Library's file/hash integrity check.

## Remaining implementation sequence

1. Test automatic index creation and refresh after garment/variant create, edit, rename, and delete operations.
2. Build a non-destructive catalogue preview/import flow that resolves variant image IDs against the library manifest.
3. Test a genuinely fresh app installation using only a copied library folder; confirm it can rebuild the garment catalogue without relying on the old IndexedDB database.
4. Defer catalogue categories, descriptions, tags, extra image roles, and advanced catalogue management to the future admin panel. Do not add new catalogue controls to the current workflow.

## Deferred library housekeeping — unassigned assets

Do not implement this during the first catalogue-indexing pass.

Later, extend **Verify Library** to compare every manifest asset ID against all live references in the library catalogue and saved club/project records. Report assets with no references as **unassigned**. This should catch superseded generated backgrounds (for example, after a kit-colour change), replaced sponsor logos, removed badges, and garment images left behind by failed project saves.

Safety requirements:
- Verification is report-only; it must not delete files or manifest entries automatically.
- Show the unassigned asset list, category, original filename, and age/created date where available.
- Before any cleanup, re-check references immediately and require a separate explicit confirmation.
- Delete only the selected asset's file and manifest entry together, with safe-path validation and recoverable error handling.
- Never treat an asset as unassigned if it is referenced by any garment variant, catalogue view, club badge, sponsor, background, or other project data.
- Keep cleanup separate from catalogue import/export; an asset can be intentionally stored for later use even when currently unassigned.

