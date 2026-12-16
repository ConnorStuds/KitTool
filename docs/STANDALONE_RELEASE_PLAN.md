# Standalone Windows Release Plan

Status: agreed final-delivery requirement / planning only. No packaging or installer implementation has been started or verified yet.

## Goal

Deliver ClubKitStudio as a normal standalone Windows application. A person installing the finished app on a clean Windows PC must not need to install Node.js, npm, VS Code, GitHub Desktop, or any development tools.

The user should be able to download the installer, run it, install ClubKitStudio, and launch it from the Start menu or a desktop shortcut.

## Packaging approach

- Use the existing Electron desktop architecture and assess the existing `electron-builder` dependency as the primary packaging route.
- Produce a Windows installer (likely an NSIS installer, subject to checking the current Electron Builder configuration and choosing suitable install behaviour).
- Bundle the built Vite renderer, Electron main process, preload bridge, Electron runtime, application dependencies, and required resources.
- Ensure native/runtime dependencies such as Sharp are packaged for the supported Windows architecture and work after installation.
- Add/confirm application name, version, publisher/product metadata, application icon, installer branding, and output locations.
- Add clear package/build scripts and configuration so a release can be reproduced consistently.
- Check whether `electron-winstaller` is still used or is merely a leftover/transitive package before deciding whether it is needed. Avoid maintaining two competing packaging paths.
- Keep development commands (`npm run app`) separate from the end-user installation experience.

## Portable library and user-data protection

The portable image library is user data and must remain separate from the installed application. During development, keep the app and library independently manageable; do not combine them into one install/package yet.

- Do not package the user's live library inside the installer.
- Do not place the library inside an application folder that may be replaced during upgrades or removed during uninstall.
- Preserve the existing user-selected library location and the current manifest/catalogue/image structure.
- Confirm that installing, upgrading, repairing, or uninstalling ClubKitStudio does not silently delete or overwrite the portable library.
- Confirm first-run behaviour on a clean PC, including selecting or creating a library and handling a library stored on another drive.
- Keep application binaries/resources and user-owned library data clearly separate.

### New-PC library connection requirements (planned; not implemented)

When the app and portable library are installed or copied separately on a new PC, provide a safe way to identify and connect the existing library. The library should remain a separate folder for now, rather than requiring a ZIP/archive import. The connection flow must cover:

1. **First-run onboarding:** clearly explain that the app needs an image library and offer the relevant next step.
2. **Find an existing library:** let the user browse to and select the separately stored library folder on any suitable drive.
3. **Identify before connecting:** show the selected folder and useful library details, including its library ID, asset count, and verification status, before committing to use it.
4. **Separate connect from create:** make it unmistakable whether the user is connecting an existing library or creating a brand-new empty one.
5. **Explicit confirmation and protection:** require confirmation before connecting/creating; never create a fresh manifest in a folder that appears to contain an existing but unrecognised library, and do not overwrite or discard existing library data.

These are planning notes only. Do not implement this flow until the user explicitly asks. Work on it as a focused, incremental task.

## Release build and verification checklist

Before calling the standalone release ready:

1. Inspect the current Electron main/preload setup, Vite build output, package dependencies, app entry points, and any existing packaging configuration.
2. Configure a reproducible production build and Windows installer.
3. Build the installer from a clean, up-to-date checkout and confirm all required files and native dependencies are included.
4. Test installation on a clean Windows PC or clean Windows environment with no Node.js/npm or development tools installed.
5. Launch from the installed shortcut and verify normal startup without a development Vite server.
6. Exercise key workflows: create/open a project, load and save garments, use image processing, and read/write the portable library.
7. Test upgrade/reinstall over an existing installation and confirm the portable library and its contents remain intact.
8. Test uninstall and confirm it removes the application as expected but leaves the separately stored portable library untouched.
9. Check paths containing spaces and a library located outside the system drive.
10. Record the tested Windows version/architecture and installer version. Do not claim clean-PC compatibility until this test has actually passed.

## Signing and distribution

- Investigate code signing before public distribution. A trusted code-signing certificate can reduce Windows SmartScreen warnings and improve user confidence, but certificate procurement and signing are a release/distribution decision, not a prerequisite for the first internal installer test.
- Define version numbering and a repeatable release process.
- Decide where installers and release notes will be published.
- Keep signing credentials and other secrets out of the repository and build logs.

## Out of scope for the first packaging task

- Do not change the current app architecture just to package it.
- Do not add an automatic updater unless separately agreed.
- Do not change portable-library storage or migration behaviour without inspecting and testing existing data.
- Do not treat a successful development launch (`npm run app`) as proof that the installed standalone build works.

## Working approach

Implement this only when the user is ready to move towards finalising the app. Work in small steps: first inspect the current packaging setup, then configure the installer, then test it on a clean PC. GitHub `main` remains the source of truth, and report exact commits and what has or has not been tested.
