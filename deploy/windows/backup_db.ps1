# Daily PostgreSQL backup script for MW Dashboard (Windows 10 + WSL2 Ubuntu Docker)
# Writes compressed PostgreSQL custom-format (.dump) directly inside WSL2 to avoid
# PowerShell pipe/UTF-8 BOM corruption, and verifies backup integrity via pg_restore --list.
#
# Schedule via Task Scheduler (e.g. Daily at 23:00, Run whether user is logged on or not)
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
$fileName = "mw_dashboard_${timestamp}.dump"
$outFileWin = Join-Path $BackupDir $fileName
$containerBackupPath = "/backups/$fileName"

Write-Output "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backing up PostgreSQL '$DbName' via WSL2 ($WslDistro) to $outFileWin ..."

# 1. Create compressed custom-format dump directly into the mounted /backups volume
wsl -d $WslDistro -u root -- docker exec $DbContainer pg_dump -U $DbUser -Fc -f $containerBackupPath $DbName

if ($LASTEXITCODE -ne 0 -or -not (Test-Path $outFileWin) -or ((Get-Item $outFileWin).Length -eq 0)) {
    Write-Error "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backup failed or produced an empty file."
    if (Test-Path $outFileWin) { Remove-Item $outFileWin -Force }
    exit 1
}

# 2. Verify archive integrity with pg_restore --list before pruning older backups
wsl -d $WslDistro -u root -- docker exec $DbContainer pg_restore --list $containerBackupPath *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Error "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Backup verification failed (pg_restore --list returned $LASTEXITCODE)."
    Remove-Item $outFileWin -Force
    exit 1
}

# 3. Prune backups (.dump and legacy .sql) older than KeepDays only after verified backup succeeds
Get-ChildItem -Path $BackupDir |
    Where-Object {
        ($_.Name -like "mw_dashboard_*.dump" -or $_.Name -like "mw_dashboard_*.sql") -and
        $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays)
    } |
    Remove-Item -Force

Write-Output "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Verified backup complete ($([math]::Round((Get-Item $outFileWin).Length / 1KB, 1)) KB)."
