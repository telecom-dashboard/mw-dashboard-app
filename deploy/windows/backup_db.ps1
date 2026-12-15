# Daily PostgreSQL backup script for MW Dashboard (Windows 10)
# Schedule via Task Scheduler (e.g. Daily at 23:00)

param(
    [string]$BackupDir = "C:\mw-dashboard-app-main\backups",
    [string]$DbContainer = "mw-dashboard-db",
    [string]$DbUser = "app",
    [string]$DbName = "network_ops_db",
    [int]$KeepDays = 14
)

if (!(Test-Path $BackupDir)) {
    New-Item -ItemType Directory -Path $BackupDir | Out-Null
}

$timestamp = Get-Date -Format "yyyy-MM-dd_HHmmss"
$outFile = Join-Path $BackupDir "mw_dashboard_${timestamp}.sql"

Write-Output "[$(Get-Date)] Backing up PostgreSQL database '$DbName' to $outFile ..."
docker exec $DbContainer pg_dump -U $DbUser $DbName | Out-File -FilePath $outFile -Encoding utf8

# Prune old backups
Get-ChildItem -Path $BackupDir -Filter "mw_dashboard_*.sql" |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
    Remove-Item -Force

Write-Output "[$(Get-Date)] Backup complete."
