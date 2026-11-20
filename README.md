# llm-bridge

browser ကနေ တိုက်ရိုက် ခေါ်လို့ **မရတဲ့** LLM API တွေအတွက် ကိုယ့်ကွန်ပျူတာပေါ်မှာ
run လုပ်တဲ့ bridge ငယ်တစ်ခု။

```
browser page ──► http://127.0.0.1:8787/p/xkiro/v1/chat/completions ──► api.xkiro.com
                 (CORS ပေးတယ်)                                    (key ဒီမှာ)
```

dependency မရှိဘူး။ Node 18 ပဲ လိုတယ်။

```sh
git clone https://github.com/kowinhtike/llm-bridge   # private
cd llm-bridge && node server.mjs
```

**စာရွက်စာတမ်း**

| ဖိုင် | ဘာအတွက် |
|---|---|
| [INTEGRATION.md](INTEGRATION.md) | **တခြား app တွေကနေ ချိတ်နည်း** — Python၊ Node၊ browser `fetch`၊ `curl`၊ LangChain၊ mobile၊ LAN၊ ပြဿနာ ရှာတဲ့ ဇယား |
| [TERMUX.md](TERMUX.md) | ဖုန်းပေါ်မှာ run နည်း — အပြည့်အစုံ |

## ဘာကြောင့် လိုတာလဲ

API တစ်ခုက `Access-Control-Allow-Origin` ကို မပေးရင် browser က response ကို
**ဖတ်ခွင့် မရဘူး**။ Key မှန်နေလည်း မရဘူး။ ဒါက server က ငြင်းတာ မဟုတ်ဘူး —
browser ရဲ့ စည်းမျဉ်းပါ။

ဒါကို လွတ်နေတတ်တဲ့ အကြောင်းရင်းက **`curl` နဲ့ Node က `Origin` header ကို
မပို့ဘူး**။ ဒါကြောင့် terminal မှာ စမ်းသမျှ အားလုံး အောင်နေတယ် — page ကနေ
ခေါ်လိုက်တဲ့အခါမှ မရတာ။

xKiro က ဒီအမျိုးအစား ပါတယ်။ Groq၊ Coarena နဲ့ Requesty က `*` ပေးတာမို့ bridge
မလိုဘူး — ဒါပေမဲ့ key ကို browser မှာ မထားချင်ရင်၊ ဒါမှမဟုတ် တခြား app တွေကလည်း
သုံးချင်ရင် bridge ကတဆင့် ချိတ်လို့ ရတယ်။

## စတင်ခြင်း

```sh
cd llm-bridge
node server.mjs
```

ပြီးရင် <http://127.0.0.1:8787/> ကို ဖွင့်ပါ။ ကိုယ်သုံးမယ့် provider ရဲ့ key ကို
ထည့်ပြီး **သိမ်း** နှိပ်ပါ။ **စမ်း** က အဲဒီ key နဲ့ မော်ဒယ်စာရင်း ဆွဲယူကြည့်တယ်။

ပြီးရင် ပေါ်လာတဲ့ URL ကို Poe Poe ရဲ့ ⚙ → **Custom** → **Base URL** မှာ ထည့်ပါ:

```
http://127.0.0.1:8787/p/xkiro/v1
```

**Key ကို Poe Poe မှာ ထည့်ဖို့ မလိုဘူး** — bridge မှာ ရှိပြီးသား။

## Preset များ

| id | origin | CORS ကိုယ်တိုင် | မှတ်ချက် |
|---|---|---|---|
| `xkiro` | `https://api.xkiro.com` | ✗ | bridge မလိုဘဲ မရနိုင်ပါ |
| `numes` | `https://api.numes.ai` | ✗ | path က `/api/v1` (ဒါကြောင့် Poe Poe မှာ `…/p/numes/api/v1`) |
| `groq` | `https://api.groq.com/openai` | ✓ | bridge မလိုဘူး |
| `coarena` | `https://coarena.ai/api` | ✓ | bridge မလိုဘူး |
| `requesty` | `https://router.requesty.ai` | ✓ | အခမဲ့ မော်ဒယ် ၈ ခု၊ reasoning အရင်စဉ်းစားတယ် |
| `ollama` | `http://localhost:11434` | — | စက်ထဲက မော်ဒယ် |
| `custom` | (မင်း ရိုက်ထည့်) | ? | ကျန်တဲ့ host အားလုံး |

Preset တစ်ခုကို ထည့်ချင်ရင် `server.mjs` ရဲ့ `PRESETS` မှာ object တစ်ခု
ထည့်ရုံပါ — `origin`၊ `label`၊ `keyHint`၊ `keyUrl`၊ `note` ပဲ။ Route အသစ်
မလိုဘူး။

## URL တည်ဆောက်ပုံ

preset တစ်ခုက **origin ပဲ** သိမ်းတယ်၊ path မသိမ်းဘူး။ `/p/<id>` နောက်က
ဘာပါလာလည်း အဲဒီအတိုင်း origin နောက်မှာ ဆက်ထည့်တယ်။

| မင်း ပို့တာ | ဘယ်ကို ရောက်လဲ |
|---|---|
| `/p/xkiro/v1/chat/completions` | `https://api.xkiro.com/v1/chat/completions` |
| `/p/xkiro/v1/models` | `https://api.xkiro.com/v1/models` |
| `/p/ollama/v1/chat/completions` | `http://localhost:11434/v1/chat/completions` |

ဒါကြောင့် route အသစ် ထည့်စရာ မလိုဘူး — upstream မှာ endpoint အသစ် ပေါ်လာရင်
အလိုလို ရတယ်။ **`/v1` ကို URL ထဲမှာ ထည့်ရတယ်**၊ preset ထဲမှာ မပါဘူး။

## Route အားလုံး

| Route | ဘာလုပ်တာလဲ |
|---|---|
| `GET /` | web UI |
| `GET /api/config` | provider တွေ ရှိ/မရှိ (key က **ဘယ်တော့မှ** မပြန်ပို့ဘူး၊ အမြီး ၄ လုံးပဲ) |
| `POST /api/config` | key/origin သိမ်း — **loopback ကနေပဲ** |
| `GET /api/key?id=<id>` | သိမ်းထားတဲ့ key ကို **ပြန်ပေး** — loopback ကနေပဲ၊ `--public` မှာ ၄၀၃ |
| `POST /api/test?id=<id>` | key နဲ့ `/v1/models` ဆွဲကြည့် |
| `ANY /p/<id>/<path>` | upstream ဆီ တိုက်ရိုက် ပို့ |
| `ANY /t/<token>/p/<id>/<path>` | LAN / tunnel ကနေ ဝင်တဲ့အခါ လိုတဲ့ လမ်း |

### key ကို ပြန်ယူချင်ရင်

UI မှာ **key ကော်ပီ ကူး** ခလုတ် ရှိတယ်။ အဲဒါက `GET /api/key` ကို ခေါ်ပြီး
clipboard ထဲ ကူးတယ်။ Key ကို page ထဲ **အလိုအလျောက် ဘယ်တော့မှ မထည့်ဘူး** —
တောင်းမှ ပေးတယ်။

ဒါက "key ကို browser ဆီ ဘယ်တော့မှ မပြန်ပို့ဘူး" ဆိုတဲ့ ကတိကို အနည်းငယ်
ပြောင်းတယ် — **"မင်း တောင်းမှ၊ ဒီစက်ပေါ်မှာပဲ"** ဖြစ်သွားတယ်။ ဒါကြောင့်
`--public` က `/api/*` အားလုံးကို ပိတ်ထားတာက ဒီ route အတွက်လည်း အတူတူပဲ
အလုပ်လုပ်တယ်။

## `--public` — tunnel ခံတဲ့အခါ မဖြစ်မနေ

```sh
node server.mjs --public
```

**ဒါ မပါဘဲ tunnel မခံပါနဲ့။** ngrok၊ cloudflared၊ nginx — အားလုံး ကို
`127.0.0.1` ကနေ ချိတ်တယ်။ ဒါကြောင့် `isLoopback()` က အလုပ်မလုပ်တော့ဘူး၊
ပြီးတော့ tunnel URL ရှိသူတိုင်း:

- `/api/config` ကနေ **token ကို ရတယ်**
- `/` ကနေ **settings UI ကို ရတယ်** — key ကို ပြောင်းနိုင်တယ်
- `/p/<id>/…` ကို **token မလိုဘဲ** ခေါ်နိုင်တယ် — မင်းရဲ့ key နဲ့ ပိုက်ဆံကုန်တယ်

`--public` က အဲဒါ အားလုံးကို ပိတ်ပြီး `/t/<token>/p/…` တစ်ခုတည်း ဖွင့်တယ်:

| Route | `--public` မှာ |
|---|---|
| `/` | 404 |
| `/api/*` | 403 |
| `/p/<id>/…` | 403 |
| `/t/<token>/p/<id>/…` | ✅ |

Key ကို ပြင်ချင်ရင် `--public` မပါဘဲ ပြန်ဖွင့်ပြီး UI မှာ ပြင်ပါ
(ဒါမှမဟုတ် `config.json` ကို တိုက်ရိုက် ပြင်ပါ)။

> **တစ်ခါတည်း အဆင်ပြေအောင်:** `/t/<token>/p/…` ကို **normal mode မှာလည်း**
> သုံးလို့ ရတယ်။ ဒါကြောင့် app တွေမှာ token path ကို ထည့်ထားရင်
> `--public` ဖွင့်/မဖွင့် ပြောင်းလည်း လိပ်စာ ပြန်ပြင်စရာ မလိုဘူး။

## လုံခြုံရေး

- **Key ကို `config.json` မှာ သိမ်းတယ်** (`.gitignore` ထဲမှာ ရှိတယ်)။
  UI က ပုံမှန်အားဖြင့် `hasKey` နဲ့ `keyTail` ပဲ ရတယ်။ တစ်ခုတည်း ခြွင်းချက်က
  `GET /api/key` — မင်း ကိုယ်တိုင် **key ကော်ပီ ကူး** နှိပ်မှ ခေါ်တယ်၊
  loopback ကနေပဲ ရတယ်၊ `--public` မှာ ၄၀၃ ပြန်တယ်။
- **`/api/config` နဲ့ `/api/key` က loopback ကနေပဲ** လက်ခံတယ်။ LAN က လာတဲ့သူက
  bridge ကို သူ့ host ဆီ လှည့်လို့ မရဘူး၊ key ကိုလည်း ဖတ်လို့ မရဘူး။
- **LAN ဖွင့်ရင် token လိုတယ်**။ `--host 0.0.0.0` နဲ့ run လုပ်ရင် URL က
  `/t/<token>/p/…` ဖြစ်ရမယ်။ token မပါတဲ့ လမ်းကို ငြင်းတယ်။
- **`key` မပို့ရင် သိမ်းထားတဲ့ key ကို မဖျက်ဘူး** — `null` က "မထိပါ" လို့
  အဓိပ္ပာယ်ရတယ်။ ဖျက်ချင်ရင် "key ဖျက်" ခလုတ်။
- **Client က `Authorization` ပို့ရင် အဲဒါကို ဦးစားပေးတယ်**၊ မပို့မှ သိမ်းထားတဲ့
  key ကို သုံးတယ်။

> **key တွေ ထည့်ပြီး ဖြန့်ဝေတဲ့ app မလုပ်ပါနဲ့။** အခမဲ့ tier key တစ်ခုက
> တစ်နာရီအတွင်း သေတယ်၊ binary ထဲက ဆွဲထုတ်လို့ ရတယ်၊ ပြီးတော့ account ပိတ်ခံရတယ်။
> အဲဒီအခါ သုံးနေတဲ့ လူအားလုံး တစ်ပြိုင်နက် ကျသွားတယ်။ ဒါကြောင့် ဒီမှာ key
> ဘယ်တော့မှ မပါဘူး — run လုပ်တဲ့သူ ကိုယ်တိုင် ထည့်ရတယ်။

## Streaming

`Readable.fromWeb(upstream.body).pipe(res)` ကို သုံးတယ်။ `await upstream.text()`
လို့ ရေးရင် ရလဒ်က အတူတူပဲ ဖြစ်မယ်၊ ဒါပေမဲ့ စက်ရုပ်က စာပိုဒ်တစ်ခုလုံး ပြီးတဲ့အထိ
စောင့်ရမယ် — စကားပြောတဲ့ app အတွက် အဲဒါက ကြီးမားတဲ့ ခြားနားချက်။
`X-Accel-Buffering: no` ကလည်း လိုတယ်။

> **`stream.on('error')` မပါဘဲ မရဘူး။** Client က အဖြေ အလယ်မှာ ဖြတ်လိုက်ရင်
> (tab ပိတ်၊ `curl … | head`) `res.on('close')` က upstream ကို abort လုပ်တယ်၊
> အဲဒါက body ကို reject လုပ်တယ်၊ ပြီးတော့ **Readable ပေါ်က unhandled `error`
> က process တစ်ခုလုံးကို သတ်တယ်**။ Tab တစ်ခု ပိတ်တာနဲ့ bridge တစ်ခုလုံး ကျသွားတယ်။
> ဒါကို တကယ် ကြုံပြီးမှ သိရတာ — ခုတော့ listener နှစ်ခု ထည့်ထားပြီ။

## ဖုန်းမှာ (Termux)

```sh
pkg install nodejs
cd llm-bridge && node server.mjs
```

ဖုန်းရဲ့ browser မှာ <http://127.0.0.1:8787/> ဖွင့်ပါ — cert မလိုဘူး၊
`127.0.0.1` က secure context ပါ။ တခြား device ကနေ ခေါ်ချင်မှ `--host 0.0.0.0`
နဲ့ token လိုတယ်။

**အပြည့်အစုံ** (Termux သွင်းတာ၊ project ကူးတာ၊ screen ပိတ်လည်း ဆက်လည်အောင်၊
boot တိုင်း အလိုအလျောက် စလည်အောင်၊ ပြဿနာ ရှာတာ) → **[TERMUX.md](TERMUX.md)**

## ကန့်သတ်ချက်

- **ဒီကွန်ပျူတာ ဖွင့်ထားမှ အလုပ်လုပ်တယ်။** တခြားသူတွေ သုံးမယ်ဆိုရင် သူတို့လည်း
  ကိုယ်တိုင် run ဖို့ လိုတယ်။ ဒါက public service မဟုတ်ဘူး။
- **HTTPS မရှိရင် phone browser က `http://` ကို ပိတ်တတ်တယ်**။
  `--cert cert.pem --key key.pem` နဲ့ ဖွင့်ပါ။
- **Preset မှာ မပါတဲ့ host** ကို `custom` preset နဲ့ ထည့်ပါ — origin ကို
  ကိုယ်တိုင် ရိုက်ထည့်လို့ ရတယ်။
- **Key ကို disk ပေါ်မှာ ရိုးရိုးသိမ်းတယ်** (`config.json`, mode 600)။
  ဒါက ကိုယ့်စက်ပေါ်က ကိုယ့် key အတွက်ပဲ။ မျှဝေတဲ့ စက်မှာ မသုံးပါနဲ့။
