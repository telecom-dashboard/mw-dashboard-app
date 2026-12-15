# Windows 10 Task Scheduler OnStartup script for WSL2 Ubuntu + Docker Engine
# Runs automatically after power outage / reboot without needing user login.
#
# Usage in Task Scheduler:
#   Trigger: At startup (delay 15 seconds)
#   Security: Run whether user is logged on or not + Run with highest privileges
#   Action: powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\mw-dashboard-app-main\deploy\windows\start_wsl_docker.ps1"

param(
    [string]$WslDistro = "Ubuntu",
    [string]$ProjectPathInWsl = "/home/admin/mw-dashboard-app-main",
    [int]$AppPort = 8080
)

Write-Output "[$(Get-Date)] Starting Docker Engine inside WSL2 ($WslDistro)..."
wsl -d $WslDistro -u root -- /usr/sbin/service docker start

Start-Sleep -Seconds 5

Write-Output "[$(Get-Date)] Ensuring Docker Compose stack is up..."
wsl -d $WslDistro -- bash -lc "cd '$ProjectPathInWsl' && docker compose up -d"

# Forward Windows 10 LAN IP port -> WSL2 Ubuntu IP so the 10-person team can access via browser
$wslIp = (wsl -d $WslDistro -- hostname -I).Trim().Split(" ")[0]
if ($wslIp) {
    Write-Output "[$(Get-Date)] Updating portproxy 0.0.0.0:$AppPort -> ${wslIp}:$AppPort"
    netsh interface portproxy delete v4tov4 listenport=$AppPort listenaddress=0.0.0.0 | Out-Null
    netsh interface portproxy add v4tov4 listenport=$AppPort listenaddress=0.0.0.0 connectport=$AppPort connectaddress=$wslIp
} else {
    Write-Error "Could not resolve WSL2 IP address."
}
