#!/usr/bin/env node
// llm-bridge — a local bridge for LLM APIs that a browser cannot call directly.
//
// Why this exists: some providers send no `Access-Control-Allow-Origin` (or
// allowlist only their own site), so a page is not allowed to read their
// response no matter how valid the key is. `curl` and Node reach them fine,
// because they send no `Origin` header — which is exactly why the problem is
// easy to miss from a terminal. A browser app has no such option, so the request
// has to come from something that is not a browser.
//
// What this is NOT: a key dispenser. Nothing here ships a key, and the config
// file is written by whoever runs it, on their own machine. Shipping one key to
// many people is how a free tier dies in an hour and an account gets closed.
//
// Routing is a pure pass-through. A preset stores only an *origin*
// (`https://api.xkiro.com`), and whatever path follows `/p/<id>` is appended to
// it, so `/p/xkiro/v1/chat/completions` reaches
// `https://api.xkiro.com/v1/chat/completions`. That means one route serves
// `/models`, `/chat/completions`, `/messages` and anything else the upstream
// grows, without this file learning about any of them.
//
//   node server.mjs                     # http://127.0.0.1:8787, this machine only
//   node server.mjs --host 0.0.0.0      # reachable on the LAN (a token is required)
//   node server.mjs --port 9000
//   node server.mjs --cert cert.pem --key key.pem   # https, needed by a phone
import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { readFile, writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = join(ROOT, 'config.json');
const UI_PATH = join(ROOT, 'public', 'index.html');

/* ------------------------------------------------------------------ args ---- */

const args = process.argv.slice(2);
const arg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const PORT = Number(arg('port', process.env.PORT || 8787));
const HOST = arg('host', '127.0.0.1');
const CERT = arg('cert', '');
const KEYFILE = arg('key', '');
const LOOPBACK = HOST === '127.0.0.1' || HOST === 'localhost' || HOST === '::1';
// Behind a tunnel (ngrok, cloudflared, a reverse proxy) every request arrives
// from 127.0.0.1, so `isLoopback` stops meaning anything: the UI, the config
// endpoint and the token-less `/p/` path all become public. `--public` says
// "assume the front door is the internet" and closes everything but the token
// path. Without it, a tunnel hands your API key to whoever has the URL.
const PUBLIC = args.includes('--public') || process.env.BRIDGE_PUBLIC === '1';

/* --------------------------------------------------------------- presets ---- */

// `origin` only — never a path. The client supplies the path, so `/v1` lives in
// the URL the user pastes, not in this table.
const PRESETS = {
  xkiro: {
    label: 'xKiro',
    origin: 'https://api.xkiro.com',
    keyHint: 'sk-xt-…',
    keyUrl: 'https://xkiro.com',
    note: 'ဒီ API က browser origin ကို လက်မခံဘူး — bridge မလိုဘဲ မရနိုင်ပါ။',
  },
  numes: {
    label: 'Numes.ai',
    origin: 'https://api.numes.ai',
    keyHint: 'sk-numes-v1-…',
    keyUrl: 'https://numes.ai',
    note: 'သူ့ origin ကိုပဲ လက်ခံတယ်။ free မော်ဒယ်တွေ 503 ပြတတ်တယ်။',
  },
  groq: {
    label: 'Groq',
    origin: 'https://api.groq.com/openai',
    keyHint: 'gsk_…',
    keyUrl: 'https://console.groq.com/keys',
    note: 'CORS ဖွင့်ထားတယ် — bridge မလိုဘူး၊ တိုက်ရိုက် သုံးလို့ရတယ်။',
  },
  coarena: {
    label: 'Coarena',
    origin: 'https://coarena.ai/api',
    keyHint: 'coa_…',
    keyUrl: 'https://coarena.ai',
    note: 'CORS ဖွင့်ထားတယ် — bridge မလိုဘူး။',
  },
  requesty: {
    label: 'Requesty',
    origin: 'https://router.requesty.ai',
    keyHint: 'rqsty-sk-…',
    keyUrl: 'https://app.requesty.ai/',
    // Free tier is 8 models and gemma spends ~500 tokens thinking first, so a
    // caller that caps `max_tokens` low gets an empty answer. The bridge does
    // not touch the body — that is the caller's business.
    note: 'CORS ဖွင့်ထားတယ် — bridge မလိုဘူး။ free မော်ဒယ်တွေက reasoning ကို အရင်စဉ်းစားတယ်။',
  },
  ollama: {
    label: 'Ollama',
    origin: 'http://localhost:11434',
    keyHint: '',
    keyUrl: 'https://ollama.com',
    note: 'ကိုယ့်စက်ထဲက မော်ဒယ်။ key မလိုဘူး၊ အင်တာနက်လည်း မလိုဘူး။',
  },
  custom: {
    label: 'Custom',
    origin: '',
    keyHint: '',
    keyUrl: '',
    note: 'OpenAI-compatible ဘယ် host မဆို — LM Studio၊ llama.cpp၊ ကိုယ့် gateway။',
  },
};

/* ---------------------------------------------------------------- config ---- */

let config = { token: '', providers: {} };

async function loadConfig() {
  try {
    config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  } catch {
    // First run, or a config that got corrupted. A fresh token is not a loss:
    // it only appears in a URL the user pasted once.
  }
  config.providers = config.providers || {};
  if (!config.token) config.token = randomBytes(12).toString('hex');
  await saveConfig();
}

async function saveConfig() {
  await writeFile(CONFIG_PATH, `${JSON.stringify(config, null, 2)}\n`, 'utf8');
}

/** What the UI is allowed to see: never the key itself, only whether there is one. */
function publicConfig() {
  const providers = {};
  for (const [id, entry] of Object.entries(config.providers)) {
    providers[id] = {
      origin: entry.origin || '',
      hasKey: Boolean(entry.key),
      keyTail: entry.key ? `…${entry.key.slice(-4)}` : '',
    };
  }
  return {
    token: config.token,
    loopback: LOOPBACK,
    port: PORT,
    providers,
    presets: Object.fromEntries(
      Object.entries(PRESETS).map(([id, p]) => [id, {
        label: p.label, origin: p.origin, keyHint: p.keyHint,
        keyUrl: p.keyUrl, note: p.note,
      }]),
    ),
  };
}

/* ------------------------------------------------------------------ cors ---- */

// `*` is correct here and not a shortcut: this API is authenticated by a bearer
// token, never by a cookie, so there are no credentials to leak. A browser
// cannot read the response of a `*` endpoint with `credentials: 'include'`
// anyway, which is the protection people usually want from a narrower value.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type, x-api-key',
  'Access-Control-Max-Age': '86400',
};

function send(res, status, body, extra = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    ...CORS,
    'Content-Type': typeof body === 'string' ? 'text/html; charset=utf-8' : 'application/json',
    'Content-Length': Buffer.byteLength(text),
    ...extra,
  });
  res.end(text);
}

function isLoopback(req) {
  const ip = req.socket.remoteAddress || '';
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

/** Body as text, capped — a config POST is small and a chat body is not huge. */
async function readBody(req, limit = 8 * 1024 * 1024) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new Error('request too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/* ----------------------------------------------------------------- proxy ---- */

/**
 * Forward one request upstream and stream the answer back.
 *
 * The client's own `Authorization` wins when it sends one. That matters: an app
 * that already holds a key should keep sending it, so the key never has to be
 * stored here at all. The stored key is the fallback for clients that cannot
 * send one — a `<video>` tag, a plain link, a browser app with no key field.
 */
async function forward(req, res, id, rest) {
  const entry = config.providers[id];
  if (!entry || !entry.origin) {
    return send(res, 404, { error: { message: `provider "${id}" is not configured` } });
  }

  const target = `${entry.origin.replace(/\/+$/, '')}${rest}`;
  const headers = {};
  const clientAuth = req.headers.authorization;
  if (clientAuth) headers.Authorization = clientAuth;
  else if (entry.key) headers.Authorization = `Bearer ${entry.key}`;
  if (req.headers['content-type']) headers['Content-Type'] = req.headers['content-type'];
  if (req.headers['x-api-key']) headers['x-api-key'] = req.headers['x-api-key'];

  const controller = new AbortController();
  // A user who closes the tab should stop the bill, not just the drawing.
  res.on('close', () => controller.abort());

  const body = req.method === 'POST' ? await readBody(req) : undefined;

  let upstream;
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) return undefined;
    // The one failure this tool must name precisely: it is the reason it exists.
    return send(res, 502, {
      error: {
        message: `bridge could not reach ${entry.origin}: ${error.message}`,
        hint: 'Is the upstream up? Is this machine online?',
      },
    });
  }

  res.writeHead(upstream.status, {
    ...CORS,
    'Content-Type': upstream.headers.get('content-type') || 'application/json',
    // Streaming must not be buffered by anything in between.
    'Cache-Control': 'no-store',
    'X-Accel-Buffering': 'no',
  });

  if (!upstream.body) return res.end();
  // `Readable.fromWeb` + pipe keeps server-sent events flowing chunk by chunk;
  // `await upstream.text()` would hold the whole answer until the model finished,
  // which is the difference between a robot that talks and one that waits.
  //
  // The `error` listener is not optional. When the client hangs up mid-answer,
  // the line above aborts the upstream fetch, which rejects the body — and an
  // unhandled `error` on a Readable is fatal to the *whole process*. One closed
  // tab (or one `curl … | head`) took the bridge down for every app using it.
  const stream = Readable.fromWeb(upstream.body);
  stream.on('error', () => {
    if (!res.headersSent) send(res, 502, { error: { message: 'upstream stream failed' } });
    else res.destroy();
  });
  res.on('error', () => stream.destroy());
  res.on('close', () => stream.destroy());
  stream.pipe(res);
  return undefined;
}

/* ----------------------------------------------------------------- routes ---- */

async function handle(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const path = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, CORS);
    return res.end();
  }

  if (path === '/' || path === '/index.html') {
    // In public mode the settings UI is the most dangerous page on the server:
    // it rewrites the stored key. It is a local tool, so it stays local.
    if (PUBLIC) return send(res, 404, { error: { message: 'the UI is disabled in --public mode' } });
    return send(res, 200, await readFile(UI_PATH, 'utf8'));
  }

  /* --- config: this machine only ----------------------------------------- */
  // Reconfiguring the bridge from the LAN would let a neighbour repoint it at
  // their own host, so this is the one thing that never leaves loopback.
  if (path.startsWith('/api/')) {
    if (PUBLIC) {
      return send(res, 403, {
        error: { message: 'config is disabled in --public mode; run without --public to change it' },
      });
    }
    if (!isLoopback(req)) {
      return send(res, 403, { error: { message: 'config is local-only' } });
    }
    if (path === '/api/config' && req.method === 'GET') {
      return send(res, 200, publicConfig());
    }
    if (path === '/api/config' && req.method === 'POST') {
      let body;
      try {
        body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
      } catch {
        return send(res, 400, { error: { message: 'invalid JSON' } });
      }
      const id = String(body.id || '');
      if (!PRESETS[id]) return send(res, 400, { error: { message: `unknown provider "${id}"` } });
      const origin = String(body.origin || '').trim().replace(/\/+$/, '');
      if (origin && !/^https?:\/\//.test(origin)) {
        return send(res, 400, { error: { message: 'origin must start with http:// or https://' } });
      }
      // `key: null` (or absent) means "leave the stored key alone". The field in
      // the UI is a password box that never renders the saved value, so an empty
      // box is its normal state — treating that as "erase" would delete a key
      // every time someone corrected a typo in the origin.
      const previous = config.providers[id]?.key || '';
      const key = body.key === null || body.key === undefined
        ? previous
        : String(body.key).trim();
      config.providers[id] = { origin, key };
      await saveConfig();
      return send(res, 200, publicConfig());
    }
    if (path === '/api/key' && req.method === 'GET') {
      // The one route that hands a stored key back, and it exists for a plain
      // reason: the person running this bridge is the person who typed the key,
      // and a provider will not show it to them again. Losing it means reissuing.
      //
      // It is inside this block on purpose, so it inherits both guards that
      // already apply to `POST /api/config`: `--public` turns every `/api/` route
      // into a 403, and `isLoopback` keeps a LAN neighbour from reading it. The
      // promise the UI makes — "the key is never rendered back into the page" —
      // is now "…unless you ask for it, on this machine".
      const id = String(url.searchParams.get('id') || '');
      const entry = config.providers[id];
      if (!entry?.key) return send(res, 404, { error: { message: 'no key stored' } });
      return send(res, 200, { key: entry.key }, { 'Cache-Control': 'no-store' });
    }
    if (path === '/api/test' && req.method === 'POST') {
      const id = String(url.searchParams.get('id') || '');
      const entry = config.providers[id];
      if (!entry || !entry.origin) {
        return send(res, 400, { ok: false, error: 'not configured' });
      }
      const started = Date.now();
      try {
        // Every preset keeps `/v1` in the client path, not in its origin, so the
        // model list lives at `<origin>/v1/models` for all of them. A custom host
        // with a different layout will fail this probe while its chat path still
        // works — the probe is a convenience, not the contract.
        const response = await fetch(`${entry.origin.replace(/\/+$/, '')}/v1/models`, {
          headers: entry.key ? { Authorization: `Bearer ${entry.key}` } : {},
        });
        const text = await response.text();
        let count = null;
        try {
          count = (JSON.parse(text).data || []).length;
        } catch {
          /* not JSON — the status is still the answer */
        }
        return send(res, 200, {
          ok: response.ok,
          status: response.status,
          count,
          ms: Date.now() - started,
          detail: response.ok ? '' : text.slice(0, 300),
        });
      } catch (error) {
        return send(res, 200, { ok: false, error: error.message, ms: Date.now() - started });
      }
    }
    return send(res, 404, { error: { message: 'no such endpoint' } });
  }

  /* --- proxy: /p/<id>/… , or /t/<token>/p/<id>/… ------------------------- */
  const plain = path.match(/^\/p\/([a-z0-9_-]+)(\/.*)?$/i);
  const tokened = path.match(/^\/t\/([a-f0-9]+)\/p\/([a-z0-9_-]+)(\/.*)?$/i);

  if (plain) {
    // Bound to the LAN, the token is the only thing between a neighbour and the
    // stored key — so a plain path is refused there even though it is the one
    // the local UI shows. In `--public` mode it is refused everywhere, because
    // a tunnel makes every request look like it came from this machine.
    if (PUBLIC || (!LOOPBACK && !isLoopback(req))) {
      return send(res, 403, { error: { message: 'use /t/<token>/p/… when the bridge is public or on the LAN' } });
    }
    return forward(req, res, plain[1], plain[2] || '/');
  }

  if (tokened) {
    if (tokened[1] !== config.token) {
      return send(res, 403, { error: { message: 'bad token' } });
    }
    return forward(req, res, tokened[2], tokened[3] || '/');
  }

  return send(res, 404, { error: { message: 'no such route' } });
}

/* ------------------------------------------------------------------- boot ---- */

await loadConfig();

const handler = (req, res) => {
  handle(req, res).catch((error) => {
    if (!res.headersSent) send(res, 500, { error: { message: error.message } });
    else res.end();
  });
};

const server = CERT && KEYFILE
  ? createSecureServer(
    { cert: await readFile(normalize(CERT)), key: await readFile(normalize(KEYFILE)) },
    handler,
  )
  : createServer(handler);

server.listen(PORT, HOST, () => {
  const scheme = CERT && KEYFILE ? 'https' : 'http';
  const shown = HOST === '0.0.0.0' ? 'localhost' : HOST;
  const root = `${scheme}://${shown}:${PORT}`;
  console.log(`llm-bridge  ${root}`);
  if (PUBLIC) {
    console.log('  PUBLIC MODE — UI and /api are off, only the token path works');
    console.log(`  paste into your app:  ${root}/t/${config.token}/p/<id>/v1`);
    console.log('  (the token is in the URL — anyone who has it can spend the key)');
  } else {
    console.log(`  UI      ${root}/`);
    console.log(`  paste into your app:  ${root}/p/<id>/v1`);
    if (!LOOPBACK) {
      console.log(`  LAN     ${root}/t/${config.token}/p/<id>/v1`);
      console.log('  (the token is in the URL — anyone who has it can spend the key)');
    }
  }
});
