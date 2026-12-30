---
name: wsl-docker-deploy
description: Safe deployment, rebuild, network verification, and troubleshooting runbook for MW Dashboard App on Windows 10 WSL2 Ubuntu + Docker Engine.
---

# Windows 10 WSL2 Ubuntu + Docker Deploy & Troubleshoot Workflow

Use this workflow when deploying updates to `DESKTOP-EBK9GB0` (`192.168.100.100:8080`, `/mnt/d/HZ/issue_db/mw-dashboard-app`) or debugging Docker build, DNS, LAN access, or Link Level Ping issues.

## 1. Standard Code Update (WSL2 Ubuntu `root`)

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
git pull origin main
docker compose up -d --build
docker compose ps
```

- For offline restart (no code/Dockerfile changes), run `docker compose up -d` (omit `--build`).
- Never pass `-v` to `docker compose down` unless intentionally wiping `mw_dashboard_postgres_data`.

## 2. Post-Deploy Verification Checklist

1. **Container Health**: All 3 containers (`mw-dashboard-db`, `mw-dashboard-backend`, `mw-dashboard-frontend`) show `Up (healthy)`.
2. **Backend DB Health**:
   ```bash
   curl -s 127.0.0.1:8080/api/health
   ```
3. **Telecom Management Ping (Disconnect Outline VPN first)**:
   ```bash
   docker exec -it mw-dashboard-backend ping -c 4 -W 2 172.17.40.8
   ```
4. **LAN Port Proxy Check (Admin PowerShell, if LAN clients cannot connect)**:
   ```powershell
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"
   ```

## 3. Known Production Gotchas & Immediate Fixes

- **`Could not resolve host: github.com`, `Temporary failure in name resolution`, or `172.22.x.1:53: i/o timeout` (Outline VPN or MM DPI firewall)**:
  - Ensure `/etc/wsl.conf` has both `[boot] systemd=true` and `[network] generateResolvConf = false`, `/etc/resolv.conf` is a regular file (written via single-line `printf`, not multi-line `EOF` paste) with `8.8.4.4`, `9.9.9.9`, `208.67.222.222` and locked with `chattr +i /etc/resolv.conf`, and `/etc/docker/daemon.json` includes `"dns": ["8.8.4.4", "9.9.9.9", "208.67.222.222"]`, then run `service docker restart`.
- **`deb.debian.org` (Fastly `151.101.x.x`) timeout during `backend` build**:
  - `backend/Dockerfile` defaults to `ARG APT_MIRROR=https://mirror.sg.gs` (see `docs/NETWORK_AND_PING_ARCHITECTURE.md` for overriding `APT_MIRROR` with an alternate Singapore mirror if needed).
- **`From 172.17.0.1 Destination Host Unreachable` on telecom `172.17.x.x` ping**:
  - Verify `/etc/docker/daemon.json` sets `"bip": "192.168.240.1/24"` and `"default-address-pools": [{"base": "192.168.244.0/22", "size": 24}]`.
  - Apply via `docker compose down`, `service docker stop && ip link delete docker0 2>/dev/null || true && service docker start`, then `docker compose up -d`.
- **`.env` CRLF / Password mismatch**:
  - Strip Windows line endings with `sed -i 's/\r$//' .env` and verify `POSTGRES_PASSWORD` == `DB_PASSWORD`.
- **Manual `wsl --shutdown`**:
  - Always re-run `deploy/windows/start_wsl_docker.ps1` in Admin PowerShell so Windows `netsh interface portproxy` updates to the new WSL2 `eth0` IP.
