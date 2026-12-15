# MW Site Issue Checker — အသုံးပြုနည်းလမ်းညွှန် (User & Admin Guide)

ဤ Feature သည် Excel ၃ ဖိုင်ကို ကိုယ်တိုင်ဖွင့်ရှာနေရန် မလိုဘဲ PostgreSQL Database ထဲတွင် စုစည်းသိမ်းဆည်းကာ Browser မှ **Site ID တစ်ချက်တည်းရိုက်ရှာရုံဖြင့် Issue ရှိ/မရှိ** ချက်ချင်းစစ်ဆေးနိုင်ရန် တည်ဆောက်ထားပါသည်။

## ၁။ ချိတ်ဆက်ထားသော Excel Sheet ၃ ခု

| Tracker အမျိုးအစား | ဖတ်ယူမည့် Sheet အမည် | စစ်ဆေးသည့် Site ID Column များ | Active / Alert သတ်မှတ်ချက် |
| :--- | :--- | :--- | :--- |
| **MW Issue Tracker** | `Issue Tracker` | `Issue Site ID`, `Site A`, `Site B`, `Link ID(A-B)` | `Current Status` သည် `Closed` / `Resolved` မဟုတ်သည့် Ticket အားလုံး |
| **MW RSL Tracker** | `Details` | `Link ID` (ဥပမာ `AYW5140-AYW5220`) | `Status` တွင် `Closed` / `Resolved` မပါဝင်သည့် Link အားလုံး |
| **MW Utilization Report** | `MW Radio Link Utilization` | `Site A`, `Site B`, `PBA Site ID`, `MWRadioLinkName(SiteA-SiteB)` | `Max of Week` / `Max 4 Avg >= 70%` (Warning) သို့မဟုတ် `Issue Type` / `Actual Status` ပါရှိခြင်း (Issue) |

## ၂။ Admin အတွက် User ဖန်တီးခြင်းနှင့် Excel Data Import လုပ်နည်း

- **အဖွဲ့ဝင် ၁၀ ယောက်အတွက် Account ဖန်တီးခြင်း**: Admin Account ဖြင့် **Users** စာမျက်နှာတွင် `client` Role Account များ ဖန်တီးသည့်အခါ Email ကို `.com` (ဥပမာ `user1@telecom.com`) ဖြင့်သာ ထည့်သွင်းပါ (`.local` domain ကို Pydantic email validator က လက်မခံပါ)။

1. Admin Account ဖြင့် Login ဝင်ပြီး ဘယ်ဘက် Sidebar မှ **Site Issue Check** (`/admin/site-issue-check`) သို့ သွားပါ။
2. စာမျက်နှာအောက်ပိုင်းရှိ **Tracker Database Status & Excel Import** ကဏ္ဍတွင် ဖိုင် ၃ ခုအတွက် ကတ် ၃ ခု တွေ့ရပါမည်။
3. သက်ဆိုင်ရာကတ်အောက်ရှိ **Upload Excel (.xlsx)** ခလုတ်ကို နှိပ်ပြီး နောက်ဆုံးရ Excel ဖိုင်ကို ရွေးတင်ပါ —
   - `MW Issue Tracker-*.xlsx` -> **MW Issue Tracker** ကတ်
   - `MW RSL Tracker*.xlsx` -> **MW RSL Tracker** ကတ်
   - `MW Utilization Weekly Report*.xlsx` -> **MW Utilization Report** ကတ်
4. Upload တင်ပြီး စက္ကန့်ပိုင်းအတွင်း Database ထဲ Data အသစ်များ အစားထိုးဝင်ရောက်သွားပြီး **Total Records**, **Active Issues**, **Last Updated** တို့ Update ဖြစ်သွားပါမည်။

> **မှတ်ချက်**: Site ID များတွင် Space အပို၊ Newline၊ Suffix (`-NR8250-1`, `+2`, `-cluster`, `_2`) များ ပါနေသော်လည်း Backend Parser က အလိုအလျောက် သန့်စင်ပြီး Token Index ထုတ်ပေးထားပါသည်။

## ၃။ အဖွဲ့ဝင် ၁၀ ယောက်အတွက် 1-Click Site ID စစ်ဆေးနည်း

1. Browser မှ Windows 10 PC IP နှင့် Port (`192.168.100.100:8080`) သို့ ဝင်ပြီး မိမိ Account ဖြင့် Login ဝင်ပါ။
2. အပေါ် Navigation Bar ရှိ **Site Issue Check** (`/client/site-issue-check`) ကို နှိပ်ပါ။
3. Search box ထဲတွင် စစ်လိုသော **Site ID** (ဥပမာ `BAW5178`, `AYW5140`, `KNW6051`) ကို ရိုက်ထည့်ပြီး **Check Site** (သို့မဟုတ် Enter) နှိပ်ပါ။

### အဖြေ Verdict အရောင်များ၏ အဓိပ္ပာယ်

- **အနီရောင် (`ACTIVE ISSUE FOUND`)**: Issue Tracker သို့မဟုတ် RSL Tracker တွင် Open Issue ရှိနေသည် (သို့မဟုတ် Utilization Report တွင် Issue Type / Actual Status ဖော်ပြထားသည်)။
- **အဝါရောင် (`HIGH UTILIZATION WARNING`)**: Open Ticket မရှိသော်လည်း Radio Link တစ်ခုခု၏ Utilization သည် `70%` အထက် ရောက်နေသည်။
- **အစိမ်းရောင် (`NO ACTIVE ISSUE`)**: Database ထဲတွင် Site တွေ့ရှိပြီး လက်ရှိ Open Issue နှင့် High Utilization Alert မရှိပါ။
- **မီးခိုးရောင် (`SITE NOT FOUND`)**: Import လုပ်ထားသော Tracker ၃ ခုလုံးတွင် အဆိုပါ Site ID မတွေ့ပါ။

Closed ဖြစ်ပြီးသား Issue History များကို ကြည့်လိုပါက သက်ဆိုင်ရာဇယားထိပ်ရှိ **Show Closed History** ကို နှိပ်ပြီး ဖွင့်ကြည့်နိုင်ပါသည်။

## ၄။ API Endpoints (Reference)

- `GET /api/site-issue-check/status` — Tracker ၃ ခု၏ Database Record အရေအတွက်နှင့် နောက်ဆုံး Import အချိန်
- `GET /api/site-issue-check/lookup?site_id=BAW5178` — Site ID တစ်ခုချင်းစီအတွက် 1-Click Issue Lookup
- `POST /api/site-issue-check/import/{tracker_type}` — Admin Excel Import (`tracker_type`: `issue_tracker`, `rsl_tracker`, `utilization`)
