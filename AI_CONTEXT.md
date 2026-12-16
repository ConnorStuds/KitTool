---
document_type: project_context
project: ClubKitStudio
repository: ConnorStuds/KitTool
default_branch: main
last_updated: 2026-12-14
audience: AI assistants working on this repository in future chats
---

# ClubKitStudio — AI Project Context

## 1. Purpose

ClubKitStudio is a React + Vite web application for designing/customising sports club kits. The codebase includes a studio-style interface for working with garments and visual kit elements.

Confirmed implementation concepts visible in the current app code:
- Club, garment, and layout-preset records.
- Kit colourways, including primary and secondary colours.
- Garment placement and transforms (position, scale, rotation).
- Badge and sponsor placement, including size, rotation, and skew.
- Four-corner garment/image warp controls, with compatibility normalisation for older mesh data.
- Undo/history support (up to 80 history steps).
- Browser-side persistence using IndexedDB.

Treat this as a working product summary, not a complete feature specification. Inspect the current code before describing or changing detailed behaviour.

## 2. Source of truth and collaboration workflow

**GitHub is the shared source of truth for code changes.** The user treats the GitHub repository as the middle layer through which the AI reads and edits the project. The user runs/tests the project from their local VS Code workspace.

Workflow:
1. Read the relevant GitHub file(s) before making a change.
2. Make the requested edits directly in the GitHub repository using the GitHub integration.
3. Commit focused changes with clear commit messages.
4. Report exactly which files changed and provide the commit or file link.
5. The user runs the updated code locally and shares any errors or feedback.
6. Use those results to make the next GitHub change.

Do not default to telling the user to edit files manually. The expected role is to act as the developer making repository changes.

Do not claim a change has been tested locally or that the app builds unless an actual test was run and its result is available. The AI cannot assume direct access to the user's VS Code filesystem or running Vite process.

## 3. Important project-path convention

The user's current local workspace is:

`C:\\Users\\Conno\\Documents\\GitHub\\KitTool`

The portable image library is stored separately at:

`D:\\KitStudioLib`

The three real background image assets are in the project at:

`src/assets/`

Exact filenames:
- `Background-Element-Bot.png`
- `Background-Element-Mid.png`
- `Background-Element-Top.png`

When imports are written in the running `src/App.jsx`, the correct relative imports are:

```jsx
import backgroundElementBot from './assets/Background-Element-Bot.png';
import backgroundElementMid from './assets/Background-Element-Mid.png';
import backgroundElementTop from './assets/Background-Element-Top.png';
```

Important:
- Resolve relative imports from the file that Vite actually runs, not from an assumed repository-root location.
- The PNGs previously visible at the GitHub repository root were supplied as visual references; they are not the user's actual local source assets.
- The user does not want to upload all local assets merely so the AI can inspect or reference them. Do not request this unless a deployment/build requirement genuinely makes it necessary.
- The GitHub repository's observed layout has historically differed from the local Vite workspace layout. Confirm the intended mapping before making structural assumptions. In this workflow, treat the GitHub app source being edited as the counterpart of the user's local running app source, even if the repository path is arranged differently.

## 4. Technology and persistence

Confirmed from current repository files:
- React (hooks are imported from `react`).
- Vite with the React plugin.
- Vite dev server configured for host `127.0.0.1`, port `5173`, and `strictPort: true`.
- IndexedDB database name: `ClubKitStudio`.
- IndexedDB database version: `3`.
- Object stores created by the app: `clubs`, `garments`, and `layoutPresets`.
- Canvas design coordinate size: `1200`.

Avoid changing the IndexedDB database name, version, object-store names, or persisted data shapes casually. Consider existing user data and migration compatibility before modifying persistence.

## Planned codebase modularisation (deferred until full project upload)

- Gradually split the large `App.jsx` into focused components and hooks without changing behaviour in the first pass.
- Candidate UI components: `ClubSetup`, `GarmentLibrary`, `DesignerCanvas`, `DesignerInspector`, and `ShopReview`.
- Candidate hooks: `useWorkspace`, `useAutosave`, `usePlacementHistory`, and `useCanvasPreview`.
- Candidate utilities: `imageComposition`, `imageProcessing`, `database`, and `exportHelpers`.
- Before moving code, map imports, shared state, callback dependencies, and persistence boundaries. Move one cohesive area at a time and preserve the existing public behaviour.
- Wait until the complete Vite project files are available in GitHub so imports, build configuration, and dependencies can be checked. Establish a baseline build and a short manual regression checklist before the first extraction.
- The New Club preview race-condition fix is a separate reliability task (Point A) and remains deferred for the planned review.

## Stylesheet organisation and layout policy

- `App.css` is the application stylesheet and is documented with a section map at its top.
- Its rule families are currently kept in cascade order: studio shell/workspace, preview and controls, shared theme refinements, library and colour management, export/placement/project actions, the three-stage workflow, Page 1/Page 2, workflow navigation and artwork controls, headings/sliders/club setup, then shared project/button/library refinements.
- Later rules may intentionally override earlier base rules. Consolidate duplicate selectors only after checking specificity, intervening rules, and computed visual behaviour; do not reorder blocks merely to make the file look grouped.
- The application is desktop-only for the foreseeable future. Keep the existing desktop layout rules and do not add mobile breakpoints or mobile-specific styling unless the product direction explicitly changes.

## 4A. Deferred technical work

- **Image storage improvement (deferred):** Current project records may contain image data URLs. At a later stage, assess migrating full-resolution image assets to Blob values in IndexedDB, referenced by stable asset IDs, while keeping lightweight metadata and small thumbnails on the records where useful. Use managed object URLs for display and revoke them when no longer needed. Preserve backup/restore compatibility, existing user data, and quota/error handling. Do not start this migration until there is a tested migration plan and backup/restore regression coverage.
- Preferred first implementation to evaluate: keep IndexedDB as the metadata/database layer and store original image `Blob` values in a dedicated asset object store, referenced by stable IDs. Use object URLs only for display and revoke them when replaced/unmounted. Keep thumbnails small and separate. Avoid moving to OPFS initially unless measurements show a file-oriented workload or IndexedDB limitations justify the extra complexity.
- Include storage quota/error handling (`navigator.storage.estimate()`), request persistent storage where appropriate (`navigator.storage.persist()`), and clearly communicate that browser storage is not a substitute for user backups. Browser storage is normally best-effort and can be evicted under storage pressure.
- Research references: MDN Storage quotas/eviction (https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria), MDN Storage API (https://developer.mozilla.org/en-US/docs/Web/API/Storage_API), MDN OPFS (https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system), web.dev Storage for the web (https://web.dev/articles/storage-for-the-web).

## 5. Current status

### Recently completed
- Replaced the New Club Setup background-upload control with an automatically generated brand background preview.
- The preview uses the three square background template layers: bottom and top tinted with the first kit's primary colour; middle tinted with the first kit's secondary colour.
- The uploaded club badge is drawn directly at the top-left of the generated preview; the original PNG transparency is preserved without a backing, shadow, fill, or circular mask.
- The generated preview is rendered to a square 1200×1200 canvas and displayed at 1:1 under the existing Club branding live preview. It redraws when the club draft changes, including badge and kit colour edits.
- Related commits: App.jsx `217f5f7ca1a268eba11c63d70bb4e3645fd0c296`; App.css `acc2ffc2dbdc57b0f6dcc507f64f0b7fba0f824a`.

- Fixed the background image import paths to use the local `src/assets` location relative to the running `src/App.jsx`.
- The latest relevant GitHub commit recorded in this conversation is `798f468a77dff2d2fd336b53ee7220d00ac92242`.
- User reported that the image-path issue appeared fixed.

### Open tasks
- No other active coding task has been specified yet.
- Wait for the user's next request; do not invent a roadmap or start unrelated refactoring.

## 6. Working rules for future AI assistants

- Preserve existing functionality and visual design unless the user explicitly asks to change them.
- Make the smallest coherent change that satisfies the request.
- Inspect surrounding code and call sites before editing; avoid blind text replacements when context matters.
- Keep React/Vite conventions and relative asset paths correct for the actual source file location.
- Be careful with IndexedDB schema and saved user designs.
- Do not replace local assets with remote URLs or GitHub-root reference images unless explicitly requested.
- If a requirement is ambiguous, ask one focused clarification rather than guessing.
- After each change, summarise the behaviour changed, files changed, and commit reference.
- Keep this document updated when durable project facts, workflow rules, or task status materially change. Do not append chat transcripts; maintain a concise current-state summary.

## 7. Start-of-session checklist

1. Read this file first.
2. Inspect the current GitHub branch and relevant source files; this document may be stale.
3. Treat the user's latest message as the authority for current priorities.
4. Check recent commits before editing so changes build on the latest state.
5. Update the **Current status** section when a task is completed or a new durable task is agreed.



### 2026-12-15 Page 2 and badge refinement
- Reduced the generated New Club background-preview badge from 210px to 168px and moved its inset from 64px to 48px, preserving the PNG artwork and alpha transparency.
- Removed the Brand preview footer containing the label and club name, including its associated spacing.
- Page 2 garment library cards and preview image containers now have transparent fills; the existing selected-garment border/highlight remains.
- The Customise Garments action is now two lines, slightly shorter, and remains neutral/disabled until at least one garment and one colour image are selected. It uses the existing activeShopGarments derived selection state.
- Removed the GARMENT DETAILS eyebrow, updated the instruction to “Choose the garment colours below”, and aligned/increased the two Page 2 section titles to the same typography.
- Not locally Vite-tested; local visual verification remains outstanding.

### 2026-12-15 iteration
- Removed the generated-background badge backing and circular clipping in both the New Club generated preview and the saved composition rendering. The supplied badge PNG is now drawn directly, retaining its original transparency.
- Moved Save, Backup, and Restore into a native keyboard-accessible Project dropdown in the existing dark top bar. The underlying save, backup, and restore handlers are unchanged.
- Removed the unused light redesign files `AppRedesign.jsx` and `AppRedesign.css`; the active dark `App.jsx` and `App.css` remain in place.
- This iteration has not been run through the user's local Vite environment; local visual/functional verification remains outstanding.


### 2026-12-15 New iteration — preview, Page 2 action, and club list
- Kept the generated background-preview badge at 168px and moved it further into the top-left corner by reducing its inset from 48px to 36px; artwork and alpha transparency remain unchanged.
- Updated the Page 2 Customise Garments button to match the title/supporting-copy row height, added horizontal separation from the heading, and increased its width. The existing Continue-to-garments glow animation is reused only while the action is active.
- Removed the sponsor-logo total from the Page 1 club list summary; the garment count remains.
- Not locally Vite-tested; local visual verification remains outstanding.


### 2026-12-15 follow-up — Page 1 club list and Page 2 button
- Removed the remaining sponsor-logo count subtext from each Page 1 club-list card; garment count information elsewhere is retained.
- Set the Page 2 Customise Garments button to a fixed 50px height on desktop and mobile, retaining its current width, spacing, enabled/disabled styling, and active pulse animation.
- Not locally Vite-tested; the user will visually review the updated layout in their local app.


### 2026-12-15 garment library management
- Added a small **Edit list** control at the bottom of the Page 2 garment library; normal garment cards remain free of delete controls.
- The edit panel shows a compact, scrollable list of all garments with thumbnail, name, colour-image count, checkboxes, and Select all/Clear selection.
- **Delete selected** is disabled until at least one garment is selected and requires one explicit confirmation before deletion.
- Bulk deletion removes the selected garment records and clears their garment, colour-selection, and placement references from all club records. If the active garment is deleted, the editor selects the first remaining garment.
- Updated directly in GitHub; not locally Vite-tested. Local functional and visual verification remains outstanding.


### 2026-12-15 Page 2 colour list refinements
- New colour uploads now derive their display name from the final hyphen-separated part of the source filename, with the extension removed (for example, `Club-Shirt-Red.png` becomes `Red`).
- New colour uploads sample the exact centre pixel of the source image and store its RGB value as the colour swatch. The implementation uses `createImageBitmap` with an image-loading fallback.
- Replaced the visible green checkbox at the left of each colour name with an accessible, keyboard-operable row selection control. The adjacent preview square is now a sampled-colour swatch.
- The Page 2 colour list has its own constrained-height vertical scrollbar so long lists no longer extend the garment detail panel beyond the available screen.
- Colour deletion now updates the visible list and selection immediately, then persists the updated garment and club records in the background. If persistence fails, the previous UI state is restored.
- Updated directly in GitHub; not locally Vite-tested. Local visual/functional verification remains outstanding.


### 2026-12-15 garment deletion responsiveness and state reset
- Bulk garment deletion now removes garments from React state immediately after confirmation instead of waiting for IndexedDB operations to finish.
- Garment record deletion and cleanup of affected club references are persisted together in one read/write transaction across the `garments` and `clubs` stores, reducing separate database transactions and preventing partially applied cleanup.
- The deletion flow invalidates scheduled autosaves for the previously active garment, clears transient colour-rename and batch-selection state, and resets placement history when the active garment is removed.
- When the active garment is deleted, the editor chooses a remaining garment linked to the active club where possible, then falls back to the first remaining library garment.
- If the database transaction fails, the previous garment and club data and active selection are restored.
- Updated directly in GitHub; not locally Vite-tested. Local interaction and persistence verification remains outstanding.

### 2026-12-15 Page 2 colour-list layout
- Removed the small selected-colour count footer beneath the colour image list so its vertical space is available to the list.
- Changed the colour image list to a compact two-column grid, retaining each colour's selection, rename, and delete controls.
- Increased the list's maximum visible height to use more of the available detail panel space while keeping its scrollbar.
- Updated directly in GitHub; not locally Vite-tested.


### 2026-12-15 Page 2 colour thumbnail grid and management menu
- Replaced the sampled-colour swatches in the Page 2 colour picker with small previews of each uploaded garment colour image. The thumbnail is 48px square on desktop and 44px on narrow screens, with the colour name displayed beneath it.
- Changed the picker to a three-column grid. Clicking or keyboard-activating a tile still toggles whether that colour is included in the current club shop.
- Removed rename and delete controls from the visible colour tiles. Added a compact `Edit colour list` control beneath the grid; its separate management panel retains rename and delete functionality.
- The management panel closes and any in-progress rename is cleared when the active garment changes.
- Variant image previews use temporary object URLs for Blob-backed images and revoke them when the active garment preview set changes or unmounts.
- Updated directly in GitHub; not locally Vite-tested. Local visual, keyboard, rename, delete, and selection verification remains outstanding.

### 2026-12-15 Page 2 colour thumbnail performance
- The Page 2 colour picker now generates compact 96px maximum-dimension WebP thumbnails from the original garment colour images, preserving transparency and aspect ratio.
- Thumbnails are stored on each garment variant as a `thumbnail` data URL in IndexedDB, so they are generated once for existing colours and reused on later visits/reloads. Newly uploaded colours are also picked up by the same generation flow.
- The original full-resolution `image` remains unchanged and continues to be used for garment editing and exports; the small thumbnail is only used in the colour picker and its management list.
- Thumbnail generation is asynchronous and sequential to avoid decoding many large source images simultaneously. If thumbnail generation fails, the picker falls back to its existing placeholder rather than blocking the page.
- Updated directly in GitHub; not locally Vite-tested. Verify first-time thumbnail generation, reload speed, transparency, rename/delete, and export quality locally.

### 2026-12-15 club background, garment placement and shop preview corrections
- Saving New/Edit Club Setup now renders the three-layer club background and current club badge together into a single 1200px WebP background image. The saved club record marks this with `backgroundIncludesTemplateBadge: true`; the background badge is therefore fixed artwork and is not the garment badge layer.
- The original `club.badge` remains available as a separate transparent image and is drawn independently onto the garment in the design/review composition. This allows the shirt badge to be positioned/warped without moving or duplicating the badge baked into the background.
- Product composition loads a baked background as-is and does not redraw the template over it. Legacy clubs without the marker retain the previous uploaded-background plus generated-template rendering. Uploading a custom background clears the baked-background marker so custom backgrounds continue to use the legacy layering path.
- Garments now render at the canvas centre (600,600) regardless of any old saved garment coordinates. Garment horizontal/vertical position controls are disabled, pointer dragging is blocked, and programmatic position updates are ignored. Garment scale remains adjustable.
- On the review/export stage, the active variant must also be present in the club's selected shop colour IDs. A stale/unselected variant ID therefore cannot render behind or instead of the shop-selected colour.
- Updated directly in GitHub; not locally Vite-tested. Verify new/edit club save, background badge permanence, separate garment badge placement, centre lock, switching shop colours, and exports locally.


### 2026-12-15 designer simplification and performance review
- Removed the Garment option from the designer's Editing Layer selector and removed the now-unused garment scale/position control branch. Garment positioning remains fixed; designer controls are for the club badge and sponsor layers only.
- Moved the Badge Warp controls beneath the layer position, size, rotation, and skew sliders.
- In the right-hand inspector, removed the Club background and Club badge upload cards. The inspector accordion is now titled **SPONSOR LOGOS** and retains sponsor upload/list management. Existing club background and badge data are not deleted; the badge layer remains available to edit. The Club Setup badge upload remains the source for creating/updating a club badge.
- Removed the now-unused inspector upload handler. No persisted club artwork was deleted.
- Static performance review (no code changes made for performance):
  - Preview regeneration currently creates and redraws a fresh 1200×1200 composition canvas whenever active club, garment, variant, or workflow page dependencies change. Layer image decoding is cached, but repeated composition/drawing and canvas allocation during slider/drag interactions are likely a major responsiveness cost.
  - `updateGarment` performs JSON deep clones/string comparisons of placement snapshots and updates broad garment/club state during high-frequency interactions. This can add CPU and React render work while dragging warp points or adjusting sliders.
  - The main application is a large single React component. Frequent state changes can re-render substantial parts of the studio, including library lists and inspector UI; splitting/memoizing stable sections is a likely improvement.
  - IndexedDB is reopened for each helper operation and connections are closed after each transaction. Reusing a single database connection and batching related writes could reduce interaction/save overhead.
  - Original images and thumbnails are stored inline with records (including data URLs for generated thumbnails). Large base64 strings increase storage and serialization costs; storing image Blobs separately and using object URLs where practical could reduce memory/CPU overhead.
  - First-time thumbnail generation is sequential for all missing variants of the active garment and persists the updated garment after generation. It avoids decoding everything simultaneously but may still make first entry to a large colour list feel slow; a visible progressive/idle thumbnail queue could improve perceived speed.
  - Image composition and export are sequential for shop ZIP jobs. This is memory-safe but can make large exports take time; bounded concurrency, progress reporting, and avoiding repeated shared-layer work could improve throughput.
  - No browser performance profile, real device timings, bundle analysis, or local Vite build was run. These are code-inspection findings and hypotheses, not measured bottleneck timings. Prioritise profiling the preview effect and pointer/slider update path before changing architecture.
- GitHub changes were committed directly. Local Vite/browser verification remains outstanding.


### 2026-12-15 Badge Warp section separation
- Gave Badge Warp its own clearly labelled section beneath the layer position, size, rotation, and skew sliders. Added a subtle divider, section spacing, and a dedicated “BADGE WARP” heading; the existing enable/disable, corner editing, reset, and hint controls are unchanged.
- Updated directly in GitHub. No local Vite build or browser visual test was run.

### 2026-12-15 conservative performance improvements
- Added a bounded per-source-image tint cache for the three static club background template layers. Repeated compositions for legacy/unbaked clubs now reuse tinted canvases for previously seen kit colours rather than recreating them every preview render. The cache is held in a WeakMap keyed by the loaded source image and caps each image's colour entries at 24.
- Coalesced canvas badge/sponsor dragging updates with requestAnimationFrame. Multiple pointermove events within a display frame now produce at most one placement/state update; the latest pointer position is flushed on pointerup/pointercancel so the final location is retained.
- Applied the same frame-coalescing approach to badge/sponsor warp-corner dragging. The last pending corner position is flushed before ending the history group.
- Added unmount cleanup for queued pointer animation frames.
- These are targeted changes; no storage schema, persisted records, export formats, or image source assets were changed.
- Verification: latest GitHub source was re-fetched and inspected for the tint cache, bounded cache size, pointer/warp frame scheduling, final-position flushes, and unmount cleanup. No local Vite build, automated test suite, or browser performance profile was run, so runtime speedups and interaction regressions still need local testing.


### 2026-12-15 Page 1 New Club heading styling
- Updated the “NEW CLUB” label above the Page 1 setup button to match the “CHOOSE YOUR CLUB SHOP” title typography: same responsive font sizing, weight, colour, letter spacing, and line height. The label remains in its existing position and the setup button behaviour is unchanged.
- Updated directly in GitHub; no local Vite build or browser visual test was run.

### 2026-12-16 Page 1 title correction and typography standards
- Corrected the right-hand Page 1 “NEW CLUB” heading by changing it from an eyebrow-style span into a semantic H1 and applying the same shared main-title rules as “CHOOSE YOUR CLUB SHOP”. Both now use the same lime colour (#b5cc46), responsive font size, weight, letter spacing, line height, uppercase treatment, and mobile sizing. The create panel layout and button behaviour are unchanged.
- Typography standards to use consistently for future UI work:
  - **Main title / H1:** Page or major panel heading; uppercase, lime #b5cc46, 850 weight, responsive clamp(31px, 3.35vw, 41px) desktop and clamp(27px, 6vw, 34px) mobile, -1.15px letter spacing, 1.08 line height. Reuse the shared .workflow-page-heading h1 / .workflow-create-heading treatment.
  - **Section heading / H2:** Secondary content heading; use semantic h2, generally 15px, 850 weight, near-white #eef0f2 (see .workflow-create-panel h2 and .workflow-card-heading h2).
  - **Eyebrow / kicker:** Small uppercase contextual label above a title; retain .eyebrow styling. It is not interchangeable with a main title.
  - **Supporting text:** Explanatory copy below a heading; muted grey #969faa, 12px, line-height 1.6 via .workflow-page-heading p.
  - **Control / card labels:** Compact UI labels, not headings; use existing component-specific label rules and avoid promoting them to H1 styling.
- Treat these as the default hierarchy; when adding a new heading, reuse the appropriate shared class and only introduce a new variant when there is a clear design reason.
- Updated directly in GitHub. No local Vite build or browser visual test was run.

### 2026-12-16 desktop-only CSS cleanup
- Removed all max-width media-query blocks from App.css because the product is desktop-only; no mobile layout support is being maintained. Kept desktop-oriented min-width and max-height rules where they govern larger screens or short desktop windows.
- Removed the older standalone Page 1 heading rules and the separate New Club heading margin override. Page 1 “CHOOSE YOUR CLUB SHOP” and “NEW CLUB” now rely on one shared desktop title rule for colour, font size, weight, letter spacing, line height, uppercase treatment, and margins.
- This was a targeted cleanup of responsive CSS and the Page 1 heading cascade, not a wholesale rewrite of all 6,000+ lines. Other repeated selectors were not automatically removed where their intent could be component- or state-specific.
- Updated directly in GitHub. No local Vite build or browser visual test was run; check desktop layouts, especially the garment stage and designer at different window widths/heights.

### 2026-12-16 Page 1 heading vertical alignment
- Raised the left “CHOOSE YOUR CLUB SHOP” heading and its supporting line by 12px within its panel to bring the title into alignment with the right “NEW CLUB” heading. This changes only the left intro content position; panel dimensions, title typography, and setup button remain unchanged.
- Updated directly in GitHub; visual alignment should be confirmed in the local desktop browser.


### 2026-12-16 Page 3 shop colour swatches
- Removed the old green garment-colour glyph from the Page 3 shop item colour list.
- Added a compact square swatch to the right of each colour name. Single-colour names produce a solid fill; two-colour names produce a diagonal split with the first colour in the top-left and the second in the bottom-right.
- A leading “Neon” token is treated as a brightness/intensity modifier for the following colour, not as a colour itself. For example, “Neon Yellow Gray” produces neon yellow paired with grey.
- Swatch colours are generated from the name when a garment colour is uploaded or renamed and stored on that variant. Existing variants without stored swatch metadata are resolved through a memoized lookup when the selected variant collection changes, avoiding repeated name parsing on every render.
- Unknown colour words fall back to a neutral slate swatch; common colour names and aliases (including gray/grey) are mapped to fixed hex values.
- Updated directly in GitHub. No local Vite build or browser visual test was run.


### 2026-12-16 portable image library design baseline
- Created `docs/PORTABLE_LIBRARY_SPEC.md` on branch `feature/portable-image-library`.
- The library is a separate, portable folder/ZIP containing original image files, thumbnails, and a versioned `manifest.json`; projects remain separate.
- Original source filenames (including extension and case) and original image bytes must be preserved. Existing garment colour-name parsing must continue to use the original source filename, not a generated storage name or editable display name.
- Assets use stable IDs for references. Each asset is stored in its own ID-named folder so duplicate original filenames can coexist without renaming or overwriting either source.
- Imports are additive and support whole-library, category, or individual-asset selection. Validate manifest versions, safe relative paths, file presence, sizes, and SHA-256 hashes before accepting assets.
- No existing IndexedDB data migration or schema change is authorised by this design step. Keep DB name/version/stores and existing backup/restore compatibility unchanged until a dry-run, verified copy, rollback, and regression coverage exist.
- Electron main process must own filesystem access; expose only a narrow validated preload API. Do not enable renderer Node integration or expose unrestricted filesystem access.
- Current work branch: `feature/portable-image-library`. The specification commit is `3ce888c064a8b6d830347057900f11df646c4b64`. This is not merged to `main` and has not been locally built or tested.


### 2026-12-16 portable library first desktop foundation
- Added `electron/preload.cjs` with a narrow `window.clubKitDesktop` API; renderer Node integration remains disabled and context isolation remains enabled.
- Updated `electron/main.cjs` to let the trusted main app window select a library directory, create the standard category/thumbnail folders, and create or validate a version-1 `manifest.json`.
- The selected library root path is saved in Electron's `userData/library-location.json`; the app can retrieve it on next launch. If the selected folder or manifest is missing/unreadable, startup does not silently recreate an empty manifest.
- Added a desktop-only **Choose image library** action to the Project menu. Browser-only runs do not show this control. The current action selects/initialises the folder and reports its existing asset count; it does not yet copy existing IndexedDB images, import/export assets, or redirect project image reads/writes.
- Existing IndexedDB schema and project records remain unchanged. Existing image upload and filename-derived garment colour naming remain unchanged.
- Work is on `feature/portable-image-library`, not merged to `main`. No local build, lint, Electron runtime, folder-permission, or Windows filesystem test has been run. User verification is required before further filesystem operations are added.


### 2026-12-16 image storage first-pass audit
- Added `docs/IMAGE_STORAGE_AUDIT.md` after a read-only inspection of the upload and persistence paths.
- Current desktop library ingestion is already partially wired for garment colour uploads only: the app copies original bytes to the selected library, while retaining the File/Blob in IndexedDB as a transitional duplicate. It records `libraryAssetId`, `libraryOriginalFilename`, and `libraryRelativePath`.
- Garment colour naming uses the original `file.name` (extension removed, then final hyphen-separated segment). Preserve this exact behaviour.
- Club badges and sponsor uploads still use data URLs in club records and do not yet register in the portable library. Generated club backgrounds need separate inventory/handling.
- Library write currently happens before IndexedDB garment save, so a later IndexedDB failure can leave an unreferenced library asset. Do not auto-delete such files; add safe reconciliation/reporting.
- Library manifest currently stores hashes and `thumbnailPath: null`; duplicate-content detection and thumbnails are not implemented.
- Recommended next small task: harden the existing garment-only ingestion path and define repeatable checks before extending ingestion to badge/sponsor/background uploads.


### 2026-12-16 garment library ingestion hardening
- Updated `addGarmentVariants()` to wait for all selected-file processing to settle before deciding whether to save the project record. This avoids an early rejected `Promise.all` leaving other uploads silently running in the background.
- Library asset counts now reflect files successfully written even when a later upload or IndexedDB project save fails.
- Failed batches and failed project saves now explicitly report when files were copied to the library but were not linked to the project. Such files are deliberately kept; no automatic deletion is attempted.
- Electron library writes now remove the new asset's unique directory and temporary files if writing/replacing the manifest fails, preventing an unregistered partial file from being left behind by that failure path.
- Existing IndexedDB schema, garment image field, original filename handling, and filename-derived colour-name parsing are unchanged.
- Added `docs/GARMENT_LIBRARY_TEST_CHECKLIST.md` for local verification. No local build, lint, or Electron runtime test has been run by ChatGPT; the branch still requires user testing before merge.


### 2026-12-16 portable image library — club badge ingestion
- Club Setup badge uploads now copy the original image bytes into the selected desktop library under `Images/Badges/<asset-id>/<original-filename>`.
- The existing badge data URL remains in the club draft/record for current preview, rendering, and backup compatibility. The club record also carries `badgeLibraryAssetId`, `badgeLibraryOriginalFilename`, and `badgeLibraryRelativePath` when a desktop library asset is created.
- Replacing a badge creates a new library asset and updates the club's reference; the previous library file is retained. Removing a badge clears its club reference but does not delete the library asset.
- If the selected library write fails, the new badge is not applied to the draft and the error is reported. Browser-only mode and desktop mode without a selected library retain the existing data-URL-only behaviour.
- Updated `src/App.jsx` and added badge cases to `docs/GARMENT_LIBRARY_TEST_CHECKLIST.md`. Commit: `186e1a6` for app code; `361bfd0` for checklist.
- No local build, lint, or Electron runtime test was run. Main remains untouched; work remains on `feature/portable-image-library`.


## Portable library progress — 2026-12-16

- User-confirmed local library folder: `D:\\KitStudioLib`. A garment image upload survived closing/reopening the app and appeared in this folder.
- On `main`, garment colour originals are copied to `Images/Garments` and their existing garment variant records retain `libraryAssetId`, `libraryOriginalFilename`, and `libraryRelativePath`.
- Club badge originals are copied to `Images/Badges`; club records retain the matching library asset reference fields while the existing data-URL image remains for compatibility.
- Latest change on `main` (commit `3cedbe5`): sponsor logos uploaded during Club Setup and to an existing club are copied to `Images/Sponsors`. Sponsor records retain stable asset ID, original filename, and relative path metadata. Existing preview/data-URL fields remain unchanged.
- The same commit stores generated club setup backgrounds as WebP files under `Images/Backgrounds` and records their asset references on the club. If the generated background is unchanged on a subsequent save, its existing asset reference is reused. If it changes, a new immutable library asset is created; older assets are retained.
- Manual coverage for sponsor and background uploads was added to `docs/GARMENT_LIBRARY_TEST_CHECKLIST.md`.
- `docs/PORTABLE_CATALOGUE_SPEC.md` defines the next data layer: a separate `catalogue.json` listing garments and variants, with each variant referencing its image by stable manifest asset ID. Club projects remain separate from the global garment catalogue.
- Existing IndexedDB schema/version, current project image fields, and backup/restore format were deliberately left unchanged. Do not migrate away from these transitional image fields until a separate, tested library-backed read/import workflow is implemented.
- The latest code change has not been locally built or tested by the assistant. User must pull `main` and test garment, badge, sponsor, and generated-background storage before further catalogue work.

## 2026-12-16 catalogue indexing handover

- User confirmed that garment, badge, sponsor, and generated-background image saving is working in the local app.
- The next implementation stage is a one-way **catalogue index/export** built from the existing IndexedDB `garments` records and the selected library's `manifest.json`. Preserve current garment and variant IDs; map each variant's `libraryAssetId` to catalogue `imageAssetId`; retain original filenames separately from editable variant names.
- Do not serialize the existing `image` Blob/File/data URL, garment placement/editor state, club records, or other project-specific data into the global catalogue.
- Variants missing a library asset ID or whose ID is absent from the manifest must be reported as unresolved; do not silently omit them or claim the catalogue is fully portable.
- Current saved garment shape was inspected in `src/App.jsx`: garment `id`, `name`, `variants`, `placement`, `createdAt`; variant `id`, `name`, `image`, optional `libraryAssetId`, `libraryOriginalFilename`, `libraryRelativePath`, `previewColor`, `swatchColors`, `createdAt`.
- `docs/PORTABLE_CATALOGUE_SPEC.md` now reflects this real record shape and defines the first exporter as an index, not a full catalogue editor/import flow. Commits: `cc3c37e` (deferred unassigned-asset cleanup note) and `da5bd84` (catalogue schema aligned to existing records).
- Deferred user-requested housekeeping: extend Verify Library later to report unassigned assets and offer explicit, revalidated cleanup. Never auto-delete assets. This is deliberately not part of the current catalogue-indexing work.
- User locally tested the recent sponsor/background saving changes successfully. The catalogue-index/export code has not yet been implemented or locally tested.

## 2026-12-16 automatic catalogue index implementation

- User clarified that current garment upload/edit/rename/delete workflow is already the catalogue management workflow. Do not add catalogue controls or Stage 2 management UI now; future categories/descriptions/tags/advanced organisation belong in the future admin panel.
- Implemented automatic `catalogue.json` refresh from existing garment records, debounced after saved app state changes and enabled only when a desktop image library is selected.
- `src/App.jsx` maps existing garment/variant IDs, names, created dates, library asset IDs/original filenames, and optional preview/swatch metadata into a minimal index payload. It intentionally excludes image data, placement/editor state, club/project data, and absolute paths.
- `electron/preload.cjs` exposes `writeCatalogue`; `electron/main.cjs` validates the manifest references and atomically writes the version-1 catalogue, preserving catalogue ID/createdAt for the same library. Unresolved variant references are represented explicitly; `complete` is false until all resolve.
- Commits: `04a0569` (catalogue writer), `76d5ed0` (preload bridge), `29b65d1` (automatic refresh), `33757fa` (spec updated to document behaviour).
- Code has been reviewed for presence of the expected hooks/IPC/docs but has NOT been locally built or run by the assistant. User should pull latest main and test create/edit/rename/delete plus unresolved image references. Existing IndexedDB saves should remain independent of index-refresh failures.
- Deferred: Verify Library report of unassigned assets and deliberate explicit cleanup only. No auto-deletion.

