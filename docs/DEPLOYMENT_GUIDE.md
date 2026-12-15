# Windows 10 WSL2 Ubuntu + Docker Deployment & Auto-Recovery Guide

ဤလမ်းညွှန်သည် **MW Dashboard App + 1-Click Site Issue Checker** ကို Windows 10 PC (RAM 16GB) ပေါ်တွင် **WSL2 Ubuntu + Docker Engine** (Docker Desktop မသုံးဘဲ) ဖြင့် Deploy လုပ်ရန်၊ ရုံးတွင်း အဖွဲ့ဝင် ၁၀ ယောက် Browser မှ ဝင်သုံးနိုင်ရန်နှင့် မီးပြတ်၍ PC ရုတ်တရက် ပိတ်သွားပါက လူကိုယ်တိုင် Login ဝင်စရာမလိုဘဲ အလိုအလျောက် ပြန်တက်လာစေရန် (Automated Recovery) လက်တွေ့စမ်းသပ်အတည်ပြုပြီးသား အဆင့်ဆင့် လမ်းညွှန်ဖြစ်ပါသည်။

## ၁။ စနစ်ဖွဲ့စည်းပုံ (Architecture)

`docker-compose.yml` တွင် Container ၃ ခု ပါဝင်ပြီး အားလုံးကို `restart: unless-stopped` ထားရှိထားပါသည်။

- **`mw-dashboard-db` (`postgres:16-alpine`)**: Excel ၅ ဖိုင် (MW Issue Tracker, MW RSL Issue Tracker, High Utilization Tracker, MW Weekly Utilization Report, MW Protection Tracker) ၏ Data များနှင့် `mw-dashboard-app` Data အားလုံးကို သိမ်းဆည်းသည်။ Persistent Volume (`mw_dashboard_postgres_data`) နှင့် PostgreSQL WAL (Write-Ahead Logging) ဖြင့် သိမ်းထား၍ မီးပြတ်ပြီး Restart ကျလည်း Data မပျောက်ပါ။
- **`mw-dashboard-backend` (`python:3.12-slim`)**: FastAPI + SQLAlchemy + OpenPyXL API Server (Port `8000`)။ စတင်တက်ချိန်တွင် Database Table များ အလိုအလျောက် ဖန်တီးပြီး Initial Admin Account ကို Seed လုပ်ပေးသည်။
- **`mw-dashboard-frontend` (`nginx:1.27-alpine`)**: React SPA Static Build ကို Serve ပေးပြီး `/api/` Request များကို Backend သို့ Proxy ပို့ပေးသည်။ Excel Upload အတွက် `50MB` အထိ ခွင့်ပြုထားသည်။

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
2. Ubuntu Terminal ထဲတွင် Docker Engine နှင့် Docker Compose plugin ကို သွင်းပြီး `service docker start` ဖြင့် စတင်ပါ။

## ၄။ Project Clone နှင့် Environment Configuration (`.env`) ပြင်ဆင်ခြင်း

1. WSL2 Ubuntu Terminal တွင် GitHub organization repo (`telecom-dashboard/mw-dashboard-app`, `main` branch) ကို `D:\HZ\issue_db\mw-dashboard-app` (`/mnt/d/HZ/issue_db/mw-dashboard-app`) သို့ Clone ဆွဲပါ။
2. Project root (`docker-compose.yml` နှင့် တစ်တန်းတည်း) တွင် `.env` ဖိုင် ဖန်တီးပြီး အောက်ပါအချက်များကို ဂရုစိုက်ဖြည့်ပါ —
   - **Port**: `APP_PORT` (`8080`)
   - **PostgreSQL နှင့် Backend DB Settings**: `POSTGRES_DB` / `DB_NAME` (`network_ops_db`), `POSTGRES_USER` / `DB_USER` (`app`), `POSTGRES_PASSWORD` နှင့် `DB_PASSWORD` (နှစ်ခု **အတိအကျ တူညီရမည်**၊ URL parsing error မတက်စေရန် `@`, `#`, `%`, `/` မပါဘဲ အက္ခရာနှင့် ဂဏန်းသာ သုံးပါ)
   - **JWT Auth**: `SECRET_KEY` (စာလုံး ၃၂ လုံးအထက်), `ACCESS_TOKEN_EXPIRE_MINUTES` (`480`)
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
WSL2 NAT Networking ကြောင့် `127.0.0.1:8080` ဝင်ရသော်လည်း တခြား PC များမှ ဝင်နိုင်ရန် **Admin PowerShell** တွင် အောက်ပါအတိုင်း Run ပေးရပါမည် —

```powershell
$wslIp = (wsl -d Ubuntu -u root -- hostname -I).Trim().Split(" ")[0]
Write-Output "WSL2 IP: $wslIp"
netsh interface portproxy delete v4tov4 listenport=8080 listenaddress=0.0.0.0
netsh interface portproxy add v4tov4 listenport=8080 listenaddress=0.0.0.0 connectport=8080 connectaddress=$wslIp
netsh interface portproxy show all
```

## ၆။ မီးပြတ်ပြီး PC ရုတ်တရက် ပိတ်သွားပါက အလိုအလျောက် ပြန်တက်စေရန် (Unexpected Power-Off Auto-Recovery Guide)

Windows 10 WSL2 Ubuntu တွင် PC မီးပြတ်ပြီး ပြန်တက်လာတိုင်း **(၁) Docker service ရပ်သွားခြင်း** နှင့် **(၂) WSL2 IP အသစ် ပြောင်းသွားခြင်း** ကြောင့် အောက်ပါ ၄ ဆင့်ကို တစ်ခါတည်း ချိန်ထားပါက မီးပြန်လာတိုင်း လူကိုယ်တိုင် Login ဝင်စရာမလိုဘဲ ၁–၂ မိနစ်အတွင်း Dashboard အလိုအလျောက် ပြန်တက်လာပါမည်။

### ၆.၁ BIOS တွင် AC Power Recovery ဖွင့်ထားပါ
- BIOS -> **Power Management** -> **Restore on AC Power Loss** (သို့မဟုတ် **AC Power Recovery**) -> **Power On**။
- မီးပြတ်ပြီး ပြန်လာသည်နှင့် PC ကို Power button နှိပ်စရာမလိုဘဲ အလိုအလျောက် ပြန်ဖွင့်ပေးသည်။

### ၆.၂ WSL2 Idle Auto-Shutdown မဖြစ်အောင် `.wslconfig` ချိန်ပါ
Windows 10 WSL2 သည် Terminal ပိတ်ထားပါက idle ဖြစ်ပြီး VM ကို အလိုအလျောက် ပိတ်တတ်သဖြင့် Windows user folder (`C:\Users\<YourWindowsUser>\.wslconfig`) တွင် အောက်ပါဖိုင်ကို ဖန်တီးထားပါ (RAM 16GB PC အတွက် WSL2 RAM ကိုပါ `6GB` ကန့်သတ်ထားပေးသည်) —

```ini
[wsl2]
memory=6GB
processors=4
vmIdleTimeout=-1
```

*(ပြင်ပြီးနောက် Admin PowerShell တွင် `wsl --shutdown` တစ်ချက် Run ပြီးမှ ပြန်ဖွင့်ပါ။)*

### ၆.၃ Windows Task Scheduler တွင် Auto-Recovery Script ချိတ်ပါ
`deploy\windows\start_wsl_docker.ps1` Script သည် Boot တက်ချိန်တွင် Docker daemon ကို ၆၀ စက္ကန့်အထိ retry စောင့်ဖွင့်ပေးခြင်း၊ `docker compose up -d` (offline-safe) Run ပေးခြင်း၊ Firewall TCP `8080` စစ်ဖွင့်ပေးခြင်း၊ WSL2 IP အသစ်ကို `netsh interface portproxy` Update လုပ်ပေးခြင်းနှင့် `D:\HZ\issue_db\mw-dashboard-app\logs\startup.log` တွင် မှတ်တမ်းတင်ခြင်းတို့ကို အလိုအလျောက် လုပ်ပေးသည်။

1. Windows **Task Scheduler** ဖွင့်ပြီး **Create Task...** နှိပ်ပါ။
2. **General Tab**:
   - Name: `MW-Dashboard-WSL-AutoStart`
   - **Run whether user is logged on or not** ကို ရွေးပါ။
   - **Run with highest privileges** ကို အမှန်ခြစ်ပါ။
3. **Triggers Tab** -> **New...**:
   - Begin the task: **At startup**
   - **Delay task for: 30 seconds** (WSL2 နှင့် Network interface များ အဆင်သင့်ဖြစ်စေရန်)။
4. **Actions Tab** -> **New...**:
   - Action: **Start a program**
   - Program/script: `powershell.exe`
   - Add arguments:
     ```text
     -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"
     ```
5. **Conditions Tab**:
   - **Start the task only if the computer is on AC power** ကို **ဖြုတ်ထားပါ** (UPS သုံးပါက ဘက်ထရီပေါ်မှာလည်း Run နိုင်ရန်)။
6. **Settings Tab**:
   - **Allow task to be run on demand** ကို ဖွင့်ထားပါ။
   - **If the task fails, restart every: 1 minute** (Attempt to restart up to: `3 times`) ဖွင့်ပြီး **OK** နှိပ် (Windows account password တောင်းပါက ထည့်ပေး) ပါ။

### ၆.၄ PostgreSQL Crash Safety နှင့် Recovery စမ်းသပ်နည်း
- **Database ဘေးကင်းမှု**: မီးရုတ်တရက်ပြတ်သွားသည့်အခါ PostgreSQL 16 သည် `mw_dashboard_postgres_data` volume ထဲရှိ WAL (Write-Ahead Log) ကို ပြန်ဖတ်၍ ၁၀–၃၀ စက္ကန့်အတွင်း အလိုအလျောက် ပြန်တည်ဆောက်ပေးသည်။ Backend container သည် DB `healthy` ဖြစ်မှသာ တက်မည်ဖြစ်၍ Data corruption မဖြစ်ပါ။
- **လက်တွေ့စမ်းသပ်နည်း**:
  1. Windows 10 PC ကို **Restart** ချပြီး Windows Login Screen တွင်သာ ထားထားပါ (Login မဝင်ပါနှင့်)။
  2. ၁–၂ မိနစ် စောင့်ပြီး အခြား PC Browser မှ `192.168.100.100:8080` ကို ဖွင့်စစ်ပါ။
  3. အဆင်မပြေပါက Windows ဝင်ပြီး `D:\HZ\issue_db\mw-dashboard-app\logs\startup.log` ကို ဖွင့်ကြည့်၍ ဘယ်အဆင့်တွင် Error တက်နေသည်ကို စစ်ဆေးပါ။
- **Manual Emergency Recovery** (လိုအပ်ပါက Admin PowerShell တွင် တစ်ကြောင်းတည်း ပြန် Run နိုင်သည်):
  ```powershell
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\start_wsl_docker.ps1"
  ```

## ၇။ နေ့စဉ် PostgreSQL Backup နှင့် Restore (WSL2 Ubuntu Docker)

- **Auto Backup**: Task Scheduler တွင် နေ့စဉ် ည 11:00 နာရီတိုင်း (**Run whether user is logged on or not** + **Highest privileges**) `deploy\windows\backup_db.ps1` ကို Run ခိုင်းထားပါ —
  ```text
  -NoProfile -ExecutionPolicy Bypass -File "D:\HZ\issue_db\mw-dashboard-app\deploy\windows\backup_db.ps1"
  ```
  (`D:\HZ\issue_db\mw-dashboard-app\backups\` ထဲတွင် ၁၄ ရက်စာ Backup သိမ်းပေးပြီး Backup အောင်မြင်မှသာ ဖိုင်ဟောင်းများကို ဖျက်ပေးသည်)။
- **Manual Backup & Restore (WSL2 Ubuntu Terminal တွင်)**:
  ```bash
  cd /mnt/d/HZ/issue_db/mw-dashboard-app
  mkdir -p backups

  # Backup
  docker exec mw-dashboard-db pg_dump -U app network_ops_db > backups/manual_backup.sql

  # Restore
  docker exec -i mw-dashboard-db psql -U app -d network_ops_db < backups/manual_backup.sql
  ```

## ၈။ အဖွဲ့ဝင် ၁၀ ယောက် အသုံးပြုရန်နှင့် Code Update တင်ရန်

- **Team Browser URL**: `192.168.100.100:8080` (Windows 10 Static IP နှင့် Port)
- Admin Account ဖြင့် Login ဝင်ပြီး **Users** စာမျက်နှာမှ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် `client` Role Account များ ဖန်တီးပေးပါ (Email များကို `.com` ဖြင့်သာ ထည့်ပါ)။
- **Code Update တင်ရန် (WSL2 Ubuntu Terminal တွင်)**:
  ```bash
  cd /mnt/d/HZ/issue_db/mw-dashboard-app
  git pull origin main
  docker compose up -d --build
  ```

## ၉။ ဖြစ်လေ့ရှိသော ပြဿနာများ ဖြေရှင်းနည်း (Verified Troubleshooting)

1. **`FATAL: password authentication failed for user "app"`**:
   - `.env` ထဲတွင် Windows `\r` ပါနေခြင်း သို့မဟုတ် `POSTGRES_PASSWORD` နှင့် `DB_PASSWORD` မတူခြင်း သို့မဟုတ် Volume အဟောင်းထဲတွင် Password အဟောင်း ကျန်နေခြင်းကြောင့် ဖြစ်သည်။
   - ဖြေရှင်းနည်း (ကနဦး Setup တွင်): `sed -i 's/\r$//' .env` -> Password ၂ ခု တူအောင်ပြင် -> `docker compose down -v && docker compose up -d`။
2. **Login ဝင်ချိန် `POST /api/auth/login 200 OK` ဖြစ်ပြီး `GET /api/auth/me 500 Error` တက်ခြင်း**:
   - User email တွင် `.local` (ဥပမာ `admin@telecom.local`) ပါနေ၍ Pydantic `EmailStr` က ငြင်းပယ်ခြင်း ဖြစ်သည်။
   - ဖြေရှင်းနည်း (Restart မလို):
     ```bash
     docker exec -it mw-dashboard-db psql -U app -d network_ops_db -c "UPDATE users SET email = 'admin@telecom.com' WHERE username = 'admin';"
     ```
3. **`127.0.0.1:8080` ဝင်ရသော်လည်း တခြား PC မှ LAN IP (`192.168.100.100:8080`) ဝင်မရခြင်း**:
   - PC Restart ကျပြီး WSL2 IP ပြောင်းသွားခြင်း သို့မဟုတ် Firewall ပိတ်နေခြင်း ဖြစ်နိုင်သည်။ Admin PowerShell တွင် `start_wsl_docker.ps1` ကို ပြန် Run ပြီး `netsh interface portproxy show all` ဖြင့် စစ်ပါ။
4. **`docker compose up -d --build` တွင် `network is unreachable` (IPv6) တက်ခြင်း**:
   - Image များ တစ်ခါ Build ပြီးသားဖြစ်ပါက `--build` မထည့်ဘဲ `docker compose up -d` ဖြင့်သာ Run ပါ။
5. **မီးပြတ်ပြီး ပြန်တက်ချိန် Dashboard မပွင့်ခြင်း**:
   - `D:\HZ\issue_db\mw-dashboard-app\logs\startup.log` ကို စစ်ပါ။
   - WSL2 Ubuntu Terminal တွင် `service docker status` နှင့် `docker compose ps` စစ်ပါ။
6. **Backend / DB Log စစ်ရန်**:
   ```bash
   docker logs mw-dashboard-backend --tail 50
   docker logs mw-dashboard-db --tail 50
   ```
