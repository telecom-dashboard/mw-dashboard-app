# Windows 10 Docker Deployment Guide (WSL2 & Docker Desktop)

ဤလမ်းညွှန်သည် **MW Dashboard App + 1-Click Site Issue Checker** ကို Windows 10 PC (RAM 16GB) ပေါ်တွင် Docker ဖြင့် Deploy လုပ်ရန်၊ ရုံးတွင်း အဖွဲ့ဝင် ၁၀ ယောက် Browser မှ ဝင်သုံးနိုင်ရန်နှင့် မီးပျက်ပြီး Restart ကျတိုင်း အလိုအလျောက် ပြန်တက်လာစေရန် လက်တွေ့စမ်းသပ်အတည်ပြုပြီးသား အဆင့်ဆင့် လမ်းညွှန်ဖြစ်ပါသည်။

## ၁။ စနစ်ဖွဲ့စည်းပုံ (Architecture)

`docker-compose.yml` တွင် Container ၃ ခု ပါဝင်ပြီး အားလုံးကို `restart: unless-stopped` ထားရှိထားပါသည်။

- **`mw-dashboard-db` (`postgres:16-alpine`)**: Excel ၃ ဖိုင်၏ Data များနှင့် `mw-dashboard-app` Data အားလုံးကို သိမ်းဆည်းသည်။ Persistent Volume (`mw_dashboard_postgres_data`) ဖြင့် သိမ်းထား၍ PC Restart ကျလည်း Data မပျောက်ပါ။
- **`mw-dashboard-backend` (`python:3.12-slim`)**: FastAPI + SQLAlchemy + OpenPyXL API Server (Port `8000`)။ စတင်တက်ချိန်တွင် Database Table များ အလိုအလျောက် ဖန်တီးပြီး Initial Admin Account ကို Seed လုပ်ပေးသည်။
- **`mw-dashboard-frontend` (`nginx:1.27-alpine`)**: React SPA Static Build ကို Serve ပေးပြီး `/api/` Request များကို Backend သို့ Proxy ပို့ပေးသည်။ Excel Upload အတွက် `50MB` အထိ ခွင့်ပြုထားသည်။

## ၂။ Windows 10 ကြိုတင်ပြင်ဆင်ခြင်း (Prerequisites)

1. **BIOS Setting**:
   - **Virtualization (Intel VT-x / AMD-V)** ကို **Enabled** ဖွင့်ထားပါ။
   - **Restore on AC Power Loss -> Power On** ဖွင့်ထားပါ (မီးပျက်ပြီး ပြန်လာတာနဲ့ PC အလိုအလျောက် ပြန်ပွင့်စေရန်)။
2. **Static LAN IP**: Windows 10 PC ကို Static IP (ဥပမာ `192.168.100.100`) သတ်မှတ်ပါ။
3. **Power & Sleep Setting**: `Settings -> System -> Power & sleep` တွင် **Sleep -> Never** ထားပါ။
4. **Windows Defender Firewall**: Windows Defender Firewall -> Advanced Settings -> Inbound Rules တွင် TCP Port `8080` ကို Allow Rule ဖွင့်ပေးပါ။

## ၃။ Project Clone နှင့် Environment Configuration ပြင်ဆင်ခြင်း

1. GitHub organization repo (`telecom-dashboard/mw-dashboard-app`) မှ Project ကို Clone ဆွဲပါ။
2. Project root (`docker-compose.yml` နှင့် တစ်တန်းတည်း) တွင် environment ဖိုင် (`.env`) ဖန်တီးပြီး အောက်ပါအချက်များကို ဂရုစိုက်ဖြည့်ပါ —
   - **Port**: `APP_PORT` (`8080`)
   - **PostgreSQL နှင့် Backend DB Settings**: `POSTGRES_DB` / `DB_NAME` (`network_ops_db`), `POSTGRES_USER` / `DB_USER` (`app`), `POSTGRES_PASSWORD` နှင့် `DB_PASSWORD` (နှစ်ခု **အတိအကျ တူညီရမည်**၊ URL parsing error မတက်စေရန် `@`, `#`, `%`, `/` မပါဘဲ အက္ခရာနှင့် ဂဏန်းသာ သုံးပါ)
   - **JWT Auth**: `SECRET_KEY` (စာလုံး ၃၂ လုံးအထက်), `ACCESS_TOKEN_EXPIRE_MINUTES` (`480`)
   - **LAN URLs**: `FRONTEND_URL`, `BACKEND_URL`, `ALLOWED_ORIGINS` တို့တွင် Windows 10 PC ၏ တကယ့် Static LAN IP (`192.168.100.100:8080`) ကို မှန်ကန်စွာ ထည့်ပါ။
   - **Initial Admin Seed**: `SEED_ADMIN_USERNAME` (`admin`), `SEED_ADMIN_EMAIL` (**`.com` ဖြင့်သာ ထည့်ပါ — ဥပမာ `admin@telecom.com`။ `.local` သုံးပါက Pydantic email validator ကြောင့် Login ဝင်ချိန် 500 Error တက်ပါမည်**), `SEED_ADMIN_PASSWORD`, `UVICORN_WORKERS` (`2`)။

> **Windows တွင် `.env` ဖန်တီးပြီး WSL2 ၌ Run ပါက**: Windows Notepad မှ ပါလာတတ်သော `\r` (CRLF) ကို ဖယ်ရန် `sed -i 's/\r$//' .env` ကို အမြဲ Run ပေးပါ။

## ၄။ Option 1 (လက်တွေ့စမ်းသပ်ပြီး): WSL2 Ubuntu + Docker

### ၄.၁ WSL2 Ubuntu ထည့်သွင်းခြင်း
Admin PowerShell တွင် `wsl --install -d Ubuntu` Run ပြီး PC ကို Restart ချပါ။
*(Progress bar `0.0%` တွင် အကြာကြီးရပ်နေပါက `Ctrl+C` ရပ်၊ PC Restart ချပြီး `wsl --update --web-download` နှင့် `wsl --install -d Ubuntu --web-download` ဖြင့် သွင်းပါ)*။

### ၄.၂ Docker Build နှင့် Container စတင်ခြင်း
WSL2 Ubuntu Terminal တွင် Project ဖိုလ်ဒါသို့ သွားပြီး Run ပါ —

```bash
cd /mnt/d/HZ/issue_db/mw-dashboard-app
sed -i 's/\r$//' .env
docker compose up -d --build
docker compose ps
```

- Image များ တစ်ခါ Build ပြီးသွားပါက နောက်အကြိမ် Restart/Start လုပ်ချိန်တွင် `--build` မထည့်ဘဲ `docker compose up -d` ဖြင့်သာ Run ပါ (အင်တာနက်မလိုဘဲ ချက်ချင်းတက်သည်)။

### ၄.၃ တခြား PC များမှ LAN IP (`192.168.100.100:8080`) ဖြင့် ဝင်နိုင်အောင် Port Proxy ဖွင့်ခြင်း
WSL2 NAT Networking ကြောင့် `127.0.0.1:8080` ဝင်ရသော်လည်း တခြား PC များမှ ဝင်နိုင်ရန် **Admin PowerShell** တွင် အောက်ပါအတိုင်း Run ပေးရပါမည် —

```powershell
$wslIp = (wsl -d Ubuntu -- hostname -I).Trim().Split(" ")[0]
Write-Output "WSL2 IP: $wslIp"
netsh interface portproxy delete v4tov4 listenport=8080 listenaddress=0.0.0.0
netsh interface portproxy add v4tov4 listenport=8080 listenaddress=0.0.0.0 connectport=8080 connectaddress=$wslIp
```

Firewall Inbound Port `8080` ကိုပါ ဖွင့်ထားပြီး `netsh interface portproxy show all` ဖြင့် စစ်ဆေးပါ။

### ၄.၄ မီးပျက်ပြီး Auto-Start (Login မဝင်ဘဲ ပြန်တက်ရန်)
1. Windows **Task Scheduler** -> **Create Task** -> Name: `MW-Dashboard-AutoStart`
2. **General Tab**: **Run whether user is logged on or not** နှင့် **Run with highest privileges** ကို ရွေးပါ။
3. **Triggers Tab**: **At startup** (Delay `15 seconds`)။
4. **Actions Tab**: `deploy\windows\start_wsl_docker.ps1` ကို Run ခိုင်းထားပါ (WSL2 Docker စတင်ခြင်း၊ `docker compose up -d` နှင့် LAN Port Proxy ပြန်ချိတ်ခြင်းတို့ကို အလိုအလျောက် လုပ်ပေးသည်)။

## ၅။ Option 2: Docker Desktop (Windows 10)

1. **Docker Desktop for Windows** ကို Install လုပ်ပြီး **Settings -> General** တွင် **Start Docker Desktop when you sign in to your computer** ကို ဖွင့်ပါ။
2. *(WSL2 အဆင်မပြေသော Windows 10 Pro PC ဖြစ်ပါက Windows Features တွင် **Hyper-V** ဖွင့်ပြီး Docker Desktop Settings -> General တွင် **Use the WSL 2 based engine** ကို ဖြုတ်၍ Hyper-V ဖြင့် သုံးနိုင်သည်)*။
3. **Settings -> Resources**: CPUs `2–4`, Memory `4–6 GB` သတ်မှတ်ပါ။
4. PowerShell တွင် `docker compose up -d --build` ဖြင့် Run ပါ။
5. မီးပျက်ပြီး Auto-Start ဖြစ်စေရန် `netplwiz` ဖြင့် Windows Automatic Sign-in ဖွင့်ပြီး Task Scheduler (**At log on**) တွင် `deploy\windows\start_docker_desktop.ps1 -LockScreenAfterStart` ကို ချိတ်ထားပါ (Docker တက်ပြီးတာနဲ့ Screen ကို အလိုအလျောက် Lock ပြန်ချပေးသည်)။

## ၆။ နေ့စဉ် PostgreSQL Backup နှင့် Restore

- **Auto Backup**: Task Scheduler တွင် နေ့စဉ် ည 11:00 နာရီတိုင်း `deploy\windows\backup_db.ps1` ကို Run ခိုင်းထားပါ (`backups/` ထဲတွင် ၁၄ ရက်စာ Backup သိမ်းပေးသည်)။
- **Manual Backup & Restore**:
  ```powershell
  # Backup
  docker exec mw-dashboard-db pg_dump -U app network_ops_db > backups\manual_backup.sql

  # Restore
  Get-Content backups\manual_backup.sql | docker exec -i mw-dashboard-db psql -U app -d network_ops_db
  ```

## ၇။ အဖွဲ့ဝင် ၁၀ ယောက် အသုံးပြုရန်နှင့် Code Update တင်ရန်

- **Team Browser URL**: `192.168.100.100:8080` (Windows 10 Static IP နှင့် Port)
- Admin Account ဖြင့် Login ဝင်ပြီး **Users** စာမျက်နှာမှ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် `client` Role Account များ ဖန်တီးပေးပါ (Email များကို `.com` ဖြင့်သာ ထည့်ပါ)။
- **Code Update တင်ရန်**:
  ```bash
  git pull origin main
  docker compose up -d --build
  ```

## ၈။ ဖြစ်လေ့ရှိသော ပြဿနာများ ဖြေရှင်းနည်း (Verified Troubleshooting)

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
   - အဆင့် ၄.၃ မှ `netsh interface portproxy` Command နှင့် Windows Firewall Inbound TCP `8080` ဖွင့်ထားခြင်း ရှိ/မရှိ စစ်ပါ။
4. **`docker compose up -d --build` တွင် `network is unreachable` (IPv6) တက်ခြင်း**:
   - Image များ တစ်ခါ Build ပြီးသားဖြစ်ပါက `--build` မထည့်ဘဲ `docker compose up -d` ဖြင့်သာ Run ပါ။
5. **Backend / DB Log စစ်ရန်**:
   ```bash
   docker logs mw-dashboard-backend --tail 50
   docker logs mw-dashboard-db --tail 50
   ```
