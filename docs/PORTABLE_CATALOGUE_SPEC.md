# Portable Garment Catalogue Format — Design and Current Behaviour

Status: the version-1 catalogue index is implemented and user-tested. This document describes the portable image/catalogue data layer. It is separate from the planned Admin Catalogue UI, which is recorded in `docs/ADMIN_CATALOGUE_PLAN.md`.

## Purpose and separation of responsibilities

The portable library uses separate files for separate jobs:

- `manifest.json` inventories physical image files, stable asset IDs, relative paths, original filenames, categories, MIME types, sizes, hashes, and timestamps.
- `catalogue.json` indexes garment listings and colour variants, linking each variant to an image asset ID.
- Club/project records remain separate and retain club-specific badges, sponsors, generated backgrounds, placements, shop selections, and other design state.

A copied library should not accidentally transfer or overwrite a user's clubs and designs.

## Library folder layout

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

The user's confirmed local library folder is `D:\\KitStudioLib`.

## Version-1 catalogue format

The UTF-8 JSON catalogue contains:
- Format identifier and format version.
- Stable catalogue ID and created/updated timestamps.
- Garment records using the existing garment IDs.
- Variant records using existing variant IDs.
- Variant image references through `imageAssetId`, matching an ID in `manifest.json`.
- Original filenames and optional presentation metadata such as preview colour and swatch colours.

The exporter must never include image Blob/File/data URL content, absolute filesystem paths, club records, garment placement, or live editor state.

## Existing record relationships

The current IndexedDB garment records have a stable garment ID, name, variants, and designer placement. Variants have stable IDs, editable display names, original image data, optional portable-library reference fields (`libraryAssetId`, `libraryOriginalFilename`, `libraryRelativePath`), and optional presentation metadata.

Keep editable variant display names separate from original filenames. The original source filename remains important for traceability and existing filename-derived colour naming.

## Current implemented indexing behaviour

The desktop app automatically refreshes `catalogue.json` from saved garment records after a short debounce when a portable library is selected.

- Existing create, edit, rename, and delete actions remain the source of truth for garment records; the index adds no separate editing controls.
- Garment and variant IDs are preserved.
- The index contains metadata and portable asset references only.
- A variant without a library asset ID, or whose ID is absent from the manifest, remains represented with a null image reference and an explicit unresolved-reference report.
- The catalogue ID and creation timestamp are retained when refreshing the same library.
- Index refresh is best-effort and must not block or roll back the existing IndexedDB garment save.
- The catalogue's `complete` state means all variant image references resolve to manifest asset IDs. It does not replace Verify Library's file/hash integrity check.

Implementation commits:
- `04a0569` — Electron catalogue writer.
- `76d5ed0` — preload bridge.
- `29b65d1` — automatic refresh from the app.
- `33757fa` — original catalogue spec baseline.

User testing confirmed:
- `catalogue.json` is created in the selected library.
- Existing garments appear in the index.
- Newly added garments appear automatically.
- Deleted garments disappear from the index.
- A few older test garments created before portable-library ingestion had unresolved asset references; deleting and recreating those listings through the normal upload workflow registered the images correctly.

## Image integrity and safety

- Validate format identifiers and supported versions before reading catalogue data.
- Validate referenced asset IDs against the manifest.
- For file verification, validate safe relative paths, file presence, byte size, and SHA-256.
- Never store absolute paths in portable catalogue data.
- Never automatically delete unassigned or unreferenced images.
- Any future cleanup must be report-only first, then re-check references immediately before deletion and require explicit confirmation.
- Do not change IndexedDB schema/version or existing backup/restore formats casually. Any migration needs a dry run, verified backup, rollback plan, and regression coverage.

## Verify Library and diagnostic logging

The desktop app has a compact library health indicator:
- Green: library up to date.
- Orange: library working.
- Red: library issue.

Verification runs after relevant deletion operations and when a library issue is detected. The user can click the red indicator to rerun a check. A diagnostic log can be opened from the hover menu on the health indicator; it records unresolved catalogue references and verification failures with relevant source, status, filename/asset ID, and available details.

The diagnostic viewer was added in commit `16ad70a`. The user opened it and identified old test garment references; recreating those test listings fixed the reported issue. The user has reported that the health indicator appears to be working. Do not assume every possible filesystem failure case has been exhaustively tested.

## Future catalogue editor

The version-1 portable index is not the Admin Catalogue UI. The user has agreed a future admin catalogue direction, including listings, dynamic sport/type categories, colour variants, default images, one SKU and shared GBP price per listing, duplicate checks, and reference-aware deletion. Full requirements and exclusions are maintained separately in `docs/ADMIN_CATALOGUE_PLAN.md`.

Do not add admin catalogue controls to the current upload/edit workflow or start the admin catalogue implementation until the user explicitly says they are ready.

## Deferred library housekeeping — unassigned assets

A future Verify Library enhancement may compare manifest assets against all live references and report assets that appear unassigned. It must remain non-destructive by default.

- Report category, original filename, and created date where available.
- Re-check references immediately before any cleanup.
- Require explicit confirmation.
- Delete only the selected asset's file and manifest entry together, with safe-path validation and recoverable error handling.
- Never classify an asset as unassigned if referenced by a garment variant, catalogue view, club badge, sponsor, background, or other project data.
- An asset may be intentionally stored for later use even when currently unassigned.

## Next work

No further portable-catalogue implementation is currently requested. The user is using the app and collecting QOL ideas before deciding what to build next.
