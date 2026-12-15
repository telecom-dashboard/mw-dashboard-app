# MW Site Issue Checker — အသုံးပြုနည်းလမ်းညွှန် (User & Admin Guide)

ဤ Feature သည် Excel ၄ ဖိုင်ကို ကိုယ်တိုင်ဖွင့်ရှာနေရန် မလိုဘဲ PostgreSQL Database ထဲတွင် စုစည်းသိမ်းဆည်းကာ Browser မှ **Site ID တစ်ချက်တည်းရိုက်ရှာရုံဖြင့် Issue ရှိ/မရှိ** ချက်ချင်းစစ်ဆေးနိုင်ရန် တည်ဆောက်ထားပါသည်။

- **Search Page (Site Issue Check)**: `/admin/site-issue-check` (Admin) နှင့် `/client/site-issue-check` (Team ၁၀ ယောက်)
- **Upload Page (Tracker Upload — Admin Only)**: `/admin/site-issue-upload`

## ၁။ ချိတ်ဆက်ထားသော Excel Sheet ၄ ခု

| Tracker အမျိုးအစား | ဖတ်ယူမည့် Sheet အမည် | စစ်ဆေးသည့် Site ID Column များ | Active / Alert သတ်မှတ်ချက် |
| :--- | :--- | :--- | :--- |
| **1. MW Issue Tracker** | `Issue Tracker` | `Issue Site ID`, `Site A`, `Site B`, `Link ID(A-B)` | `Current Status` သည် `Closed` / `Resolved` မဟုတ်သည့် Ticket အားလုံး |
| **2. MW RSL Issue Tracker** | `Details` | `Link ID` (ဥပမာ `AYW5140-AYW5220`) | `Status` တွင် `Closed` / `Resolved` မပါဝင်သည့် Link အားလုံး |
| **3. High Utilization Tracker** | `High Utilized Link` | `LinkID`, `LinkB-A`, `MW Reroute Link ID` | Open High Utilization Link (`WARNING`) သို့မဟုတ် `Issue Type` တွင် `No Issue` မဟုတ်သည့် ပြဿနာပါရှိခြင်း (`ISSUE`) |
| **4. MW Protection Tracker** | `MW Protection Link Status` | `POP to POP Paths`, `Point to Point Peering`, `MW Link(A-B)`, `Unique Link ID` | `MW Link Status` သည် `Working` မဟုတ်ခြင်း (သို့မဟုတ်) `ISIS Protocol Status` သည် `Down` ဖြစ်နေခြင်း |

### ပြသပေးမည့် Column အပြည့်အစုံ
- **RSL Issue Tracker (19 Columns)**: `WK`, `Region`, `Link ID`, `Capacity`, `Vendor`, `Planned Tx Power`, `Planned RSL`, `3 days Max Actual RSL`, `RSL difference`, `Impact Site`, `Priority`, `Status`, `Closed Date`, `WO Number`, `BO Remarks`, `Field Remarks`, `Field Action Taken & Remarks`, `Escalated Date`, `Aging Day`
- **High Utilization Tracker (20 Columns)**: `LinkID`, `LinkB-A`, `TX Zone`, `Vendor`, `Capacity`, `BanDZidth`, `Identified Week`, `Capacity of the link`, `Throughput Mbps`, `Planning Capacity`, `Utilization Status`, `Planning Utilization`, `Case Close Week No.`, `MW Project/Planning`, `MW Solution (Final)`, `MW Reroute Link ID`, `MW Solution (Temporary)`, `Issue Type`, `Issue Closed Date.`, `WO No.`
- **MW Protection Tracker (16 Columns)**: `SVLAN`, `POP to POP Paths`, `Point to Point Peering`, `MW Link(A-B)`, `Unique Link ID`, `MW Vendor`, `Config`, `Plan Capacity`, `Report Capacity`, `Min Capacity On MW Paths`, `MW Link Status`, `Owner`, `RCA`, `ISIS Protocol Status (IP Team Update)`, `MW Remark`, `IP / MW Remark`

## ၂။ Admin အတွက် User ဖန်တီးခြင်းနှင့် Excel Data Upload လုပ်နည်း

- **အဖွဲ့ဝင် ၁၀ ယောက်အတွက် Account ဖန်တီးခြင်း**: Admin Account ဖြင့် **Users** စာမျက်နှာတွင် `client` Role Account များ ဖန်တီးသည့်အခါ Email ကို `.com` (ဥပမာ `user1@telecom.com`) ဖြင့်သာ ထည့်သွင်းပါ (`.local` domain ကို Pydantic email validator က လက်မခံပါ)။

1. Admin Account ဖြင့် Login ဝင်ပြီး ဘယ်ဘက် Sidebar မှ **Tracker Upload** (`/admin/site-issue-upload`) စာမျက်နှာသို့ သွားပါ။
2. ဖိုင် ၄ ခုအတွက် ကတ် ၄ ခုအောက်ရှိ **Upload Excel (.xlsx)** ခလုတ်ကို နှိပ်ပြီး နောက်ဆုံးရ Excel ဖိုင်များကို ရွေးတင်ပါ —
   - `MW Issue Tracker-*.xlsx` -> **1. MW Issue Tracker** (`Issue Tracker`)
   - `MW RSL Tracker*.xlsx` -> **2. MW RSL Issue Tracker** (`Details`)
   - `High Utilization Tracker-*.xlsx` -> **3. High Utilization Tracker** (`High Utilized Link`)
   - `MW Protection Paths Status Tracker*.xlsx` -> **4. MW Protection Tracker** (`MW Protection Link Status`)
3. Upload တင်ပြီး စက္ကန့်ပိုင်းအတွင်း Database ထဲ Data အသစ်များ အစားထိုးဝင်ရောက်သွားပြီး အောက်ပိုင်းရှိ Preview Tab များ (`RSL Tracker`, `High Utilization`, `MW Protection`) တွင် Column အားလုံးကို ချက်ချင်း Filter လုပ်စစ်ဆေးနိုင်ပါသည်။

## ၃။ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် 1-Click Site ID စစ်ဆေးနည်း

1. Browser မှ Windows 10 PC IP နှင့် Port (`192.168.100.100:8080`) သို့ ဝင်ပြီး မိမိ Account ဖြင့် Login ဝင်ပါ။
2. **Site Issue Check** (`/client/site-issue-check`) စာမျက်နှာသို့ သွားပါ။
3. Search box ထဲတွင် စစ်လိုသော **Site ID** (ဥပမာ `BAW5178`, `AYW5140`, `MWW3147`, `KCW0037`) ကို ရိုက်ထည့်ပြီး **Check Site** နှိပ်ပါ။

## ၄။ API Endpoints (Reference)

- `GET /api/site-issue-check/status` — Tracker ၄ ခု၏ Database Record အရေအတွက်နှင့် နောက်ဆုံး Import အချိန်
- `GET /api/site-issue-check/lookup?site_id=MWW3147` — Site ID တစ်ခုချင်းစီအတွက် Tracker ၄ ခုလုံး 1-Click Issue Lookup
- `GET /api/site-issue-check/rsl-tracker?q=...` — RSL Tracker 19-Column Records
- `GET /api/site-issue-check/high-utilization?q=...` — High Utilization 20-Column Records
- `GET /api/site-issue-check/protection-tracker?q=...` — MW Protection 16-Column Records
- `POST /api/site-issue-check/import/{tracker_type}` — Admin Excel Import (`issue_tracker`, `rsl_tracker`, `high_utilization`, `protection_tracker`)
