# MW Site Issue Checker & Utilization Check — အသုံးပြုနည်းလမ်းညွှန် (User & Admin Guide)

ဤ Feature သည် Excel ၅ ဖိုင်ကို ကိုယ်တိုင်ဖွင့်ရှာနေရန် မလိုဘဲ PostgreSQL Database ထဲတွင် စုစည်းသိမ်းဆည်းကာ Browser မှ **Site ID တစ်ချက်တည်းရိုက်ရှာရုံဖြင့် Issue ရှိ/မရှိ** နှင့် **Link အားလုံး၏ Utilization (Over >=70%, 80%–90%, >90% Vendor-wise နှင့် Under <70%)** ကို ချက်ချင်းစစ်ဆေးနိုင်ရန် တည်ဆောက်ထားပါသည်။

- **Site Issue Check (Issue & >=70% Alert Only)**: `/admin/site-issue-check` (Admin) နှင့် `/client/site-issue-check` (Team ၁၀ ယောက်)
- **Utilization Check (All Links + Vendor-wise 80–90% & >90%)**: `/admin/utilization-check` (Admin) နှင့် `/client/utilization-check` (Team ၁၀ ယောက်)
- **Tracker Upload (Admin Only)**: `/admin/site-issue-upload`

*(မှတ်ချက် — မလိုအပ်တော့သော Standalone Topology page `/admin/topology` ကို Sidebar နှင့် Router ထဲမှ ဖယ်ရှားထားပြီးဖြစ်ပါသည်။)*

## ၁။ ချိတ်ဆက်ထားသော Excel Sheet ၅ ခု

| Tracker အမျိုးအစား | ဖတ်ယူမည့် Sheet အမည် | စစ်ဆေးသည့် Site ID Column များ | Site Issue Check တွင် ပြသမည့် သတ်မှတ်ချက် |
| :--- | :--- | :--- | :--- |
| **1. MW Issue Tracker** | `Issue Tracker` | `Issue Site ID`, `Site A`, `Site B`, `Link ID(A-B)` | `Current Status` သည် `Closed` / `Resolved` မဟုတ်သည့် Ticket အားလုံး |
| **2. MW RSL Issue Tracker** | `Details` | `Link ID` (ဥပမာ `AYW5140-AYW5220`) | `Status` တွင် `Closed` / `Resolved` မပါဝင်သည့် Link အားလုံး |
| **3. High Utilization Tracker** | `High Utilized Link` | `LinkID`, `LinkB-A`, `MW Reroute Link ID` | Open High Utilization Link (`WARNING`) သို့မဟုတ် `Issue Type` တွင် `No Issue` မဟုတ်သည့် ပြဿနာပါရှိခြင်း (`ISSUE`) |
| **4. MW Weekly Utilization Report** | `MW Radio Link Utilization` | `Site A`, `Site B`, `Link Name (A-B)`, `Link Name (B-A)`, `PBA Site ID` | **Site Issue Check တွင် >=70% (Over Utilized) သို့မဟုတ် Reported Issue ရှိသော Link များသာ ပြသမည်** (Under <70% Link အားလုံးနှင့် Vendor-wise 80%–90%, >90% စာရင်းများကို **Utilization Check** စာမျက်နှာတွင် စစ်နိုင်သည်) |
| **5. MW Protection Tracker** | `MW Protection Link Status` | `POP to POP Paths`, `Point to Point Peering`, `MW Link(A-B)`, `Unique Link ID` | `MW Link Status` သည် `Working` မဟုတ်ခြင်း (သို့မဟုတ်) `ISIS Protocol Status` သည် `Down` ဖြစ်နေခြင်း |

### ပြသပေးမည့် Column အပြည့်အစုံ
- **RSL Issue Tracker (19 Columns)**: `WK`, `Region`, `Link ID`, `Capacity`, `Vendor`, `Planned Tx Power`, `Planned RSL`, `3 days Max Actual RSL`, `RSL difference`, `Impact Site`, `Priority`, `Status`, `Closed Date`, `WO Number`, `BO Remarks`, `Field Remarks`, `Field Action Taken & Remarks`, `Escalated Date`, `Aging Day`
- **High Utilization Tracker (20 Columns)**: `LinkID`, `LinkB-A`, `TX Zone`, `Vendor`, `Capacity`, `BanDZidth`, `Identified Week`, `Capacity of the link`, `Throughput Mbps`, `Planning Capacity`, `Utilization Status`, `Planning Utilization`, `Case Close Week No.`, `MW Project/Planning`, `MW Solution (Final)`, `MW Reroute Link ID`, `MW Solution (Temporary)`, `Issue Type`, `Issue Closed Date.`, `WO No.`
- **MW Protection Tracker (16 Columns)**: `SVLAN`, `POP to POP Paths`, `Point to Point Peering`, `MW Link(A-B)`, `Unique Link ID`, `MW Vendor`, `Config`, `Plan Capacity`, `Report Capacity`, `Min Capacity On MW Paths`, `MW Link Status`, `Owner`, `RCA`, `ISIS Protocol Status (IP Team Update)`, `MW Remark`, `IP / MW Remark`

## ၂။ Admin အတွက် User ဖန်တီးခြင်းနှင့် Excel Data Upload လုပ်နည်း

- **အဖွဲ့ဝင် ၁၀ ယောက်အတွက် Account ဖန်တီးခြင်း**: Admin Account ဖြင့် **Users** စာမျက်နှာတွင် `client` Role Account များ ဖန်တီးသည့်အခါ Email ကို `.com` (ဥပမာ `user1@telecom.com`) ဖြင့်သာ ထည့်သွင်းပါ (`.local` domain ကို Pydantic email validator က လက်မခံပါ)။

1. Admin Account ဖြင့် Login ဝင်ပြီး ဘယ်ဘက် Sidebar မှ **Tracker Upload** (`/admin/site-issue-upload`) စာမျက်နှာသို့ သွားပါ။
2. ဖိုင် ၅ ခုအတွက် ကတ် ၅ ခုအောက်ရှိ **Upload Excel (.xlsx)** ခလုတ်ကို နှိပ်ပြီး နောက်ဆုံးရ Excel ဖိုင်များကို ရွေးတင်ပါ —
   - `MW Issue Tracker-*.xlsx` -> **1. MW Issue Tracker** (`Issue Tracker`)
   - `MW RSL Tracker*.xlsx` -> **2. MW RSL Issue Tracker** (`Details`)
   - `High Utilization Tracker-*.xlsx` -> **3. High Utilization Tracker** (`High Utilized Link`)
   - `MW Utilization Weekly Report*.xlsx` -> **4. MW Weekly Utilization Report** (`MW Radio Link Utilization`)
   - `MW Protection Paths Status Tracker*.xlsx` -> **5. MW Protection Tracker** (`MW Protection Link Status`)
3. Upload တင်ပြီး စက္ကန့်ပိုင်းအတွင်း Database ထဲ Data အသစ်များ အစားထိုးဝင်ရောက်သွားပြီး အောက်ပိုင်းရှိ Preview Tab များ (`RSL Tracker`, `High Utilization`, `Weekly Utilization`, `MW Protection`) တွင် ချက်ချင်း Filter လုပ်စစ်ဆေးနိုင်ပါသည်။

### Excel Upload တင်ချိန် Database အပေါ် သက်ရောက်မှု (Important)
- **Tracker ၅ ခု (`/admin/site-issue-upload`)**: Upload တင်လိုက်သော Tracker Table တစ်ခုတည်းကို **Full Replace** (အဟောင်းဖျက်ပြီး Excel အသစ်ဖြင့် အပြည့်အစုံအစားထိုး) လုပ်ပါသည်။ ကျန် Tracker ၄ ခုနှင့် Link Budget ကို မထိခိုက်ပါ။
- **Link Budget (`/admin/microwave-link-budgets`)**: `LinkID` ပေါ်မူတည်၍ **Upsert (Update or Insert)** လုပ်ပါသည်။
  - Excel ထဲတွင် ပါဝင်သော `LinkID` သည် DB ထဲ၌ ရှိပြီးသားဖြစ်ပါက Excel တန်ဖိုးအတိုင်း (Manual edit လုပ်ထားသည့်တန်ဖိုးများအပါအဝင်) **Overwrite** ဖြစ်ပါမည်။
  - Excel ထဲတွင် မပါဝင်သော DB Row များကိုမူ မဖျက်ဘဲ ဒီအတိုင်း ချန်ထားပေးပါသည်။
  - Manual edit များ မပျောက်စေရန် Re-import မလုပ်မီ **Export Excel** အရင်ဆွဲပြီး ထိုဖိုင်ပေါ်၌သာ ပြင်ဆင်ပြန်တင်ပါ။

## ၃။ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် စစ်ဆေးနည်း

1. Browser မှ Windows 10 PC IP နှင့် Port (`192.168.100.100:8080`) သို့ ဝင်ပြီး မိမိ Account ဖြင့် Login ဝင်ပါ။
2. **Site Issue Check** (`/client/site-issue-check`) တွင် **Site ID** (ဥပမာ `BAW5178`, `AYW5095`, `MWW3147`) ကို ရိုက်ရှာပါက Active Issue များနှင့် `>=70%` Over-Utilized Link များကိုသာ ရှင်းရှင်းလင်းလင်း ပြသပေးပါမည်။
3. **Utilization Check** (`/client/utilization-check`) တွင် —
   - Site ID, Link Name, Township, Zone, TX Vendor, Ring ID သို့မဟုတ် PBA Site ဖြင့် ရှာဖွေနိုင်သည်။
   - **KPI Summary Cards** (`Total Links`, `Over >=70%`, `80% – 90%`, `>90% Critical`, `Under <70%`, `Reported Issues`) နှင့် **Vendor-wise Utilization (`80% – 90%` & `>90%`) Cards** များပေါ်ရှိ မည်သည့် Count / Vendor Card ကိုမဆို နှိပ်လိုက်သည်နှင့် အောက်ပိုင်းရှိ `MW Weekly Utilization Report` Table သို့ အလိုအလျောက် Scroll ဆင်းပြီး သက်ဆိုင်ရာ Link စာရင်းကို ချက်ချင်း Filter လုပ်ပြသပေးပါသည်။

## ၄။ API Endpoints (Reference)

- `GET /api/site-issue-check/status` — Tracker ၅ ခု၏ Database Record အရေအတွက်နှင့် နောက်ဆုံး Import အချိန်
- `GET /api/site-issue-check/lookup?site_id=MWW3147` — Site ID တစ်ခုချင်းစီအတွက် Tracker ၅ ခုလုံး 1-Click Issue Lookup (Weekly Utilization မှ `>=70%` / Issue များသာ)
- `GET /api/site-issue-check/utilization-check?q=&usage_filter=all|over|under|issue|80_90|gt_90&vendor=&limit=200&offset=0` — Weekly Utilization Report မှ Link အားလုံး (Over, 80%–90%, >90%, Under <70%) + Vendor-wise `80_90`/`gt_90` Breakdown + Matching High Utilization Tracker Rows
- `GET /api/site-issue-check/rsl-tracker?q=...` — RSL Tracker 19-Column Records
- `GET /api/site-issue-check/high-utilization?q=...` — High Utilization 20-Column Records
- `GET /api/site-issue-check/protection-tracker?q=...` — MW Protection 16-Column Records
- `POST /api/site-issue-check/import/{tracker_type}` — Admin Excel Import (`issue_tracker`, `rsl_tracker`, `high_utilization`, `weekly_utilization`, `protection_tracker`)
