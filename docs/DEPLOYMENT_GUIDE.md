# Windows 10 WSL2 Ubuntu + Docker Deployment & Auto-Recovery Guide

ဤလမ်းညွှန်သည် **MW Dashboard App + 1-Click Site Issue Checker + Utilization Check** ကို Windows 10 PC (RAM 16GB) ပေါ်တွင် **WSL2 Ubuntu + Docker Engine** (Docker Desktop မသုံးဘဲ) ဖြင့် Deploy လုပ်ရန်၊ ရုံးတွင်း အဖွဲ့ဝင် ၁၀ ယောက် Browser မှ ဝင်သုံးနိုင်ရန်နှင့် မီးပြတ်၍ PC ရုတ်တရက် ပိတ်သွားပါက လူကိုယ်တိုင် Login ဝင်စရာမလိုဘဲ အလိုအလျောက် ပြန်တက်လာစေရန် (Automated Recovery) လက်တွေ့စမ်းသပ်အတည်ပြုပြီးသား အဆင့်ဆင့် လမ်းညွှန်ဖြစ်ပါသည်။

## ၁။ စနစ်ဖွဲ့စည်းပုံ (Architecture & Production Hardening)

`docker-compose.yml` တွင် Container ၃ ခု ပါဝင်ပြီး အားလုံးကို `restart: unless-stopped`၊ Healthcheck များ၊ JSON Log Rotation (`max-size: 10m`, `max-file: 3`) နှင့် RAM Limit (`mem_limit`) များ သတ်မှတ်ထားပါသည်။

- **`mw-dashboard-db` (`postgres:16-alpine`, `mem_limit: 2g`)**: Excel ၅ ဖိုင် (MW Issue Tracker, MW RSL Issue Tracker, High Utilization Tracker, MW Weekly Utilization Report, MW Protection Tracker) ၏ Data များနှင့် `mw-dashboard-app` Data အားလုံးကို သိမ်းဆည်းသည်။ Persistent Volume (`mw_dashboard_postgres_data`) နှင့် PostgreSQL WAL (Write-Ahead Logging) ဖြင့် သိမ်းထား၍ မီးပြတ်ပြီး Restart ကျလည်း Data မပျောက်ပါ။
- **`mw-dashboard-backend` (`python:3.12-slim`, Non-root `appuser`, `mem_limit: 2g`)**: FastAPI + SQLAlchemy (Connection Pooled: `pool_size=5`, `max_overflow=10`, `pool_recycle=1800`) + OpenPyXL API Server (Port `8000`)။
  - `backend/Dockerfile` တွင် `iputils-ping` ပါဝင်ပြီး Singapore Debian mirror (`ARG APT_MIRROR=https://mirror.sg.gs`, `Acquire::ForceIPv4=true`) ကို သုံးထားသည်။ `docker-compose.yml` တွင် `sysctls: net.ipv4.ping_group_range: "0 2147483647"` ထည့်ထား၍ non-root `appuser` မှ Link Level live ping ပို့နိုင်သည်။
  - Production (`APP_ENV=production`) တွင် `SECRET_KEY` (အနည်းဆုံး 16 chars, 32+ အကြံပြု) နှင့် `DB_PASSWORD` မပါပါက Fail-fast စစ်ဆေးပြီး Swagger `/docs` ကို အလိုအလျောက် ပိတ်ထားသည်။
  - `/api/health` သည် PostgreSQL ကို `SELECT 1` ဖြင့် တိုက်ရိုက်စစ်ဆေးပြီး DB ပြတ်နေပါက HTTP `503` ပြန်ပေးသည်။
  - `docker-entrypoint.sh` တွင် Uvicorn worker များ မခွဲမီ Database Table များ အလိုအလျောက် ဖန်တီးပြီး Initial Admin Account ကို Seed လုပ်ပေးသည်။
- **`mw-dashboard-frontend` (`nginx:1.27-alpine`, `mem_limit: 256m`)**: React SPA Static Build ကို Serve ပေးပြီး `/api/` Request များကို Backend သို့ Proxy ပို့ပေးသည်။ Excel Upload အတွက် `50MB` အထိ ခွင့်ပြုထားပြီး `gzip` compression၊ `/assets/` immutable caching၊ security headers နှင့် `/nginx-health` တို့ ပါဝင်သည်။

## ၂။ Windows 10 ကြိုတင်ပြင်ဆင်ခြင်း (Prerequisites)

1. **BIOS Setting**:
   - **Virtualization (Intel VT-x / AMD-V)** ကို **Enabled** ဖွင့်ထားပါ။
   - **Restore on AC Power Loss -> Power On** ဖွင့်ထားပါ (မီးပြတ်ပြီး ပြန်လာတာနဲ့ PC အလိုအလျောက် ပြန်ပွင့်စေရန်)။
2. **Static LAN IP**: Windows 10 PC ကို Static IP (ဥပမာ `192.168.100.100`, Subnet `255.255.255.0`, Gateway `192.168.100.1`) သတ်မှတ်ပါ။
3. **Power & Sleep Setting**: `Settings -> System -> Power & sleep` တွင် **Sleep -> Never** ထားပါ။
4. **Windows Defender Firewall**: Windows Defender Firewall -> Advanced Settings -> Inbound Rules တွင် TCP Port `8080` ကို Allow Rule ဖွင့်ပေးပါ (သို့မဟုတ် `start_wsl_docker.ps1` က အလိုအလျောက် ဖွင့်ပေးသည်)။

## ၃။ WSL2 Ubuntu နှင့် Docker Engine ထည့်သွင်းခြင်း

1. **Admin PowerShell** တွင် `wsl --install -d Ubuntu` Run ပြီး PC ကို Restart ချပါ။
   - *(Progress bar `0.0%` တွင် အကြာကြီးရပ်နေပါက `Ctrl+C` ရပ်၊ PC Restart ချပြီး `wsl --update --web-download` နှင့် `wsl --install -d Ubuntu --web-download` ဖြင့် သွင်းပါ)*။
2. Ubuntu Terminal ထဲတွင် Docker Engine နှင့် Docker Compose plugin ကို သွင်းပါ။
3. **WSL2 Static DNS နှင့် Docker Custom Subnet ချိန်ထားပါ (မဖြစ်မနေ လုပ်ရန်)**:
   - Docker ၏ default `docker0` subnet (`172.17.0.0/16`) သည် Telecom MW site IP များ (`172.17.x.x`) နှင့် တိုက်နေတတ်ပြီး Outline VPN သို့မဟုတ် MM ISP/DPI firewall အောက်တွင် WSL2 auto-DNS (`172.22.x.1:53`) နှင့် `8.8.8.8` / `1.1.1.1` တို့ block/timeout ဖြစ်တတ်သောကြောင့် `8.8.4.4`, `9.9.9.9`, `208.67.222.222` ကို single-line `printf` ဖြင့် ရေးပြီး `chattr +i` ဖြင့် အမြဲတမ်း lock ထားပါ (အသေးစိတ်: [docs/NETWORK_AND_PING_ARCHITECTURE.md](./NETWORK_AND_PING_ARCHITECTURE.md)) —
   ```bash
   printf "[boot]\nsystemd=true\n\n[network]\ngenerateResolvConf = false\n" > /etc/wsl.conf

   chattr -i /etc/resolv.conf 2>/dev/null || true
   rm -f /etc/resolv.conf
   printf "nameserver 8.8.4.4\nnameserver 9.9.9.9\nnameserver 208.67.222.222\n" > /etc/resolv.conf
   cat /etc/resolv.conf
   chattr +i /etc/resolv.conf

   mkdir -p /etc/docker
   printf '{\n  "dns": ["8.8.4.4", "9.9.9.9", "208.67.222.222"],\n  "bip": "192.168.240.1/24",\n  "default-address-pools": [\n    {\n      "base": "192.168.244.0/22",\n      "size": 24\n    }\n  ]\n}\n' > /etc/docker/daemon.json

   service docker stop
   ip link delete docker0 2>/dev/null || true
   service docker start
   ```

## ၄။ Project Clone နှင့် Environment Configuration (`.env`) ပြင်ဆင်ခြင်း

1. WSL2 Ubuntu Terminal တွင် GitHub organization repo (`telecom-dashboard/mw-dashboard-app`, `main` branch) ကို `D:\HZ\issue_db\mw-dashboard-app` (`/mnt/d/HZ/issue_db/mw-dashboard-app`) သို့ Clone ဆွဲပါ။
2. Project root (`docker-compose.yml` နှင့် တစ်တန်းတည်း) တွင် `.env` ဖိုင် ဖန်တီးပြီး အောက်ပါအချက်များကို ဂရုစိုက်ဖြည့်ပါ —
   - **Port**: `APP_PORT` (`8080`)
   - **PostgreSQL နှင့် Backend DB Settings**: `POSTGRES_DB` / `DB_NAME` (`network_ops_db`), `POSTGRES_USER` / `DB_USER` (`app`), `POSTGRES_PASSWORD` နှင့် `DB_PASSWORD` (နှစ်ခု **အတိအကျ တူညီရမည်** — Backend တွင် URL-encoding ထည့်သွင်းပြီးဖြစ်သော်လည်း အက္ခရာနှင့် ဂဏန်းသာ သုံးခြင်းက အရှင်းဆုံးဖြစ်သည်)
   - **JWT Auth**: `SECRET_KEY` (စာလုံး ၃၂ လုံးအထက် — မဖြစ်မနေထည့်ရမည်), `ACCESS_TOKEN_EXPIRE_MINUTES` (`480`)
   - **LAN URLs**: `FRONTEND_URL`, `BACKEND_URL`, `ALLOWED_ORIGINS` တို့တွင် Windows 10 PC ၏ တကယ့် Static LAN IP (`192.168.100.100:8080`) ကို မှန်ကန်စွာ ထည့်ပါ။
   - **Initial Admin Seed**: `SEED_ADMIN_USERNAME` (`admin`), `SEED_ADMIN_EMAIL` (**`.com` ဖြင့်သာ ထည့်ပါ — ဥပမာ `admin@telecom.com`။ `.local` သုံးပါက Pydantic email validator ကြောင့် Login ဝင်ချိန် 500 Error တက်ပါမည်**), `SEED_ADMIN_PASSWORD`, `UVICORN_WORKERS` (`2`)။

> **Windows တွင် `.env` ဖန်တီးပြီး WSL2 ၌ Run ပါက**: Windows Notepad မှ ပါလာတတ်သော `\r` (CRLF) ကို ဖယ်ရန် `sed -i 's/\r$//' .env` ကို အမြဲ Run ပေးပါ။

## ၅။ Docker Build နှင့် LAN Port Proxy စတင်ခြင်း

### ၅.၁ Docker Build နှင့် Container စတင်ခြင်း
WSL2 Ubuntu Terminal တွင် Run ပါ —

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
sed -i 's/\r$//' .env
docker compose up -d --build
docker compose ps
```

- Image များ တစ်ခါ Build ပြီးသွားပါက နောက်အကြိမ် Restart/Start လုပ်ချိန်တွင် `--build` မထည့်ဘဲ `docker compose up -d` ဖြင့်သာ Run ပါ (အင်တာနက်မလိုဘဲ ချက်ချင်းတက်သည်)။

### ၅.၂ တခြား PC များမှ LAN IP (`192.168.100.100:8080`) ဖြင့် ဝင်နိုင်အောင် Port Proxy ဖွင့်ခြင်း
WSL2 NAT Networking ကြောင့် `127.0.0.1:8080` ဝင်ရသော်လည်း တခြား PC များမှ ဝင်နိုင်ရန် **Admin PowerShell** တွင် `start_wsl_docker.ps1` ကို Run နိုင်သလို အောက်ပါအတိုင်း တိုက်ရိုက် Run နိုင်သည် —

```powershell
$eth0Raw = (wsl -d Ubuntu -u root -- ip -4 -o addr show dev eth0) -join " "
if ($eth0Raw -match 'inet\s+(\d+\.\d+\.\d+\.\d+)/') { $wslIp = $Matches[1] }
Write-Output "WSL2 eth0 IP: $wslIp"
netsh interface portproxy delete v4tov4 listenport=8080 listenaddress=0.0.0.0
netsh interface portproxy add v4tov4 listenport=8080 listenaddress=0.0.0.0 connectport=8080 connectaddress=$wslIp
netsh interface portproxy show all
```

## ၆။ မီးပြတ်ပြီး PC ရုတ်တရက် ပိတ်သွားပါက အလိုအလျောက် ပြန်တက်စေရန် (Unexpected Power-Off Auto-Recovery Guide)

Windows 10 WSL2 Ubuntu တွင် PC မီးပြတ်ပြီး ပြန်တက်လာတိုင်း **(၁) Docker service ရပ်သွားခြင်း** နှင့် **(၂) WSL2 IP အသစ် ပြောင်းသွားခြင်း** ကြောင့် အောက်ပါ ၄ ဆင့်ကို တစ်ခါတည်း ချိန်ထားပါက မီးပြန်လာတိုင်း လူကိုယ်တိုင် Login ဝင်စရာမလိုဘဲ ၁–၂ မိနစ်အတွင်း Dashboard အလိုအလျောက် ပြန်တက်လာပါမည်။

### ၆.၁ BIOS တွင် AC Power Recovery ဖွင့်ထားပါ
- BIOS -> **Power Management** -> **Restore on AC Power Loss** (သို့မဟုတ် **AC Power Recovery**) -> **Power On**။

### ၆.၂ WSL2 Idle Auto-Shutdown မဖြစ်အောင် `.wslconfig` ချိန်ပါ
Windows user folder (`C:\Users\<YourWindowsUser>\.wslconfig`) တွင် အောက်ပါဖိုင်ကို ဖန်တီးထားပါ (RAM 16GB PC အတွက် WSL2 RAM ကို `6GB` ကန့်သတ်ထားပေးသည်) —

```ini
[wsl2]
memory=6GB
processors=4
vmIdleTimeout=-1
```

*(ပြင်ပြီးနောက် Admin PowerShell တွင် `wsl --shutdown` တစ်ချက် Run ပြီးမှ ပြန်ဖွင့်ပါ။)*

### ၆.၃ Windows Task Scheduler တွင် Auto-Recovery Script ချိတ်ပါ
`deploy\windows\start_wsl_docker.ps1` Script သည် `startup.log` (`1MB` ကျော်လျှင် auto-rotate) ထိန်းသိမ်းခြင်း၊ Docker daemon ကို ၆၀ စက္ကန့်အထိ retry စောင့်ဖွင့်ပေးခြင်း၊ `docker compose up -d` (offline-safe) Run ပေးခြင်း၊ Firewall TCP `8080` စစ်ဖွင့်ပေးခြင်း၊ WSL2 `eth0` IP အသစ်ကို `netsh interface portproxy` Update လုပ်ပေးခြင်းနှင့် Windows 10 က WSL2 VM ကို idle auto-shutdown မလုပ်နိုင်စေရန် hidden background keep-alive (`wsl.exe -d Ubuntu -u root -- sleep infinity`) ဖွင့်ထားပေးခြင်းတို့ကို အလိုအလျောက် လုပ်ပေးသည်။

1. Windows **Task Scheduler** ဖွင့်ပြီး **Create Task...** နှိပ်ပါ။
2. **General Tab**:
   - Name: `MW-Dashboard-WSL-AutoStart`
   - **Run whether user is logged on or not** ကို ရွေးပါ။
   - **Run with highest privileges** ကို အမှန်ခြစ်ပါ။
3. **Triggers Tab** -> **New...**:
   - Begin the task: **At startup**
   - **Delay task for: 30 seconds**
4. **Actions Tab** -> **New...**:
   - Action: **Start a program**
   - Program/script: `powershell.exe`
   - Add arguments:
     ```text
     -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"
     ```
5. **Conditions Tab**: **Start the task only if the computer is on AC power** ကို **ဖြုတ်ထားပါ**။
6. **Settings Tab**: **Allow task to be run on demand** နှင့် **If the task fails, restart every: 1 minute** (`3 times`) ဖွင့်ပြီး **OK** နှိပ်ပါ။

### ၆.၄ PostgreSQL Crash Safety နှင့် Recovery စမ်းသပ်နည်း
- **Database ဘေးကင်းမှု**: PostgreSQL 16 သည် `mw_dashboard_postgres_data` volume ထဲရှိ WAL ကို ပြန်ဖတ်၍ ၁၀–၃၀ စက္ကန့်အတွင်း အလိုအလျောက် ပြန်တည်ဆောက်ပေးသည်။
- **Manual Emergency Recovery** (Admin PowerShell တွင်):
  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"
  ```

## ၇။ နေ့စဉ် PostgreSQL Backup နှင့် Restore (Verified Compressed `.dump`)

- **Auto Backup**: Task Scheduler တွင် နေ့စဉ် ည 11:00 နာရီတိုင်း (**Run whether user is logged on or not** + **Highest privileges**) `deploy\windows\backup_db.ps1` ကို Run ခိုင်းထားပါ —
  ```text
  -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\backup_db.ps1"
  ```
  - `backup_db.ps1` သည် PowerShell pipe / UTF-8 BOM corruption မဖြစ်စေရန် `mw-dashboard-db` container ထဲမှ `/backups/` volume ဆီသို့ တိုက်ရိုက် `pg_dump -Fc` (compressed `.dump`) ရေးသိမ်းပြီး `pg_restore --list` ဖြင့် integrity verify အောင်မြင်မှသာ ၁၄ ရက်ကျော် backup ဟောင်းများ (`.dump` နှင့် `.sql`) ကို ဖျက်ပေးသည်။
- **Manual Backup & Restore (WSL2 Ubuntu Terminal တွင်)**:
  ```bash
  cd /mnt/d/HZ/issue_db/mw-dashboard-app
  mkdir -p backups

  # Compressed Backup (.dump)
  docker exec mw-dashboard-db pg_dump -U app -Fc -f /backups/manual_backup.dump network_ops_db
  docker exec mw-dashboard-db pg_restore --list /backups/manual_backup.dump | head -n 20

  # Restore from .dump
  docker exec mw-dashboard-db pg_restore -U app -d network_ops_db --clean --if-exists /backups/manual_backup.dump
  ```

## ၈။ အဖွဲ့ဝင် ၁၀ ယောက် အသုံးပြုရန်နှင့် Code Update တင်ရန်

- **Team Browser URL**: `192.168.100.100:8080`
- Admin Account ဖြင့် Login ဝင်ပြီး **Users** စာမျက်နှာမှ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် `client` Role Account များ ဖန်တီးပေးပါ (Email များကို `.com` ဖြင့်သာ ထည့်ပါ)။
- **Code Update တင်ရန် (WSL2 Ubuntu Terminal တွင်)**:
  ```bash
  cd /mnt/d/HZ/issue_db/mw-dashboard-app
  git pull origin main
  docker compose up -d --build
  docker compose ps
  docker image prune -f
  ```

## ၉။ ဖြစ်လေ့ရှိသော ပြဿနာများ ဖြေရှင်းနည်း (Verified Troubleshooting)

1. **`SECRET_KEY must be set ... when APP_ENV=production`**:
   - `.env` ထဲတွင် `SECRET_KEY` မပါခြင်း သို့မဟုတ် 16 characters အောက်တိုနေခြင်း ဖြစ်သည်။ 32+ characters ရှိသော random key ထည့်ပြီး `sed -i 's/\r$//' .env && docker compose up -d` ပြန် Run ပါ။
2. **`FATAL: password authentication failed for user "app"`**:
   - `.env` ထဲတွင် Windows `\r` ပါနေခြင်း သို့မဟုတ် `POSTGRES_PASSWORD` နှင့် `DB_PASSWORD` မတူခြင်းကြောင့် ဖြစ်သည်။
   - ဖြေရှင်းနည်း (ကနဦး Setup တွင်): `sed -i 's/\r$//' .env` -> Password ၂ ခု တူအောင်ပြင် -> `docker compose down -v && docker compose up -d`။
3. **Login ဝင်ချိန် `POST /api/auth/login 200 OK` ဖြစ်ပြီး `GET /api/auth/me 500 Error` တက်ခြင်း**:
   - User email တွင် `.local` ပါနေ၍ Pydantic `EmailStr` က ငြင်းပယ်ခြင်း ဖြစ်သည်။
   - ဖြေရှင်းနည်း (Restart မလို):
     ```bash
     docker exec -it mw-dashboard-db psql -U app -d network_ops_db -c "UPDATE users SET email = 'admin@telecom.com' WHERE username = 'admin';"
     ```
4. **`127.0.0.1:8080` ဝင်ရသော်လည်း တခြား PC မှ LAN IP (`192.168.100.100:8080`) ဝင်မရခြင်း**:
   - Admin PowerShell တွင် `start_wsl_docker.ps1` ကို ပြန် Run ပြီး `netsh interface portproxy show all` ဖြင့် စစ်ပါ (`Connect to ipv4` အောက်တွင် သန့်ရှင်းသော WSL2 IPv4 တစ်ခုတည်း ဥပမာ `172.22.x.x` ဖြစ်နေရမည်)။
5. **`docker compose up -d --build` တွင် `deb.debian.org` (Fastly `151.101.x.x`) timeout သို့မဟုတ် `network is unreachable` (IPv6) တက်ခြင်း**:
   - `backend/Dockerfile` တွင် `APT_MIRROR=https://mirror.sg.gs` နှင့် `Acquire::ForceIPv4=true` ပါပြီးသားဖြစ်သည်။ အခြား mirror စမ်းလိုပါက `docker compose build --build-arg APT_MIRROR=http://ftp.sg.debian.org backend` သုံးပါ။ Image များ build ပြီးသားဖြစ်ပါက offline start အတွက် `docker compose up -d` ဖြင့်သာ Run ပါ။
6. **WSL2 တွင် `Could not resolve host: github.com` / `Temporary failure in name resolution` သို့မဟုတ် `172.22.x.1:53: i/o timeout` တက်ခြင်း (Outline VPN သို့မဟုတ် MM DPI Firewall)**:
   - အပိုင်း ၃ (အဆင့် ၃) ပါ single-line `printf` command များဖြင့် `/etc/wsl.conf` (`[boot] systemd=true` + `[network] generateResolvConf = false`), `/etc/resolv.conf` (`8.8.4.4`, `9.9.9.9`, `208.67.222.222` + `chattr +i /etc/resolv.conf`), နှင့် `/etc/docker/daemon.json` တို့ကို သတ်မှတ်ပြီး `cat /etc/resolv.conf` စစ်ကာ `service docker restart` လုပ်ပါ (Windows Terminal တွင် multi-line `EOF` paste လုပ်ပါက ဖိုင်မဖန်တီးမိဘဲ ပျောက်တတ်၍ single-line `printf` ကိုသာ သုံးပါ)။
7. **Windows PowerShell မှ `172.17.x.x` ping ရသော်လည်း WSL2 / Dashboard မှ `From 172.17.0.1 Destination Host Unreachable` တက်ခြင်း**:
   - Docker ၏ default `docker0` (`172.17.0.0/16`) နှင့် Telecom IP တိုက်နေခြင်း ဖြစ်သည်။ `docker compose down` -> `/etc/docker/daemon.json` တွင် `bip: 192.168.240.1/24` နှင့် `default-address-pools: 192.168.244.0/22` ပြောင်း -> `service docker stop && ip link delete docker0 2>/dev/null || true && service docker start` -> `docker compose up -d` ပြန် Run ပါ။ *(Build အတွက် VPN ဖွင့်ထားပါက Telecom ping မစမ်းမီ VPN ကို ပြန်ပိတ်ပါ။)*
8. **Backend / DB Health၊ Ping နှင့် Log စစ်ရန်**:
   ```bash
   docker compose ps
   curl -s 127.0.0.1:8080/api/health
   docker exec -it mw-dashboard-backend ping -c 4 -W 2 172.17.40.8
   docker logs mw-dashboard-backend --tail 50
   docker logs mw-dashboard-db --tail 50
   ```
