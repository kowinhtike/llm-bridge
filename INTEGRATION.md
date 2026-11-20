# တခြား app တွေကနေ ဘယ်လို သုံးမလဲ

ဒီ bridge က **OpenAI-compatible** ပါ။ ဒါကြောင့် OpenAI SDK သုံးနိုင်တဲ့ app
တိုင်းက `base_url` တစ်ကြောင်း ပြောင်းရုံနဲ့ ချိတ်နိုင်တယ်။

```
base_url = http://127.0.0.1:8787/p/<provider>/<upstream-path>
```

ဥပမာ xKiro ဆိုရင်:

```
http://127.0.0.1:8787/p/xkiro/v1
```

---

## ၁။ လမ်း (URL) တည်ဆောက်ပုံ

`/p/<id>` နောက်က ဘာပါလာလည်း **အဲဒီအတိုင်း** upstream ဆီ ရောက်တယ်။

| မင်း ရေးတာ | ဘယ်ကို ရောက်လဲ |
|---|---|
| `…/p/xkiro/v1/chat/completions` | `https://api.xkiro.com/v1/chat/completions` |
| `…/p/xkiro/v1/models` | `https://api.xkiro.com/v1/models` |
| `…/p/numes/api/v1/chat/completions` | `https://api.numes.ai/api/v1/chat/completions` |
| `…/p/ollama/v1/chat/completions` | `http://localhost:11434/v1/chat/completions` |

> **`/v1` ကို URL ထဲမှာ ထည့်ရတယ်။** preset က origin ပဲ သိမ်းတယ်၊ path မသိမ်းဘူး။
> host တစ်ခုစီရဲ့ path က မတူနိုင်တာမို့ (numes က `/api/v1`) ဒါကို app က
> သိထားရမယ်။

`<id>` က bridge UI မှာ ရှိတဲ့ card နာမည်: `xkiro`၊ `groq`၊ `coarena`၊ `ollama`၊
`numes`၊ `custom`။

---

## ၂။ Python — `openai` SDK

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8787/p/xkiro/v1",
    api_key="unused",          # bridge မှာ key ရှိပြီးသား — ဒါက dummy
)

stream = client.chat.completions.create(
    model="mistralai/mistral-large-2512",
    messages=[{"role": "user", "content": "ပုဂံအကြောင်း နှစ်ကြောင်း ပြောပါ"}],
    stream=True,
)
for chunk in stream:
    piece = chunk.choices[0].delta.content
    if piece:
        print(piece, end="", flush=True)
```

`api_key` ကို ဘာပဲထည့်ထည့် ရတယ် — OpenAI SDK က ဗလာ မလက်ခံလို့ပါ။
bridge က client ရဲ့ `Authorization` ကို ဦးစားပေးတာမို့ **တကယ့် key ကို
ဒီမှာ မထည့်ပါနဲ့** — ထည့်ရင် bridge ရဲ့ key ကို လွှမ်းသွားတယ်။

Key ကို app ကိုယ်တိုင် ကိုင်ချင်ရင် (bridge မှာ မသိမ်းချင်ရင်) ဒီလို ရတယ်:

```python
client = OpenAI(base_url="http://127.0.0.1:8787/p/xkiro/v1", api_key=os.environ["XKIRO_KEY"])
```

---

## ၃။ Node / TypeScript — `openai` SDK

```js
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: 'http://127.0.0.1:8787/p/xkiro/v1',
  apiKey: 'unused',
});

const stream = await client.chat.completions.create({
  model: 'mistralai/mistral-large-2512',
  messages: [{ role: 'user', content: 'မင်္ဂလာပါ' }],
  stream: true,
});
for await (const chunk of stream) process.stdout.write(chunk.choices[0]?.delta?.content ?? '');
```

---

## ၄။ Browser — `fetch` (Poe Poe က ဒီလိုပဲ လုပ်တယ်)

Bridge က `Access-Control-Allow-Origin: *` ပေးတာမို့ page ကနေ တိုက်ရိုက်
ခေါ်လို့ ရတယ်။

```js
const res = await fetch('http://127.0.0.1:8787/p/xkiro/v1/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: 'mistralai/mistral-large-2512',
    stream: true,
    messages: [{ role: 'user', content: 'မင်္ဂလာပါ' }],
  }),
});

const reader = res.body.getReader();
const decoder = new TextDecoder();
let buffer = '';

for (;;) {
  const { done, value } = await reader.read();
  if (done) break;
  buffer += decoder.decode(value, { stream: true });

  // SSE က `data: {...}` လိုင်းတွေ — တစ်ကြောင်းစီ ဖြတ်ပြီး parse လုပ်ရတယ်။
  const lines = buffer.split('\n');
  buffer = lines.pop();
  for (const line of lines) {
    // `data:{…}` (space မပါ) ကိုလည်း လက်ခံအောင် slice(5) ပြီး trim လုပ်တယ်။
    if (!line.startsWith('data:')) continue;
    const payload = line.slice(5).trim();
    if (payload === '[DONE]') return;
    const piece = JSON.parse(payload).choices?.[0]?.delta?.content;
    if (piece) process(piece);
  }
}
```

`Content-Type` ကို မပို့ရင် preflight မလိုဘူး၊ ဒါပေမဲ့ JSON body ပို့တာမို့
ပို့တာက ပိုရှင်းတယ်။ Bridge က `OPTIONS` ကို ၂၀၄ နဲ့ ပြန်တယ်။

> **`stream: true` မထည့်ရင်** အဖြေ တစ်ခုလုံး ပြီးမှ ပြန်လာတယ်။ စကားပြော app
> အတွက် အဲဒါက ကြီးမားတဲ့ ခြားနားချက်။

---

## ၅။ `curl`

```sh
curl -N http://127.0.0.1:8787/p/xkiro/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"mistralai/mistral-large-2512","stream":true,
       "messages":[{"role":"user","content":"hi"}]}'
```

`-N` က buffer မလုပ်ဘဲ တိုက်ရိုက် ပြဖို့။

---

## ၆။ LangChain / LlamaIndex

`base_url` တစ်ခုတည်း ပြောင်းရုံ။

```python
from langchain_openai import ChatOpenAI

llm = ChatOpenAI(
    base_url="http://127.0.0.1:8787/p/xkiro/v1",
    api_key="unused",
    model="mistralai/mistral-large-2512",
    streaming=True,
)
```

Embedding လိုရင်လည်း အလားတူ — `/p/<id>/v1/embeddings` ကို ခေါ်ရုံ၊
upstream မှာ အဲဒီ route ရှိရင်ရတယ်။

---

## ၇။ Mobile / Desktop app (Flutter၊ Swift၊ Kotlin၊ Electron)

**Native app တွေမှာ CORS မရှိဘူး။** ဒါကြောင့် သူတို့က provider ကို
တိုက်ရိုက် ခေါ်လို့ ရတယ် — bridge မလိုဘူး။

Bridge ကို သုံးချင်တဲ့ အကြောင်းရင်း နှစ်ခု ရှိတယ်:

1. **key ကို app ထဲ မထည့်ချင်ရင်** — binary ထဲက key ကို ဆွဲထုတ်လို့ ရတယ်
2. **host တစ်ခုကို app နဲ့ တခြား app နှစ်ခုက မျှသုံးချင်ရင်**

ဖုန်းကနေ ကွန်ပျူတာပေါ်က bridge ကို ခေါ်မယ်ဆိုရင်:

```sh
node server.mjs --host 0.0.0.0 --cert cert.pem --key key.pem
```

ပြီးရင် URL က token ပါရမယ်:

```
https://192.168.1.20:8787/t/<token>/p/xkiro/v1
```

token ကို UI က ကော်ပီပေးတယ်။ **`http://` ကို iOS က ပိတ်တတ်တယ်**၊
ဒါကြောင့် cert လိုတယ်။

---

## ၈။ Provider အသစ် ထည့်ချင်ရင်

`server.mjs` ကို မပြင်ရဘူး။ UI မှာ **Custom** card ရဲ့
**Upstream origin** ကို ရိုက်ထည့်ပြီး key ထည့်ပါ။ ပြီးရင်:

```
http://127.0.0.1:8787/p/custom/v1
```

Card တစ်ခုက key တစ်ခုပဲ ကိုင်တယ်။ host တစ်ခုတည်းမှာ account နှစ်ခု
သုံးချင်ရင် တစ်ခုကို `custom` မှာ ထည့်ပါ။

---

## ၉။ Key ဘယ်သူ ပိုင်လဲ

Bridge က **client ရဲ့ `Authorization` ကို ဦးစားပေး**တယ်၊ မပါမှ သူ့ဆီမှာ
သိမ်းထားတဲ့ key ကို သုံးတယ်။

| အခြေအနေ | ဘယ် key သုံးလဲ |
|---|---|
| app က `Authorization: Bearer …` ပို့တယ် | **app ရဲ့ key** (bridge က မထိဘူး) |
| app က မပို့ဘူး၊ bridge မှာ key ရှိတယ် | **bridge ရဲ့ key** |
| နှစ်ခုလုံး မရှိဘူး | upstream က 401 ပြန်တယ် |

ဒါကြောင့်:

- **Browser app** ဆို key ကို bridge မှာ ထားပါ — page ထဲ မထည့်ပါနဲ့
  (`localStorage` ကို ဒီ origin က script ဖတ်နိုင်တယ်)
- **Server-side app** ဆို သူ့ key ကိုယ်တိုင် ပို့တာ ပိုကောင်းတယ် — bridge က
  ရိုးရိုး proxy ဖြစ်သွားတယ်

---

## ၁၀။ Tunnel — internet ကနေ ချိတ်ချင်ရင်

Cloudflare Workers ပေါ် တင်ထားတဲ့ web app ကနေ ကိုယ့်ကွန်ပျူတာပေါ်က bridge ကို
ခေါ်ချင်ရင် **tunnel** လိုတယ်။

**`127.0.0.1` ကို တိုက်ရိုက် ခေါ်လို့ မရဘူး** — Chrome က
`Permission was denied for this request to access the loopback address space`
လို့ ငြင်းတယ် (Private Network Access)။ ဒါက bridge ရဲ့ setting မဟုတ်ဘူး၊
browser ရဲ့ စည်းမျဉ်း။

```sh
# ၁။ bridge ကို public mode နဲ့ ဖွင့်
node server.mjs --public

# ၂။ tunnel ခံ
cloudflared tunnel --url http://127.0.0.1:8787
# → https://xxx-yyy-zzz.trycloudflare.com
```

ပြီးရင် app မှာ ဒီ base URL ကို ထည့်ပါ:

```
https://xxx-yyy-zzz.trycloudflare.com/t/<token>/p/xkiro/v1
```

`<token>` က `config.json` ထဲက `token` (ဒါမှမဟုတ် `--public` မပါဘဲ ဖွင့်ရင် UI က ပြတယ်)။

| | ngrok | cloudflared |
|---|---|---|
| `/chat/completions` | ✅ | ✅ |
| `/models` (စာရင်း ဆွဲယူ) | ❌ browser warning HTML ပြန်တယ် | ✅ |
| account | authtoken လိုတယ် | မလိုဘူး (quick tunnel) |
| URL တည်ငြိမ်မှု | session ပြီးရင် ပြောင်း | ပြောင်း |

> **`--public` မပါဘဲ tunnel မခံပါနဲ့။** tunnel က `127.0.0.1` ကနေ ချိတ်တာမို့
> bridge က "local" လို့ ထင်တယ် — ပြီးတော့ URL ရှိသူတိုင်း UI ကို ရ၊ token ကို ရ၊
> မင်းရဲ့ key နဲ့ ခေါ်နိုင်တယ်။ `--public` က UI နဲ့ `/api` ကို ပိတ်ပြီး
> `/t/<token>/p/…` တစ်ခုတည်း ဖွင့်တယ်။

**ဒါပေမဲ့ မှတ်ထားပါ** — tunnel က ဖွင့်ထားမှ အလုပ်လုပ်တယ်၊ URL က public ပါ၊
ပြီးတော့ Cloudflare quick tunnel က uptime အာမမခံဘူး။ ကိုယ်တိုင်သုံးဖို့ဆိုရင်
locally ပဲ ဆက်သုံးတာ ပိုရိုးတယ်။

---

## ၁၁။ ပြဿနာ ရှာတဲ့ ဇယား

| ရောက်တဲ့ အမှား | အကြောင်းရင်း | ဖြေရှင်းပုံ |
|---|---|---|
| `404 no such route` | `/p/` မပါဘူး | `…/p/xkiro/v1/…` ဖြစ်ရမယ် |
| `404 page not found` (upstream က) | path မှားတယ် | numes ဆို `/api/v1`၊ ကျန်တာ `/v1` |
| `404 provider "x" is not configured` | card မှာ origin မထည့်ရသေးဘူး | UI မှာ origin ထည့်ပြီး သိမ်း |
| `403 config is local-only` | LAN ကနေ `/api/` ခေါ်တယ် | config ကို ကွန်ပျူတာပေါ်ကနေပဲ ပြင် |
| `403 use /t/<token>/p/…` | LAN bind လုပ်ထားပြီး token မပါဘူး | URL မှာ `/t/<token>/` ထည့် |
| `401` upstream က | key မရှိ/မှား | UI မှာ key ထည့်၊ "စမ်း" နှိပ် |
| `402 insufficient credits` | upstream account မှာ credit မရှိ | `:free` မော်ဒယ် သုံး၊ ဒါမှမဟုတ် ဖြည့် |
| browser မှာ `Failed to fetch` | bridge မလည်ပတ်ဘူး / http-https ရော | `node server.mjs` run လား၊ scheme ကို စစ် |
| streaming က အဆုံးမှ ရောက်တယ် | app က buffer လုပ်နေတယ် | `stream: true` + reader loop သုံး |
| `content: null`, `finish_reason: length` | reasoning က token ကုန်တယ် | `reasoning_effort: "none"`၊ ဒါမှမဟုတ် `max_tokens` တင်း |

---

## ၁၂။ လုံခြုံရေး — မလုပ်ရ

- **key တွေ ထည့်ပြီး app ဖြန့်ဝေးတာ မလုပ်ပါနဲ့။** အခမဲ့ tier key တစ်ခုက
  တစ်နာရီအတွင်း သေတယ်၊ binary/JS ထဲက ဆွဲထုတ်လို့ ရတယ်၊ account ပိတ်ခံရတယ်။
  အဲဒီအခါ သုံးနေတဲ့ လူအားလုံး တစ်ပြိုင်နက် ကျသွားတယ်။
- **bridge ကို internet ပေါ် မတင်ပါနဲ့။** ဒါက ကိုယ့်စက်အတွက် local tool။
  LAN ဖွင့်ရင် token လိုတယ်၊ ဒါပေမဲ့ LAN ကို ယုံရင် ပဲ ဖွင့်ပါ။
- **`config.json` ကို commit မလုပ်ပါနဲ့** (`.gitignore` ထဲမှာ ရှိပြီးသား)။
- **မျှဝေတဲ့ စက်မှာ မသုံးပါနဲ့** — key က disk ပေါ်မှာ ရိုးရိုး သိမ်းထားတယ်။
