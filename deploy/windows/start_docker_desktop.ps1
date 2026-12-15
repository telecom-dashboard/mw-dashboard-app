# Windows 10 Startup Script for Docker Desktop + MW Dashboard
# Schedule in Task Scheduler with Trigger: "At log on" (Delay 10 seconds)
#
# Example Task Scheduler Action:
#   Program/script: powershell.exe
#   Add arguments:  -NoProfile -ExecutionPolicy Bypass -File "C:\mw-dashboard-app\deploy\windows\start_docker_desktop.ps1" -ProjectDir "C:\mw-dashboard-app" -LockScreenAfterStart

param(
    [string]$ProjectDir = "C:\mw-dashboard-app",
    [string]$DockerDesktopPath = "C:\Program Files\Docker\Docker\Docker Desktop.exe",
    [int]$TimeoutSeconds = 180,
    [switch]$LockScreenAfterStart
)

$logFile = Join-Path $ProjectDir "docker_autostart.log"

function Write-Log {
    param([string]$Message)
    $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Write-Output $line
    Add-Content -Path $logFile -Value $line -ErrorAction SilentlyContinue
}

Write-Log "Starting MW Dashboard auto-start script..."

$dockerProc = Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue
if (-not $dockerProc) {
    if (Test-Path $DockerDesktopPath) {
        Write-Log "Launching Docker Desktop..."
        Start-Process -FilePath $DockerDesktopPath
    } else {
        Write-Log "ERROR: Docker Desktop executable not found at $DockerDesktopPath"
        exit 1
    }
}

$elapsed = 0
$ready = $false
while ($elapsed -lt $TimeoutSeconds) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
        $ready = $true
        break
    }
    Start-Sleep -Seconds 5
    $elapsed += 5
}

if (-not $ready) {
    Write-Log "ERROR: Docker Engine did not become ready within $TimeoutSeconds seconds."
    exit 1
}

Write-Log "Docker Engine is ready (waited ${elapsed}s). Starting containers..."

if (Test-Path (Join-Path $ProjectDir "docker-compose.yml")) {
    Set-Location $ProjectDir
    docker compose up -d
    if ($LASTEXITCODE -eq 0) {
        Write-Log "MW Dashboard stack is running."
    } else {
        Write-Log "ERROR: docker compose up -d exited with code $LASTEXITCODE."
    }
} else {
    Write-Log "ERROR: docker-compose.yml not found in $ProjectDir"
    exit 1
}

if ($LockScreenAfterStart) {
    Write-Log "Locking workstation screen..."
    Start-Sleep -Seconds 3
    rundll32.exe user32.dll,LockWorkStation
}
