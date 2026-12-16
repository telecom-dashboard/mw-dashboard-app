# Windows 10 Task Scheduler OnStartup Auto-Recovery Script for WSL2 Ubuntu + Docker Engine
# Automatically recovers Docker, PostgreSQL/Backend/Frontend containers, Firewall, and LAN portproxy
# after an unexpected power outage or PC reboot without requiring Windows user login.
#
# Usage in Task Scheduler:
#   Trigger:  At startup (Delay task for: 30 seconds)
#   Security: Run whether user is logged on or not + Run with highest privileges
#   Action:   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"

param(
    [string]$WslDistro = "Ubuntu",
    [string]$ProjectPathInWsl = "/mnt/d/HZ/issue_db/mw-dashboard-app",
    [int]$AppPort = 8080,
    [string]$LogFile = "D:\HZ\issue_db\mw-dashboard-app\logs\startup.log",
    [int]$MaxLogBytes = 1048576,
    [int]$KeepLogLines = 500
)

$logDir = Split-Path -Parent $LogFile
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}

# Rotate startup.log if it exceeds MaxLogBytes so it never grows unbounded
if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt $MaxLogBytes)) {
    $tailLines = Get-Content -Path $LogFile -Tail $KeepLogLines
    Set-Content -Path $LogFile -Value $tailLines
}

function Write-RecoveryLog {
    param([string]$Message)
    $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $Message"
    Add-Content -Path $LogFile -Value $line
    Write-Output $line
}

Write-RecoveryLog "=== Starting WSL2 Ubuntu + Docker Auto-Recovery ==="

# 1. Boot WSL2 Ubuntu and start Docker Engine
Write-RecoveryLog "Starting Docker service inside WSL2 ($WslDistro)..."
wsl -d $WslDistro -u root -- /usr/sbin/service docker start | Out-Null

# 2. Wait until Docker daemon responds (handles slow cold boots after power outage)
$dockerReady = $false
for ($i = 1; $i -le 12; $i++) {
    wsl -d $WslDistro -u root -- docker info *> $null
    if ($LASTEXITCODE -eq 0) {
        $dockerReady = $true
        break
    }
    Write-RecoveryLog "Waiting for Docker daemon to become ready ($i/12)..."
    Start-Sleep -Seconds 5
}

if (-not $dockerReady) {
    Write-RecoveryLog "ERROR: Docker daemon inside WSL2 did not start within 60 seconds."
    exit 1
}

# 3. Start PostgreSQL, Backend, and Frontend containers (offline-safe, no --build)
Write-RecoveryLog "Starting Docker Compose stack in $ProjectPathInWsl..."
$composeOut = wsl -d $WslDistro -u root -- bash -lc "cd '$ProjectPathInWsl' && docker compose up -d" 2>&1
if ($composeOut) {
    $composeOut | ForEach-Object { Write-RecoveryLog "compose: $_" }
}
if ($LASTEXITCODE -ne 0) {
    Write-RecoveryLog "ERROR: docker compose up -d failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

# 4. Ensure Windows Defender Firewall allows LAN access on AppPort
$fwRuleName = "MW Dashboard $AppPort"
if (-not (Get-NetFirewallRule -DisplayName $fwRuleName -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $fwRuleName -Direction Inbound -LocalPort $AppPort -Protocol TCP -Action Allow | Out-Null
    Write-RecoveryLog "Created Windows Firewall inbound rule '$fwRuleName' (TCP $AppPort)."
}

# 5. Resolve current WSL2 eth0 IP specifically in PowerShell (avoids bash/awk $4 quoting issues & Docker bridge IPs)
$eth0Raw = (wsl -d $WslDistro -u root -- ip -4 -o addr show dev eth0 2>$null) -join " "
$wslIp = $null
if ($eth0Raw -match 'inet\s+(\d{1,3}(?:\.\d{1,3}){3})/') {
    $wslIp = $Matches[1]
}
if (-not $wslIp) {
    $fallbackRaw = (wsl -d $WslDistro -u root -- hostname -I 2>$null) -join " "
    if ($fallbackRaw -match '(\d{1,3}(?:\.\d{1,3}){3})') {
        $wslIp = $Matches[1]
    }
}

if ($wslIp -and ($wslIp -match '^\d{1,3}(\.\d{1,3}){3}$')) {
    netsh interface portproxy delete v4tov4 listenport=$AppPort listenaddress=0.0.0.0 | Out-Null
    netsh interface portproxy add v4tov4 listenport=$AppPort listenaddress=0.0.0.0 connectport=$AppPort connectaddress=$wslIp | Out-Null
    Write-RecoveryLog "Updated portproxy 0.0.0.0:$AppPort -> ${wslIp}:$AppPort"
} else {
    Write-RecoveryLog "ERROR: Could not resolve a valid WSL2 IPv4 address (raw: '$eth0Raw')."
    exit 1
}

# 6. Keep WSL2 Ubuntu alive permanently in the background so Windows 10 never auto-terminates the VM on idle
$keepAliveRunning = Get-CimInstance Win32_Process -Filter "Name = 'wsl.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*sleep infinity*" }
if (-not $keepAliveRunning) {
    Start-Process -FilePath "wsl.exe" -ArgumentList "-d", $WslDistro, "-u", "root", "--", "sleep", "infinity" -WindowStyle Hidden
    Write-RecoveryLog "Started hidden WSL2 keep-alive process (sleep infinity) to prevent idle auto-shutdown."
} else {
    Write-RecoveryLog "WSL2 keep-alive process is already running."
}

# 7. Log final container status for quick post-outage diagnostics
$psOut = wsl -d $WslDistro -u root -- bash -lc "cd '$ProjectPathInWsl' && docker compose ps --format 'table {{.Name}}\t{{.Status}}'" 2>&1
if ($psOut) {
    $psOut | ForEach-Object { Write-RecoveryLog "status: $_" }
}

Write-RecoveryLog "=== WSL2 Ubuntu + Docker Auto-Recovery Completed ==="
