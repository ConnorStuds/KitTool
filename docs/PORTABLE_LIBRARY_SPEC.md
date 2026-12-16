# ClubKitStudio Portable Image Library Specification

Status: design baseline, version 1.0. This document defines the portable library format before any existing user data is migrated.

## Goals

- Store original image files as ordinary files in a user-selected local folder.
- Let independent ClubKitStudio installations create, export, import, and selectively share libraries.
- Preserve each source image's exact original filename, including extension and letter case.
- Keep image-library assets separate from club projects and project records.
- Support duplicate filenames without overwriting or renaming either original.
- Keep the current IndexedDB data and backup/restore path intact until a separately tested migration is approved.

## Library folder layout

A library is a folder (or ZIP archive with this folder at its root) containing:

```text
ClubKitStudio-Library/
  manifest.json
  Images/
    Garments/
      <asset-id>/
        Original-Source-Filename.png
    Badges/
      <asset-id>/
        Original-Source-Filename.png
    Sponsors/
      <asset-id>/
        Original-Source-Filename.png
    Backgrounds/
      <asset-id>/
        Original-Source-Filename.png
    Other/
      <asset-id>/
        Original-Source-Filename.png
  Thumbnails/
    <asset-id>.webp
```

The per-asset directory is intentional: two assets can have the same original filename, even in the same category, without either file being renamed or overwritten. The filename at the end of the path is always the exact source filename. The asset ID is a storage identity, not a replacement filename.

## Manifest format

The root `manifest.json` is UTF-8 JSON. Version 1 shape:

```json
{
  "format": "clubkitstudio-image-library",
  "formatVersion": 1,
  "libraryId": "stable-library-uuid",
  "createdAt": "2026-12-16T12:00:00.000Z",
  "updatedAt": "2026-12-16T12:00:00.000Z",
  "assets": [
    {
      "id": "stable-asset-uuid",
      "originalFilename": "Nike_Home_Shirt.png",
      "relativePath": "Images/Garments/stable-asset-uuid/Nike_Home_Shirt.png",
      "category": "Garments",
      "mimeType": "image/png",
      "sizeBytes": 123456,
      "sha256": "lowercase-hex-sha256",
      "thumbnailPath": "Thumbnails/stable-asset-uuid.webp",
      "addedAt": "2026-12-16T12:00:00.000Z"
    }
  ]
}
```

The example values are illustrative. IDs are generated once and remain stable when the library is copied or imported. A library import must validate the format/version, safe relative paths, file existence, file size, and content hash before accepting an asset. Unknown future major format versions must be rejected safely rather than partially imported.

## Filename and image-processing contract

- Never rename, normalise, lowercase, slugify, or change the extension of an original source file.
- Preserve the exact `originalFilename` separately in metadata and make it available to app processing.
- Existing garment colour-name parsing must continue to use the original source filename (basename without extension, then its existing hyphen-separated final segment). A user-editable display name is separate and must not replace the source filename.
- Thumbnails are derivatives. They may use asset IDs as filenames and may be regenerated; they never replace the original.
- Never silently overwrite on duplicate import. If the asset ID already exists with identical content, treat it as already present. If an ID conflicts with different content, assign a new ID while retaining the original filename and report the conflict. Matching content under a different ID may be offered as a duplicate, not silently discarded.
- Do not transcode or recompress original images during import/export.

## Separation of concerns

The image library contains source image assets, thumbnails, and their metadata only. It does not contain club projects, layouts, or project-specific placement state.

Projects remain a separate data set and should eventually refer to assets by stable asset ID. A project transfer/export is a separate operation that can include the required referenced assets. Importing a library alone must not import or overwrite projects.

## Portability and selective sharing

- Export the complete library as a folder or ZIP with the same layout and manifest.
- Support importing all assets, selected categories, or selected assets.
- Keep library identity and asset IDs when copying a library unchanged.
- Each installation owns its own selected library folder by default; no shared/network folder is required.
- Imports are additive by default. They do not delete assets already in the destination.
- Show a preview/summary and any conflicts before committing an import.

## Desktop integration and safety

The Electron main process owns filesystem access. Renderer code receives a narrow, validated preload API; do not enable Node integration or expose unrestricted filesystem methods to the renderer.

The first desktop integration should support choosing/creating a library folder and reading its manifest. Subsequent steps can add safe asset import, export, and thumbnail operations. Validate every relative path against the selected library root to prevent path traversal. Use temporary files and atomic replacement for manifest writes. Keep backups before bulk operations and surface disk-full/permission errors clearly.

## Migration constraints

No automatic migration of existing IndexedDB images is part of this specification step. Before migration:
1. Inventory every image-bearing record and every filename-dependent call site.
2. Build a dry-run report with counts, filenames, sizes, and proposed asset IDs.
3. Back up the current IndexedDB data using the existing backup mechanism.
4. Copy originals without modifying their bytes or names, verify hashes, and only then write references.
5. Keep a rollback path and old data until round-trip backup/restore and project-rendering regression checks pass.

The current IndexedDB database name/version/stores and persisted record shapes must not be changed as part of the initial library-format work.
