# AI Handover

This file records the task currently being worked on across ChatGPT conversations. It is a temporary coordination note, not a project history or task board.

The shared task list is GitHub Issues. See the multi-chat collaboration rules in `AI_CONTEXT.md`.

## Current status

**Status:** Issue #12 is completed and signed off. Issue #13 is in implementation after the user approved **Version A — Riverside Athletic** (forest primary / lime secondary). The internal page-ID migration is on `main`; customer workflow IDs 1–3 remain unchanged, Club Setup is 10, the Styling Workshop is 11, and Customer Shop Preview is ID 4, outside the visible 1–2–3 workflow bar. Page 4 has a first production implementation on `main`. The user has tested Page 4 and the migrated internal page IDs in the desktop app; the page-ID/routing test is signed off. The user approved the styling batch and it is now implemented on `main`; local visual review is pending. Page 1/2 background CSS was not changed. Issue #13 remains open and complete Page 4 sign-off is outstanding.

**Issue #13 — Page 4 implementation:** Page 3 now has the **Preview & Submit** entry action. Page 4 uses the existing composed garment artwork, active club primary/secondary colours, the three existing background PNG elements, a MACRON placeholder header, Senior/Junior selection, a product overview modal with colourway selection and itemised prices, and the existing ZIP export operation in a quiet footer disclosure. The modal locks background interaction/scrolling, traps keyboard focus and supports close button, backdrop and Escape. The Page 3 route state and active selection are retained when returning. No checkout, payment, cart or separate approval section was added. Initial implementation files include `src/features/shop/CustomerShopPreviewScreen.jsx`, its CSS, and `src/services/pricing/clubShopPricing.js`; the App composition and Page 3 screen were wired to them.

**Pricing limitation:** The current designer model contains club badge and positioned sponsor artwork, but it does not currently represent initials or shirt numbers as design components. The temporary pricing adapter therefore includes only the existing components used in the composition. Senior/Junior base prices are £14.00 / £9.00; badge and sponsor values use the agreed temporary amounts. The adapter is the central replacement point for future catalogue/Admin pricing. Do not claim the full £22.50 / £17.50 fully-decorated example is represented until initials/number design data exists.

**Current code review:** Page 4 component and CSS are committed on `main`. `src/App.css` was fetched after the update and its blob SHA remains `eb2a71abd84938d34a57884e10dd49852393957f`, confirming no Page 1/2 background CSS edit in this batch. The user has not yet run a fresh lint/build or reviewed the updated banner visually.

**Verification:** The user ran `npm run build` successfully (Vite 8.4.1, 69 modules, 278 ms). Their first `npm run lint` reported two `Definition for rule 'react-hooks/exhaustive-deps' was not found` errors, both caused by invalid inline disable comments in `CustomerShopPreviewScreen.jsx`. Commit `892358a4fd1febf7617a28e67c6a18813c1c6f14` removes those directives and wraps `ensureArtwork` in `useCallback`, with the effect dependency arrays updated to include it. The file was fetched after commit and confirmed to contain no references to the unavailable rule. The user has since confirmed the new Page 4 and the pages assigned new internal IDs both work in the local desktop app; the page-ID/routing test is signed off. This report does not confirm a fresh lint run, so the lint fix still awaits user-run `npm run lint`. The approved Page 4 style refinements are committed and are awaiting local visual review. No GitHub Actions runs/status checks were found. Keep Issue #13 open and do not create its post-completion backup until the user signs off the complete implementation.

**Page 4 style refinements — implemented on `main`:** The banner now renders one composite produced by the existing `drawClubBackgroundTemplate` function, preserving the Club Setup designer's bottom/primary → middle/secondary → top/primary order, shared 1200 × 1200 bounds and `tintTemplateLayer` colours. The enlarged square artwork overhangs and is clipped by the banner edges. The banner's static base is derived from the original primary using OKLCH lightness minus 0.15 with hue preserved and chroma gamut-mapped; the stored club colour is unchanged. Two Page-4-specific animated ambient layers sample the undarkened primary and use 16s/23s loops with reduced-motion support. **Page 1/2 styles are untouched:** no changes were made to `src/App.css`, which contains their background rules. All banner text is doubled; all other Page 4 typography is 150%, with responsive/control/modal sizing adjustments. Local desktop visual review is pending. Commits: `e72865afd03c4176380af69219c062a6e4f7ecd4` (composite designer artwork and OKLCH colour derivation), `33aa1caaed74ca5135b509ce6b23ead887d1c6b8` (Page 4 banner animation and type scaling), `4aff387a466adb917baf8204f81a23754fbfc742` (match designer's fallback colour), `96e0e54b267aac211d6ec0651c53ea2e51a6deec` (mobile banner type sizes), and `af080a372e1c86c49df2d07190d5b381fd57d62a` (overhang sizing and modal close target).

**Implementation commits on `main` (most recent last):**
- `365939fd780508ae83fc946d273d0bb83ca1ed3e` — central temporary pricing summary.
- `97920fef40d13a0141cb96e596c83322647b3f82` and `baea6221b8484bf21fbc69a6813369a91ac1517b` — Page 4 screen styling and component.
- `e251e866aa4c70106759adb10fec89d7bd6cb2ca` — app route and screen integration.
- `42e18aa834851fcd6607fe74b7dff639da0ff6be` — Page 3 Preview & Submit action.
- `2ba881d76cc20b8573f137a8e719495f78339851` — entry/shell styling.
- `7f60cbab9c548a4c43208d201befdd72d5bf9f93`, `31fe69e1fe3fe0d22e5126118bbc586836c145da`, `9d6b34d8fb401b4417fe0c47198ed5de734b5e2f`, `d35828563f3cce155e25b0343bd8851a18e51740`, `8acf45a9770d6902b72fef9e28c5ea9080bd02fe` — modal tier/focus/scroll refinements and export-prop cleanup.
- `d872cbf6ffabbf4534ba62523979b1508ec82dbe`, `b6129ebc4bd70c1ce91e9d890179d26b408b153c`, `cc3afe9d918e943a86725068b890dfa404c69693` — initial handover, project-context and spec updates.
- `aa5c3afdb07bdfc8641b82947982bc4b6fb3dfbd` — align final storefront styling with the approved Version A mock.
- `d77b50264a27be87bd30061d5366f060de8c810a` — document the unsupported initials/number pricing boundary in the spec.
- `892358a4fd1febf7617a28e67c6a18813c1c6f14` — fix the two lint errors caused by unavailable React Hooks ESLint disable directives and explicitly wire effect dependencies.

**Scope/acceptance review:** Compared with the previously inspected baseline `63d03bcc9e39cc06db231b210699619b16f7f5db`, the reviewed change set contains nine files. It is limited to Page 4, Page 3's entry point, the temporary pricing adapter, and the three project-status documents.

## Stage 1 local baseline checks (2026-12-18)

The user ran these commands in their local Windows checkout with KitTool closed:

- `npm run lint`: **1 error, 5 warnings**. Blocking error: `no-redeclare` — `handleWarpPointerUp` is already defined in `src/App.jsx` (reported at line 3828). Warnings: unused `manifest` in `electron/main.cjs:564`; unused `batchExportCount` in `src/App.jsx:1538`; unused caught `error` in `src/App.jsx:2976`; unused `exportImage` at `src/App.jsx:4370`; unused `exportSelectedZip` at `src/App.jsx:4490`.
- `npm run build`: **passed** with Vite 8.4.1; production build completed in 524 ms.
- These are user-supplied local results. The duplicate declaration was corrected, and the five unused-variable warnings were separately cleaned up and verified.
- The checks made no application source changes.

## Last implementation batch

### Internal page-ID migration — preparation for Issue #13 (2026-12-18)

- **Status:** Implemented on `main`; awaiting user-run lint/build and desktop navigation verification.
- **Purpose:** Reserve page identifiers 1–3 exclusively for the visible customer workflow and move internal destinations into the 10+ range.
- **Page map:** Page 1 Club Selection = 1; Page 2 Garment Selection = 2; Page 3 Review & Export = 3; Club Setup = 10; Styling Workshop = 11; planned Customer Shop Preview = ID 4 (casual display reference: Page 4).
- **Implementation:** Added `src/utils/appPages.js` as the central page-ID registry. Updated page transitions, conditional screen rendering, page-scoped effects, editor preview conditions, and the Style Guide CSS scope. Removed the stale page-10 canvas-preview condition so the new Club Setup ID does not accidentally trigger editor composition. Workflow navigation is explicitly limited to IDs 1–3; Back routes to the previous workflow destination rather than subtracting from an arbitrary internal ID.
- **Files changed:** `src/utils/appPages.js`, `src/App.jsx`, `src/components/layout/WorkflowNavigation.jsx`, `src/components/layout/StudioHeader.jsx`, `src/features/admin/StyleGuideScreen.jsx`, `src/features/editor/EditorWorkspaceScreen.jsx`, `src/features/clubs/useClubSetupWorkflow.js`, `src/features/clubs/useShopWorkflow.js`, `src/hooks/useStudioLifecycle.js`, `src/hooks/useWorkspaceWorkflows.js`, `src/App.css`, `AI_CONTEXT.md`, and this handover.
- **Commits:** `f5e9bdaf52dabbdb01cb3037d16cbf9c8e52ebbe` (page registry, App routing, workflow navigation, CSS); `bfee73396acebe81e9b60d94899bb2c020cb506d` (internal destinations and workflow transitions); `38441deb38d0eb67336c877ad92fb8a70cd07835` (editor preview scope cleanup); `c771033079be738ebe67abeb760364ec6602742e` (project notes and Issue #13 update); `7ecce10a03e8e1640951a938b23dea7bfead3b91` (workflow navigation accessibility comparisons).
- **Issue link:** https://github.com/ConnorStuds/KitTool/issues/13. The customer shop preview itself has not been implemented.
- **Verification limitation:** Source references were audited and updated. The assistant cannot execute the user's local Windows desktop app or npm scripts in this environment; user-run checks remain outstanding.

## Last implementation batch

### Issue #12 — replace native confirmation and alert dialogs — signed off (2026-12-18)

- **Status:** Completed and closed after the user's explicit sign-off.
- **Root-cause finding:** The user reproduced the same blocked-input behaviour after cancelling the native delete confirmation for both bulk garment deletion and individual colour-image deletion. Both code paths use `window.confirm()`; cancellation returns before deletion work begins and before the blocking progress modal opens. This isolated the trigger to the native confirmation-dialog interaction/return path, rather than deletion persistence or the progress modal.
- **Implementation:** Replaced all six native `window.confirm()` calls with a reusable KitTool-owned confirmation dialog and replaced the native `window.alert()` bulk-deletion report with an in-app message dialog. Added `src/components/shared/AppDialog.jsx` and `src/hooks/useAppDialogs.js`; App.jsx owns and queues dialog requests, makes the underlying app inert while a dialog is active, and uses dialog-managed focus, Escape handling and keyboard focus containment. Existing confirmation wording/context and the underlying delete/restore operations are retained.
- **Files changed:** `src/App.jsx`, `src/features/garments/useGarmentManagement.js`, `src/App.css`, new `src/components/shared/AppDialog.jsx`, and new `src/hooks/useAppDialogs.js`. No persistence schema, Electron/preload bridge or Windows-native dialog code was changed.
- **Implementation commit:** `8850ca21a5ad916cdfb2188d910f1f4cc293cf46`.
- **User-run verification:** The user reports `npm run lint` and `npm run build` both completed cleanly. The user then tested the desktop app and confirmed the input interaction issue is fixed. Earlier diagnostic tests showed the failure after cancelling both garment and colour-image confirmations; the user subsequently reports the replacement dialogs work. These are user-reported checks; the assistant did not execute the local Windows desktop build.
- **Safety backup before implementation:** `backup/pre-issue-12-in-app-dialogs-2026-12-18` points to pre-change commit `679104c45dcb98f5186d0a1637d9ab04d83289ce`.
- **Post-completion backup:** `backup/issue-12-in-app-dialogs-2026-12-18`, created from the final documentation commit on `main` and verified before closing Issue #12.
- **Issue:** https://github.com/ConnorStuds/KitTool/issues/12 — closed as completed after user verification and backup confirmation.


### Issue #9 — Stage 4 batch 4: focused club setup workflow extraction (2026-12-18)

Moved the club setup draft workflow from `src/App.jsx` into `src/features/clubs/useClubSetupWorkflow.js`. It owns opening/editing club drafts, badge and sponsor uploads, kit-colour draft editing, cancellation, and club setup save/composition/library handling. App.jsx retains state ownership and supplies scoped `data`/`actions`; existing `ClubSetupScreen` markup, props and event wiring are unchanged. Club deletion and garment/shop/editor workflows remain separate.

App.jsx reduced from 2,221 to 1,945 lines (276 net); hook is 348 lines. Source checks confirmed all 12 handlers are returned and wired, expected service/helper exports exist, and only handover, App.jsx and the new hook changed. No CSS, screen markup, mobile styling, persistence schema/record shape, Electron/preload interface or dependencies changed.

Commits: `471deb556dfa76e5fc8eca4f77fad3d72561d3a5` (hook), `996911fbd603f5f151af0de1256901cb4aac20d1` (App integration), `2d28ec12886fa4148a4736b9f329ca7272c1ca3b` (handover).

**User-run verification (2026-12-18):** `npm run lint` passed with no diagnostics. `npm run build` passed with Vite 8.4.1; 57 modules transformed; completed in 331 ms. These verify lint and the Vite production build only. No runtime/Electron/visual regression test has been reported.

### Issue #9 — Stage 4 batch 5: garment/variant/colour management extraction (2026-12-18)

Moved the garment library and colour-image management handlers from `src/App.jsx` into `src/features/garments/useGarmentManagement.js`.

The hook now owns:
- Garment creation and individual deletion, including shop-reference cleanup and active garment/variant fallback.
- Bulk garment deletion, including autosave invalidation, atomic IndexedDB garment/club-reference deletion and rollback of visible state on failure.
- Individual colour-image removal and shop variant reference cleanup.
- Multi-image garment colour upload, preview-colour sampling, library asset registration, unknown-colour queue creation and IndexedDB save.
- Single and bulk unrecognised-colour deletion, retaining exact asset-ID/reference safety, retryable failures, shared-file protection and transactional project updates.
- Manual known-colour creation/correction and variant rename.

App.jsx retains React state and passes explicit `data`, `actions`, and `refs`; existing `GarmentSelectionScreen` and `EditorWorkspaceScreen` action props/call sites are unchanged. Variant rename begin/cancel state handlers remain in App.jsx. Sponsor operations, shop selection/navigation, club deletion, editor interactions, workspace and export orchestration remain separate.

**Files changed:** `src/App.jsx` and new `src/features/garments/useGarmentManagement.js` only for the implementation. No JSX screen markup, CSS, mobile styling, IndexedDB schema/record shapes, Electron/preload interface, image-library contracts or dependencies were changed.

**Source checks:** App.jsx reduced from 1,945 to 1,299 lines (646 lines net). The new hook is 775 lines. Confirmed all nine extracted handlers are returned and destructured, old inline declarations are absent, existing screen action props remain wired, all passed state/action/ref names are present, and all imported service/helper exports exist. App.jsx no longer imports the moved image deletion, bulk persistence, colour parsing/correction or image loading helpers. GitHub compare from the batch base shows only App.jsx and the new hook changed.

**Commits:**
- `a5bb3e0a2c207173d38280beb5a229ccf386d458` — add garment management hook.
- `fb04c7360116fa7f1ebcd89e871d2efe9e7d5a9b` — wire App.jsx.
- `ce00e379ccad2f68983e71df7d071a2859c935c0` — remove moved imports.
- `849765159216aac273db72793c160a1fb1c90efb` — import cleanup.
- `6cf72338370580e4c841a7ae88217b45583b9a75` — add missing IndexedDB deletion import.



**Stage 4 batch 5 — lint dependency repair (2026-12-18):** The user's first post-extraction run reported four ESLint `no-undef` errors in `useGarmentManagement.js`: `activeClubId` (two references), `setHistoryStatus`, and `addImageFile`. The Vite production build passed (58 modules transformed, 550 ms), but this does not supersede the lint failure. Added `activeClubId` to the hook's data inputs, `setHistoryStatus` to its actions, and imported `addImageFile` from the existing desktop image-library bridge. App.jsx now supplies the two missing state dependencies. The existing App-level `addImageFile` import remains because sponsor uploads still use it. No workflow logic or UI was changed.

Commits: `4a64e29b19e547d70163d21906f6aa3bea1b0283` (hook dependency/import repair); `5057c387c5d335034e93f54e06d3e9c287eb8b1c` (App wiring).

**User-run verification (2026-12-18):** The user reran `npm run lint` with no diagnostics and `npm run build` passed with Vite 8.4.1 (58 modules transformed, 356 ms). Stage 4 batch 5 is verified. These checks cover ESLint and the Vite production build only; no runtime/Electron/visual regression test has been performed.

### Issue #9 — final consolidation batch: shop navigation, sponsors and export (2026-12-18)

Extracted the remaining cohesive shop and review/export event workflows from `src/App.jsx`:

- `src/features/clubs/useShopWorkflow.js`: shop colour selection and persistence, opening garments for shop/review, preserving/restoring the review selection, and Page 1→2→3 workflow transitions.
- `src/features/clubs/useSponsorManagement.js`: sponsor image ingestion through the existing desktop bridge, sponsor placement creation, and sponsor removal/reconciliation.
- `src/features/review-export/useClubShopExport.js`: existing selected garment/variant export loop, image composition, duplicate filename handling, ZIP assembly/download and progress/status/busy-state handling.

App.jsx still owns shared React state, selected club/garment state, the review-selection ref, shared `updateClub` / `updateGarment` callbacks, project-action tracking, club deletion/selection fallback, workspace save/restore, desktop library selection/verification and screen composition. Existing screen JSX, class names, props, event wiring and export behaviour were preserved. Sponsor uploads still use the same `addImageFile` bridge; no Electron/preload contract changed.

**Architecture/dependency review:** New feature hooks import only existing service/utility modules and receive state/actions/refs from App.jsx. They do not import App.jsx or screen components. Screen components remain prop-driven. The final import review found no unused App.jsx imports among the retained imports, and all new hook exports are returned/destructured and wired to their existing screen action props. No circular dependency was introduced by these three modules. The full module/state ownership map is recorded in `AI_CONTEXT.md`.

**Size:** App.jsx reduced from 1,301 to 1,023 lines in this batch (278 fewer lines). Compared with the final Stage 4 batch 5 baseline of 1,301 lines, this completes the remaining focused workflow extraction without creating a catch-all hook.

**Files changed in this final batch:** `src/App.jsx`, `src/features/clubs/useShopWorkflow.js`, `src/features/clubs/useSponsorManagement.js`, `src/features/review-export/useClubShopExport.js`, `AI_CONTEXT.md`, and this handover. GitHub compare from starting commit `5057c387c5d335034e93f54e06d3e9c287eb8b1c` to `3355b02c927c7eadf64793d9ea2f750c73e0fe3c` reports exactly these six files; main is 8 commits ahead and 0 behind the starting point.

**Commits:**
- `13c467a7ae97b019497de233466cebfb486586ab` — add shop workflow hook.
- `a055b8910a768c232b444e52c4e78ac12983f19c` — add sponsor management hook.
- `57c90c59fa0eb117d9b2177179417f27da0fdb11` — add club shop export hook.
- `e2520a9c15fa3cf447e105196f85058fef5cf545` — wire the hooks into App.jsx.
- `e5dd66d50da0e83c2733f5a6a0e73b9e9225ca8c` — add architecture map.
- `3355b02c927c7eadf64793d9ea2f750c73e0fe3c` — clarify architecture ownership notes.

**Final user-run verification (2026-12-18):** The user ran `npm run lint` with no diagnostics and `npm run build` passed with Vite 8.4.1 (61 modules transformed, 340 ms).

**Manual regression (2026-12-18):** The user confirmed all eight workflows work in the desktop app: (1) club setup/selection, (2) garment/variant/colour management, (3) shop colour selection, (4) sponsor upload/removal, (5) editor interactions/history, (6) workspace save/restore, (7) desktop library verification, and (8) club-shop ZIP export.

**Performance feedback requiring follow-up:** The user reports that opening/navigating between pages now feels slower than before the refactor. This is not yet measured or attributed to a specific change. Initial source review found:
- The extracted screen JSX retains the previous page markup and conditional page-mounting structure; the component boundary itself is not yet demonstrated to be the cause.
- `useVariantPreviewUrlsEffect` generates missing thumbnails sequentially for the active garment: image decode/load, canvas draw, WebP encode, then an IndexedDB save. It runs when `activeGarmentLibrary` changes and is a candidate source of CPU/IO contention around garment selection and Page 2.
- `useGarmentPreviewUrlsEffect` walks the full garment collection to build preview URLs when the garments array changes.
- App-level club/garment filtering and screen lists are recalculated/rendered as shared App state changes; cost may scale with library size.
These are investigation leads, not confirmed root causes. Do not make broad memoization, virtualization, worker or lifecycle changes without profiling and preserving current interactions.

### Issue #9 — final sign-off (2026-12-18)

The user explicitly signed off the completed App.jsx refactor after reviewing the final status and confirming all eight key workflows work. The initial page-transition slowdown was clarified by the user as noticeable only on the first page visits; subsequent navigation felt much more responsive, so no performance code change was required.

- Final user-run verification: `npm run lint` passed with no diagnostics; `npm run build` passed using Vite 8.4.1 (61 modules transformed, 340 ms).
- Manual verification: all eight workflows listed above were confirmed working by the user.
- Club-list delete-button inconsistency and the requested colour-only click feedback were split into follow-up Issue #10: https://github.com/ConnorStuds/KitTool/issues/10.
- Post-completion backup: `backup/issue-9-app-js-refactor-2026-12-18`, created from and verified against the final `main` commit. See the completion comment on Issue #9 for the exact SHA.
- Issue #9 was closed after the backup branch was verified.

No performance optimisation was necessary. No new test framework, feature, styling, schema, Electron boundary or webapp work was introduced by this refactor.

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
- Revert commit: `ebf0c316d3b9f15ed27bc1c8d6c9c531ecffbbc3`.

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
- The later duplicate had no independent callers or separate binding; the only runtime references are the warp overlay's `onPointerUp` and `onPointerCancel` props. Both references resolve to the single function declaration remaining in the same App component scope.
- Kept the first, complete implementation, which cancels a pending animation frame, flushes the last pending warp-point update, closes the history group, and clears the drag ref. Removed only the later, shorter duplicate.
- No other function, JSX handler, CSS, data shape, or interaction was changed.
- Commit: `d6e992ea4fb82acf1e039f99d0a2cd46cf353934`.
- The user's subsequent local lint/build run confirmed the duplicate declaration was the sole lint error in the baseline.

### Unused-variable and dead-code cleanup (2026-12-18)

- User explicitly approved cleanup of the five remaining lint warnings after inspection.
- Removed the unused Electron manifest binding while retaining manifest validation, removed obsolete batch-selection state and unused export handlers, and removed an unused caught-error binding while preserving the fallback.
- Preserved the active `exportClubShopZip` flow, current club-wide Export button, format/size controls, and Electron image-add handler.
- An initial edit accidentally emptied the `library:add-image` IPC handler; this was identified by the user's lint run, acknowledged, and corrected in commit `954ad5e490a6b99bd25052eb633d0e488a2bb1bd`. The restored handler validates the asset, obtains the selected library path, validates the manifest, and calls `addImageAssetToLibrary`.
- The user reran checks after the correction: lint passed with zero warnings/errors; Vite build passed (25 modules, 340 ms). No Electron runtime or visual test was reported.

### App.jsx refactor — Stage 1 investigation (2026-12-18)

- Issue #9 was reused (rather than creating a duplicate) and remains open/unassigned.
- Inspected `src/App.jsx` (6,901 lines at investigation start), `src/App.css`, `src/main.jsx`, Electron main/preload, package scripts, IndexedDB setup and repository tree.
- `App.jsx` contains 51 `useState`, 20 `useEffect`, 3 `useMemo`, 4 `useCallback`, 21 `useRef` calls and roughly 44 top-level functions. It owns multiple workflows, editor/canvas state, persistence and desktop bridge calls.
- No test directory/test files or test script were found. Package scripts include `npm run lint` and `npm run build`.
- IndexedDB: `ClubKitStudio`, version 4, stores `clubs`, `garments`, `layoutPresets`, and `garmentColours`, each keyed by `id`. No index or record-shape migration was present in the inspected upgrade routine.
- The preload exposes a frozen `window.clubKitDesktop` bridge; Electron main owns filesystem operations and manifest/catalogue integrity. Preserve that boundary.
- Initial baseline supplied by the user: lint had one duplicate-declaration error and five unused-variable warnings; Vite build passed. The duplicate and warnings were separately corrected with explicit approval; subsequent local checks passed cleanly.
- Proposed dependency-led module map and extraction order are recorded in Issue #9. No test framework, new dependencies, schema changes, Admin implementation, garment-library feature work, webapp work, or visual changes are included in this refactor.

### Stage 2 first pure-helper extraction — garment colours and warp (2026-12-18)

- Extracted colour/swatch and warp normalisation helpers into `src/utils/garmentColours.js` and `src/utils/warp.js`; App.jsx imports them and existing call sites remain.
- Commits: `c6bf641a0ad2edcef7a175d5b50bf03e7260d128`, `eda8cc605aa8adefa662ce66192e44c7290a495c`, `f4f61b777d1df5623a2245c4f839580e8c986d12`.
- The user's first lint run found one unused import; only that import was removed in `cb229717fba079de97cb9f9fd1a58059a571c534`. The user then confirmed lint clean and build passed (27 modules, 712 ms).
- No runtime/visual test reported.

### Stage 2 placement-helper extraction (2026-12-18)

- Extracted `defaultPlacement`, `clonePlacementSnapshot`, `ensureSponsorPlacements`, `readSkewValue`, and `getTemplateBadgePlacement` into `src/utils/placement.js`; imports and existing call sites preserved.
- Commits: `18d9408feb01c384a532662832c658585d64a8c0`, `a96efd028068ccdbbe61113bc2d953a4d1eda5b5`.
- User confirmed lint passed with no diagnostics and build passed (28 modules, 386 ms).
- No runtime/visual test reported.

### Stage 2 filename-helper extraction (2026-12-18)

- Extracted `cleanName` and `buildProductFilename` into `src/utils/filenames.js`; App.jsx imports them and existing naming/export call sites remain unchanged.
- Commits: `d65b157743487c311dc3642a6bf609904eed867e`, `eaab4dcd5ffecd172a978ee1c9c62c3f962ee370`; handover update follows this verification.
- App.jsx reduced from 6,570 to 6,549 lines (21 lines net).
- **User-run verification:** `npm run lint` passed with no warnings or errors. `npm run build` passed with Vite 8.4.1; 29 modules transformed; completed in 530 ms.
- These results verify lint and the Vite production build only. No Electron runtime, application runtime, or visual test has been reported.
- Stage 2 remains in progress. Wait for explicit user approval before beginning another extraction group.


### Stage 2 CRC32 helper extraction

Following the user's approval to continue Stage 2, extracted the ZIP CRC32 lookup table and `calculateCrc32` into `src/utils/crc32.js`. The helper remains a pure byte-array calculation; ZIP assembly and browser-facing Blob handling remain in `App.jsx`.

Commits:
- `447df00ecae723dc1e3d7e1b26196dd901dd61b9` — add `src/utils/crc32.js`.
- `86a98d1e56177517d2fa91a8ec03a372f7d6be0f` — import the helper in `src/App.jsx` and remove the inline table/function.

App.jsx reduced from 6,549 to 6,534 lines (15 lines net). Re-fetched both files from `main` and verified the import exists, the old inline table/function are absent, and the two remaining references are the import and ZIP-builder call site. No JSX, CSS, UI, persistence, data shape, Electron or mobile changes were made.

**User-run verification (2026-12-18):** `npm run lint` passed with no diagnostics. `npm run build` passed with Vite 8.4.1; 30 modules transformed; completed in 515 ms. These verify lint and the Vite production build only; no Electron runtime, application runtime, or visual test has been reported. Stage 2 pure-helper extraction is complete.
### Stage 3 first persistence-boundary extraction — IndexedDB (2026-12-18)

After the user's approval to move to the next stage, moved the IndexedDB persistence boundary out of `src/App.jsx` into `src/services/persistence/indexedDb.js`.

Exported persistence operations:
- `getAllRecords`
- `saveRecord`
- `deleteRecord`
- `deleteGarmentsAndSaveClubs`
- `writeGarmentColourBatch`
- `writeRecordCollections`

The module owns `openDatabase`, the existing database name/version constants, and pending-write tracking. It exposes `getPendingDatabaseWriteCount()` so the existing unload/visibility handlers in App.jsx retain their pending-write checks without owning the persistence counter.

**Preserved contracts:** database remains `ClubKitStudio`, version 4, with the same four stores (`clubs`, `garments`, `layoutPresets`, `garmentColours`) and `id` key paths. The upgrade routine and record/transaction logic were moved without intentional changes. No schema, record shape, backup/restore, preload, Electron, JSX, CSS, UI or mobile changes.

Commits:
- `bed876d188512d6a3c9a1247d3c56768e7e73a77` — add IndexedDB persistence module.
- `ab6059a102ef1f924e5e8dbd01d96c0dcfbfb3b3` — switch App.jsx to imported persistence functions.
- `45b4e74e18077bb95d2115f855f1dd7e90d0297f` — remove database constants now owned by the module.

App.jsx reduced from 6,534 to 6,347 lines (187 lines net). Re-fetched both files from `main`; confirmed App.jsx imports all seven exports, all existing persistence call sites remain, the old inline IndexedDB implementation and pending-write variable are absent, and the new module retains DB version 4 and the four original object stores.

**User-run verification (2026-12-18):** `npm run lint` passed with no diagnostics. `npm run build` passed with Vite 8.4.1; 31 modules transformed; completed in 359 ms. These verify lint and the Vite production build only; no Electron runtime, application runtime, or visual test has been reported.
### Stage 3 second persistence/external-boundary extraction — desktop image-library bridge (2026-12-18)

Added `src/services/imageLibrary/desktopBridge.js` as the renderer-side wrapper around the existing `window.clubKitDesktop` preload API. It exports `isDesktopApp`, `canDeleteImageAssets`, `getCurrentLibrary`, `writeCatalogue`, `deleteImageAssets`, `addImageAsset`, `chooseLibraryFolder`, and `verifyLibrary`.

Updated App.jsx to use those exports for desktop detection, current-library loading, catalogue writes, bulk asset deletion, asset addition, folder selection, and library verification. Direct `window.clubKitDesktop` access is now absent from App.jsx. The Electron preload contract in `electron/preload.cjs` was inspected and left unchanged.

No Electron main/preload code, IPC channel, filesystem ownership, catalogue format, image asset structure, persistence schema, JSX markup, CSS, UI, or mobile styling was changed. App.jsx is 6,357 lines after the wrapper imports/call-site changes.

Commits:
- `c5132fd788a6c32023c0d71144d4b64efda8bb97` — add renderer desktop bridge service.
- `2de05789fe3111bec378f6e7b82edbb7959b3413` — route App.jsx calls through the service.

Source-level verification: re-fetched App.jsx, service module, and preload from `main`; confirmed all eight service exports are imported/used, no direct `window.clubKitDesktop` reference remains in App.jsx, and the preload API is unchanged. No lint/build/runtime/visual test has yet been run for this second Stage 3 chunk. Ask the user to run `npm run lint` and `npm run build` before another extraction.
### Stage 3 verification and third image-library service extraction (2026-12-18)

**User-run verification of the desktop bridge wrapper:**
- `npm run lint`: passed with no diagnostics.
- `npm run build`: passed with Vite 8.4.1; 32 modules transformed; completed in 437 ms.
- These are local user-reported checks; no Electron runtime or visual test was reported.

Moved the renderer-side file preparation for image-library imports into `src/services/imageLibrary/desktopBridge.js` as `addImageFile(file, category, libraryInfo)`. It preserves the prior guard (`!isDesktopApp() || !libraryInfo` returns `null`), reads the selected file into a `Uint8Array`, and calls the existing `addImageAsset` bridge operation with the same filename, MIME type fallback, category and bytes.

App.jsx now imports/calls `addImageFile` at the five existing badge, sponsor, background and garment asset call sites, passing the same `desktopLibraryInfo` value. Removed the old component-local `addImageToDesktopLibrary` helper and direct `file.arrayBuffer()` / `addImageAsset` use from App.jsx. No intended change to asset metadata or import behaviour.

Commits:
- `b43d1e7892915961798f9d3a8d34031d8e423ae4` — add file preparation to image-library service.
- `6ace96396a919c9e944317d9dffbe7e41fb612d3` — switch App.jsx call sites (initial intermediate edit; corrected immediately to preserve the readiness guard).
- `1471f9e71b0ac8346b3c4b58f5d194f7e69d9049` — pass `desktopLibraryInfo` to preserve the original guard.

Source-level verification after the correction: App.jsx imports the service export; all five call sites pass `desktopLibraryInfo`; the old helper, `file.arrayBuffer()` and `addImageAsset` references are absent from App.jsx. The service retains the exact guard and payload fields. App.jsx is 6,347 lines. No lint/build/runtime/visual test has yet been run for this third Stage 3 chunk. Ask the user to run `npm run lint` and `npm run build` before another extraction.
### Stage 3 grouped extraction batch (2026-12-18)

**User verification of image-file preparation extraction:**
- `npm run lint`: passed with no diagnostics.
- `npm run build`: passed with Vite 8.4.1; 32 modules transformed; completed in 347 ms.
- User requested that subsequent work be grouped into several coherent chunks before asking for the next test run. Accordingly, three further extractions were completed without an intermediate user test; the combined batch below is awaiting local verification.

**1. Canvas/image utilities — `src/services/images/canvas.js`**
- Moved `fileToDataUrl`, `canvasToFile`, `loadImage`, `coverImage`, `getContainedImageDimensions`, `containImage`, `drawImageTriangle`, `drawWarpedImage`, and `tintTemplateLayer` unchanged from App.jsx.
- Moved the image promise caches and tinted-template cache into the module, preserving module-level cache lifetime.
- `drawWarpedImage` imports the existing `getValidWarp` helper from `src/utils/warp.js`.
- App.jsx imports the helpers it uses. Club composition and UI orchestration remain in App.jsx.
- Commit: `c60c3c0fd549b1172f6a89ec73d68324bf81b9e9` (module); `dc30b05c7f280628cec3ac031104b7ac0d2db7d5` (App.jsx imports/removal).

**2. ZIP archive creation — `src/services/exports/zip.js`**
- Moved `createZipBlob(files)` unchanged into a focused export service; it imports the existing `calculateCrc32` utility.
- ZIP structure, data handling, filenames, timestamps and validation remain the same. App.jsx still decides what to export and initiates the download.
- Commit: `92c93144605711858573c4e37239ea42ba51c44a` (module); `a37217b62f49643bb4378aeaa23bbcd64d1928c2` (App.jsx import/removal).

**3. Backup value serialization — `src/services/persistence/backup.js`**
- Moved `encodeBackupValue(value)` and `decodeBackupValue(value)` unchanged into the persistence backup module.
- The module imports `fileToDataUrl` from the canvas image service for Blob/File serialization. The existing backup marker, data-URL/base64 format, MIME type, filename and last-modified handling remain unchanged.
- App.jsx retains orchestration of the backup/restore workflow.
- Commit: `0ee09773f245af8d2f3f35c916e2dc863e194039` (module); `a23b80447ccc600b42039d4781b07b6c4cc66b60` (App.jsx import/removal).

**Source-level checks after the grouped batch:**
- App.jsx is 5,869 lines (was 6,347 before this grouped batch; net reduction 478 lines).
- App.jsx imports and uses the extracted functions; all expected call sites remain.
- Old inline definitions and image cache declarations are absent from App.jsx.
- New modules expose the expected functions and imports; ZIP service uses the existing CRC helper; backup service uses `fileToDataUrl`.
- No intended changes to JSX, CSS, mobile styling, IndexedDB schema/record shapes, Electron main/preload/IPC, image-library asset metadata, ZIP format, or backup serialization format.
- These three grouped extractions have NOT yet had lint, build, Electron runtime, or visual testing. Ask the user to run `npm run lint` and `npm run build` now; do not add more extraction work until results are reviewed.
### Follow-up: remove obsolete CRC32 import (2026-12-18)

User tested the grouped canvas/ZIP/backup extraction batch:
- `npm run build`: passed with Vite 8.4.1; 35 modules transformed; 351 ms.
- `npm run lint`: zero errors, but one warning at `src/App.jsx:44` for an unused `calculateCrc32` import. CRC32 is now used only inside the extracted ZIP service.

Removed only that obsolete import from App.jsx. No functional code changed.
- Commit: `ec04618e411694b4342170a56d16c0a190206669`.
- The previous build result remains valid for the grouped extraction batch; lint has not yet been rerun after this one-line cleanup. Ask the user to rerun `npm run lint` to confirm zero diagnostics before the next extraction batch.
### Stage 3 grouped batch: composition, export download and range utility (2026-12-18)

Following the user's request to use larger grouped batches where this does not compromise the process, the next cohesive set of helpers has been extracted. The previous grouped batch and its one-line CRC32 import cleanup were confirmed by the user as fixed/clean.

**1. Club composition and product preview/export — `src/services/composition/clubComposition.js`**
- Moved `drawClubBackgroundTemplate`, `drawClubSetupBrandPreview`, `makeComposition`, and `createProductExportBlob` from App.jsx.
- Moved the shared `CANVAS_SIZE` constant into this composition module and imported it back into App.jsx for existing editor/canvas JSX and pointer-coordinate calculations.
- The service imports the same background image assets, existing placement/warp helpers, and canvas image utilities. Composition ordering, placement, drawing, error handling, output dimensions, MIME selection and quality remain unchanged.
- App.jsx retains orchestration and all original call sites; `drawClubBackgroundTemplate` is internal to the composition module.
- Commits: `273a43b1dae342fd24ad32df7bf7fd4feb9b44d4` (module); `56b80275d51b7eaa5d41033f14964acc875981da` (App.jsx imports/removal); `cf925f2697c9e33e4a26e7381d3d85b4756d6527` (correct export declarations after source inspection).

**2. Browser download helper — `src/services/exports/download.js`**
- Moved `downloadBlob(blob, filename)` unchanged. Backup and ZIP workflows in App.jsx continue calling it.
- Commit: `1c5a2dbccd9777da15765a571ea99b77f4f5c588`.

**3. Range progress calculation — `src/utils/range.js`**
- Moved `getRangeProgress(value, min, max)` unchanged. Existing six range-control style call sites remain in App.jsx.
- Commit: `d671b370a498c549855122e576df204df90e65a0`.

**Source-level verification:**
- App.jsx reduced from 5,869 to 5,606 lines (263 lines removed).
- Confirmed imports and remaining call sites for `CANVAS_SIZE`, `drawClubSetupBrandPreview`, `makeComposition`, `createProductExportBlob`, `downloadBlob`, and `getRangeProgress`.
- Confirmed old helper definitions and old `CANVAS_SIZE` declaration are absent from App.jsx.
- Confirmed composition module exports the four async functions with valid `export async function` declarations and imports the existing assets/helpers; download and range modules expose their expected functions.
- No intended JSX, CSS, mobile styling, IndexedDB schema, persisted record shape, Electron bridge, asset metadata, backup format, ZIP format, or visual behaviour changes.
- No lint/build/Electron runtime/visual tests have been run for this batch. Ask the user to run `npm run lint` and `npm run build` together before proceeding.
### Correction: Stage 3 composition/export extraction syntax failure (2026-12-18)

The user ran `npm run lint` and `npm run build` after the composition/export/range batch. Both failed at `src/App.jsx:84` with a parse error (`async function drawClubBackreviewRef = useRef(null);`). This was caused by an extraction-script offset error: the `CANVAS_SIZE` declaration was removed before applying slice offsets calculated against the original file, shifting all subsequent boundaries. The slicing left a fragment of the old helper and removed the start of App's first ref declaration. This was an assistant implementation error; the batch was not valid at handoff.

**Repair:**
- Reconstructed `src/App.jsx` from the exact pre-extraction source at commit `ec04618e411694b4342170a56d16c0a190206669` (which already contained all previously verified work), then reapplied the helper removals using offsets calculated before any text mutation and removed `CANVAS_SIZE` only after the slices.
- Restored the correct App component start and first ref declaration (`function App() {` / `const previewRef = useRef(null);`).
- Reapplied imports for `CANVAS_SIZE`, `drawClubSetupBrandPreview`, `makeComposition`, `createProductExportBlob`, `downloadBlob`, and `getRangeProgress`.
- Repair commit: `3b3b23de157e18ce2eb7b34f33631453677f40a1`.

**Post-repair source inspection:**
- Confirmed App.jsx begins with the intact `function App()` declaration and `previewRef` hook.
- Confirmed all extracted helpers are absent as inline definitions; the expected imports and call sites remain.
- Confirmed composition module exports are valid `export async function` declarations, and download/range modules expose their expected exports.
- Confirmed previously removed dead export identifiers remain absent.
- Current App.jsx: 5,608 lines.
- No lint/build test has been run after this repair. User must rerun both commands. Do not continue extraction until both pass.
**Follow-up to the repair: user verification and obsolete import cleanup (2026-12-18)**

The user reran local checks after repair commit `3b3b23de157e18ce2eb7b34f33631453677f40a1`: Vite build passed (38 modules, 425 ms). ESLint had zero errors but reported eight unused imports in App.jsx: five canvas drawing helpers and three background image assets. These are now owned exclusively by `src/services/composition/clubComposition.js` after the extraction.

Removed only those eight now-unused App.jsx imports; retained `canvasToFile`, `fileToDataUrl`, and `loadImage`, which still have App.jsx call sites.

Cleanup commit: `84040ff0f47465955721be4941a7c04a75476cf4`.

Source inspection confirms the removed identifiers no longer occur in App.jsx, while the three retained canvas utilities remain imported and used. No behaviour changes intended. Build does not need rerunning for this import-only cleanup; ask the user to rerun `npm run lint` to confirm zero warnings. Do not continue to another extraction until lint is clean.
### Stage 3 grouped batch: ID, club kit-colour and garment selector utilities (2026-12-18)

The user confirmed ESLint was clean after the composition-service import cleanup and authorised continuing with the next batch. This batch groups small shared utilities with the larger derived garment-selection logic, keeping App.jsx focused on orchestration.

**1. Shared ID generation — `src/utils/ids.js`**
- Moved the existing `makeId` generator unchanged; all existing App.jsx call sites now import it.
- Commit: `1bc26a35913d84677720ae427c82fb8d81b8c095`.

**2. Default club kit-colour factory — `src/features/clubs/kitColours.js`**
- Moved `createDefaultKitColour(name = 'Home')` unchanged. It imports the shared `makeId`; default primary/secondary colours and object shape are unchanged.
- Commit: `843d8de2eeeb3d10de25ae4f931897cf97474d49`.

**3. Placement history limit — `src/utils/history.js`**
- Moved `MAX_HISTORY_STEPS = 80` unchanged. Both history limit checks remain in App.jsx and use the imported constant.
- Commit: `48293fa15adcbd2d3efcbbc951a6fb74fe43423d`.

**4. Garment selection selectors — `src/features/garments/selectors.js`**
- Moved pure derivation logic into `getActiveShopGarments`, `getSelectedVariantsForGarment`, `getShopVariantSwatches`, and `getActiveGarmentWithPlacement`.
- App.jsx retains the same `useMemo` boundaries/dependencies and calls the extracted selectors. The selectors preserve the same filters for selected/image-backed variants, swatch mapping and club-specific placement fallback.
- The module imports the existing swatch and placement utilities; no persisted data or UI state shape changes.
- Module commit: `157be4fb0da032cae8140b2fa316f91fd497e71c`.
- App.jsx integration commit: `e218b79eee0eb3b09f2b8181701cb3d5f2f70cdf`.

**Source-level verification:**
- App.jsx reduced from 5,600 to 5,583 lines in this batch (17 net lines; selector derivation is now in its feature module).
- Confirmed all four selector imports and exports, the original call sites/useMemo wrappers, ID and kit-colour factory imports/calls, and both history limit usages.
- Confirmed old inline ID generator, kit-colour factory and history constant declarations are absent.
- Previous composition module exports remain intact.
- No JSX/CSS/mobile styling, IndexedDB schema, persisted record shape, Electron bridge, asset metadata, backup/ZIP format, or intended visible behaviour changes.
- No lint/build/runtime/visual tests have been run for this batch. Ask the user to run `npm run lint` and `npm run build` together before proceeding.
**User verification for the preceding batch:** On 2026-12-18 the user ran `npm run lint` and `npm run build`; lint completed with no diagnostics and Vite production build passed (42 modules transformed, 366 ms). These are user-run checks. No Electron runtime or visual test was reported.
### Stage 3 grouped batch: editor pointer and warp geometry (2026-12-18)

After the user confirmed the previous batch passed lint/build, extracted pure editor geometry from App.jsx into `src/features/editor/geometry.js`:
- `getCanvasPointerPosition(clientX, clientY, rect, canvasSize)` converts pointer coordinates into the preview canvas coordinate space.
- `getWarpCanvasPoints(warp, placement, aspectRatio)` maps normalised warp points through size, aspect ratio, skew and rotation into canvas coordinates.
- `getWarpPointFromCanvasPosition(position, placement, aspectRatio)` performs the inverse transform and retains the existing -0.25 to 1.25 normalised coordinate clamp.
- App.jsx retains DOM access, event handling, drag refs, animation-frame scheduling, history grouping and state updates; it calls the pure geometry helpers.
- Math/order/defaults/clamping were moved without intended changes. The new module has no browser/DOM dependencies.
- Module commit: `90b8bba09756849c83c43bdca39e461bed6442d2`.
- App.jsx integration commit: `db3c7983c912140f79b791fe9b37e3bcb65f343c`.

Source-level verification confirms all three exports are imported and called, the original inline geometry calculations are removed, and the new module has no `window` or `document` dependencies. App.jsx is now 5,544 lines (39 fewer than before this batch).

No lint/build/runtime/visual tests have been run for this batch. Request a combined `npm run lint` and `npm run build` before the next extraction.

**User verification for editor geometry batch:** On 2026-12-18 the user ran `npm run lint` and `npm run build`; lint completed with no diagnostics and Vite production build passed (43 modules transformed, 397 ms). These are user-run checks; no Electron runtime or visual test was reported.
### Stage 3 larger batch: editor placement operations and layout presets (2026-12-18)

After the user confirmed the editor geometry batch passed lint/build, extracted a larger cohesive set of pure editor placement operations into `src/features/editor/placementOperations.js`.

Extracted functions:
- `getTargetPlacement` — resolves the active garment, badge or sponsor placement.
- `updatePlacementField` — derives a placement after numeric field edits, preserving the garment X/Y restriction.
- `updatePlacementPosition` — derives badge/sponsor movement while leaving garment-target handling to App.jsx.
- `updatePlacementWarp` — derives badge/sponsor warp updates.
- `createLayoutPresetPlacement` — serialises badge/sponsor placement into the existing layout-preset payload, including skew and warp-point copies.
- `applyLayoutPresetPlacement` — rebuilds badge/sponsor placement from a saved preset, retaining existing sponsor matching-by-index, fallback positions, skew defaults and warp handling.

App.jsx retains all stateful orchestration: validation, `updateGarment`, history-group keys, IndexedDB `saveRecord`, preset state updates, status messages and selection/mode resets. The existing preset record fields and persistence contract are unchanged.

Commits:
- Module: `bc906aee51c36e3bd1ec20e0b252f95e2c4efa8e`.
- App.jsx integration: `be8c25f71cc9298f8ab2babf00dbd3d52950cc8a`.
- Removed imports now owned by the module: `aef263ccab371d915858fcfb56999e11573adba4`.

Source-level verification confirms all six exports are imported and used, old inline calculations are removed, obsolete placement-helper imports are gone, and stateful persistence/UI/history operations remain in App.jsx. `placementOperations.js` is 121 lines; App.jsx is now 5,367 lines, down 177 lines from the prior 5,544-line state.

No lint/build/runtime/visual tests have been run for this batch. Request a combined `npm run lint` and `npm run build` before proceeding.

**User verification — editor placement/layout preset batch:** On 2026-12-18 the user ran `npm run lint` and `npm run build`; lint completed with no diagnostics and the Vite production build passed (44 modules transformed, 403 ms). User asked for an estimate of remaining batches. Current planning estimate communicated: approximately 6–10 substantial batches, subject to dependency coupling discovered during the remaining stateful-workflow and screen extractions. This is an estimate, not a fixed commitment.
### Stage 3 final service/helper boundary batch: backup restore and library verification (2026-12-18)

Following the user's request to finish the remaining Stage 3 service/helper boundaries in one larger batch, extracted the remaining clear persistence and image-library report transformations.

**Backup service (`src/services/persistence/backup.js`):**
- Added `createWorkspaceBackupPayload` to own the existing backup envelope (`format`, `version`, `createdAt`, encoded `stores`).
- Added `validateBackupPayload` for the existing format/version/store-array/record-ID validation and retained the exact user-facing validation errors.
- Added `normalizeRestoredBackupStores` for the existing restored club defaults, garment placement merge, badge warp normalisation, variants default and optional garment-colour store.
- Added `getRestoredUnrecognisedColourQueue` for rebuilding the existing unknown-colour queue after restore.
- Added `createRestoredPlacementHistory` for the same initial undo-history state.
- App.jsx still owns file selection, confirmation, decode/encode sequencing, IndexedDB writes, React state updates, autosave invalidation, selection resets, status and busy/restore flags.
- Existing backup format/version and stored record shapes are unchanged.

**Image-library verification (`src/services/imageLibrary/verification.js`):**
- Added `summarizeLibraryVerification(report, catalogueHasIssues)` to derive valid/duplicate counts, issue summaries, file issue log entries and health state.
- App.jsx retains the actual desktop bridge call, busy state, React state/log updates, status messages and error handling.

Commits in this batch:
- `ae4638da5581bba76070c6b4d61d4ae08fdc6b12` — backup validation/restore helpers.
- `47e27e764beb6bce4af0f7c27c10d0aef2fc4b60` — App.jsx restore integration.
- `8db47963312953633b5ecded64c56f4ffcdd57bc` — backup payload helper.
- `54fb0fd3e49e82470dbed5cb8fbea8de60c49028` — App.jsx backup integration.
- `cf0165b60a2ee1e9ca35d5bd663f9bd83acef7bb` — library verification summary module.
- `c4b912ac378322ec44bb20bcdb185d3d994611aa` — App.jsx verification integration.
- `8801082f0979c20062974838c28d3325f935c90a` — remove obsolete encoder import.

Source-level checks: App.jsx reduced from 5,367 to 5,279 lines (88 net lines). The old inline backup validation, store normalisation, unknown-colour queue construction and restored history construction are absent. Backup helpers are imported and called; the verification helper is imported and called. The compare from the prior batch base reports only `src/App.jsx`, `src/services/persistence/backup.js`, and the new `src/services/imageLibrary/verification.js` changed (7 commits). No database schema, backup envelope/version, stored record shape, Electron main/preload/IPC, JSX, CSS or mobile styling changes were made.

No lint/build/runtime/visual tests have been run for this batch. Ask the user to run `npm run lint` and `npm run build` together before beginning Stage 4 stateful workflow extractions.
### Stage 4 batch 1: stateful lifecycle, persistence and preview custom hooks (2026-12-18)

User explicitly requested the remaining stateful workflows and custom hooks be tackled together as one batch. Extracted the existing React effects into two focused hook modules while retaining App.jsx as the composition point and preserving call order/dependency arrays.

**`src/hooks/useStudioLifecycle.js` (12 hooks):**
- Animation-frame cleanup for editor drag refs.
- Pending unrecognised-colour input reset and active garment/variant selection.
- Initial desktop-library discovery.
- Preview wheel zoom listener and club-brand preview rendering.
- Active-layer aspect-ratio loading.
- Placement-history reset when the active club/garment changes.
- Garment preview object-URL creation/revocation.
- Variant thumbnail lookup/generation/cache persistence.
- Variant edit-state reset on garment change.
- Editor undo/redo keyboard shortcuts.

**`src/hooks/useWorkspaceWorkflows.js` (6 hooks):**
- Initial IndexedDB workspace load and existing legacy placement normalisation.
- Debounced portable catalogue index synchronisation.
- Active project autosave and version/pending/in-flight ref handling.
- Best-effort save on page hide/visibility change and unsaved-work warning.
- Asynchronous editor canvas composition with stale-request cancellation.
- One-shot automatic library verification when health changes to error.

App.jsx now calls these hooks in the same logical positions as the former effects. It retains state declarations, UI event handlers, club/garment mutations, project-action orchestration, manual library verification and restore/backup user flows. No JSX, CSS, responsive styling, IndexedDB schema, stored record shapes, portable catalogue format or Electron IPC/preload changes were made.

Commits:
- `f81cc759bcd09aaeee6fc8714baaebcaa3184a1a` — add studio lifecycle hooks.
- `dba0a186211e5aace03373e47b6568ecd2f1caa2` — wire lifecycle hooks.
- `2e8873f82b3cae7b54d800d75f6dc7d32471d70d` — remove obsolete lifecycle imports.
- `8d3124ba379f4f70b6c4e8f4fe488bad2fb83a2d` — add workspace workflow hooks.
- `22a1565161ed93798cead6be831b399f818d6c20` — wire workspace workflow hooks.
- `d87eb958855472c7aa2d6672197b75d08356a607` — remove the remaining inline catalogue-sync effect after hook integration.
- `02d59c371cb86be8b7d5b8a8009275ba346f6f42` — remove dependencies now owned by hooks.

Source-level verification: App.jsx is 4,807 lines, down 560 from 5,367. It contains no remaining `useEffect` calls. All 18 exported custom hooks are imported and called exactly once. The original inline load, catalogue sync, autosave, exit flush, preview composition and history shortcut effect bodies are absent from App.jsx. Comparing to the Stage 3 handover commit shows only App.jsx and the two new hook modules changed (7 commits).

No lint/build/runtime/visual tests have been run for this batch. User must run `npm run lint` and `npm run build` before further Stage 4 extraction. Because these hooks now own asynchronous persistence, object-URL lifecycle and canvas rendering, treat any test failure as a stop-and-fix before continuing.
### Stage 4 batch 1 verification and user sign-off (2026-12-18)

The user ran `npm run lint` and `npm run build` after the lifecycle/workspace hook extraction. Lint completed with no diagnostics. Vite production build passed (47 modules transformed, 350 ms). The user explicitly said the batch looked clean and to sign it off. Mark Stage 4 batch 1 as user-verified and accepted. Issue #9 remains in progress, so no issue-completion backup branch is due.

### Stage 4 batch 2: screen and shared UI component extraction (2026-12-18)

At the user's explicit request, extracted the screen-level JSX and common workflow UI in one grouped batch. `App.jsx` remains the application composition/state/action owner and now renders focused screen components with scoped `data`, `actions` and `refs` prop groups rather than passing the entire app state.

**Screen components:**
- `src/features/clubs/ClubSetupScreen.jsx` — club details, badge/sponsor uploads, kit colours and live brand preview.
- `src/features/admin/StyleGuideScreen.jsx` — the existing Admin Area / Monolith style reference screen.
- `src/features/clubs/ClubSelectionScreen.jsx` — Page 1 club selection, create entry point and edit-club dialog.
- `src/features/garments/GarmentSelectionScreen.jsx` — Page 2 garment library, colour variants, edit/delete lists and unknown-colour flow.
- `src/features/editor/EditorWorkspaceScreen.jsx` — Page 3 editor workspace, left library, canvas preview and right inspector.

**Shared UI components:**
- `src/components/layout/StudioHeader.jsx` — brand, library health indicator, project actions and backup file input.
- `src/components/layout/WorkflowNavigation.jsx` — workflow step navigation and back/continue behaviour.
- `src/components/shared/LibraryLogDialog.jsx` — image-library issue log dialog.

App.jsx reduced from 4,807 to 2,572 lines (2,235 fewer lines). The screen markup was copied without intended content, class, order or interaction changes; source comparison against the pre-extraction App.jsx confirmed all five screen JSX bodies match after indentation normalisation. The header, workflow navigation and library-log dialog markup also match exactly. Dependency mapping confirms the original screen-level state and handler references are supplied through the component props; imported helpers are owned by the screen that uses them.

Changes are limited to `src/App.jsx` and the eight new component files (plus this handover). No CSS, responsive/mobile styling, persistence, data contracts, Electron code or business logic was changed. No hooks or state ownership were moved in this batch.

Source-level checks completed:
- App.jsx has all eight component imports and renders each component in its original workflow position.
- All App.jsx imports have a remaining use.
- The original JSX for club setup, style guide, club selection, garment selection, editor workspace, topbar, workflow navigation and library-log dialog was compared against the extracted component markup.
- Screen dependencies were checked against the original App.jsx declarations and passed through scoped prop groups.
- Compare from Stage 4 batch 1 hook commit `02d59c371cb86be8b7d5b8a8009275ba346f6f42` to current `main` reports only `App.jsx`, the eight new component files and this handover.

No lint/build/runtime/visual tests have been run for this UI extraction batch. Request `npm run lint` and `npm run build` before further refactoring. User remains the final visual approver; do not change approved CSS or screen appearance.
### Stage 4 batch 2 — lint findings and dependency repair (2026-12-18)

The user ran lint/build after the screen/UI extraction. Build passed (Vite 8.4.1, 55 modules, 427 ms), but lint reported 29 errors and 3 warnings. Investigation traced the errors to two missing props from the extraction:
- `WorkflowNavigation` still referenced the original derived `workflowPreviewStep` variable. Restored the value through an explicit prop (`workflowPreviewStep={workflowPage}`).
- `EditorWorkspaceScreen` used `target` in the inspector JSX, but `target` was not included in its `data` props. Passed the existing `currentTargetPlacement()` result through the `data` object and destructured it in the screen.

Also removed unused `garments` and `placement` destructuring from `EditorWorkspaceScreen`. Passing `target` to the screen makes the existing App-level `target` declaration used again. No JSX, CSS, styling or business logic was changed; these are dependency wiring/unused-binding corrections only.

Commits:
- `e210f6ca842f1be119a713324664896070f67a77` — pass screen dependencies from App.
- `7cf6b90c65f852dbdcc5a518f79ff65dda2e6722` — restore workflow preview step prop.
- `30225e98318f1e2f3c9ee6116140205c40f5dc58` — pass editor target placement.

Source checks confirm both missing props are now supplied and consumed, editor `target` references are in scope, and unused `garments`/`placement` bindings were removed. The original lint output is not yet superseded: no lint/build has been run after these corrections. Ask the user to rerun both commands before proceeding.

### Stage 4 batch 3 — lint repair after user verification (2026-12-18)

The user ran `npm run lint` and `npm run build` after the editor interaction controller extraction. The production build passed (Vite 8.4.1, 56 modules transformed, 371 ms), but lint reported 11 undefined-name errors and 19 unused-variable warnings in `src/App.jsx`.

Investigation found that the Stage 4 batch 3 App.jsx integration had inadvertently dropped the original workspace/project and export workflow handler block while leaving its UI references in place. Restored the original pre-extraction implementations from the Stage 4 batch 2 repair baseline:
- `saveWorkspace`, `chooseDesktopLibraryFolder`, and `verifyDesktopLibrary` (including the one-shot automatic verification hook call).
- `backupWorkspace` and `importWorkspaceBackup`, retaining the existing backup validation, encoding/decoding, IndexedDB writes, restore state transitions and selection/history reset behaviour.
- `exportClubShopZip`, retaining existing garment/variant selection, image composition, filename de-duplication, ZIP creation and download behaviour.

No UI markup, CSS, persistence format, record schema or Electron bridge was changed. App.jsx is now 2,221 lines; the editor interaction hook extraction remains in place. Source checks confirm each of the six missing handlers has exactly one definition and all original call sites remain present; the automatic verification hook call is restored. This is a source-level repair only — no local lint/build was run after the correction.

Repair commit: `9f0aac8325567eda573ef8986d65be76cb9e318a`.

**Verification required:** user must rerun `npm run lint` and `npm run build` and share the complete output. Do not continue Stage 4 extraction until both checks are clean. If warnings remain, fix them before proceeding.


### Stage 4 batch 3 — user verification and sign-off (2026-12-18)

The user reran `npm run lint` and `npm run build` after repair commit `9f0aac8325567eda573ef8986d65be76cb9e318a`:
- ESLint: passed with no warnings or errors.
- Vite production build: passed, Vite 8.4.1, 56 modules transformed, 356 ms.

This verifies lint and the production build. It does not constitute an Electron/runtime or visual regression test. Stage 4 batch 3 is cleared; wait for explicit approval before starting another extraction batch.

### Remaining Issue #9 work — review before next batch

The original plan's Phase 4/5/6 is not fully complete. App.jsx is currently 2,221 lines. It still owns substantial club setup/selection and garment/variant/colour-queue event workflows (including club draft uploads/sponsors/kits, club save/remove, garment create/remove/bulk delete, sponsor and variant management, colour queue actions and manual colour addition/rename), project/workspace orchestration and backup/restore user flows, plus shop/review navigation and ZIP export orchestration. These are candidates for further cohesive extraction only after dependency mapping; do not move them as a single catch-all hook.

Already extracted in Stage 4:
- Lifecycle/workspace hooks in `src/hooks/useStudioLifecycle.js` and `src/hooks/useWorkspaceWorkflows.js`.
- Screen/shared UI components for club setup, club selection, garment selection, editor workspace, style guide, top bar, workflow navigation and library log dialog.
- Editor interaction controller in `src/features/editor/useEditorInteractions.js`.

Recommended remaining work:
1. Map the remaining App.jsx club and garment workflow handlers and identify clear state/side-effect ownership boundaries. Extract a focused club workflow controller and/or garment workflow controller only where the interfaces remain small and cohesive.
2. Review Page 3 review/export composition and its remaining orchestration. Extract only genuinely self-contained review/export UI or workflow logic; preserve existing screen markup and export behaviour.
3. Reassess App.jsx after those extractions to confirm it is primarily app composition and shared state orchestration rather than merely smaller.
4. Complete Phase 6: inspect import direction/circular dependencies, prepare the final architecture map and state-ownership notes, and perform repeatable manual checks for club setup/selection, garment/variant/colour management, editor interactions/history, workspace save/restore, library verification and shop export. No test framework currently exists; do not add one without approval.

Keep Issue #9's exclusions intact: no UI redesign/CSS/mobile changes, no schema or persisted record-shape changes, no Electron/preload boundary changes, no garment library/Admin Catalogue feature implementation, and no webapp work. The user's latest clean lint/build results are the verified baseline for the current code.


### Issue #10 — club deletion reliability and shared operation progress — signed off (2026-12-18)

- **Status:** Completed and closed after the user's explicit sign-off.
- **Implementation:** Shared blocking operation-progress modal for the tracked upload/delete workflows, with indeterminate progress where the underlying API cannot report a real percentage and file-count progress for supported multi-file uploads. The underlying app is made inert while a blocking operation is active; routine autosaves/background checks remain outside the modal.
- **Interaction feedback:** Club delete pressed feedback is colour-only; movement/scale feedback was removed.
- **User verification:** The user reports the progress modal works as intended and that the previously intermittent club delete-button issue appears fixed. This is user-reported manual verification. No independent automated lint/build run is claimed in this sign-off.
- **Main commit:** `52fcad954d8fc74f84aad8d6ca8c08fc400e48c2`.
- **Safety backup:** `backup/pre-issue-10-progress-2026-12-18`, created before implementation and verified against the pre-change main commit `36b4c8acace7d2e21c2a558e2aa05b1189ef9b40`.
- **Issue:** https://github.com/ConnorStuds/KitTool/issues/10 — closed as completed following user approval.
- **Verification limitation:** The assistant did not run local `npm run lint` or `npm run build`; the GitHub-connected workflow does not execute the user's local desktop app environment.


### Page 4 shop preview — club background motif refinement (2026-12-18)

The user asked for the three club-background PNGs to be visibly integrated into the shop design. The mock already referenced the assets, but rendered them too small and faint to read as part of the club identity. Updated the banner treatment so they form a clear three-part decorative composition on the right side of both club banners.

- Reuses the existing files only: `src/assets/Background-Element-Top.png`, `Background-Element-Mid.png`, and `Background-Element-Bot.png`.
- Enlarged the three-part composition, increased its opacity/contrast, and retained the original image proportions.
- Both banners have enough height for the artwork to read clearly. Desktop treatment is stronger; tablet/mobile treatment is quieter but remains visible.
- The artwork stays behind/alongside the banner copy and does not replace the site's MACRON header branding or the club name in the banner.
- The two existing team colours, primary-colour banner backgrounds, two comparison swatches and product layout are unchanged.
- Updated `docs/CUSTOMER_SHOP_PREVIEW_SPEC.md`, the Issue #13 description and the Page 4 note in `AI_CONTEXT.md` to match.

Commits:
- `f0b05b42a48f8c4a9b373bdb262069d4989c154e` — mock banner artwork refinement.
- `190d835943d823bdcd7ec7fe732cb0a60a57d93f` — Page 4 specification clarification.
- `452e59d324d2f776a751a904f52412112e5d377b` — AI context update.
- `53efbf31037c2e01476735fdca018776c93d3f24` — remove the obsolete mock-crest note from the specification.
- Issue #13 updated in place: https://github.com/ConnorStuds/KitTool/issues/13

Validation: the seven targeted CSS blocks were replaced exactly once; both mock variants retain all six references to the three existing PNGs; inline mock JavaScript passed a syntax parse. No assets were modified or generated. No production app components were changed. No browser screenshot/visual regression was run, and no app lint/build was run because this change is confined to the standalone HTML design mock and documentation.

**Next step:** user reviews the revised mock. Do not begin production Page 4 implementation until the user explicitly approves the design direction.


### Issue #13 — Page 4 final banner and collection-intro refinement (2026-12-19)

The user requested a further Page 4 visual pass after the initial production styling batch. Implemented on `main`:

- Static banner base now derives a near-black presentation shade from the original primary kit colour (OKLCH lightness reduction increased from 0.15 to 0.23); the source kit colour remains unchanged and continues to tint the ambient glow.
- Banner wave/trail textures are scaled down to reveal more swirls. Their existing 16s/23s cycles and reduced-motion behaviour remain; both pseudo-elements are contained within the banner.
- Existing three-PNG composite is 20% larger at desktop and mobile sizes, retaining its existing tint, order, alignment and overflow clipping.
- Removed the “Selected for your club” eyebrow. Added breathing room above “Explore the collection”.
- Collection supporting copy moves from Poppins 400 to 500, the next weight step consistent with TYPE-06 body copy.

Files changed in this refinement:
- `src/features/shop/CustomerShopPreviewScreen.jsx`
- `src/features/shop/CustomerShopPreviewScreen.css`
- `docs/CUSTOMER_SHOP_PREVIEW_SPEC.md`
- `AI_CONTEXT.md`
- `AI_HANDOVER.md`

Source-level validation only; no local desktop runtime, lint, build or visual screenshot has been run in this connected workflow. The user must review the local app and run `npm run lint` and `npm run build`. Issue #13 remains open pending those checks and visual sign-off. No backup branch is created without the user's explicit permission.


### Issue #13 — banner animation visibility and artwork position follow-up (2026-12-19)

Following the user's review, made a further Page 4-only CSS refinement:
- Diagnosed the animation as two layers of radial-gradient ellipses: a blurred ambient glow and blurred elliptical outline trails. The combination was too soft and low-contrast on the near-black banner.
- Reworked the ambient layer into stronger, overlapping moving colour fields with reduced blur.
- Reworked the trail layer into three larger elliptical ring contours with clearer edges and stronger visibility, retaining the original club-primary colour source.
- Added a small opposing drift to the two layers while preserving their 16-second and 23-second cycles, banner clipping and reduced-motion behaviour.
- Moved the existing three-PNG artwork stack down by 10px. Scale, tint, layer order and horizontal position are unchanged.

Commit: `43d98e01df64dc621b881294acec34124d516711` — make Page 4 banner animation more visible and lower artwork.

The CSS and specification have been updated. No local browser/runtime screenshot, lint or build was available in this connected workflow; the user still needs to inspect the result locally. If the ribbons now read too strongly or the motion feels too busy, tune the two layers' opacity/blur before changing the cycle timing.


### Issue #13 — denser banner swirls and artwork scale follow-up (2026-12-19)

The user asked to retain the prior animation as a fallback and try a denser version, while enlarging the PNG composition by 5% and moving it down another 5px.

- Artwork stack: desktop width increased by 5% (from 312/36vw/408px to approximately 328/37.8vw/428px); tablet and mobile widths increased from 324px/312px to 340px/328px. Vertical centre offset is now +15px (previously +10px), i.e. another 5px down. Horizontal alignment, tint, layer order and clipping are unchanged.
- Animation: kept the same two-layer ambient-field + elliptical-ring approach, but increased density from three ambient fields / three contours to six ambient fields / six contours. The extra contours overlap at varied scales and positions to create a fuller swirl/ribbon pattern. Reduced the ring blur slightly further for definition.
- The existing 16s/23s cycles, primary-colour source, banner clipping and reduced-motion handling are unchanged.
- The previous, less-dense animation remains recoverable in the preceding commit `43d98e01df64dc621b881294acec34124d516711`; this new iteration is committed separately for easy comparison/revert.

Latest CSS commit: `c2ca918b39fafd869684eb6738f701a2ac4c536d`.

No local screenshot, lint or build was run from the connected workflow; visual review is still required.
