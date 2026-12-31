# Network Architecture, Docker Subnet & Link Level Ping Guide

ဤလမ်းညွှန်သည် **MW Dashboard App** ၏ Windows 10 WSL2 Ubuntu + Docker Network ဖွဲ့စည်းပုံ၊ Telecom Management Subnet (`172.17.0.0/16`) နှင့် IP မတိုက်စေရန် Custom Docker Subnet သတ်မှတ်ထားပုံ၊ VPN/DPI Firewall အောက်တွင် WSL2 DNS နှင့် Debian Mirror အလုပ်လုပ်ပုံ၊ နှင့် **Link Level Live Ping / 1-Click Path Trace / Shared Team History** စနစ်အသေးစိတ်ကို မှတ်တမ်းတင်ထားပါသည်။

## ၁။ Network Topology & Traffic Flow

### Inbound (Team LAN -> Dashboard)
```text
Team PCs / MacBook (192.168.100.x)
  -> http://192.168.100.100:8080 (Windows 10 Host: DESKTOP-EBK9GB0, Firewall TCP 8080)
  -> Windows netsh interface portproxy (0.0.0.0:8080 -> <WSL2 eth0 IP>:8080)
  -> WSL2 Ubuntu eth0 (NAT, e.g. 172.22.x.x)
  -> Docker Compose network mw_net (allocated from 192.168.244.0/22, /24 per network)
     ├── mw-dashboard-frontend (Nginx :8080, serves React SPA & proxies /api/)
     ├── mw-dashboard-backend  (FastAPI/Uvicorn --workers 2 :8000, non-root appuser)
     └── mw-dashboard-db       (PostgreSQL 16 :5432, volume mw_dashboard_postgres_data)
```

### Outbound (Dashboard Ping -> Telecom MW Equipment)
```text
AdminLinkLevelPage.jsx -> GET /api/tools/ping?host=172.17.40.8&site_id=MAW2116
  -> mw-dashboard-backend (192.168.244.x, iputils-ping via ping_group_range)
  -> WSL2 Ubuntu eth0 NAT
  -> Windows 10 Host LAN interface (192.168.100.100)
  -> Telecom MW Management Network (172.17.x.x, e.g. 172.17.40.8, 172.17.40.47)
```

## ၂။ Custom Docker Subnet Configuration (Mandatory for `172.17.x.x` Telecom IPs)

Docker Engine ၏ default `docker0` bridge subnet သည် **`172.17.0.0/16`** (`172.17.0.1`) ဖြစ်ပြီး default compose pool မှာ `172.17.0.0/16` – `172.31.0.0/16` ဖြစ်သည်။ Telecom Microwave site IP များ (`172.17.40.8`, `172.17.40.47` စသည်) နှင့် subnet တိုက်နေပါက WSL2 နှင့် container များမှ ping ပို့တိုင်း local `docker0` (`172.17.0.1`) ထဲသို့ ဝင်သွားပြီး `Destination Host Unreachable` ဖြစ်ပါသည်။

ထို့ကြောင့် WSL2 Ubuntu ၏ `/etc/docker/daemon.json` တွင် `172.16.0.0/12`, `10.0.0.0/8`, နှင့် Office LAN `192.168.100.0/24` တို့နှင့် လုံးဝမတိုက်သော subnet ကို အမြဲတမ်း သတ်မှတ်ထားရမည် —

```json
{
  "dns": ["8.8.4.4", "9.9.9.9", "208.67.222.222"],
  "bip": "192.168.240.1/24",
  "default-address-pools": [
    {
      "base": "192.168.244.0/22",
      "size": 24
    }
  ]
}
```

| Interface / Pool | CIDR | Purpose |
| :--- | :--- | :--- |
| Office LAN (Windows Host) | `192.168.100.0/24` | Team access (`192.168.100.100:8080`) |
| Telecom MW Management | `172.17.0.0/16` | Microwave site management IPs (routed via Windows host) |
| WSL2 Virtual NAT (`eth0`) | `172.22.x.x/20` (dynamic) | Windows <-> WSL2 bridge (`portproxy` target) |
| Docker `docker0` (`bip`) | `192.168.240.1/24` | Default Docker bridge (no `172.17.x.x` overlap) |
| Docker Compose Pool | `192.168.244.0/22` (`/24` blocks) | `mw-dashboard-app_mw_net` (`192.168.244.0/24` – `192.168.247.0/24`) |

## ၃။ WSL2 Static DNS နှင့် Outline VPN / DPI Firewall ကိုင်တွယ်ပုံ

Windows 10 တွင် Outline VPN ဖွင့်သုံးသည့်အခါ သို့မဟုတ် MM ISP/DPI firewall အောက်တွင် WSL2 ၏ auto-generated virtual gateway DNS (`172.22.x.1:53`) နှင့် `8.8.8.8` / `1.1.1.1` တို့ UDP timeout/block ဖြစ်ပြီး `git pull` နှင့် `docker compose build` တွင် `Could not resolve host` တက်တတ်သည်။

WSL2 Ubuntu တွင် အောက်ပါဖိုင် ၂ ခုကို အမြဲတမ်း သတ်မှတ်ပြီး `/etc/resolv.conf` ကို `chattr +i` ဖြင့် lock ထားပါ (Windows Terminal တွင် multi-line `EOF` paste ပြဿနာမဖြစ်စေရန် single-line `printf` သုံးပါ) —

- **`/etc/wsl.conf`**:
  ```ini
  [boot]
  systemd=true

  [network]
  generateResolvConf = false
  ```
- **`/etc/resolv.conf`** (symlink ကို `rm -f /etc/resolv.conf` ဖျက်ပြီး regular file အဖြစ် ဖန်တီးကာ `chattr +i /etc/resolv.conf` ဖြင့် lock ထားသည်):
  ```text
  nameserver 8.8.4.4
  nameserver 9.9.9.9
  nameserver 208.67.222.222
  ```

> **သတိပြုရန်**: `git pull` / `docker compose --build` အတွက် VPN ဖွင့်သုံးပြီးပါက Telecom internal IP (`172.17.x.x`) များကို ping ပြန်စမ်းချိန်တွင် **VPN ကို ပြန်ပိတ်ထားပါ** (full-tunnel VPN ဖွင့်ထားပါက internal route များ VPN ဘက်သို့ ရောက်သွားနိုင်သည်)။

## ၄။ Debian APT Mirror (`backend/Dockerfile`)

`deb.debian.org` သည် Fastly CDN (`151.101.x.x`) သို့ ညွှန်းနေပြီး ISP/DPI firewall ကြောင့် port 80/443 နှစ်ခုလုံး timeout ဖြစ်နိုင်သည်။ ထို့ကြောင့် `backend/Dockerfile` တွင် Singapore mirror **`https://mirror.sg.gs`** (`/debian` နှင့် `/debian-security` နှစ်ခုလုံး ပါဝင်) ကို default `ARG APT_MIRROR` အဖြစ် သတ်မှတ်ထားပြီး `Acquire::ForceIPv4=true` ဖြင့် build လုပ်သည်။

Mirror အခြားတစ်ခု ပြောင်း build လိုပါက —
```bash
docker compose build --build-arg APT_MIRROR=http://ftp.sg.debian.org backend
```

## ၅။ Link Level Live Ping, 1-Click Path Trace & Shared History Architecture

- **Container Binary & Non-Root Permission**:
  - `backend/Dockerfile` တွင် `iputils-ping` ထည့်သွင်းထားသည်။
  - `docker-compose.yml` ၏ `backend` service တွင် `sysctls: net.ipv4.ping_group_range: "0 2147483647"` ထည့်ထား၍ non-root `appuser` မှ `CAP_NET_RAW` root escalation မလိုဘဲ ICMP ping ပို့နိုင်သည်။
- **Backend Endpoints (`backend/app/routers/tools.py`)**:
  - `GET /api/tools/ping?host=<IP_OR_HOST>&site_id=<OPTIONAL>` (Admin / Client auth required) — Single-node live ping နှင့် `ping_trace_history` logging။
    - Target validation (`_validate_target`) ဖြင့် IPv4/IPv6/hostname စစ်ဆေးပြီး command injection နှင့် leading `-` flag များကို တားဆီးသည်။
    - Cross-platform ping flags: Linux (`-c 4 -W 2`), macOS (`-c 4 -W 2000`), Windows (`-n 4 -w 2000`) + `timeout=15s` guard (`FileNotFoundError`, `TimeoutExpired`, `OSError` များတွင် HTTP `500` မတက်ဘဲ JSON response ပြန်ပေးသည်)။
    - Structured classification (`status_code`, `status_label`, `error_message`): `Reachable`, `Reachable (Packet Loss)`, `Request Timed Out`, `TTL Expired`, `Destination Host Unreachable`, `Destination Net Unreachable`, `Destination Unreachable`, `Unknown Host`, `Permission Denied`, `Ping Unavailable`။
  - `POST /api/tools/ping-path` (Admin / Client auth required) — **1-Click Path Trace (Parallel Hop Ping + Break-Point Detection + Cross-Tracker Protection Impact)**။
    - `POP → Hop1 → ... → Target` (သို့မဟုတ် POP site ၏ unique IDU IP များ) ကို parallel ping စစ်ဆေးပြီး 30s TTL cache (`force_refresh` ဖြင့် bypass နိုင်) ဖြင့် မြန်ဆန်စွာ ပြန်ပေးသည်။
    - `last_reachable`, `first_unreachable`, `is_break_point`, `summary_status` (`break_detected`, `all_reachable`, `all_unreachable`, `no_pingable_ips`) နှင့် Break/Target Site အတွက် `protection_impact` (60s TTL cached index မှ) ကို အလိုအလျောက် တွက်ချက်ပေးပြီး `ping_trace_history` ထဲ သိမ်းဆည်းသည်။
  - `GET /api/tools/history?limit=50` & `DELETE /api/tools/history` (Admin-only clear) — PostgreSQL `ping_trace_history` table ဖြင့် Uvicorn `--workers 2` အားလုံးကြား Team-wide history ကို မျှဝေပေးပြီး (နောက်ဆုံး 250 records ကို auto-prune လုပ်သည်) မိနစ် ၃၀ အတွင်း Flapping ဖြစ်နေသော Target များ (`flapping_targets`) ကို အလိုအလျောက် ဖော်ထုတ်ပေးသည်။
- **Multi-IDU, Section Fiber, Single POP & IP Search Resolution (`backend/app/routers/link_level.py` + `frontend/src/utils/buildLinkLevelFlow.js`)**:
  - `/api/link-level` သည် `site_connectivity` + `mw_link_summaries` (`link_id` / `revise`, fallback `microwave_link_budgets`) + `mw_total_links` (`SiteA Link Availability PORT`, `SiteA IP`, `Protocol`) ကို live SQL join လုပ်ပြီး per-side `site_name_s1_ip`, `site_name_s2_ip`, `site_name_s1_port`, `site_name_s2_port` များကို ပို့ပေးသည်။
  - `Section Fiber` သို့မဟုတ် link_id မကိုက်သော POP site များ (ဥပမာ `MAW2772` -> `172.17.61.242` HTTPS) အတွက် `tl_by_site` site-level IP fallback ဖြင့် IP/Port/Protocol ကို အလိုအလျောက် ချိတ်ဆက်ပေးပြီး `site_connectivity` ထဲမပါသည့် standalone **Single POP** site များကိုပါ auto-load လုပ်ပေးသည်။
  - `AdminLinkLevelPage.jsx` တွင် Site ID, POP, Link ID အပြင် **IP Address** (ဥပမာ `172.17.61.242`) ဖြင့်ပါ တိုက်ရိုက် ရှာဖွေ focus / Ping / Login လုပ်နိုင်သည်။
  - Downlink site တစ်ခုကို Trace လုပ်သောအခါ POP hop တွင် `Hop1` ဘက်မျက်နှာမူထားသော POP-side Downlink IDU IP ကို အလိုအလျောက် ရွေးချယ် ping ပေးပြီး Break Point တွေ့ပါက `Last UP` ၏ Downlink IDU ကို 1-click Login / Ping လုပ်နိုင်သည်။
- **Frontend UI (`AdminLinkLevelPage.jsx`, `LinkLevelTopBar.jsx`, `TracePathResultCard.jsx`, `PingTraceHistoryDrawer.jsx`, `PingResultModal.jsx`, `SiteIduPickerModal.jsx`, `LinkLevelNode.jsx`)**:
  - `LinkLevelTopBar` တွင် `Protection: N Routes (SVLAN...) →` clickable badge နှင့် `Trace History` (flapping count badge ပါ) ခလုတ်များကို တိုက်ရိုက်ပြသသည်။
  - `PingResultModal` တွင် color-coded `status_label` badge၊ failure reason banner၊ `Sent/Recv/Loss/Min/Avg/Max` နှင့် Raw Output ပြသသည်။
  - `TracePathResultCard` (bottom-right draggable/minimizable — minimized bar တွင်ပါ `N Prot →` badge ပါဝင်) နှင့် node corner badges (`✓`, `✕`, `✕ BREAK`, `!`, `?`) ဖြင့် vendor node color များ မပြောင်းလဲဘဲ break point ကို ချက်ချင်းပြသသည်။
  - `PingTraceHistoryDrawer` တွင် အဖွဲ့သားများ၏ လတ်တလော Ping/Trace မှတ်တမ်းများ၊ Flapping chip များနှင့် click-to-focus feature ပါဝင်သည်။
  - `SiteIduPickerModal` တွင် IP တူသော shared downlink များကို 1 card တည်းအဖြစ် စုစည်းပြသပြီး **ALU** equipment များအတွက် web browser `Login` ကို dim/disable လုပ်ထားသည် (`Ping` ကို ဆက်သုံးနိုင်သည်)။

## ၆။ Reboot & Restart Persistence Matrix

| Event | `/etc/docker/daemon.json` & `/etc/wsl.conf` | Containers & Ping | `portproxy` (`192.168.100.100:8080`) | Manual Action Needed? |
| :--- | :--- | :--- | :--- | :--- |
| **Windows 10 Host Reboot / Power Outage** | Persisted | Auto-started by `start_wsl_docker.ps1` | Auto-updated to new `eth0` IP | **None** (Task Scheduler handles all) |
| **Manual `wsl --shutdown` (no reboot)** | Persisted | Needs `start_wsl_docker.ps1` | Needs refresh (new `eth0` IP) | Run `start_wsl_docker.ps1` once in Admin PowerShell |
| **Container Restart (`docker compose restart`)** | Persisted | Persisted | Unchanged (`eth0` IP unchanged) | **None** |
