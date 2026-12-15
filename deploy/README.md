# Deploy (Windows 10 WSL2 Ubuntu + Docker Compose)

This document summarizes the active deployment scripts and operational automation for hosting **MW Dashboard App** on a Windows 10 PC (`16 GB` RAM) using **WSL2 Ubuntu + Docker Engine** (without Docker Desktop and without GitHub Actions).

For the full step-by-step Burmese setup, BIOS settings, `.wslconfig`, and troubleshooting guide, see [docs/DEPLOYMENT_GUIDE.md](../docs/DEPLOYMENT_GUIDE.md).

## Active Deployment Stack

- `docker-compose.yml` — Runs `mw-dashboard-db` (PostgreSQL 16), `mw-dashboard-backend` (FastAPI), and `mw-dashboard-frontend` (Nginx on port `8080`) with `restart: unless-stopped` and persistent volume `mw_dashboard_postgres_data`.
- **Host path**: `D:\HZ\issue_db\mw-dashboard-app` (`/mnt/d/HZ/issue_db/mw-dashboard-app` inside WSL2 Ubuntu).
- **Team LAN endpoint**: `192.168.100.100:8080` (forwarded via Windows `netsh interface portproxy` + Firewall TCP `8080`).

## Windows Automation Scripts (`deploy/windows/`)

### 1. `deploy/windows/start_wsl_docker.ps1`
Scheduled in **Windows Task Scheduler** (`At startup`, 30s delay, *Run whether user is logged on or not*, *Run with highest privileges*) to recover automatically after an unexpected power outage or reboot:

- Boots WSL2 `Ubuntu` and starts the Docker service (`/usr/sbin/service docker start`).
- Waits up to 60 seconds (12 retries) for `docker info` to become ready.
- Runs offline-safe `docker compose up -d` in `/mnt/d/HZ/issue_db/mw-dashboard-app`.
- Ensures Windows Defender Firewall inbound rule for TCP `8080` exists.
- Resolves the new WSL2 IP (`hostname -I`) and refreshes `netsh interface portproxy` (`0.0.0.0:8080` -> `<WSL2_IP>:8080`).
- Writes timestamped diagnostics and container statuses to `D:\HZ\issue_db\mw-dashboard-app\logs\startup.log`.

### 2. `deploy/windows/backup_db.ps1`
Scheduled daily (e.g. `23:00`) in Windows Task Scheduler:

- Executes `pg_dump` inside WSL2 Ubuntu (`wsl -d Ubuntu -u root -- docker exec mw-dashboard-db pg_dump -U app network_ops_db`).
- Saves timestamped `.sql` dumps to `D:\HZ\issue_db\mw-dashboard-app\backups\`.
- Verifies exit code and non-empty file size before pruning backups older than `14` days.

## Code Update Procedure

Run inside WSL2 Ubuntu Terminal:

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
git pull origin main
docker compose up -d --build
```
