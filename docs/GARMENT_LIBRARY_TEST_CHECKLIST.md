# Garment Image Library — Manual Test Checklist

Use a separate test copy of the app and a new empty library folder. Do not test against your only copy of real project data.

## Normal upload

- [ ] Start the desktop app and choose a new image-library folder.
- [ ] Upload one garment colour image.
- [ ] Confirm the colour appears in the app and the garment still renders.
- [ ] Confirm the library contains the original file under `Images/Garments/<asset-id>/<original-filename>`.
- [ ] Confirm the original filename, including extension and letter case, is unchanged.
- [ ] Confirm `manifest.json` has one matching asset entry with the correct filename, size, and SHA-256.
- [ ] Compare the source and library file hashes in PowerShell:
  `Get-FileHash -Algorithm SHA256 "C:\path\to\source.png"`
  `Get-FileHash -Algorithm SHA256 "C:\path\to\library-copy.png"`
  The hashes should match.

## Filename and duplicate checks

- [ ] Upload a filename such as `Nike-Home-Red.PNG`; confirm the displayed colour name remains `Red`.
- [ ] Upload another image with the same original filename; confirm both files exist under different asset-ID folders and neither overwrites the other.
- [ ] Confirm changing the editable colour name does not alter the original filename in the library or manifest.

## Persistence and failure checks

- [ ] Close and reopen the app; confirm the library is still selected and its asset count is correct.
- [ ] Reopen the project; confirm uploaded garment images still render.
- [ ] Use the existing Project backup and restore flow on the test data; confirm the restored project still renders its garment images.
- [ ] With a disposable test library only, temporarily make the library folder unavailable and try an upload. Confirm the app reports the failure and does not report the garment as successfully added.
- [ ] If a project save failure can be safely simulated in a disposable environment, confirm the app explicitly reports that library copies were kept but are not linked to the project.

Do not delete unlinked library files during testing. No migration or destructive cleanup is part of this milestone.

## Club badge upload

- [ ] Choose a library folder, then create or edit a club and upload a badge.
- [ ] Confirm the badge preview and saved club badge still render as before.
- [ ] Confirm the original badge file exists under `Images/Badges/<asset-id>/<original-filename>`.
- [ ] Confirm the manifest entry preserves the original filename, file size, and SHA-256.
- [ ] Replace the badge and confirm the new badge is linked to the club; the previous library asset is retained.
- [ ] Remove the badge and confirm it disappears from the club; the library asset is retained (no automatic deletion).
- [ ] With a disposable test library, make the folder unavailable and confirm the badge upload reports an error without replacing the current draft badge.


## Library integrity verification

- [ ] With a library containing known-good uploads, open Project → Verify image library.
- [ ] Confirm the result reports all manifest assets as verified.
- [ ] In a disposable test library, rename one asset file and run verification; confirm it reports a missing file without changing anything.
- [ ] In a disposable test library, alter a copy of an asset without changing its manifest entry; confirm verification reports a size or hash mismatch.
- [ ] In a disposable test library, copy identical file bytes into a second asset entry with a different ID; confirm verification reports duplicate content for review, not an automatic deletion.
- [ ] Confirm verification never changes the manifest, renames files, or deletes files.


## Sponsor logo storage

- [ ] In a disposable test library, add a sponsor logo while creating a new club.
- [ ] Confirm the original file exists under `Images/Sponsors/<asset-id>/<original-filename>`.
- [ ] Confirm the sponsor record retains its existing preview image and also stores `libraryAssetId`, `libraryOriginalFilename`, and `libraryRelativePath`.
- [ ] Edit the sponsor display name and confirm the original filename and library asset reference remain unchanged.
- [ ] Add a sponsor logo to an already-saved club and confirm the same library storage and reference behaviour.
- [ ] Remove a sponsor from a club and confirm its library file is retained; no automatic file deletion occurs.

## Generated club background storage

- [ ] Create a club with a selected library folder.
- [ ] Confirm the generated background is saved under `Images/Backgrounds/<asset-id>/<club-name>-background.webp` (the cleaned club name may be used in the filename).
- [ ] Confirm the club record retains its existing generated background preview and stores the background library asset ID, original filename, and relative path.
- [ ] Save the club again without changing its generated background; confirm the existing background asset reference is reused and no duplicate asset is added.
- [ ] Change a kit colour or badge, save again, and confirm a new background asset is added and linked while the previous asset remains untouched.
- [ ] Confirm the saved club background, badge rendering, sponsor rendering, and project backup/restore continue to work.

## Future catalogue relationship contract

- [ ] Every garment variant continues to store its own stable `libraryAssetId` and original filename/path metadata.
- [ ] Catalogue records must reference image assets by stable asset ID, not by absolute machine-specific paths.
- [ ] A catalogue export/import must preserve garment IDs, variant IDs, display names, variant-to-image relationships, and source filenames.
- [ ] Importing a library or catalogue must be additive and must not overwrite club projects or delete unreferenced image assets.
