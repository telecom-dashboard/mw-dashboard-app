# Daily PostgreSQL backup script for MW Dashboard (Windows 10 + WSL2 Ubuntu Docker)
# Schedule via Task Scheduler (e.g. Daily at 23:00, Run whether user is logged on or not)
#
# Action:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\backup_db.ps1"

param(
    [string]$WslDistro = "Ubuntu",
    [string]$BackupDir = "D:\HZ\issue_db\mw-dashboard-app\backups",
    [string]$DbContainer = "mw-dashboard-db",
    [string]$DbUser = "app",
    [string]$DbName = "network_ops_db",
    [int]$KeepDays = 14
)

if (-not (Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null
}

$timestamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$outFile = Join-Path $BackupDir "mw_dashboard_${timestamp}.sql"

Write-Output "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backing up PostgreSQL '$DbName' via WSL2 ($WslDistro) to $outFile ..."
wsl -d $WslDistro -u root -- docker exec $DbContainer pg_dump -U $DbUser $DbName | Out-File -FilePath $outFile -Encoding utf8

if ($LASTEXITCODE -ne 0 -or -not (Test-Path $outFile) -or ((Get-Item $outFile).Length -eq 0)) {
    Write-Error "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backup failed or produced an empty file."
    if (Test-Path $outFile) { Remove-Item $outFile -Force }
    exit 1
}

# Prune backups older than KeepDays only after a verified backup succeeds
Get-ChildItem -Path $BackupDir -Filter "mw_dashboard_*.sql" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
    Remove-Item -Force

Write-Output "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backup complete ($([math]::Round((Get-Item $outFile).Length / 1KB, 1)) KB)."
