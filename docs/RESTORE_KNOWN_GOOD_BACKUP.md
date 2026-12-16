# Restoring the known-good version

The permanent pre-portable-library code snapshot is kept on this Git branch:

`backup/known-good-before-portable-library-2026-12-16`

Its commit is `60e62be0dd88ea9230eb8147310ab0431bac00c8`.

## Restore it into a separate folder (recommended)

This leaves the current `main` version untouched:

```powershell
git clone --branch backup/known-good-before-portable-library-2026-12-16 https://github.com/ConnorStuds/KitTool.git ClubKitStudio-known-good
cd ClubKitStudio-known-good
npm install
npm run app
```

The folder will contain the source code exactly as it was at the saved commit. Keep using the current project folder for the newer `main` version.

## Restore an existing checkout instead

From the existing repository folder:

```powershell
git fetch origin
git switch --detach 60e62be0dd88ea9230eb8147310ab0431bac00c8
```

To return to the current version afterwards:

```powershell
git switch main
git pull
```

## What this backup includes

This is a Git source-code snapshot. It preserves tracked project files and their exact contents at the saved commit. The backup branch is intended to remain unchanged; future development should continue on `main` or another feature branch, never on this backup branch.

Git does not include local app data stored outside the repository, such as browser IndexedDB/Electron user data, locally selected image-library folders, or other untracked files. Those need their own data backup if they ever need to be preserved.
