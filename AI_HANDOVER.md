# AI Handover

This file records the task currently being worked on across ChatGPT conversations. It is a temporary coordination note, not a project history or task board.

The shared task list is GitHub Issues. See the multi-chat collaboration rules in `AI_CONTEXT.md`.

## Current status

**Status:** Stage 2 pure-helper extraction is in progress. The garment-colour/warp and placement-helper chunks have passed user-run lint/build checks. The filename-helper extraction is now committed and awaiting user-run lint/build verification.

## Stage 1 local baseline checks (2026-12-18)

The user ran these commands in their local Windows checkout with KitTool closed:

- `npm run lint`: **1 error, 5 warnings**. Blocking error: `no-redeclare` — `handleWarpPointerUp` is already defined in `src/App.jsx` (reported at line 3828). Warnings: unused `manifest` in `electron/main.cjs:564`; unused `batchExportCount` in `src/App.jsx:1538`; unused caught `error` in `src/App.jsx:2976`; unused `exportImage` at `src/App.jsx:4370`; unused `exportSelectedZip` at `src/App.jsx:4490`.
- `npm run build`: **passed** with Vite 8.4.1; production build completed in 524 ms.
- These are user-supplied local results. Treat the duplicate declaration as a pre-existing lint blocker; do not silently include unrelated cleanup in an extraction.
- The checks made no application source changes. No refactor implementation is authorised yet.

## Active task

- **Issue #9 — App.jsx refactor:** Stage 1 investigation is complete. Stage 2 is in progress: pure garment-colour/warp helpers and placement helpers have been extracted. The first two chunks have passed user-run local lint and Vite production build checks. A third small filename-helper extraction is committed and awaiting user-run checks. Issue #9 remains open and unassigned; do not begin another extraction until the current chunk is verified and the user approves.
- Issue #4 is complete and closed.

## Recently completed / handed back

### Approved animated workflow background

- **Status:** Complete; user visually approved the final result as perfect on 2026-12-18.
- **Design:** The selected Page 2 "Layered current" treatment is applied consistently to both `.club-stage` (Page 1) and `.garment-stage` (Page 2).
- **Motion:** Main wave uses a 16-second ease-in-out loop; trailing arc uses a 23-second loop. Both return to matching start/end background positions for a seamless loop. Reduced-motion preferences disable the animations.
- **Containment:** Both pseudo-elements use `inset: 0` and `clip-path: inset(0)`. Movement is achieved by animating background position inside the contained layers, not by translating/scaling the pseudo-elements. This prevents the background from expanding the page or introducing horizontal overflow.
- **CSS commit:** [`9e79a732e138e42ede63edf26454b3735794fb4d`](https://github.com/ConnorStuds/KitTool/commit/9e79a732e138e42ede63edf26454b3735794fb4d)
- **Documentation commit:** [`62c2f7c2bc3c986d9a91d4498c87762bad77507d`](https://github.com/ConnorStuds/KitTool/commit/62c2f7c2bc3c986d9a91d4498c87762bad77507d) — added `docs/STYLE_GUIDE_NOTES.md` with the locked rules and a CSS pattern example.
- **Verification:** The user visually confirmed the final result in the running app. No automated browser overflow test or separate runtime test was performed by ChatGPT.

### Issue #8 — Add bulk delete for unrecognised garment colours

- **Status:** Completed and closed on 2026-12-18, after the user confirmed the implementation works.
- **Implementation:** Bulk deletion uses one Electron bulk IPC request, one manifest read/write per batch, one project reference calculation, one IndexedDB transaction for successful garment/club changes, and one React state update pass. Per-item failures remain retryable; shared/referenced files are protected. Garment records are deleted when all variants have been successfully removed, club shop selections are cleaned up, and active garment/variant selection falls back to a valid remaining item. A garment is retained if any queued colour belonging to it fails.
- **Safety:** Exact asset IDs/paths, path containment and symlink checks are retained. No schema changes or unrelated refactors.
- **Files changed:** `src/App.jsx`, `src/App.css`, `electron/main.cjs`, `electron/preload.cjs`, and handover documentation.
- **Commits:** `b521db9109566f51f35c4013f4ed358a70e02ecb` (initial implementation); `82399707042b6711c4856891cc3375889ee3e131` (batch optimisation and empty-garment cleanup); `ab7edb0eeb637edbeb47d4ee9469d7a0d5b16bd0` (duplicate failure-report correction); `6d3057a9700528622646e97887ff914d24a328e8` (handover verification notes).
- **Verification:** JavaScript syntax parsing passed for `electron/main.cjs` and `electron/preload.cjs`. No full build/lint/runtime test was run; the user manually confirmed the feature works.

### Issue #4 — Final layout review and sign-off — Pages 1 and 2

- **Status:** Complete; user explicitly signed off Pages 1 and 2 on 2026-12-18.
- **Page 1:** User-confirmed final layout, including Continue remaining alongside the heading in the same header row. Approved Luminous panel treatment and animated layered-current background retained.
- **Page 2:** User-confirmed final layout. The approved animated layered-current background is retained. The garment-colour detail panel gradient was corrected within the exact confirmed panel selector only; adjacent garment/library panel was not changed by that final targeted correction.
- **Debug cleanup:** Removed the visible LAYOUT DEBUG toolbar, its React state and shell classes, all `data-layout-debug` markers, and the associated overlay CSS. No layout rules or mobile CSS were intentionally changed as part of this cleanup.
- **Commits:** [`99cfa16a018da14fa306bc8d6329dcfc97a477d6`](https://github.com/ConnorStuds/KitTool/commit/99cfa16a018da14fa306bc8d6329dcfc97a477d6) (remove toolbar/instrumentation); [`c861fefaf8cfcbb83a02823e0bdf28d016677182`](https://github.com/ConnorStuds/KitTool/commit/c861fefaf8cfcbb83a02823e0bdf28d016677182) (remove overlay CSS).
- **Verification:** Re-fetched the committed JSX and confirmed the toolbar, debug state and markers are absent; confirmed debug overlay CSS selectors are absent. No local build, automated test, or runtime/browser test was run. The user provided the final visual sign-off.
- **Outcome:** Issue #4 closed. The approved Page 1/2 layout and background should be treated as locked; do not make further visual changes without a new, specific user request.

### Deferred Continue-to-garments eligibility rule — 2026-12-18

- **Requirement to revisit elsewhere:** The Continue-to-garments action should eventually require both a selected club and at least one garment/colour assigned to that club.
- The attempted implementation on the Page 1 button was explicitly rejected and reverted at the user's request. Do not re-add the rule to that button.
- The correct destination/interaction point has not yet been specified. Ask the user where the eligibility check should live before implementing it.
- The attempted code change was reverted; current button visibility is back to the original selected-club-only condition.
- Revert commit: pending.

## Coordination

Only one chat should implement at a time. The active task above is the sole current ownership marker. When Issue #4 is complete or formally handed back, update this file and clear the active-task status.

### Page 2 right-hand panel highlight direction (2026-12-18)

- User noticed the Page 2 right-hand garment-detail panel's Luminous bevel highlight was incorrectly starting at the upper-left.
- Corrected `.garment-stage .workflow-garment-detail` to mirror the left-side treatment: highlight wash 215deg, radial glow at 100% 0%, and base gradient 205deg. Colours, opacity, border and shadow remain matched to the approved left-side treatment.
- Added the left/right directional rule and CSS examples to `docs/STYLE_GUIDE_NOTES.md` for future agents.
- CSS commit: `fc01699ee1e415d9cd37f578d482330ae0571720`.
- Style-note commit: `f4d898f9fc82c8b182232331e00fe3c3dd3963bd`.
- Verification: source block replacement was guarded against unexpected content; the resulting file was committed. No running-app visual check or browser test was performed by ChatGPT.

### Warp pointer-up duplicate lint correction (2026-12-18)

- Inspected both `handleWarpPointerUp` declarations in `src/App.jsx` before editing.
- The later duplicate (formerly around line 3828) had no independent callers or separate binding; the only runtime references are the warp overlay's `onPointerUp` and `onPointerCancel` props. Both references resolve to the single function declaration remaining in the same App component scope.
- Kept the first, complete implementation (formerly around line 3811), which cancels a pending animation frame, flushes the last pending warp-point update, closes the history group, and clears the drag ref. Removed only the later, shorter duplicate, which merely closed the history group and cleared the ref.
- No other function, JSX handler, CSS, data shape, or interaction was changed.
- Commit: `d6e992ea4fb82acf1e039f99d0a2cd46cf353934`.
- Verification: source-level check confirmed exactly one declaration remains and both JSX event props still reference it. Lint/build have not yet been rerun; ask the user to rerun the local checks before treating the baseline lint blocker as resolved.
- This is a narrowly scoped correction to the pre-existing lint blocker, not approval to begin Stage 2 of the App.jsx refactor. Stage 2 remains pending explicit user approval.

### Post-correction local lint/build verification (2026-12-18)

User reran the local checks after commit `d6e992ea4fb82acf1e039f99d0a2cd46cf353934`:

- `npm run lint`: completed with **0 errors and 5 warnings**. The remaining warnings are the same pre-existing unused-variable warnings from the baseline: `electron/main.cjs:564 manifest`, `src/App.jsx:1538 batchExportCount`, `src/App.jsx:2976 caught error`, `src/App.jsx:4364 exportImage`, and `src/App.jsx:4484 exportSelectedZip` (line numbers shifted after duplicate removal).
- `npm run build`: passed with Vite 8.4.1; production build completed in 456 ms.
- This confirms the duplicate declaration was the sole lint error in the supplied baseline. The five warnings are not addressed as part of this narrow correction.
- These are user-run local results, not checks executed in this session.
- App.jsx refactor Stage 2 remains unauthorised pending explicit user approval.

### Unused-variable and dead-code cleanup (2026-12-18)

User explicitly approved cleanup of the five remaining lint warnings after inspection. Changes made on `main`:

- In `electron/main.cjs`, removed the unused `manifest` binding while retaining `await readExistingLibraryManifest(rootPath)`; manifest validation remains in the add-image flow.
- In `src/App.jsx`, removed unused `batchExportCount` and the now-dead per-garment batch-colour selection state (`batchVariantIds`), its derived values, reset/effect logic, and cleanup calls. Repository-wide source search found no active UI for that selection and the only remaining consumer was the obsolete export handler.
- Removed unreferenced `exportImage` and `exportSelectedZip` handlers. Their only use was their own definitions / old batch-selection flow; no JSX or other function called them.
- Preserved `exportClubShopZip`, the current club-wide Export button, format/size controls, and manifest validation.
- Removed the unused caught-error binding from the image colour-sampling fallback while retaining the fallback logic.
- App.jsx reduced from 6,895 to 6,765 lines (130 lines removed).

Commits:
- `7f45f6f20955432a4ec98d54af64428fdee8b454` — App.jsx dead batch/export code removal.
- `b612f016c75bef9f8f36a03df04bd739cd82e3c8` — Electron manifest binding cleanup.
- `c0db22d506bbee3e4de776c9ee18bf623082d435` — unused catch binding cleanup.

Verification is pending user-run `npm run lint` and `npm run build`. No runtime/visual test has been run. This is the separately approved cleanup before the App.jsx refactor; Stage 2 remains pending explicit user approval.

### Follow-up correction to unused-variable cleanup (2026-12-18)

The user's first post-cleanup local lint run reported one warning: `addImageAssetToLibrary` was now unused. Inspection found that the preceding edit had accidentally emptied the `library:add-image` IPC handler. This was an implementation error; the Vite build did not catch it because Electron's main process is outside that build. The handler has been restored on `main`, including asset validation, selected-library path lookup, the manifest validation call, and `return addImageAssetToLibrary(rootPath, asset)`.

Correction commit: `954ad5e490a6b99bd25052eb633d0e488a2bb1bd`.

The user's earlier lint/build results are not verification of this correction. Ask the user to rerun `npm run lint` and `npm run build`; no Electron runtime test has been run. Do not mark the cleanup verified until the new lint output is confirmed.

### Cleanup verification confirmed by user (2026-12-18)

After restoration of the `library:add-image` Electron handler (commit `954ad5e490a6b99bd25052eb633d0e488a2bb1bd`), the user reran both checks locally:

- `npm run lint`: passed with no warnings or errors.
- `npm run build`: passed; Vite 8.4.1, 25 modules transformed, completed in 340 ms.

These are user-run local results. No Electron runtime or visual test has been reported. The cleanup is now verified for lint and Vite build. Stage 2 App.jsx extraction remains pending explicit user approval.

### App.jsx refactor — Stage 2, first pure-helper extraction (2026-12-18)

User explicitly authorised moving to Stage 2. Re-checked Issue #9 (open, unassigned), current `main`, `AI_HANDOVER.md`, package scripts and the current `App.jsx` before editing.

Extracted two cohesive groups of pure functions without changing their implementations or call sites:

- `src/utils/garmentColours.js`: standard/neon colour maps, colour-map and swatch helpers, unrecognised-colour detection, input hex normalisation, and colour-word replacement.
- `src/utils/warp.js`: default warp creation, warp validation and legacy warp normalisation.

Updated `src/App.jsx` to import these functions. The old inline definitions are removed; all existing call sites remain. The modules are pure and do not import React, browser APIs, persistence, or app state.

Commits:
- `c6bf641a0ad2edcef7a175d5b50bf03e7260d128` — create garment-colour utility module.
- `eda8cc605aa8adefa662ce66192e44c7290a495c` — create warp utility module.
- `f4f61b777d1df5623a2245c4f839580e8c986d12` — import extracted helpers in App.jsx.

App.jsx reduced from 6,765 to 6,623 lines (142 lines net reduction including the new imports). Re-fetched all three files from `main` and verified the expected exports/imports are present and the old inline definitions are absent. This was a source-level verification only; no lint, build, runtime or visual test has been run in this environment. Ask the user to run `npm run lint` and `npm run build` before proceeding with the next extraction group. No CSS, JSX markup, UI, persistence, data shape, Electron or mobile changes were made.

Stage 2 is in progress; do not treat the whole refactor issue as complete. The next pure-helper group should be selected only after this chunk passes local lint/build.


### Stage 2 first extraction — user lint/build results and import tidy-up (2026-12-18)

The user ran the requested local checks after the garment-colour and warp helper extraction:

- `npm run lint`: **0 errors, 1 warning** — `src/App.jsx:7 getGarmentColourMap` was imported but unused.
- `npm run build`: passed with Vite 8.4.1; 27 modules transformed; completed in 459 ms.

Inspected `src/App.jsx` and `src/utils/garmentColours.js` on `main`. `getGarmentColourMap` is used internally by the extracted colour helper module, but has no direct call site in `App.jsx`; only its unused import remained. Removed that import only. The exported helper remains because the other pure helpers in the same module use it. No runtime logic, JSX, styling, persistence, or data contracts changed.

- Import cleanup commit: cb229717fba079de97cb9f9fd1a58059a571c534.
- The user should pull the new `main` commit and rerun `npm run lint` and `npm run build`. Do not claim the warning is cleared until the new lint result is confirmed.
- No runtime/visual test has been run.

Stage 2 remains in progress. Wait for the user's updated local checks before choosing the next extraction group.


## Standing backup workflow update — 2026-12-18

The user requested a project backup whenever an issue is signed off and marked complete. Added a standing rule to `AI_CONTEXT.md` Section 2:

- After explicit user sign-off, create a new, uniquely named GitHub backup branch from the exact final `origin/main` commit, after all issue changes are pushed and before closing the issue.
- This is standing authorisation for that post-completion backup; no need to ask again for each issue.
- Never overwrite or move an existing backup branch. Verify the branch points to the intended final commit, then report it and close the issue.
- The backup branch protects committed repository files only. It does not include uncommitted/untracked/ignored local files, IndexedDB/local app data, or the separate `D:\\KitStudioLib` image library.
- Any pre-task or other backup outside this post-sign-off process still requires specific user approval.

Policy commit: `67a1ffe63e6c3efa2ebcab7fb8649da072054f33`.

No backup branch was created now: Issue #9 is still in progress and has not been signed off. The new rule applies to future issue completions and to Issue #9 when it is eventually approved for closure.


### Stage 2 first pure-helper extraction — clean local verification (2026-12-18)

The user pulled the unused-import cleanup and reran the local checks:

- `npm run lint`: passed with no warnings or errors (ESLint produced no diagnostics).
- `npm run build`: passed with Vite 8.4.1; 27 modules transformed; completed in 712 ms.

This verifies the first Stage 2 extraction and the follow-up unused-import cleanup against the user's local lint and production build. These checks were run by the user; no runtime/visual test is reported. The next extraction group can now be selected, but keep it small and dependency-led, and request another local lint/build check before proceeding further.


### App.jsx refactor — Stage 2, placement-helper extraction (2026-12-18)

Following the user's clean local lint/build results for the first Stage 2 chunk, extracted the next cohesive group of pure placement helpers from `src/App.jsx` into `src/utils/placement.js`:

- `defaultPlacement`
- `clonePlacementSnapshot`
- `ensureSponsorPlacements`
- `readSkewValue`
- `getTemplateBadgePlacement`

The function bodies and existing call sites were preserved; App.jsx now imports the helpers from the new utility module. The extracted module has no React, browser API, persistence, or application-state dependencies. This is a source-structure-only change: no JSX, CSS, UI, persisted data shape, IndexedDB, Electron, or mobile changes.

Commits:
- `18d9408feb01c384a532662832c658585d64a8c0` — add placement utility module.
- `a96efd028068ccdbbe61113bc2d953a4d1eda5b5` — import placement helpers in App.jsx and remove the old inline definitions.

App.jsx reduced from 6,622 to 6,570 lines (52 lines net). Re-fetched both files from `main` and verified all five helpers are exported, imported, and no longer defined inline; existing call sites remain. This is source-level verification only. No lint, build, runtime, or visual test has yet been run for this chunk. Ask the user to pull and run `npm run lint` and `npm run build` before any further extraction. Stage 2 remains in progress.


### Stage 2 placement-helper extraction — clean local verification (2026-12-18)

After the placement helpers were moved into `src/utils/placement.js` and imported by `src/App.jsx`, the user ran the local checks in their Windows checkout:

- `npm run lint`: passed with no diagnostics (zero warnings and zero errors).
- `npm run build`: passed with Vite 8.4.1; 28 modules transformed; completed in 386 ms.

These are user-run local results. They verify lint and the Vite production build for the placement-helper extraction. No Electron runtime, application runtime, or visual test has been reported. Stage 2 remains in progress; do not begin another extraction until the user approves the next chunk.


### Stage 2 filename-helper extraction (2026-12-18)

Following the user's approval to continue Stage 2, extracted the two pure filename helpers from `src/App.jsx` into `src/utils/filenames.js`:

- `cleanName`
- `buildProductFilename`

The function bodies are unchanged. `App.jsx` imports both helpers from the new module; existing call sites remain in place, including club-background naming and club-shop product export naming. This is a dependency-free utility module with no React, browser, persistence, or app-state dependencies.

Commits:
- `d65b157743487c311dc3642a6bf609904eed867e` — add `src/utils/filenames.js`.
- `eaab4dcd5ffecd172a978ee1c9c62c3f962ee370` — import helpers in `src/App.jsx` and remove the inline definitions.

App.jsx reduced from 6,570 to 6,549 lines (21 lines net). Re-fetched both files from `main` and verified the import and exports, confirmed the old inline definitions are absent, and confirmed existing call sites remain (three `cleanName` occurrences including its import, and two `buildProductFilename` occurrences including its import). `main` points to `eaab4dcd5ffecd172a978ee1c9c62c3f962ee370`; Issue #9 remains open and unassigned.

This is source-level verification only. No lint, build, Electron runtime, application runtime, or visual test has been run for this chunk. Ask the user to pull and run `npm run lint` and `npm run build` before any further extraction. Stage 2 remains in progress.
