# Termux (Android ဖုန်း) မှာ run နည်း

ဖုန်းပေါ်မှာ bridge ကို run ထားရင် **ဖုန်းထဲက browser app တွေ** က
`http://127.0.0.1:8787` နဲ့ သုံးနိုင်တယ်။ ကွန်ပျူတာ ဖွင့်စရာ မလိုတော့ဘူး။

---

## ၁။ Termux ကို သွင်းပါ

**F-Droid ကနေ သွင်းပါ** — <https://f-droid.org/packages/com.termux/>

Google Play က version က ရပ်ထားတာမို့ package တွေ သွင်းလို့ မရတော့ဘူး။
F-Droid version ကိုပဲ သုံးပါ။

---

## ၂။ Node သွင်းပါ

```sh
pkg update && pkg upgrade -y
pkg install nodejs git -y
node -v
```

`v18` သို့မဟုတ် အထက် ဖြစ်ရမယ်။ `v18` အောက် ရရင်:

```sh
pkg install nodejs-lts -y
```

> Termux ကို အသစ် သွင်းပြီး ပထမဆုံး ဖွင့်တဲ့အခါ `pkg update` က
> မိနစ်အနည်းငယ် ကြာတယ်။ ဒါက ပုံမှန်ပါ။

---

## ၃။ Project ကို ဖုန်းထဲ ထည့်ပါ

### နည်းလမ်း (က) — ဖုန်းရဲ့ storage ကနေ ကူးယူ

```sh
termux-setup-storage          # တစ်ခါပဲ လိုတယ်၊ ခွင့်ပြုချက် တောင်းမယ်
cp -r /sdcard/Download/llm-bridge ~/llm-bridge
cd ~/llm-bridge && ls
```

`server.mjs`၊ `package.json`၊ `public/` တွေ့ရမယ်။

### နည်းလမ်း (ခ) — ကွန်ပျူတာကနေ တိုက်ရိုက် ပို့

ဖုန်းမှာ:

```sh
pkg install openssh -y
sshd                      # port 8022 မှာ ဖွင့်တယ်
whoami                    # user နာမည်
ip addr | grep 'inet 192' # ဖုန်းရဲ့ IP
```

ကွန်ပျူတာကနေ:

```sh
scp -P 8022 -r ~/PycharmProjects/llm-bridge u0_a123@192.168.1.20:~/llm-bridge
```

`u0_a123` က `whoami` ရဲ့ ရလဒ်။ Password က `passwd` နဲ့ အရင်သတ်မှတ်ပါ။

---

## ၄။ run ပါ

```sh
cd ~/llm-bridge
node server.mjs
```

ဒီလို ပေါ်လာမယ်:

```
llm-bridge  http://127.0.0.1:8787
  UI      http://127.0.0.1:8787/
```

ပြီးရင် ဖုန်းရဲ့ browser မှာ <http://127.0.0.1:8787/> ဖွင့်ပါ။
key ထည့်၊ **သိမ်း**၊ **စမ်း**။

> **`127.0.0.1` က secure context ပါ။** ဒါကြောင့် ဖုန်းထဲက browser က
> `http://127.0.0.1:8787` ကို https မလိုဘဲ သုံးနိုင်တယ် — cert မလိုဘူး။

---

## ၅။ Screen ပိတ်လည်း ဆက်လည်အောင်

Termux ကို Android က သတ်ပစ်တတ်တယ်။ နှစ်ခု လုပ်ပါ:

```sh
termux-wake-lock
pkg install tmux -y
tmux new -s bridge
```

`tmux` ထဲမှာ `node server.mjs` ကို run ပါ။ ပြီးရင် `Ctrl+B` နောက် `D`
နှိပ်ပြီး ထွက်လို့ ရတယ် — server က ဆက်လည်နေမယ်။

ပြန်ဝင်ချင်ရင်:

```sh
tmux attach -t bridge
```

**ပြီးတော့** Settings → Apps → Termux → Battery → **Unrestricted**
(ဒါမှမဟုတ် "Optimize battery usage" မှာ Termux ကို ဖယ်ပါ)။
ဒါ မလုပ်ရင် screen ပိတ်ပြီး မိနစ်အနည်းငယ်အကြာ ရပ်သွားတတ်တယ်။

---

## ၆။ ဖုန်း boot လုပ်တိုင်း အလိုအလျောက် စလည်အောင်

Termux:Boot ကို F-Droid ကနေ သွင်းပါ —
<https://f-droid.org/packages/com.termux.boot/>

ပြီးရင် **Termux:Boot ကို တစ်ခါ ဖွင့်ပါ** (ဒါမှ register ဖြစ်တယ်)၊ ပြီးရင်:

```sh
mkdir -p ~/.termux/boot
cat > ~/.termux/boot/start-bridge.sh <<'EOF'
#!/data/data/com.termux/files/usr/bin/sh
termux-wake-lock
cd /data/data/com.termux/files/home/llm-bridge
node server.mjs >> /data/data/com.termux/files/home/bridge.log 2>&1
EOF
chmod +x ~/.termux/boot/start-bridge.sh
```

`node` ရဲ့ လမ်းကို စစ်ချင်ရင် `which node`။

---

## ၇။ တခြား device (ကွန်ပျူတာ၊ တခြားဖုန်း) ကနေ သုံးချင်ရင်

```sh
node server.mjs --host 0.0.0.0
```

ဖုန်းရဲ့ IP ကို ရှာပါ:

```sh
ip addr | grep 'inet 192'
```

ပြီးရင် တခြား device က URL မှာ **token ပါရမယ်** (UI က ကော်ပီပေးတယ်):

```
http://192.168.1.20:8787/t/1b697913c4506ed4f396a735/p/xkiro/v1
```

Token မပါရင် `403 use /t/<token>/p/…` ပြန်တယ်။ ဒါက အိမ်နီးချင်း တစ်ယောက်
မင်းရဲ့ key ကို သုံးလို့ မရအောင်။

> **ဖုန်းကိုယ်တိုင်** က `127.0.0.1` နဲ့ ခေါ်ရင် token မလိုဘူး — loopback ဖြစ်တာမို့
> `/p/…` ရိုးရိုး ရတယ်။ Token က တခြား device တွေအတွက်ပဲ။
>
> ကွန်ပျူတာက ဖုန်းကို ခေါ်တဲ့အခါ **Wi-Fi တူရမယ်**၊ ပြီးတော့ ဖုန်းရဲ့ firewall
> က 8787 ကို ပိတ်မထားရဘူး။

---

## ၈။ Poe Poe (ဒါမှမဟုတ် တခြား app) နဲ့ ချိတ်

**ဖုန်းထဲက browser** မှာ Poe Poe ဖွင့်ထားရင်:

| နေရာ | ထည့်ရမယ့် တန်ဖိုး |
|---|---|
| Base URL | `http://127.0.0.1:8787/p/xkiro/v1` |
| API Key | **ဗလာထား** (key က bridge မှာ) |
| မော်ဒယ် | `mistralai/mistral-large-2512` |

**ကွန်ပျူတာက Poe Poe** ဖွင့်ရင်လည်း `127.0.0.1` ပဲ — ကွန်ပျူတာပေါ်မှာ
bridge ကို run ထားရင်ပေါ့။ ဖုန်းပေါ်က bridge ကို ကွန်ပျူတာက ခေါ်ချင်ရင်တော့
အပေါ်က token URL ကို သုံးပါ။

---

## ၉။ ပြဿနာ

| ရောက်တာ | ဖြေရှင်းပုံ |
|---|---|
| `node: command not found` | `pkg install nodejs`၊ ပြီးရင် `hash -r` |
| `pkg: command not found` | Play Store version ဖြစ်နေတယ် — F-Droid ကို ပြန်သွင်း |
| `EADDRINUSE :8787` | အရင် instance လည်နေတယ် — `pkill node` ဒါမှမဟုတ် `--port 8788` |
| screen ပိတ်ရင် ရပ်သွားတယ် | `termux-wake-lock` + battery unrestricted (အပိုင်း ၅) |
| ကွန်ပျူတာက မရောက်ဘူး | `--host 0.0.0.0` လား၊ Wi-Fi တူလား၊ token ပါလား |
| `403 config is local-only` | key ကို ဖုန်းရဲ့ browser ကနေပဲ ထည့်ပါ |
| `cp: cannot access /sdcard/...` | `termux-setup-storage` ကို run ပြီး ခွင့်ပြုပါ |
| key ထည့်ပြီး ပြန်ဖွင့်ရင် ပျောက်နေတယ် | `~/llm-bridge/config.json` ရှိမရှိ စစ်ပါ — မရှိရင် ဖိုင် မသိမ်းနိုင်တဲ့ နေရာမှာ run နေတယ် |

---

## ၁၀။ သတိထားရမယ်

- **ဖုန်းကို lock မချထားပါနဲ့** — bridge က ဖုန်းပေါ်မှာ run နေတာမို့ ဖုန်း
  သေရင် ရပ်တယ်။
- **Battery ကုန်မယ်။** `termux-wake-lock` က CPU ကို နှိုးထားတယ်။ အားသွင်းထားတာ
  ကောင်းတယ်။
- **key က ဖုန်းရဲ့ `config.json` မှာ ရိုးရိုး သိမ်းထားတယ်**။ ဖုန်း ဆုံးရှုံးရင်
  key ကိုလည်း ပြောင်းပါ။
- **bridge ကို internet ပေါ် မတင်ပါနဲ့** — LAN အတွက်ပဲ။
