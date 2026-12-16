
$projectRoot = $PSScriptRoot

$files = @(
    @{
        Url = "https://raw.githubusercontent.com/ConnorStuds/KitTool/main/App.jsx"
        Path = Join-Path $projectRoot "src\App.jsx"
    },
    @{
        Url = "https://raw.githubusercontent.com/ConnorStuds/KitTool/main/App.css"
        Path = Join-Path $projectRoot "src\App.css"
    }
)

Write-Host "GitHub auto-sync is running. Checking every 30 seconds..."

while ($true) {
    foreach ($file in $files) {
        $tempFile = "$($file.Path).sync-temp"

        try {
            Invoke-WebRequest -Uri $file.Url -OutFile $tempFile -UseBasicParsing -ErrorAction Stop

            $changed = !(Test-Path $file.Path)

            if (!$changed) {
                $remoteHash = (Get-FileHash $tempFile -Algorithm SHA256).Hash
                $localHash = (Get-FileHash $file.Path -Algorithm SHA256).Hash
                $changed = $remoteHash -ne $localHash
            }

            if ($changed) {
                Move-Item -Path $tempFile -Destination $file.Path -Force
                Write-Host "Updated: $($file.Path)"
            }
            else {
                Remove-Item $tempFile -Force
            }
        }
        catch {
            Write-Host "Sync failed: $($_.Exception.Message)"

            if (Test-Path $tempFile) {
                Remove-Item $tempFile -Force
            }
        }
    }

    Start-Sleep -Seconds 30
}
# powershell -ExecutionPolicy Bypass -File .\sync-github.ps1

# $files = @(
#     @{ Url = "https://raw.githubusercontent.com/ConnorStuds/KitTool/main/App.jsx"; Path = ".\src\App.jsx" },
#     @{ Url = "https://raw.githubusercontent.com/ConnorStuds/KitTool/main/App.css"; Path = ".\src\App.css" }
# )

# foreach ($file in $files) {
#     Invoke-WebRequest -Uri $file.Url -OutFile $file.Path -UseBasicParsing
#     Write-Host "Updated $($file.Path)"
# }
