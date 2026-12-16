# Deploy (Windows 10 WSL2 Ubuntu + Docker Compose)

This document summarizes the active deployment scripts and operational automation for hosting **MW Dashboard App** on a Windows 10 PC (`16 GB` RAM) using **WSL2 Ubuntu + Docker Engine** (without Docker Desktop and without GitHub Actions).

For the full step-by-step Burmese setup, BIOS settings, `.wslconfig`, and troubleshooting guide, see [docs/DEPLOYMENT_GUIDE.md](../docs/DEPLOYMENT_GUIDE.md).

## Active Deployment Stack

- `docker-compose.yml` — Runs `mw-dashboard-db` (PostgreSQL 16, `mem_limit: 2g`), `mw-dashboard-backend` (FastAPI non-root `appuser`, `mem_limit: 2g`), and `mw-dashboard-frontend` (Nginx on port `8080`, `mem_limit: 256m`) with `restart: unless-stopped`, healthchecks on all 3 services, JSON log rotation (`max-size: 10m`, `max-file: 3`), and persistent volume `mw_dashboard_postgres_data`.
- **Host path**: `D:\HZ\issue_db\mw-dashboard-app` (`/mnt/d/HZ/issue_db/mw-dashboard-app` inside WSL2 Ubuntu).
- **Team LAN endpoint**: `192.168.100.100:8080` (forwarded via Windows `netsh interface portproxy` + Firewall TCP `8080`).

## Windows Automation Scripts (`deploy/windows/`)

### 1. `deploy/windows/start_wsl_docker.ps1`
Scheduled in **Windows Task Scheduler** (`At startup`, 30s delay, *Run whether user is logged on or not*, *Run with highest privileges*) to recover automatically after an unexpected power outage or reboot:

- Rotates `D:\HZ\issue_db\mw-dashboard-app\logs\startup.log` when it exceeds `1 MB` (keeping the last `500` lines).
- Boots WSL2 `Ubuntu` and starts the Docker service (`/usr/sbin/service docker start`).
- Waits up to 60 seconds (12 retries) for `docker info` to become ready.
- Runs offline-safe `docker compose up -d` in `/mnt/d/HZ/issue_db/mw-dashboard-app`.
- Ensures Windows Defender Firewall inbound rule for TCP `8080` exists.
- Resolves and strictly validates the WSL2 `eth0` IPv4 in PowerShell (`ip -4 -o addr show dev eth0` + PowerShell regex, avoiding bash/awk quoting issues and Docker bridge IPs like `172.17.x.x`), then refreshes `netsh interface portproxy` (`0.0.0.0:8080` -> `<WSL2_IP>:8080`).
- Launches a hidden background WSL2 keep-alive process (`wsl.exe -d Ubuntu -u root -- sleep infinity`) if not already running so Windows 10 never auto-terminates the WSL2 VM on idle when no terminal window is open.
- Writes timestamped diagnostics and container statuses to `startup.log`.

### 2. `deploy/windows/backup_db.ps1`
Scheduled daily (e.g. `23:00`) in Windows Task Scheduler:

- Executes `pg_dump -Fc` directly inside `mw-dashboard-db` writing a compressed PostgreSQL custom-format archive (`/backups/mw_dashboard_YYYY-MM-DD_HHmmss.dump` -> `D:\HZ\issue_db\mw-dashboard-app\backups\`), avoiding PowerShell pipe/UTF-8 BOM corruption.
- Verifies archive integrity with `pg_restore --list` before pruning backups (`.dump` and legacy `.sql`) older than `14` days.

## Local / Cloud Linux PostgreSQL Bootstrap

- `deploy/init_local_postgres.sh` — Generic PostgreSQL bootstrap script for bare-metal local or cloud Linux hosts (reads `ENV_FILE`, defaulting to `.env`).
- `backend/.env.production.example` — Generic Docker Compose / Linux `.env` template (all legacy AWS `deploy.sh`, `start.sh`, S3, and SSM Parameter Store references have been removed).

## Code Update Procedure

Run inside WSL2 Ubuntu Terminal:

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
git pull origin main
docker compose up -d --build
```
