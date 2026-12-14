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

The user's local workspace is named `ClubKitStudio`. The Vite error previously showed the running entry file at:

`C:/Users/Conno/ClubKitStudio/src/App.jsx`

The three real background image assets are in the user's local project at:

`ClubKitStudio/src/assets/`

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

## 5. Current status

### Recently completed
- Replaced the New Club Setup background-upload control with an automatically generated brand background preview.
- The preview uses the three square background template layers: bottom and top tinted with the first kit's primary colour; middle tinted with the first kit's secondary colour.
- The uploaded club badge is composited into a circular white-backed badge at the top-left of the generated preview.
- The generated preview is rendered to a square 1200×1200 canvas and displayed at 1:1 under the existing Club branding live preview. It redraws when the club draft changes, including badge and kit colour edits.
- Related commits: App.jsx `217f5f7ca1a268eba11c63d70bb4e3645fd0c296`; App.css `acc2ffc2dbdc57b0f6dcc507f64f0b7fba0f824a`.

- Fixed the background image import paths to use the local `src/assets` location relative to the running `src/App.jsx`.
- The latest relevant GitHub commit recorded in this conversation is `798f468a77dff2d2fd336b53ee7220d00ac92242`.
- User reported that the image-path issue appeared fixed.

### Alternative full-app redesign (not activated)
- Created `AppRedesign.jsx` as a separate copy of the current complete React application, retaining the existing application logic, state, workflows, IndexedDB persistence, image handling, placement tools, undo/redo, backup/restore, and export behaviour.
- Created `AppRedesign.css` as a separate stylesheet. It includes the existing component styling plus a clean, light visual system: white surfaces, restrained green/lime accents, clearer hierarchy, softer borders, more spacious controls, and a product-focused editor treatment.
- `App.jsx` and `App.css` were not changed for this redesign. The redesign is not wired into the app entry point and will not become active unless the user chooses to switch to it.
- To try it later, the app entry point can import the default component from `./AppRedesign.jsx` instead of `./App.jsx`. Keep both files and their CSS together.
- Design references reviewed: CLICK-KIT sports customisation UX (https://www.onioncreative.com/our-work/click-kit); Nike uniform customisation workflow (https://fuselabcreative.com/our-projects/nike/); Macron kit customiser flow (https://www.macron.com/en/my-kit); Unmade kit designer (https://www.unmade.com/solutions/kit-designer). The redesign uses general interaction principles from these references, not copied branding or assets.
- This alternative has not yet been run in the user's local Vite environment or visually QA-tested across screen sizes. Treat it as a first-pass redesign for user review, not a verified release.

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
