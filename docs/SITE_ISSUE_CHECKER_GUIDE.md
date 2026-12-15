# MW Site Issue Checker — အသုံးပြုနည်းလမ်းညွှန် (User & Admin Guide)

ဤ Feature သည် Excel ၃ ဖိုင်ကို ကိုယ်တိုင်ဖွင့်ရှာနေရန် မလိုဘဲ PostgreSQL Database ထဲတွင် စုစည်းသိမ်းဆည်းကာ Browser မှ **Site ID တစ်ချက်တည်းရိုက်ရှာရုံဖြင့် Issue ရှိ/မရှိ** ချက်ချင်းစစ်ဆေးနိုင်ရန် တည်ဆောက်ထားပါသည်။

- **Search Page (Site Issue Check)**: `/admin/site-issue-check` (Admin) နှင့် `/client/site-issue-check` (Team ၁၀ ယောက်)
- **Upload Page (Tracker Upload — Admin Only)**: `/admin/site-issue-upload`

## ၁။ ချိတ်ဆက်ထားသော Excel Sheet ၃ ခု

| Tracker အမျိုးအစား | ဖတ်ယူမည့် Sheet အမည် | စစ်ဆေးသည့် Site ID Column များ | Active / Alert သတ်မှတ်ချက် |
| :--- | :--- | :--- | :--- |
| **1. MW Issue Tracker** | `Issue Tracker` | `Issue Site ID`, `Site A`, `Site B`, `Link ID(A-B)` | `Current Status` သည် `Closed` / `Resolved` မဟုတ်သည့် Ticket အားလုံး |
| **2. MW RSL Tracker** | `Details` | `Link ID` (ဥပမာ `AYW5140-AYW5220`) | `Status` တွင် `Closed` / `Resolved` မပါဝင်သည့် Link အားလုံး |
| **3. High Utilization Tracker** | `High Utilized Link` | `LinkID`, `LinkB-A`, `MW Reroute Link ID` | Open High Utilization Link (`WARNING`) သို့မဟုတ် `Issue Type` တွင် `No Issue` မဟုတ်သည့် ပြဿနာပါရှိခြင်း (`ISSUE`) |

### High Utilization Tracker တွင် ပြသမည့် Column ၂၀
`LinkID`, `LinkB-A`, `TX Zone`, `Vendor`, `Capacity`, `BanDZidth`, `Identified Week`, `Capacity of the link`, `Throughput Mbps`, `Planning Capacity`, `Utilization Status`, `Planning Utilization`, `Case Close Week No.`, `MW Project/Planning`, `MW Solution (Final)`, `MW Reroute Link ID`, `MW Solution (Temporary)`, `Issue Type`, `Issue Closed Date.`, `WO No.`

## ၂။ Admin အတွက် User ဖန်တီးခြင်းနှင့် Excel Data Upload လုပ်နည်း

- **အဖွဲ့ဝင် ၁၀ ယောက်အတွက် Account ဖန်တီးခြင်း**: Admin Account ဖြင့် **Users** စာမျက်နှာတွင် `client` Role Account များ ဖန်တီးသည့်အခါ Email ကို `.com` (ဥပမာ `user1@telecom.com`) ဖြင့်သာ ထည့်သွင်းပါ (`.local` domain ကို Pydantic email validator က လက်မခံပါ)။

1. Admin Account ဖြင့် Login ဝင်ပြီး ဘယ်ဘက် Sidebar မှ **Tracker Upload** (`/admin/site-issue-upload`) စာမျက်နှာသို့ သွားပါ။
2. ဖိုင် ၃ ခုအတွက် ကတ် ၃ ခုအောက်ရှိ **Upload Excel (.xlsx)** ခလုတ်ကို နှိပ်ပြီး နောက်ဆုံးရ Excel ဖိုင်များကို ရွေးတင်ပါ —
   - `MW Issue Tracker-*.xlsx` -> **1. MW Issue Tracker** (`Issue Tracker`)
   - `MW RSL Tracker*.xlsx` -> **2. MW RSL Tracker** (`Details`)
   - `High Utilization Tracker-*.xlsx` -> **3. High Utilization Tracker** (`High Utilized Link`)
3. Upload တင်ပြီး စက္ကန့်ပိုင်းအတွင်း Database ထဲ Data အသစ်များ အစားထိုးဝင်ရောက်သွားပြီး **Total Records**, **Active**, **Last Updated** တို့ Update ဖြစ်သွားပါမည်။ High Utilization Tracker Upload တင်ပြီးသည်နှင့် စာမျက်နှာအောက်ပိုင်းရှိ **Uploaded Records** ဇယားတွင် လိုအပ်သော Column ၂၀ လုံးကို ချက်ချင်း စစ်ဆေး filter လုပ်ကြည့်နိုင်ပါသည်။

## ၃။ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် 1-Click Site ID စစ်ဆေးနည်း

1. Browser မှ Windows 10 PC IP နှင့် Port (`192.168.100.100:8080`) သို့ ဝင်ပြီး မိမိ Account ဖြင့် Login ဝင်ပါ။
2. **Site Issue Check** (`/client/site-issue-check`) စာမျက်နှာသို့ သွားပါ။
3. Search box ထဲတွင် စစ်လိုသော **Site ID** (ဥပမာ `BAW5178`, `AYW5140`, `MWW3147`) ကို ရိုက်ထည့်ပြီး **Check Site** (သို့မဟုတ် Enter) နှိပ်ပါ။

### အဖြေ Verdict အရောင်များ၏ အဓိပ္ပာယ်

- **အနီရောင် (`ACTIVE ISSUE FOUND`)**: Issue Tracker သို့မဟုတ် RSL Tracker တွင် Open Issue ရှိနေသည် (သို့မဟုတ် High Utilization Tracker တွင် `Issue Type` ၌ ပြဿနာဖော်ပြထားသည်)။
- **အဝါရောင် (`HIGH UTILIZATION WARNING`)**: Open Ticket မရှိသော်လည်း High Utilization Tracker ထဲတွင် ပါဝင်နေသည်။
- **အစိမ်းရောင် (`NO ACTIVE ISSUE`)**: Database ထဲတွင် Site တွေ့ရှိပြီး လက်ရှိ Open Issue နှင့် High Utilization Alert မရှိပါ။
- **မီးခိုးရောင် (`SITE NOT FOUND`)**: Import လုပ်ထားသော Tracker ၃ ခုလုံးတွင် အဆိုပါ Site ID မတွေ့ပါ။

## ၄။ API Endpoints (Reference)

- `GET /api/site-issue-check/status` — Tracker ၃ ခု၏ Database Record အရေအတွက်နှင့် နောက်ဆုံး Import အချိန်
- `GET /api/site-issue-check/lookup?site_id=MWW3147` — Site ID တစ်ခုချင်းစီအတွက် 1-Click Issue Lookup
- `GET /api/site-issue-check/high-utilization?q=...` — High Utilization Tracker ၏ Column ၂၀ Records များ စစ်ဆေးရန်
- `POST /api/site-issue-check/import/{tracker_type}` — Admin Excel Import (`tracker_type`: `issue_tracker`, `rsl_tracker`, `high_utilization`)
