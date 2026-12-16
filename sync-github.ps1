# Sync tracked project files from ConnorStuds/KitTool/main.
# Existing local-only files are never deleted.
$ErrorActionPreference = 'Stop'
$ProjectRoot = $PSScriptRoot
$Repository = 'ConnorStuds/KitTool'
$Branch = 'main'
$ApiRoot = "https://api.github.com/repos/$Repository"
$RawRoot = "https://raw.githubusercontent.com/$Repository/$Branch"
$Headers = @{
    Accept = 'application/vnd.github+json'
    'X-GitHub-Api-Version' = '2022-11-28'
    'User-Agent' = 'ClubKitStudio-Sync'
}

function Get-EncodedRepoPath([string]$Path) {
    return (($Path -split '/') | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/'
}

function Sync-Repository($Commit) {
    $treeSha = $Commit.commit.tree.sha
    $syncFailed = $false
    $treeUrl = "$ApiRoot/git/trees/$($treeSha)?recursive=1"
    $tree = Invoke-RestMethod -Uri $treeUrl -Headers $Headers
    if ($tree.truncated) {
        throw 'GitHub returned a truncated file tree; no files were synced.'
    }

    $files = $tree.tree | Where-Object {
        $_.type -eq 'blob' -and
        $_.mode -in @('100644', '100755') -and
        $_.path -notmatch '(^|/)(node_modules|dist|\.git)(/|$)' -and
        ($_.path -notmatch '(^|/)\.env($|\.)' -or $_.path -eq '.env.example')
    }

    foreach ($file in $files) {
        $relativePath = $file.path
        if ([IO.Path]::IsPathRooted($relativePath) -or $relativePath -match '(^|/)\.\.(/|$)') {
            Write-Warning "Skipping unsafe repository path: $relativePath"
            continue
        }

        $destination = Join-Path $ProjectRoot ($relativePath -replace '/', [IO.Path]::DirectorySeparatorChar)
        $directory = Split-Path -Parent $destination
        if (!(Test-Path $directory)) {
            New-Item -ItemType Directory -Path $directory -Force | Out-Null
        }

        $tempPath = "$destination.sync-temp"
        $url = "$RawRoot/$(Get-EncodedRepoPath $relativePath)"
        try {
            Invoke-WebRequest -Uri $url -OutFile $tempPath -Headers $Headers
            $changed = !(Test-Path $destination)
            if (!$changed) {
                $remoteHash = (Get-FileHash $tempPath -Algorithm SHA256).Hash
                $localHash = (Get-FileHash $destination -Algorithm SHA256).Hash
                $changed = $remoteHash -ne $localHash
            }

            if ($changed) {
                Move-Item -Path $tempPath -Destination $destination -Force
                Write-Host "Updated: $relativePath"
            }
            else {
                Remove-Item $tempPath -Force
            }
        }
        catch {
            if (Test-Path $tempPath) { Remove-Item $tempPath -Force }
            $syncFailed = $true
            Write-Warning "Could not sync $relativePath : $($_.Exception.Message)"
        }
    }
    if ($syncFailed) {
        throw "One or more files could not be synced. The updater will check again next time it is run."
    }
    Write-Host "Sync complete for commit $($Commit.sha)"
}

# Run one check per launch, then exit. The marker avoids downloading files again
# when the local project is already synced to the latest main commit.
$LastSyncFile = Join-Path $ProjectRoot '.kittool-last-sync-main'

try {
    $latest = Invoke-RestMethod -Uri "$ApiRoot/commits/$Branch" -Headers $Headers
    $lastSyncedSha = ''
    if (Test-Path $LastSyncFile) {
        $lastSyncedSha = (Get-Content -Path $LastSyncFile -Raw).Trim()
    }

    if ($latest.sha -eq $lastSyncedSha) {
        Write-Host "Already up to date with main ($($latest.sha))."
    }
    else {
        Write-Host "New GitHub commit detected: $($latest.sha)"
        Sync-Repository -Commit $latest
        Set-Content -Path $LastSyncFile -Value $latest.sha -NoNewline
    }
}
catch {
    Write-Warning "GitHub sync check failed: $($_.Exception.Message)"
    exit 1
}

Write-Host 'Update check finished. Closing.'

# Start with:
# powershell -ExecutionPolicy Bypass -File .\sync-github.ps1
