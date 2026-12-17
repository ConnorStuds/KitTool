# ClubKitStudio development updater.
# Safely fast-forwards the local main branch from origin while the dev app is running.
# It never force-resets, stashes, deletes project files, or accesses the portable image library.

$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$Branch = 'main'
$Remote = 'origin'
$CheckIntervalSeconds = 60
$script:GitExecutable = $null

function Resolve-GitExecutable {
    # Prefer Git on PATH, then check common standalone Git and GitHub Desktop locations.
    $command = Get-Command git.exe -ErrorAction SilentlyContinue
    if ($command -and $command.Source -and (Test-Path $command.Source)) {
        return $command.Source
    }

    $candidates = @()
    if ($env:ProgramFiles) {
        $candidates += (Join-Path $env:ProgramFiles 'Git\cmd\git.exe')
        $candidates += (Join-Path $env:ProgramFiles 'Git\bin\git.exe')
    }
    if (${env:ProgramFiles(x86)}) {
        $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Git\cmd\git.exe')
        $candidates += (Join-Path ${env:ProgramFiles(x86)} 'Git\bin\git.exe')
    }
    if ($env:LOCALAPPDATA) {
        $candidates += (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd\git.exe')
        $desktopRoot = Join-Path $env:LOCALAPPDATA 'GitHubDesktop'
        if (Test-Path $desktopRoot) {
            $desktopApps = Get-ChildItem -Path $desktopRoot -Directory -Filter 'app-*' -ErrorAction SilentlyContinue |
                Sort-Object LastWriteTime -Descending
            foreach ($app in $desktopApps) {
                $candidates += (Join-Path $app.FullName 'resources\app\git\cmd\git.exe')
                $candidates += (Join-Path $app.FullName 'resources\app\git\mingw64\bin\git.exe')
            }
        }
    }

    foreach ($candidate in $candidates) {
        if ($candidate -and (Test-Path $candidate -PathType Leaf)) {
            return $candidate
        }
    }

    throw 'Git was not found on PATH or in the usual Git for Windows/GitHub Desktop install locations. Install Git for Windows or add its cmd folder to PATH.'
}

function Invoke-Git([string[]]$Arguments) {
    if (-not $script:GitExecutable) {
        $script:GitExecutable = Resolve-GitExecutable
        Write-Host "Using Git: $script:GitExecutable"
    }
    $output = & $script:GitExecutable -C $ProjectRoot @Arguments 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "git $($Arguments -join ' ') failed: $($output | Out-String)"
    }
    return ($output | Out-String).Trim()
}

function Get-GitDirectory {
    $gitPath = Invoke-Git @('rev-parse', '--git-dir')
    if ([IO.Path]::IsPathRooted($gitPath)) { return $gitPath }
    return [IO.Path]::GetFullPath((Join-Path $ProjectRoot $gitPath))
}

function Test-GitOperationInProgress([string]$GitDirectory) {
    $markers = @(
        'index.lock',
        'shallow.lock',
        'packed-refs.lock',
        'FETCH_HEAD.lock',
        'ORIG_HEAD.lock',
        'MERGE_HEAD',
        'CHERRY_PICK_HEAD',
        'REVERT_HEAD',
        'rebase-merge',
        'rebase-apply'
    )
    foreach ($marker in $markers) {
        if (Test-Path (Join-Path $GitDirectory $marker)) { return $true }
    }
    return $false
}

function Invoke-UpdateCheck {
    $currentBranch = Invoke-Git @('branch', '--show-current')
    if ($currentBranch -ne $Branch) {
        Write-Host "Updater paused: local branch is '$currentBranch', not '$Branch'."
        return
    }

    $gitDirectory = Get-GitDirectory
    if (Test-GitOperationInProgress $gitDirectory) {
        Write-Host 'Updater waiting: another Git operation appears to be in progress.'
        return
    }

    Write-Host "Checking $Remote/$Branch..."
    Invoke-Git @('fetch', $Remote, 'refs/heads/main:refs/remotes/origin/main') | Out-Null

    $behind = [int](Invoke-Git @('rev-list', '--count', "HEAD..$Remote/$Branch"))
    $ahead = [int](Invoke-Git @('rev-list', '--count', "$Remote/$Branch..HEAD"))

    if ($behind -eq 0) {
        if ($ahead -gt 0) {
            Write-Host "Local main is $ahead commit(s) ahead of GitHub. No automatic changes made."
        } else {
            Write-Host 'Already up to date.'
        }
        return
    }

    if ($ahead -gt 0) {
        Write-Warning "Local main and GitHub have diverged. No automatic changes made."
        return
    }

    $status = Invoke-Git @('status', '--porcelain', '--untracked-files=normal')
    if ($status) {
        Write-Warning 'Updates are available, but your working tree has local changes. Nothing was pulled.'
        return
    }

    # Recheck immediately before the pull in case the user started editing after fetch.
    if (Test-GitOperationInProgress $gitDirectory) {
        Write-Host 'Updater waiting: a Git operation started during the check.'
        return
    }
    $status = Invoke-Git @('status', '--porcelain', '--untracked-files=normal')
    if ($status) {
        Write-Warning 'Local changes appeared during the check. Nothing was pulled.'
        return
    }

    $before = Invoke-Git @('rev-parse', 'HEAD')
    Write-Host "Pulling $behind commit(s) from $Remote/$Branch..."
    Invoke-Git @('pull', '--ff-only', $Remote, $Branch) | Write-Host
    $after = Invoke-Git @('rev-parse', 'HEAD')

    if ($before -eq $after) {
        Write-Host 'No new commit was installed.'
        return
    }

    $changedFiles = Invoke-Git @('diff', '--name-only', $before, $after)
    $files = @($changedFiles -split '\r?\n' | ForEach-Object { $_.Trim() } | Where-Object { $_ })
    Write-Host "Updated to $($after.Substring(0, 10)). Vite should hot-refresh renderer changes."

    $dependencyFiles = @('package.json', 'package-lock.json', 'npm-shrinkwrap.json')
    if ($files | Where-Object { $_ -in $dependencyFiles }) {
        Write-Warning 'Dependency files changed. Stop the dev session and run npm install before continuing.'
    }

    if ($files | Where-Object { $_ -match '^electron/(main|preload)\.cjs$' }) {
        Write-Warning 'Electron main/preload code changed. The running Electron process needs a restart to load these changes.'
    }
}

Write-Host 'ClubKitStudio development updater is running. Checking every 60 seconds.'
Write-Host 'It only fast-forwards a clean local main branch; Ctrl+C stops it with the dev session.'

while ($true) {
    try {
        Invoke-UpdateCheck
    } catch {
        Write-Warning "Update check did not complete safely: $($_.Exception.Message)"
        Write-Host 'The updater will retry at the next interval.'
    }
    Start-Sleep -Seconds $CheckIntervalSeconds
}
