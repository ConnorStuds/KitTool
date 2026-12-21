---
document_type: project_context
project: ClubKitStudio
repository: ConnorStuds/KitTool
default_branch: main
last_updated: 2026-12-19
audience: AI assistants working on this repository in future chats
---

# ClubKitStudio — AI Project Context

## 1. Product and current architecture

ClubKit Studio is a desktop-first React + Vite application, packaged with Electron for desktop filesystem access. It is used to design/customise sports club kits and manage club garment artwork.

Confirmed project concepts include:
- Club, garment, and layout-preset records.
- Kit colourways and garment colour/image variants.
- Garment placement and transforms.
- Badge and sponsor placement, including transform/warp controls.
- Shop previews and image exports.
- Browser-side persistence using IndexedDB.
- A portable desktop image library managed by Electron's main process.

Treat this as a concise handover, not a substitute for inspecting the current source. Verify exact behaviour and call sites before making code changes.


### Current source architecture after Issue #9 App.jsx refactor (2026-12-18)

`src/App.jsx` remains the composition root and owner of shared React state, derived cross-feature selections, application-level project-action busy tracking, shared update callbacks, screen selection and the existing workspace save/restore/library-verification flows. It passes focused `data`, `actions` and `refs` objects to feature hooks and screen components. It is approximately 1,023 lines after the final extraction batch; do not treat line count alone as a reason for further fragmentation.

Feature boundaries:
- `src/features/clubs/ClubSetupScreen.jsx` and `useClubSetupWorkflow.js`: club setup screen composition and club draft/upload/save workflow.
- `src/features/clubs/ClubSelectionScreen.jsx`: club selection UI. Club deletion remains in App.jsx because it coordinates selected-club fallback and post-delete library verification.
- `src/features/clubs/useShopWorkflow.js`: shop variant selection, garment selection for shop/review, and Page 1→2→3 workflow transitions. App.jsx still owns the selected club/garment state and the `returningReviewSelectionRef`.
- `src/features/clubs/useSponsorManagement.js`: sponsor image ingestion and sponsor placement add/remove orchestration. It uses the existing desktop image-library bridge and App-owned `updateClub` / `updateGarment` callbacks.
- `src/features/garments/...`: garment selection UI, selectors, and `useGarmentManagement.js` for garment/variant/colour-queue mutations. App.jsx owns the React state and passes explicit dependencies.
- `src/features/editor/...`: editor workspace UI, pure placement operations and `useEditorInteractions.js` for placement, warp, pointer and history interactions. App.jsx owns editor state/refs and supplies update callbacks.
- `src/features/editor/EditorWorkspaceScreen.jsx` owns the Page 3 editor/review UI. `src/features/review-export/useClubShopExport.js` owns the existing club-shop image composition, filename de-duplication, ZIP creation, download and progress/status orchestration.
- `src/features/admin/StyleGuideScreen.jsx` remains the isolated Styling Workshop screen.
- `src/components/layout/` and `src/components/shared/` contain the extracted app header, workflow navigation and library log dialog.
- `src/components/shared/AppDialog.jsx` and `src/hooks/useAppDialogs.js` provide queued, app-owned confirmation and acknowledgement dialogs in place of native `window.confirm()` / `window.alert()` calls. App.jsx owns the dialog queue and makes the underlying app inert while a dialog is active; the dialog manages keyboard handling and focus.
- `src/utils/appPages.js` is the single source of truth for screen identifiers. Customer workflow steps remain IDs 1–3; internal destinations use IDs 10 and above. Club Setup is 10, the Styling Workshop is 11, and Customer Shop Preview uses ID 4 (casually referred to as Page 4). Page 4 remains outside the visible 1–2–3 workflow navigation.
- Page 4 implementation is in `src/features/shop/CustomerShopPreviewScreen.jsx` and `src/features/shop/CustomerShopPreviewScreen.css`; `src/services/pricing/clubShopPricing.js` is the temporary central price-summary adapter. `src/App.jsx` owns route state and supplies the selected club/shop garments and existing ZIP export operation. Page 3's former export footer is now the **Preview & Submit** entry action; Page 4 has **Back to editing** and reuses the Page 3 state. The screen composes the existing garment images via `makeComposition`, supports selected colourways in the overview modal, and keeps Senior/Junior pricing shared between the catalogue and open modal. It does not add persistence records, checkout, payment, cart, or a customer approval section.
- Version A — Riverside Athletic (forest primary / lime secondary) was approved for production on 2026-12-19. Version B — Northshore Rovers remains only an alternative in `Dev Ref/club-shop-preview-mock.html`. Page 4 uses the club's first kit primary colour for the banner and secondary colour for accents, the MACRON site-brand placeholder (no club name/badge in the header), and all three existing `Background-Element-*.png` elements as a right-side motif. The mock's comparison-bar palette swatches are review-only and are not part of the customer-facing UI. Customer design approval stays in the designer.
- Current temporary prices: Senior base £14.00, Junior base £9.00, badge £2.00, sponsor £2.50. The price adapter reads an optional `garment.basePricePence` / `garment.pricing.basePricePence` override and otherwise uses these agreed defaults. Current designer composition supports club badge and placed sponsor artwork only; there are not yet data fields or composition layers for initials and shirt numbers, so those line items are deliberately omitted until that capability is modelled. Replace the adapter's temporary values when the central catalogue/Admin pricing becomes available.
- Issue #13 remains open pending local lint/build, desktop interaction testing and user sign-off. Do not create its post-completion backup or close it before explicit sign-off. See `docs/CUSTOMER_SHOP_PREVIEW_SPEC.md` and `AI_HANDOVER.md` for the exact scope and current test status.
- `src/hooks/useStudioLifecycle.js` and `useWorkspaceWorkflows.js` own the extracted lifecycle and workspace effects.
- `src/services/` owns IndexedDB, backup, desktop image-library bridge wrappers, canvas image processing, composition, ZIP and download boundaries. `src/utils/` contains pure colour, geometry, placement, filename, checksum and ID helpers.

Import direction: App.jsx composes feature hooks/screens and lower-level hooks/services/utils. Feature hooks depend on services/utils and receive state/actions/refs from App.jsx; they must not import App.jsx or screen components. Screens receive data/actions/refs and must not import App.jsx. Keep persistence and Electron filesystem ownership in their existing service/preload/main-process boundaries.

State ownership rule: keep shared React state and cross-feature coordination in App.jsx; keep cohesive event workflows in focused feature hooks; keep screen components presentational and prop-driven; keep pure calculations in utils. Do not create a replacement catch-all hook or move persisted record shapes/schema as part of future refactors.

## 2. Source of truth, backup, and collaboration workflow

**GitHub `main` is the active development and test branch.** The user works locally in VS Code and GitHub Desktop, with ClubKit Studio normally left running during development.

**Standing post-completion backup rule — mandatory:**
1. Before starting a new implementation task or experiment, inspect the current `main` branch and relevant files.
2. **After the user explicitly signs off a completed issue, create a fresh GitHub backup branch for that signed-off state before closing the issue.** This is standing user authorisation; do not ask for separate permission each time.
3. Create the backup from the exact final commit on `origin/main`, after all issue changes have been committed and pushed. Use a unique name such as `backup/issue-<number>-<short-description>-YYYY-MM-DD`. Never move, update, overwrite, or replace an existing backup branch; if the proposed name already exists, choose a new unique suffix.
4. Verify that the new backup branch points to the intended final `main` commit. Then report the branch name and commit SHA, and close the issue only after the backup is confirmed.
5. This automatic backup is a GitHub source-control snapshot of committed repository files only. It does **not** back up uncommitted/untracked local files, ignored files, IndexedDB/local app data, or the separate `D:\\KitStudioLib` image library. Do not describe it as a complete machine/data backup.
6. Any backup requested before work starts, or any backup outside this post-sign-off process, still requires the user's explicit approval for that specific action. A general request to implement a feature is not permission for an extra pre-task backup.
7. Use `main` as the active development and test branch. Keep changes small and focused; work on one task at a time.
8. Commit with a clear message and report the commit, files changed, post-completion backup branch, and what the user needs to do locally.
9. The user pulls and tests locally, ideally with ClubKit Studio left running when the task concerns live development updates, then shares results.
10. Do not claim the app was built, run, or tested unless that actually happened and the result is available.

Never force-pull, reset, or overwrite the user's local uncommitted work. If local changes or a Git conflict prevent a safe update, stop and explain what needs attention. Protect IndexedDB/local app data and the separate `D:\\KitStudioLib` image library. Do not let development-updater work touch either.

Do not default to giving the user manual code-edit instructions. Do not bundle speculative improvements or future planning into an implementation task.

## 3. User workflow and preferences

- The user uses GitHub Desktop and VS Code.
- Local project path: `C:\\Users\\Conno\\Documents\\GitHub\\KitTool`.
- Portable image library path: `D:\\KitStudioLib`.
- The user prefers plain-language explanations, clear commit references, and explicit test status.
- The user wants small incremental changes, not large bundled changes.
- The user is currently spending time using the app and collecting QOL ideas. Do not start the future Admin Catalogue work until explicitly asked.
- When a task is agreed, make the smallest coherent change that satisfies it. Ask one focused clarification if an essential detail is missing.

## 4. Agreed visual branding direction

Apply these as the standing visual-design rules for future branding/UI work. They record the user's preferences; they are not permission to make further changes without a specific request.

- **App name:** Keep `CLUB KIT STUDIO` horizontally centred in the top bar (not in the left brand area), use the existing Bitcount Grid Double typeface, and set the lettering to the app's lime green accent. The wordmark is absolutely centred independently of the right-hand controls.
- **Studio version:** Do not keep the version label permanently visible in the top bar. Place it as small, understated text at the bottom of the Project dropdown, separated from the menu actions by a thin hairline divider.
- **Three-stage workflow bar:** Use a near-black background (the selected reference was Option B, approximately `#050805`). Preserve the existing bar dimensions and the numbered 1–2–3 stage indicators unless the user asks otherwise.
- **Page 1 live panels — approved style: Luminous bevel.** Apply this finish to both the Existing Club Shops panel and the New Club panel: a near-black forest-green surface, a restrained upper-left forest light wash, a fine muted lime/green illuminated rim, and a subtle inner contour. Keep the bevel and glow understated; avoid a bright neon outline or heavy outer glow. Preserve the current unequal two-column proportions, panel alignment, dimensions, and content layout. The four background exploration previews have been removed and are not part of the app.
- **Overall palette:** Keep the near-black, green-toned direction already established. Avoid introducing unrelated grey/blue-grey surfaces or making the glow/texture stronger than the user-approved reference.
- **Selected / active list items:** Use a consistent, even border on all four edges. Keep border thickness and visual weight uniform; do not add a one-sided inset stripe, heavier left edge, or asymmetric active-state accent. Use the existing brand green `#b5cc46` for the outline where appropriate, with any emphasis kept subtle and balanced.
- **Reference layout:** The user liked the dropdown/menu layout shown in the HTML mockup, but asked to defer any further changes to that layout. Treat it as a saved design reference, not a task to implement now.

Do not make additional visual changes simply because these rules are documented. Make only the specific branding change the user requests, then check the CSS cascade for later overrides before reporting completion.


### Current top-bar layout (user-confirmed)

- The app wordmark is horizontally centred in the top bar.
- The Project dropdown and library-health indicator sit at the right, anchored at the same 25px right margin used by the former Studio version label. They must not be moved inward or allowed to compete with the centred wordmark.
- This layout was corrected by comparing the old version-label position in the backup branch after the user explicitly requested that reference. Treat the current placement as approved; do not adjust it without a specific request.
- Relevant commits: `560e044` (centre wordmark), `fd06213` (intermediate z-index attempt; superseded), `857087a` (correct Project controls placement). The final approved position is in `857087a`.

### New Club Shop live preview panel (user-confirmed)

- In the New Club Shop page's right-hand **LIVE PREVIEW / Club branding** panel, the generated square canvas has a white background behind the preview: `.club-brand-preview-hero.club-brand-preview-generated { background: #ffffff; }`.
- The panel heading now places **Club branding** on the left and **LIVE PREVIEW** on the right. The old **Updating live** pill/status has been removed.
- **LIVE PREVIEW** keeps the existing eyebrow font styling but is enlarged to 16px to match the Club branding heading's text size.
- This is the exact panel around the `clubBrandPreviewRef` canvas in `src/App.jsx`. Avoid changing unrelated preview panels or stale selectors.
- Latest focused commits: `bc6b3b3` (white preview background), `ac390cf` (heading layout/status removal), `ed03e1d` (label size). User confirmed the latest result is correct.

## 4. Styling Workshop — current page map and visual rules

The Styling Workshop is a temporary, isolated visual reference area. It is not an app-wide theme rollout, and its mock-ups must not change production workflow styling or behaviour.

Current workshop navigation and page map:
- **Page 7 — Monolith design system:** the named style guide and component library. It contains PANEL-01 through PANEL-09, TYPE-01 through TYPE-10, CONTROL-01 through CONTROL-10, MEDIA-01 and MEDIA-02, and MOTION-01 and MOTION-02.
- **Page 8 — Page 1 mock:** read-only Monolith recreation of Choose Your Club Shop.
- **Page 9 — Page 2 mock:** read-only Monolith recreation of Select Your Base Garments.
- **Page 10 — Page 3 mock:** read-only Monolith recreation of Review & Export, including the Shop Items sidebar, product canvas and Design Controls sidebar.
- **Page 11 — Page 4 mock:** read-only Monolith recreation of Club Preset Setup; this is separate from the three-stage workflow.

Pages 8–10 reuse the production JSX layout and current club/garment data, with inert/read-only interaction and workshop-only styling. Page 10 uses the composition renderer for the artwork preview without enabling canvas interaction. Page 11 is a separate visual copy and does not invoke production save or edit actions. The workshop navigation is a static preview of the three-stage workflow, with the relevant stage highlighted.

Keep the design-system page scoped to `.page-style-guide-11`. The workflow and setup mock-ups use the shared workshop wrapper and mock-specific selectors (including `.page-style-guide-8 .monolith-live-copy`). Never let workshop styling leak into production Pages 1–4.

Locked Monolith direction:
- Use the brand accent exactly `#b5cc46` for keylines, hierarchy, selected states and important actions. Keep the overall palette near-black and forest/olive; do not introduce a competing bright accent.
- Use quiet typography, deliberate negative space and precise green focus keylines. Keep structural panel corners at 2px.
- Keep counters/badges intentionally pill-shaped and avatars circular; these are deliberate exceptions to structural panel geometry.
- Keep media surfaces flat and distinct from structural panels. In mock Pages 1–3, garment/colourway thumbnail image wells, their immediate parent rows/cards and the product-preview canvas use flat `#090b09` with no gradient. Larger surrounding panels may use the restrained Luminous bevel; left-side panels highlight upper-left and right-side panels mirror the highlight upper-right.
- In the Page 3 mock, outer Shop Items and Design Controls sidebars are flat `#090b09`; nested tool panels use the Luminous bevel, while product image wells, thumbnail rows and the central canvas remain flat near-black. Keep this treatment mock-only.
- Mock Pages 2–3 text-entry fields follow the Page 1 club-list search field: `#090b09` fill, `#30362c` border, 2px corners, `#f0f1ec` text, `#777f70` placeholder and restrained `#454c3e` focus border. Preserve role-specific dimensions. Other control families retain their own styling.
- Selected club tiles use an even four-sided lime outline. Do not add a heavier inset stripe to one edge.
- Standard mock button hover/press feedback reuses the restrained Page 1 START interaction response, but does not inherit the Hero appearance or shimmer. The full START appearance and shimmer remain a distinct Hero treatment.

CONTROL-08 accordion panel toggles are separate square buttons directly below and flush against the panels they control, with no visual gap. They are 95% of panel width and exactly 22px high, centered beneath the panel, with a flat `#090b09` background, 1px `#30362c` border and 2px corners. The lime chevron is CSS-drawn and positioned by its own visible bounds at the true horizontal and vertical centre; the same shape is rotated 180 degrees for the opposite state, avoiding font-glyph alignment differences. Hover uses a brighter lime border/chevron and restrained forest gradient; press uses an inset dark state without movement; keyboard focus remains visible. Apply consistently to Clubs, Shop Garments, Sponsor Logos and Position & Size in both the live Page 3 workflow and its read-only mock. Preserve accordion behaviour and expose state through `aria-expanded` and `aria-controls`.

Motion rules:
- Page entry uses a one-time ease-out fade with a 4px upward settle: heading 240ms, main content 280ms with a 35ms delay. Keep it subtle, avoid bounce/glow/looping, and disable it for `prefers-reduced-motion: reduce`.
- The Page 1 Monolith preview has a restrained one-time entrance and a subtle ambient forest/lime glow with a fine low-contrast dot layer. The START Hero shimmer is a narrow, soft sweep of about 4 seconds on a 10-second cycle, with a quiet pause. These comparison effects are workshop-only and disabled for reduced-motion preferences.
- Apply MOTION-02 sparingly to primary start actions; do not apply it to standard buttons.

The current app JSX has no textarea or radio-group controls. Do not invent standards for unused control families; add a specimen when one is introduced, and ensure every new recurring element family has a named guide reference.

Design references used during the earlier workshop exploration:
- Apple Human Interface Guidelines, Materials: https://developer.apple.com/design/human-interface-guidelines/materials
- W3C WCAG 2.2, contrast minimum: https://www.w3.org/TR/WCAG22/#contrast-minimum
- MDN, color contrast: https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Understanding_WCAG/Perceivable/Color_contrast

## 5. Technology and persistence cautions

- React hooks are used in the app.
- Vite is used for the renderer.
- Electron main process owns portable-library filesystem access.
- IndexedDB database name: `ClubKitStudio`.
- IndexedDB database version: `4` (confirmed in `src/App.jsx` as `DB_VERSION = 4`).
- Existing object stores created by the current upgrade routine: `clubs`, `garments`, `layoutPresets`, and `garmentColours`; each uses `id` as its key path.
- The current `onupgradeneeded` routine creates any of these stores that are missing. It does not currently define indexes or perform record-shape migrations in that routine.

Avoid changing the IndexedDB database name, version, object-store names, key paths, indexes, or persisted data shapes casually. Inspect the current upgrade routine, all database call sites, and backup/restore compatibility before changing persistence. If a schema change is required, plan an explicit versioned migration and test it against existing user data. Keep Electron context isolation and the narrow preload bridge; do not enable renderer Node integration or expose unrestricted filesystem access.

The user's actual background artwork is in `src/assets/`:
- `Background-Element-Bot.png`
- `Background-Element-Mid.png`
- `Background-Element-Top.png`

When importing from the running `src/App.jsx`, paths are relative to that file, for example `./assets/Background-Element-Bot.png`. Do not substitute remote URLs or repository-root reference images for the user's local assets.

## 5. Current desktop image library and catalogue status

The portable library contains:
- `manifest.json` for physical image asset inventory and integrity metadata.
- `catalogue.json` for garment/variant metadata and references to manifest asset IDs.
- `Images/Garments`, `Images/Badges`, `Images/Sponsors`, `Images/Backgrounds`, and `Images/Other`.
- A `Thumbnails` folder.

Existing IndexedDB image fields remain in place for compatibility. Portable-library asset IDs and relative-path metadata are additional references; do not casually remove the transitional image data or change backup/restore behaviour.

Implemented and user-confirmed:
- Garment colour images are copied to `Images/Garments`.
- Club badges are copied to `Images/Badges`.
- Sponsor logos are copied to `Images/Sponsors`.
- Generated club backgrounds are stored as WebP assets under `Images/Backgrounds`; unchanged backgrounds can reuse their existing asset reference.
- Asset records retain stable library asset IDs, original filenames, and relative paths where applicable.
- Automatic `catalogue.json` refresh is triggered from saved garment data after a short debounce when a desktop library is selected.
- The index preserves garment/variant IDs and references image assets by ID. It excludes image bytes, editor placement, club/project records, and absolute paths.
- Unresolved variant image references are explicitly reported rather than silently ignored.
- User tested that `catalogue.json` is created, existing garments are listed, newly added garments appear, and deleted garments disappear.
- A few old test garments created before library ingestion had missing library asset IDs. The user deleted and recreated those test listings through the normal upload workflow; this resolved the reported library issue.
- A compact health indicator shows green (up to date), orange (working), or red (issue).
- Verification is run after relevant deletions and on library issues. Clicking the red indicator reruns verification.
- Hovering the health indicator exposes an **Open library log** option. The log records unresolved catalogue references and verification failures. The user opened the log and used it to identify the old test garment references.

Important safety rules:
- Do not automatically delete unassigned or unreferenced image assets.
- Any future cleanup must report first, re-check references immediately before deletion, and require explicit confirmation.
- Do not let catalogue-index refresh failures block or roll back the underlying IndexedDB garment save.

Key implementation commits on `main`:
- `3cedbe5` — sponsor and generated-background portable-library ingestion.
- `04a0569`, `76d5ed0`, `29b65d1` — catalogue writer, preload bridge, automatic index refresh.
- `33757fa` — original portable catalogue specification.
- `63e5a8c`, `e17a71e`, `1943a95`, `ee8d4ea` — verification after deletions / retry guards.
- `288c99a`, `06c1198`, `64c543b`, `ec91e46` — compact health indicator and UI refinements.
- `16ad70a` — diagnostic library log viewer.

Recent UI commits on `main` include `560e044` (centred wordmark), `857087a` (approved Project-menu position), `bc6b3b3` (white New Club Shop preview background), `ac390cf` and `ed03e1d` (live-preview heading cleanup). The current code baseline is therefore newer than the portable-library commits listed above. Always inspect the latest branch head and relevant source before coding.

Portable catalogue technical details and current behaviour: `docs/PORTABLE_CATALOGUE_SPEC.md`.

## 6. Agreed future Admin Catalogue plan — not implemented

The user has agreed the direction, but is currently collecting QOL ideas and has not authorised implementation yet. Full requirements are in `docs/ADMIN_CATALOGUE_PLAN.md`.

Key decisions:
- A listing represents one garment/product, not an e-commerce listing.
- Simple add workflow: garment name; assign sports/types; add colours and upload one front image per colour; select a default display image; enter one SKU and one shared GBP price; save.
- Listings can be edited and deleted.
- Each listing has a colour list; colours can be added or deleted. Naming conventions are standardised before upload; no colour renaming is planned initially.
- One front-facing image per colour for now. Rear/additional views are deferred.
- A listing can be assigned to multiple sports and garment types without creating duplicate listings.
- Dynamic two-level categories: sport (e.g. Football) and garment type under that sport (e.g. Shirt, Shorts, Socks, Goalkeeper).
- Duplicate category names should be checked when creating categories.
- Category changes/removal must not damage or delete products. Deleting a category removes only its assignments; products and their data remain.
- One SKU per listing (not per colour), unique across listings; block duplicate SKUs.
- One shared GBP price per listing, applying to all colours. Prefer storing money as integer pence.
- Future price maintenance is likely an occasional manual SKU/price spreadsheet (perhaps annually), not automatic website synchronisation. Match SKUs, prepare a review report, flag unknown/duplicate/ambiguous entries, and require approval before applying price changes.
- Deletion safeguards: confirm listing/category/image deletion; check references; explain impact; allow explicit override when linked references exist, with clear warning and deliberate confirmation. Never silently break shared references.
- No stock levels, quantities, sizes, automatic website sync, e-commerce ordering, or checkout.
- Descriptions, tags, and richer metadata are deferred until the user decides what is needed.

## 7. Future webapp ideas — separate from desktop QOL and Admin Catalogue

The user has started a separate future-webapp ideas notebook. See `docs/WEBAPP_FUTURE_IDEAS.md`.

Current note:
- Possible activity tracker / analytics dashboard for a future website-hosted webapp.
- Useful metrics could include most-viewed products, colour/category popularity, low-attention listings, and trends over time.
- Consider privacy, consent, data minimisation, and retention when the idea is revisited.
- This is a future idea only. Do not add tracking or analytics to the current desktop app.

## 8. Agreed final-delivery target — standalone Windows installer

The user has explicitly agreed that the finished product should be delivered as a standalone Windows application. A person using the installer on a clean Windows PC must not need Node.js, npm, VS Code, GitHub Desktop, or other development tools.

Planning requirements:
- Package the Electron app, built Vite renderer, main/preload processes, runtime dependencies, required resources, and native modules (including Sharp) into a Windows installer.
- Inspect the existing `electron-builder` dependency/configuration and use a single clear packaging route. Check whether `electron-winstaller` is actually used before retaining or removing it.
- Provide a normal install/launch experience (Start menu and preferably desktop shortcut); keep development commands separate from end-user use.
- Keep the portable image library outside the application installation. Install, upgrade, repair, and uninstall must not silently overwrite or delete the user's library.
- Test on a clean Windows PC/environment with no Node.js/npm or development tools installed. Verify launch, key app workflows, image processing, portable-library access, upgrade/reinstall, uninstall, paths with spaces, and libraries on another drive.
- Consider code signing and SmartScreen behaviour before public distribution; keep signing secrets out of the repository.
- Define versioning and a repeatable installer/release process.
- Do not claim the standalone build works until the clean-PC installation and regression checks have actually passed.

No packaging implementation has started yet. Full checklist and release considerations: `docs/STANDALONE_RELEASE_PLAN.md`. This is a final-delivery workstream, not permission to start implementation immediately.

## 9. Development updater — current status and next-session guidance

- A development-only updater is active on `main` in `scripts/dev-updater.ps1`. It checks GitHub every 60 seconds, fetches `origin/main`, and only runs `git pull --ff-only origin main` when the local branch is `main`, the working tree is clean, and no detected Git operation is in progress. It never resets, stashes, deletes project files, or accesses the portable image library.
- The app is launched on the user's Windows machine with `npm.cmd run app`. This starts Vite, Electron, and the updater together.
- The user successfully ran the updater on Windows. Terminal output confirmed Git was found through the GitHub Desktop bundled installation and that the check completed with `Already up to date.`.
- Renderer React/CSS changes should hot-refresh through Vite after the updater pulls them. Changes to Electron main/preload files require restarting Electron. Changes to dependency manifests require manual `npm install` and an app restart; the updater warns about these cases and does not perform them automatically.
- The user asked about GitHub-triggered/push-notification updates, but decided to leave the current 60-second polling setup as it is for now. Do not implement a notification service, webhook listener, or other push mechanism unless the user asks.
- A Styling Workshop heading CSS test was committed to `main` as `575b25d51e3b890f46ed3d331de9135c0e6a3098`: the existing “STYLING WORKSHOP” heading has a rainbow gradient. The user was asked to allow up to 60 seconds for the updater and Vite HMR; confirmation that it appeared locally is still pending.
- The updater uses ordinary Git fetch/pull rather than GitHub's REST API for its periodic checks. Do not promise unlimited traffic: GitHub fair-use/abuse protections, connectivity, and transfer size still apply.
- The existing backup `backup/pre-auto-updater-2026-12-17` is the pre-updater restore point. Never create, update, move, overwrite, or replace a backup branch without the user's explicit permission for that specific action.
- The user is also collecting QOL ideas; do not start unrelated work. Keep future desktop Admin Catalogue requirements in `docs/ADMIN_CATALOGUE_PLAN.md`, website-only ideas in `docs/WEBAPP_FUTURE_IDEAS.md`, and portable-library implementation details in `docs/PORTABLE_CATALOGUE_SPEC.md`.
- Inspect the latest `main` source and current saved data structures before future code changes. Update this document when durable decisions or implementation status materially change; keep it concise and do not append raw chat transcripts.


## Temporary styling workshop

- A temporary in-app Styling Workshop is available from the top-left of Page 1. It is a visual reference page, not a permanent workflow stage.
- The workshop names the existing panel families and shows representative examples using their current classes. It excludes the Design page's editor panels.
- Typography samples document existing CSS text treatments. There are currently no separate persisted/user-managed text preset records; do not imply otherwise.
- Use the reference names (PANEL-01 onward and TYPE-01 onward) when discussing styling decisions.
- Agree styles on the workshop page before applying them across the app. Keep rollout and CSS cleanup separate: remove selectors only after confirming they are unused and the relevant screens have been checked.


- Styling Workshop readability pass: page and section headings, panel sample names, reference IDs, explanatory notes and footer copy have been brightened/enlarged within the workshop scope only. The rainbow title experiment was replaced by a clear white title; live typography specimens remain representative of their intended text treatments.

- Aegis and Canopy were removed from the Styling Workshop at the user's request. The fourth workshop option is now a Page 1 · Monolith mock-up, as a separate visual mock-up in the workshop, not a route to the production Page 1. It is scoped to page-style-guide-8 and does not alter the production Page 1 styling.


### Page 1 · Monolith ambient motion comparison (workshop only)

- The standalone Page 1 Monolith preview combines a very subtle, slowly shifting forest/lime ambient glow with a fine, low-contrast scrolling dot pattern layered above it. The effects keep the original restrained intensity.
- The preview's START control has a restrained shimmer sweep lasting approximately 4 seconds in a 10-second animation cycle, leaving a quiet pause between passes.
- All comparison effects are scoped to `.page-one-ambient-comparison` / `.page-style-guide-8`; production Page 1 is unchanged.
- Disable the background and button animations under `prefers-reduced-motion: reduce`. Keep the existing brand accent exactly `#b5cc46`; do not increase brightness or add glow elsewhere.

- The Start-button shimmer is approved as a reusable action treatment and documented in the Style Workshop as MOTION-02: a narrow, soft sweep of about 4 seconds, repeating on a 10-second cycle with a quiet pause. Use sparingly on primary start actions and disable for `prefers-reduced-motion: reduce`.


## 5. Styling Workshop — Monolith workflow recreations (2026-12-17)

The workshop retains Page 7 Monolith and Pages 8–10 as read-only recreations of the three production workflow screens:
- Page 8 reproduces the live Page 1 / Choose Your Club Shop layout.
- Page 9 reproduces the live Page 2 / Select Your Base Garments layout, including the complete garment library, list management, colour upload/list and selection panels.
- Page 10 reproduces the live Page 3 / Review & Export layout, including the shop-item sidebar, product canvas, export panel and design-controls sidebar.

The mock-ups reuse the production JSX layout structure and current club/garment data. Their three-stage navigation is a static workshop-only bar with the correct stage highlighted. The copied main content is marked inert/read-only so its controls cannot invoke production actions or mutate IndexedDB. Page 10 uses the existing composition renderer to display the current garment artwork without enabling canvas interaction.

All styling overrides are scoped to `.page-style-guide-8 .monolith-live-copy` / the workshop page wrapper and use the approved Monolith palette, including `#b5cc46`. Do not alter the production Page 1–3 layouts or the locked Monolith reference styling when refining these workshop copies.

The user-approved product-image surface rule for the Monolith workflow mock-ups is locked: garment and colourway thumbnail image wells **and their immediate parent rows/cards** use a flat near-black `#090b09` surface with no gradient. This includes garment/colourway rows in the library and edit lists, plus the product-preview canvas. Do not let a Luminous panel gradient bleed into an image well or its thumbnail-row/card parent. Keep gradients on the larger surrounding panels: left-side panels highlight at the upper-left, while right-side panels mirror the highlight to the upper-right. This is a documented Monolith styling rule; do not extend it to production pages without a separate request.

The user-approved Designer sidebar treatment for the Styling Workshop Page 10 mock-up is now locked: both outer toolbars/sidebars (Shop Items and Design Controls) use a flat near-black `#090b09` surface. Their nested tool panels use the Luminous bevel gradient: the left Shop Garments panel has its highlight at the upper-left, while the right Sponsor Logos and Position & Size panels mirror the highlight to the upper-right. Keep this treatment scoped to the read-only mock-up; do not apply it to the production Designer page unless separately requested.

The Monolith panel geometry is locked to square 2px corners for structural panels and nested management/upload/inspector surfaces in the read-only Page 2 and Page 3 mock-ups. Preserve the approved Page 3 flat outer sidebars, Luminous bevel treatment on nested panels, and flat near-black product image wells, thumbnail rows and central canvas. The subtle rim/glow is part of the larger panel treatment, not the image surfaces. This is mock-up-only styling; do not change production workflow panels.

Monolith mock Pages 2 and 3 text-entry fields follow the Page 1 club-list search field as their shared reference: near-black #090b09 fill, #30362c border, 2px corners, #f0f1ec text, #777f70 placeholder, and the same restrained focus border (#454c3e) without a glow. Preserve each field's established dimensions and layout. Dropdowns, range sliders, checkboxes, colour pickers and file inputs retain their own control styling. Scope this rule to the mock pages; do not alter production workflow fields or Page 1.

The Page 7 Monolith Style Guide contains CONTROL-01 through CONTROL-10 specimens for text entry, select/checkbox, range/colour, file upload, action buttons (primary, secondary, Hero, utility and destructive), workflow navigation, count/health status, disclosure/accordion, ON/OFF toggle and the Project menu/popover. It also contains MEDIA-01 and MEDIA-02 specimens for flat garment thumbnail/product-canvas surfaces, club avatar identity and colour swatches. Maintain representative default, selected, focus, disabled and open/closed states where relevant. PANEL-01 through PANEL-09, TYPE-01 through TYPE-10, MOTION-01 and MOTION-02 remain the other reference groups. Keep counters/badges intentionally pill-shaped and avatars circular; these are deliberate exceptions to the 2px structural panel geometry. Keep media surfaces flat and distinct from the Luminous panel finish.

Accordion panel toggles (CONTROL-08) are separate square buttons directly below and flush against the bottom edge of the panels they control, not strips built into the panel. There must be no visual gap between the panel and its button. Make each toggle slightly shorter (22px minimum height) and 95% of the panel width, centered beneath the panel. Keep the #b5cc46 arrow centered horizontally and vertically. Use a flat #090b09 background, 1px #30362c border and 2px corners. Hover and press reuse the established Monolith button interaction: brighter lime border/arrow with a restrained forest gradient on hover, inset dark press state without movement, and a visible keyboard focus ring. Apply consistently to Page 3's Clubs, Shop Garments, Sponsor Logos and Position & Size panels in both the live workflow and the read-only mock. Preserve the accordion open/closed behaviour and expose the state with aria-expanded / aria-controls.

The current app JSX has no textarea or radio-group controls. Do not invent standards for unused control families; add a specimen when one is introduced, and make sure every new recurring element family has at least one named guide reference.




Monolith workshop interaction and club-list rules:
- The club cards in the read-only Page 1 mock-up use the same dark forest gradient as the live Page 1 club cards, including a slightly brighter selected-card gradient. Apply this only to club listing cards; garment/product image wells and their parent rows/cards retain the approved flat near-black `#090b09` treatment.
- Standard button hover and press effects in Monolith mock-ups reuse the live Page 1 START button's interaction response: a brighter lime hover border/text with a subtle forest gradient, plus a small pressed movement and inset shadow. These are interaction effects only; preserve each button's existing resting appearance. Scope this behaviour to the Monolith workshop mock-ups only. It is not the default behaviour for buttons across the app.
- The complete START action appearance (lime outline/text, Poppins weight/letter spacing, and the slow shimmer) is a distinct **Hero** button treatment, identified in the mock-up by `.monolith-button-hero`. Do not apply the full Hero appearance or shimmer to standard buttons.


Page 11 remains a separate read-only Monolith visual copy of Page 4 / Club Preset Setup. It is not one of the three-stage workflow screens.


## 10. Live Monolith style rollout — reference map (2026-12-17)

The live production workflow now uses the approved Styling Workshop references below. These are explicit source-of-truth mappings for future UI decisions; keep the reference labels and update this map when a reusable treatment is transferred or changed. All production selectors exclude `.page-style-guide-11` and `.page-style-guide-8`, so the guide and read-only mock-ups remain unchanged.

- **Page 1 / Choose Your Club Shop**
  - Club library panel → **PANEL-01 / Club Library Panel** (Luminous bevel, upper-left highlight).
  - New Club panel → **PANEL-02 / Action / Create Panel** (same family, mirrored upper-right highlight).
  - Edit and rename actions throughout production pages → **CONTROL-05, fourth specimen / utility button** (the Undo example).
  - Delete/remove actions throughout production pages → **CONTROL-05, fifth specimen / destructive button**. Preserve each control's existing size and placement while using the destructive palette.

- **Page 2 / Select Your Base Garments**
  - Main garment library/content panel → **PANEL-03 / Standard Content Card**.
  - Garment and colour rows, thumbnails and image wells → **PANEL-04 / Garment Row Card** plus **MEDIA-01** flat-image rule: near-black `#090b09`, no panel gradient.
  - Manage Garment List → **PANEL-05 / Inline Management Panel**.
  - Right-side garment detail/inspector → the Page 9 mock's mirrored upper-right Luminous panel treatment.
  - Upload dropzones/cards and remaining panel/control treatments → copied from the matching Page 9 mock selectors. Keep image wells and their immediate rows flat.

- **Page 3 / Review & Export**
  - Full Export bar → the saved **Page 10 mock's `preview-export-panel`** treatment (Luminous panel finish).
  - Zoom, Undo, Redo and Reset controls → the saved **Page 10 mock's utility-control treatment**, matching CONTROL-05's fourth specimen where applicable.
  - Accordion/collapse buttons → existing locked CONTROL-08 treatment. Do not modify as part of this rollout.

- **Page 4 / Club Preset Setup**
  - Club details, Club artwork and Team colours form cards → **PANEL-06 / Setup Form Card** as the shared base.
  - Live branding preview → **PANEL-07 / Live Preview Panel**; keep the preview canvas white.
  - Upload boxes → saved Page 11 mock's `.club-setup-upload-card` surface treatment (dark `#0c0f0c`, `#30362c` border, 2px corners).
  - Reference clarification: the Page 7 guide currently labels **PANEL-09** as **Empty State Panel**, not an upload-box specimen. The upload-box mapping above therefore uses the actual saved Page 11 upload-card mock rule rather than mislabelling PANEL-09.

The temporary diagnostic magenta review outlines have been removed after the references were supplied. Keep workshop/mock pages intact until the user explicitly approves their cleanup. No IndexedDB, project data, or portable image-library behaviour is changed by this CSS rollout.


### Page 1 live Club Library refinements (2026-12-17)

- Live club cards use a wider minimum grid track (270px on desktop) and a compact 69px overall card height built around the 47px badge image container. Copy and action affordances must remain within that badge-height row.
- Per-card Edit buttons are removed. The Club Library panel toolbar owns the **EDIT CLUBS** action; it opens a simple club-name picker, and choosing a club opens the existing Page 4 Club Setup editor via `openClubSetup(club)`.
- Per-card Delete remains in the lower-right corner, reduced to a 17px square. The X is drawn with centred CSS pseudo-elements on `.workflow-delete-x`, not a text glyph, for consistent alignment.
- These changes apply to the live Page 1 only. The inert Page 8 workshop copy must remain unchanged.


### Page 1 Club Library card sizing follow-up (2026-12-17)
- Keep the existing Page 1 Club Library card layout and overall styling.
- Increase the live club badge frame from 47px to 56px.
- Increase the club name and garment-count text to 19px and 14px respectively (approximately 60% larger than the previous 12px / 9px treatment).
- Remove the selected-club checkmark; selected state remains communicated by the card styling.
- Keep the delete control on each card, vertically centre it, inset it 8px from the right edge, and increase it from 17px to 22px with the CSS-drawn X.
- Scope these refinements to the live Page 1 Club Library, leaving Page 8 workshop mock-ups untouched.


### Live workflow polish — Page 1 and Page 2 (2026-12-17)
- Page 2's “SELECT YOUR BASE GARMENTS” heading is explicitly white in the live workflow.
- The live 1–2–3 workflow navigation uses a lime underline for the active stage instead of a filled/bordered active button. Number markers remain visible; completed stages retain their completion treatment. Styling Workshop/mock-up navigation is excluded.
- Page 1's “Continue to garments” action is restored as a standalone action row between the page heading and the club panels, right-aligned on wider screens and full-width on small screens. It remains disabled until a club is selected and uses the established primary garment action styling.


### Page 1 continue hero refinement (2026-12-17)
- “Continue to garments” now renders only while an active club is selected; it is removed from layout entirely when no club is selected.
- The action uses the Monolith hero treatment: thin lime outline, dark angled gradient, restrained diagonal shimmer, and the existing 10-second shimmer loop. The loop is phase-shifted so the button appears during its first sweep when it mounts after club selection.
- The two-line label is centred, with “Continue” intentionally larger than “to garments” so the lines read as a balanced lock-up; the arrow is kept separate.
- The button's left edge aligns with the left edge of the New Club panel by matching the Page 1 content grid width, column proportions and gap. On narrow screens both use the single-column layout.


### Page 1 action and initial selection follow-up (2026-12-17)
- The live Page 1 “Continue to garments” Hero button is 70% of its previous column width, retaining its left alignment with the New Club panel.
- The New Club panel's START action uses the same lime-outline, dark-gradient Hero treatment and MOTION-02 shimmer as Continue, while retaining its existing 41px minimum height and full panel width.
- A fresh studio load no longer auto-selects the first saved club. Page 1 opens with no active club; selecting a club explicitly reveals Continue to garments. Existing saved clubs and all IndexedDB records remain untouched.


### Page 1 action-row layout correction (2026-12-17)
- Keep the Page 1 action-row container in the layout at all times, reserving a consistent 58px row whether or not a club is selected. The title-to-Club-Library spacing therefore stays constant as Continue appears/disappears.
- Match the action row's desktop grid columns to the Club Library/New Club panel grid. The 70%-width Continue button is right-aligned within the New Club column so it sits in line with that panel rather than drifting left.


### Page 1 Continue button centring follow-up (2026-12-17)
- Keep the 70%-width Continue to garments Hero button centred horizontally within the New Club panel's matching grid column on desktop and mobile. The action row remains reserved when no club is selected, preserving title-to-library spacing.


### Page 2 Customise Garments Hero action (2026-12-17)
- The live Page 2 “Customise Garments” action uses the same two-line Monolith Hero styling and restrained shimmer as Page 1's “Continue to garments” button.
- Render the action only when at least one garment colourway with an image is selected in the active club shop (`shopExportCount > 0`). Do not show a disabled placeholder when no garment colour is selected.
- Keep the action in the Page 2 heading row at its established right-side position. The inert Page 9 workshop recreation remains unchanged.


### Page 2 heading and Hero-slot stability (2026-12-17)
- Keep the Page 2 heading container on the same 1420px content axis as the Select Garments library panel, so the title's left edge stays aligned with that panel.
- Reserve a fixed 190px-wide, 58px-high action slot in the heading row at all times. When no valid garment colourway is selected, hide the slot with visibility rather than removing it from layout; when selected, show the existing Customise Garments Hero button in the same position.
- The Hero button's size and right-side position remain unchanged. Showing/hiding it must not shift the title, heading, or garment panel.


- Page 2 Hero button follow-up: shift the visible button 10px to the left with a transform, leaving the reserved action slot and all surrounding layout dimensions unchanged. This leftward adjustment supersedes the earlier rightward nudge.


## Admin Area and workshop cleanup (2026-12-17)

- The Monolith Styling Workshop is retained as the single style reference page and is opened from **Project → Admin Area**.
- The Admin Area menu entry sits directly below the **STUDIO 1.4** version marker and deliberately reuses its muted text styling rather than looking like a conventional button. It remains a real, keyboard-focusable button and closes the Project menu before opening the workshop.
- The four read-only workflow mock-up routes (Page 1 through Page 4) have been removed from the rendered app and from the workshop's page switcher. The live workflow and the full Monolith design-system examples remain intact.
- The old Page 1 in-layout workshop shortcut has been removed. The Admin Area is now the single entry point.


## Page 1 title group and action-slot stability (2026-12-17)

- Treat the Page 1 heading and supporting sentence as one visual group, with equal top and bottom padding from the existing Page 1 spacing token. The stage's top padding is carried by the heading container; individual title/subtitle vertical offsets are removed.
- The Continue action stays in a permanently reserved 58px row below the heading. The row has a fixed height (not just a minimum height), so rendering the button cannot increase its dimensions or move the title or Club Library content.
- Keep the existing action alignment and button styling. This applies to the live Page 1 only; Styling Workshop examples and other workflow pages are unaffected.


## Temporary Page 1 layout debug outlines (2026-12-17)

**Temporary — remove after the user finishes the layout review.** All diagnostic rules are grouped at the very end of `src/App.css` between the comments `TEMP PAGE 1 LAYOUT DEBUG — REMOVE THIS ENTIRE BLOCK` and `END TEMP PAGE 1 LAYOUT DEBUG`.

- Bright magenta (`#ff00ff`) outlines expose the live Page 1 stage, title group, reserved action row, two-column Club Library/New Club content grid, left list area and panel, toolbar, scroll viewport, club-card grid, individual club cards, and right New Club panel.
- The rules are scoped away from the Styling Workshop pages.
- This is visual-only instrumentation: it uses CSS `outline` / `outline-offset` only. No margins, padding, dimensions, display, positioning, grid/flex settings, DOM, state, or application data are changed.
- To remove the diagnostics, delete the single marked temporary block at the end of `src/App.css`; also remove this documentation section. Do not remove unrelated Page 1 layout rules.


---

## Multi-chat collaboration and task coordination

These rules apply whenever more than one ChatGPT conversation or assistant is involved in ClubKit Studio.

### User authority and scope

- The user is the decision-maker. A discussion, suggestion, issue, plan, or handover is not permission to implement it.
- Make only the changes the user explicitly requests. Do not add features, redesigns, refactors, spelling/style changes, or other improvements without approval.
- Preserve the user's wording and established spellings in UI text and project documentation. Correct obvious typos in newly authored documentation, but never silently rewrite user-facing product wording.
- If the request or intended behaviour is unclear in a way that affects implementation, stop and ask one focused question.
- Before editing, inspect the latest `main` and the relevant files. Check this context document, the relevant specification, and `AI_HANDOVER.md` when it contains an active task.

### One implementation owner at a time

- Use a controlled collaboration model by default: multiple chats may research, inspect, review, or propose ideas, but only one chat/assistant should implement changes at a time.
- Before implementation, record the active task in `AI_HANDOVER.md`, including its owner/chat, objective, approved scope, files expected to change, current branch and starting commit.
- The implementation owner must check the handover before editing. If another task is marked active, do not edit overlapping files or take over the task; coordinate with the user first.
- A second chat may independently review or test, but must not edit files owned by the active implementation task unless the user explicitly approves a handover or shared edit.
- When work is paused or completed, update the handover with the actual result. Do not leave a task marked active after it has finished.

### Task definition and GitHub Issues

- GitHub Issues is the shared task list and ownership record. Do not create a second task board in a Markdown file.
- Use one issue for each distinct implementation task or tracked investigation. Keep unrelated requests separate.
- Before starting implementation, make sure the issue states:
  - the problem or requested outcome;
  - the exact approved scope and explicit exclusions;
  - relevant screens, behaviours, or files where known;
  - acceptance checks / how completion will be verified;
  - dependencies or known risks;
  - the person or assistant taking ownership, where GitHub assignment is available.
- Use issue comments for progress, decisions, review findings, and handover links. Keep the issue open while work remains; close it only when the agreed acceptance checks are complete or the user decides not to proceed.
- Search existing open issues before creating a new one. Do not create duplicate issues, labels, milestones, or projects without a clear need and user approval where the change would alter repository organisation.
- A GitHub Issue records and coordinates approved work; it does not itself authorise implementation. The user's explicit instruction is still required.
- For a small one-off request, an issue is optional if creating one would add more overhead than value. The handover must still be used when multiple chats could overlap.

### Branch and local workflow protection

- `main` remains the active development and test branch under the current workflow. Do not introduce feature branches, pull-request requirements, branch protection, or a different merge process unless the user explicitly approves a workflow change.
- Preserve the existing development updater and GitHub Desktop workflow. Do not modify updater/sync scripts as part of ordinary feature work.
- Follow the explicit-permission backup rule in Section 2. Never create or alter a backup branch without approval for that specific backup action.
- Never force-push, reset, overwrite local work, or alter backup branches. If the remote state or working tree is uncertain, stop and explain.
- Keep commits focused and descriptive. Report the exact commit SHA, changed files, checks actually run, and anything the user needs to do locally.

### Completion and handover

- Update `AI_HANDOVER.md` with the final status, commit SHA, files changed, tests/checks performed and results, outstanding work, and any follow-up issue.
- Clear the active-task status when the task is complete or formally handed back.
- Do not claim that code was run, built, or tested unless it actually was.
- When another chat takes over, it must independently inspect the latest repository state rather than relying only on the previous chat's summary.


### Page 4 final banner refinement (2026-12-19)

The latest Page 4-only follow-up darkens the presentation-only banner base to a near-black OKLCH derivative, scales down the ambient glow/trail textures to show more swirls, enlarges the existing three-PNG composite by 20% while retaining tint/order/position, removes the “Selected for your club” eyebrow, adds top breathing room before “Explore the collection”, and sets its supporting body copy to Poppins weight 500 (TYPE-06). The original club primary colour remains unchanged and continues to drive the glow. Page 1/2 styling and motion are untouched.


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


### Admin Catalogue direction update (2026-12-21)

- The user will first build up a good garment image library. Admin Catalogue/menu work is deliberately deferred until that library is in good shape.
- Keep image assets independent of website SKUs and prices, using stable internal image IDs. Add website SKUs later as external references on garment styles/listings.
- The user's main catalogue requirement is easy annual updates to garment-style base prices. One base price is shared across all colours in the initial design; no per-colour pricing or SKU.
- Plan for direct price editing and an optional SKU-matched spreadsheet update with a preview, exception reporting and explicit user approval before changes.
- Page 4 / Customer Shop Preview should ultimately read the latest base price from the catalogue, so annual price changes flow into future previews without editing each club separately.
- `docs/ADMIN_CATALOGUE_PLAN.md` is the detailed planning source. This is planning only: do not start Admin Catalogue implementation until the user explicitly says they are ready, after the image library has been built out.
