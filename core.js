/* READING LAB v5 — engine: DOM helper, storage, voice, microphone, melody, diff.
   No innerHTML anywhere: every node is built with h(). */

/* ============================ DOM ============================ */
const $ = s => document.querySelector(s);
function add(el, kids) {
  for (const k of kids.flat(9)) {
    if (k == null || k === false || k === '') continue;
    el.appendChild(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el[k.toLowerCase()] = v;
    else if (k === 'value' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v);
  }
  add(el, kids);
  return el;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
  add(el, kids);
  return el;
}
function mount(el, ...kids) { el.replaceChildren(); add(el, kids); return el; }

/* ============================ STORAGE ============================ */
/* PEOPLE (his 11/29 word: "someone with the link can make their own profile and track their own work").
   Everything a learner does is stored on this device under their own profile. The first person keeps the
   original keys (rl5.*), so nobody who already uses the app loses anything; each person added later gets
   their own (rl5u.<id>.*). No account and no password: the profile lives in this browser. */
const WHO = (() => { try { return localStorage.getItem('rl.who') || ''; } catch { return ''; } })();
const pfxOf = id => id ? 'rl5u.' + id + '.' : 'rl5.';
const PFX = pfxOf(WHO);
const store = {
  get(k, def) {
    try { const v = localStorage.getItem(PFX + k); return v == null ? def : JSON.parse(v); }
    catch { return def; }
  },
  set(k, v) { try { localStorage.setItem(PFX + k, JSON.stringify(v)); } catch {} },
  wipe() {
    try { Object.keys(localStorage).filter(k => k.startsWith(PFX)).forEach(k => localStorage.removeItem(k)); } catch {}
  }
};
const PEOPLE = {
  ids() { try { const a = JSON.parse(localStorage.getItem('rl.people') || '[]'); return ['', ...a.filter(x => typeof x === 'string' && /^[a-z0-9]{4,12}$/.test(x))]; } catch { return ['']; } },
  /* the name each person gave, read from their own saved profile */
  list() { return this.ids().map((id, i) => { let name = null, started = false; try { const p = JSON.parse(localStorage.getItem(pfxOf(id) + 'profile') || 'null'); started = !!p; name = p && p.name; } catch {} return { id, name, started, n: i + 1, me: id === WHO }; }); },
  go(id) { try { if (id) localStorage.setItem('rl.who', id); else localStorage.removeItem('rl.who'); } catch {} location.href = location.pathname; },
  add() {
    const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => (b % 36).toString(36)).join('') + Date.now().toString(36).slice(-3);
    try { localStorage.setItem('rl.people', JSON.stringify([...this.ids().slice(1), id])); } catch {}
    this.go(id);
  },
};

/* ============================ CONTENT ============================ */
const ITEMS = Object.fromEntries(CONTENT.items.map(i => [i.id, i]));
const UI = CONTENT.ui;
function t(id, vars) {
  const row = UI[id];
  if (!row) return id;
  let out = row[(typeof P !== 'undefined' && P && P.lang) || 'en'] || row.en;
  if (vars) for (const [k, v] of Object.entries(vars)) out = out.split('{' + k + '}').join(v);
  return out;
}
const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* ============================ VOICE ============================
   Clips are pre-rendered neural voices (Andrew for English, Dalia for Spanish).
   ?mute=1 keeps this browser silent for testing; ?unmute=1 undoes it. */
const Q = new URLSearchParams(location.search);
try {
  if (Q.has('mute')) localStorage.setItem('rl.mute', '1');
  if (Q.has('unmute')) localStorage.removeItem('rl.mute');
} catch {}
const MUTED = () => { try { return localStorage.getItem('rl.mute') === '1'; } catch { return false; } };

const VOICE = { clips: {}, timings: {}, ready: false, el: null, token: 0, last: null };
const voiceReady = fetch('audio/manifest.json').then(r => r.json()).then(m => {
  VOICE.clips = m.clips || {}; VOICE.timings = m.timings || {}; VOICE.ready = true;
}).catch(() => {});

function clipUrl(lang, text, slow) {
  const rel = VOICE.clips[`${lang}|${String(text).trim()}|${slow ? 'slow' : 'norm'}`];
  return rel ? 'audio/' + rel : null;
}
function player() {
  if (!VOICE.el) { VOICE.el = new Audio(); VOICE.el.preload = 'auto'; }
  VOICE.el.muted = MUTED() || store.get('soundOff', false);
  return VOICE.el;
}
/* Stopping playback abandons the old clip on purpose: a sequence that was
   waiting on it (slow, normal, sentence...) stays stopped instead of waking up
   and talking over whatever the learner started next. */
function stopVoice() {
  VOICE.token++;
  if (VOICE.el) { VOICE.el.pause(); VOICE.el.onended = null; VOICE.el.onerror = null; }
  try { speechSynthesis.cancel(); } catch {}
}
/** Play a clip. Resolves when it ends (or at once if it cannot play). */
function say(lang, text, slow = false, onTime) {
  stopVoice();
  const my = VOICE.token;
  const url = clipUrl(lang, text, slow);
  VOICE.last = { lang, text, slow };
  if (!url) return fallbackSay(lang, text, slow);
  const a = player();
  a.src = url;
  return new Promise(res => {
    let raf = 0;
    let settled = false;
    /* watchdog: if the current clip stalls (slow network, a paused tab), the
       screen still moves on. It never fires for a clip that was replaced. */
    const guard = setTimeout(() => { if (my === VOICE.token) done(); }, 4000 + String(text).length * (slow ? 200 : 120));
    const done = () => { if (settled) return; settled = true; clearTimeout(guard); cancelAnimationFrame(raf); if (onTime) onTime(-1); res(); };
    a.onended = done; a.onerror = done;
    a.play().then(() => {
      /* the RAF loop never checks a.paused: a muted or slow-to-start clip still
         reports time, and gating on paused froze the highlight before */
      const tick = () => { if (my !== VOICE.token) return; if (onTime) onTime(a.currentTime); raf = requestAnimationFrame(tick); };
      tick();
    }).catch(err => {
      /* refused for no user gesture is not a bad clip: offer one tap to turn sound on */
      if (err && err.name === 'NotAllowedError') soundBlocked(lang, text, slow);
      setTimeout(done, 200);
    });
  });
}
function fallbackSay(lang, text, slow) {
  if (MUTED() || store.get('soundOff', false)) return new Promise(r => setTimeout(r, 400));
  return new Promise(res => {
    const my = VOICE.token;
    setTimeout(() => { if (my === VOICE.token) res(); }, 4000 + String(text).length * (slow ? 200 : 120));
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'es' ? 'es-MX' : 'en-US';
      u.rate = slow ? 0.6 : 1;
      u.onend = res; u.onerror = res;
      speechSynthesis.speak(u);
    } catch { res(); }
  });
}
/* Chrome blocks sound until the page has been tapped. When that happens, show
   one button; tapping it plays the clip that was blocked and sound stays on. */
function soundBlocked(lang, text, slow) {
  if (document.querySelector('.sound-gate')) return;
  const es = typeof P !== 'undefined' && P && P.lang === 'es';
  const b = h('button', { class: 'sound-gate', onclick: () => { b.remove(); say(lang, text, slow); } },
    es ? 'Toca para activar el sonido' : 'Tap to turn on sound');
  document.body.appendChild(b);
}
const wait = ms => new Promise(r => setTimeout(r, ms));
/** Play only part of a clip (t0 to t1 seconds): one line of a song. onTime gets the clip's time, then -1.
    The clip is loaded once as a blob, because jumping into the middle of a file needs a server that answers
    range requests, and a blob can always be jumped into (found 11/30: the local test server cannot). */
const BLOBS = {};
const blobUrl = url => (BLOBS[url] = BLOBS[url] || fetch(url).then(r => r.ok ? r.blob() : Promise.reject()).then(b => URL.createObjectURL(b)).catch(() => url));
function playSpan(text, t0, t1, onTime) {
  stopVoice();
  const my = VOICE.token, url = clipUrl('en', text, false);
  if (!url) return Promise.resolve();
  return blobUrl(url).then(src => new Promise(res => {
    if (my !== VOICE.token) return res();
    const a = player();
    let raf = 0, done = false;
    const fin = () => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(guard); a.onended = null; a.ontimeupdate = null; if (my === VOICE.token) try { a.pause(); } catch {} if (onTime) onTime(-1); res(); };
    const guard = setTimeout(fin, (t1 - t0) * 1000 + 4000);
    /* the frame loop stops the line on time; timeupdate is the backstop when frames are slowed (a hidden or busy tab) */
    a.ontimeupdate = () => { if (my !== VOICE.token || a.currentTime >= t1) fin(); };
    const start = () => {
      if (my !== VOICE.token) return fin();
      a.play().then(() => {
        const tick = () => { if (my !== VOICE.token) return fin(); if (onTime) onTime(a.currentTime); if (a.currentTime >= t1) return fin(); raf = requestAnimationFrame(tick); };
        tick();
      }).catch(err => { if (err && err.name === 'NotAllowedError') soundBlocked('en', text, false); fin(); });
    };
    const go = () => {
      if (my !== VOICE.token) return fin();
      a.onended = fin;
      if (Math.abs(a.currentTime - t0) < 0.05) return start();
      a.addEventListener('seeked', start, { once: true });
      try { a.currentTime = t0; } catch { start(); }
    };
    if (a.src === src && a.readyState >= 1) go();
    else { a.src = src; a.addEventListener('loadedmetadata', go, { once: true }); }
  }));
}
/** Play a sentence and light each word as it is spoken. */
function sayAlong(text, host, slow = false) {
  const words = [...host.querySelectorAll('.w')];
  const tm = VOICE.timings[`en|${text}|norm`];
  const rate = slow ? 1 / 0.6 : 1;
  return say('en', text, slow, tsec => {
    if (!tm || tsec < 0) { words.forEach(w => w.classList.remove('lit')); return; }
    const tt = tsec / rate;
    let idx = -1;
    for (let i = 0; i < tm.length; i++) if (tt >= tm[i][1] - 0.02) idx = i;
    words.forEach((w, i) => w.classList.toggle('lit', i === idx));
  });
}
/** Split a sentence into word spans that line up with the voice timings. */
function wordSpans(text) {
  const tm = VOICE.timings[`en|${text}|norm`];
  const toks = text.split(/\s+/);
  /* the real whitespace is kept between spans, so a lyric's line breaks survive (pre-line) */
  const seps = text.match(/\s+/g) || [];
  const sep = i => seps[i] != null ? seps[i] : ' ';
  /* the space sits outside the span so an underline or highlight stops at the word */
  if (!tm) return toks.flatMap((w, i) => [h('span', { class: 'w' }, w), sep(i)]);
  /* the voice can report "Third Street" as one boundary: group tokens to match */
  const out = []; let ti = 0;
  for (const b of tm) {
    const want = b[0].replace(/[^\w']/g, '').toLowerCase();
    let got = '', grp = [];
    while (ti < toks.length && got.length < want.length) {
      grp.push(toks[ti]); got += toks[ti].replace(/[^\w']/g, '').toLowerCase(); ti++;
    }
    out.push(h('span', { class: 'w' }, grp.join(' ')), sep(ti - 1));
  }
  if (ti < toks.length) out.push(h('span', { class: 'w' }, toks.slice(ti).join(' ')));
  return out;
}

/* ============================ MICROPHONE ============================ */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let AC = null;
const audioCtx = () => (AC = AC || new (window.AudioContext || window.webkitAudioContext)());
const MIC = { stream: null, denied: false };
/* A PHONE IS NOT A LAPTOP (11/30, his word: "the speaking into the phone part didnt work smoothly").
   On a phone the microphone can only be held one way at a time, listening must start from a tap, the
   system stops listening on its own after a pause, and the speaker sits next to the mic. So on a phone:
     - speech goes through ONE short recognition per tap (listenOnce). No recording alongside it, no
       always-open ear, nothing that needs two holds on the mic;
     - the app never listens while its own voice is playing (it used to hear itself and mark the next word wrong);
     - a pause the phone forces is a pause: a "tap to keep listening" button, never "the mic is off". */
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const voicePlaying = () => !!(VOICE.el && !VOICE.el.paused && !VOICE.el.ended && VOICE.el.currentTime > 0);
let LISTENING = null;
const stopListening = () => { if (LISTENING) LISTENING.cancel(); };
/** One tap, one utterance. Resolves { ok, heard, alts, error } when the target is heard, the speaker
    stops, or maxMs passes. error: 'not-allowed' (blocked), 'silence' (nothing heard), 'nosr', 'start'. */
function listenOnce(target, { maxMs = 6000, onInterim } = {}) {
  stopListening();
  return new Promise(res => {
    if (!SR) return res({ ok: false, heard: '', alts: [], error: 'nosr' });
    const want = norm(target).split(' ').filter(Boolean);
    const matches = text => { const hw = norm(text).split(' ').filter(Boolean); return want.every(w => hw.some(x => x === w || (w.length > 3 && lev(x, w) <= 1))); };
    let r, done = false, alts = [], heard = '', timer = null, me = null;
    const finish = (ok, error) => {
      if (done) return; done = true; clearTimeout(timer);
      try { r.onresult = null; r.onend = null; r.onerror = null; r.stop(); } catch {}
      if (LISTENING === me) LISTENING = null;
      res({ ok, heard, alts, error: ok ? null : error || null });
    };
    try { r = new SR(); } catch { return res({ ok: false, heard: '', alts: [], error: 'start' }); }
    r.lang = 'en-US'; r.continuous = false; r.interimResults = true; r.maxAlternatives = 3;
    r.onresult = e => {
      const last = e.results[e.results.length - 1]; alts = [];
      for (let k = 0; k < last.length; k++) alts.push(last[k].transcript);
      heard = norm([...e.results].map(x => x[0].transcript).join(' '));
      if (onInterim) onInterim(heard);
      if (alts.some(matches) || matches(heard)) return finish(true);
      if (last.isFinal) finish(false);
    };
    r.onerror = ev => finish(false, ev.error === 'no-speech' ? 'silence' : ev.error);
    r.onend = () => finish(false, heard ? null : 'silence');
    timer = setTimeout(() => finish(false, heard ? null : 'silence'), maxMs);
    me = LISTENING = { cancel: () => finish(false, 'cancel') };
    try { r.start(); } catch { finish(false, 'start'); }
  });
}
const micPossible = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

async function getMic() {
  if (MIC.stream) return MIC.stream;
  MIC.stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true }
  });
  return MIC.stream;
}
/* EAR: one recogniser kept open across rounds, so the microphone is already
   listening when a word appears, and a round ends the moment you finish
   saying it: a match ends it at once, a final non-match ends it as a miss,
   and when the mic stream is open, one second of quiet after speech ends it
   with whatever was heard so far. */
const EAR = {
  r: null, want: false, cur: null, ver: 0, seen: 0,
  start() {
    if (!SR || this.want) return;
    this.want = true; this._open();
    /* never a second hold on the mic on a phone: it silences the recogniser */
    if (!MOBILE && micPossible() && !MIC.denied && !MIC.stream) getMic().catch(() => {});
  },
  _open() {
    const self = this; let r;
    try { r = new SR(); } catch { return; }
    r.lang = 'en-US'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 3;
    r.onresult = e => {
      const c = self.cur;
      const from = c ? Math.max(e.resultIndex, c.from) : e.results.length;
      for (let i = from; c && i < e.results.length && self.cur === c; i++) c.onResult(e.results[i]);
      self.seen = e.results.length;
    };
    r.onaudiostart = () => { self.heardAudio = true; };
    r.onerror = ev => {
      if (ev.error !== 'not-allowed' && ev.error !== 'service-not-allowed') return;
      /* iPhone: a restart outside a tap is refused with not-allowed. That is not "the mic is off";
         only a refusal before any audio ever started means the person said no. */
      if (self.heardAudio) { self.want = false; self.r = null; return; }
      MIC.srOff = true; const c = self.cur; self.stop(); if (c && c.onOff) c.onOff();
    };
    r.onend = () => { if (self.r !== r) return; self.r = null; self.seen = 0; if (self.cur) self.cur.from = 0; if (self.want) self._open(); };
    /* a new recogniser counts its results from zero */
    self.seen = 0; if (self.cur) self.cur.from = 0;
    self.r = r; try { r.start(); } catch {}
  },
  /* wait for one word or phrase; cb(ok, heard) once, then the ear idles until the next listen */
  listen(word, cb, onOff) {
    const want = norm(word).split(' ').filter(Boolean);
    const my = ++this.ver;
    let vad = null;
    const c = this.cur = { from: this.seen, heard: '', onOff, onResult: res => {
      if (voicePlaying()) return;   // the app's own voice through the speaker is not the learner
      let ok = false;
      for (let k = 0; k < res.length && !ok; k++) {
        const hw = norm(res[k].transcript).split(' ').filter(Boolean);
        ok = want.every(w => hw.some(x => x === w || (w.length > 3 && lev(x, w) <= 1)));
      }
      c.heard = norm(res[0].transcript).trim();
      if (ok) finish(true); else if (res.isFinal) finish(false);
    } };
    const finish = ok => { if (this.ver !== my) return; this.ver++; this.cur = null; if (vad) vad(); cb(ok, c.heard); };
    /* end of speech by ear: speech, then one second of quiet, then a short grace for the final result */
    if (MIC.stream && MIC.stream.active) {
      try {
        const ctx = audioCtx(); if (ctx.state === 'suspended') ctx.resume();
        const src = ctx.createMediaStreamSource(MIC.stream), an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
        const buf = new Float32Array(an.fftSize); let spoke = false, quiet = 0; const isVoice = speechGate();
        const iv = setInterval(() => {
          if (this.ver !== my) return;
          an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x;
          const rms = Math.sqrt(e / buf.length), now = performance.now();
          if (isVoice(rms)) { spoke = true; quiet = 0; }
          else if (spoke) { quiet = quiet || now; if (now - quiet > 1000) { clearInterval(iv); setTimeout(() => finish(false), 500); } }
        }, 50);
        vad = () => { clearInterval(iv); try { src.disconnect(); } catch {} };
      } catch { vad = null; }
    }
    return { cancel: () => { if (this.ver === my) { this.ver++; this.cur = null; if (vad) vad(); } } };
  },
  stop() {
    this.want = false; this.cur = null; this.ver++; this.seen = 0;
    const r = this.r; this.r = null;
    if (r) { try { r.onend = null; r.stop(); } catch {} }
  },
};
/* is this sound a voice? The bar adapts to the room: three times the quietest level heard,
   never above the old fixed 0.02 (a quiet laptop mic at half input volume sat under it, 10/31) */
function speechGate() {
  let floor = Infinity;
  return rms => { floor = Math.min(floor, rms || Infinity); return rms > Math.max(0.006, Math.min(0.02, floor * 3)); };
}
/* turn the microphone fully off (the browser's recording light goes out) */
function releaseMic() {
  if (MIC.stream) { MIC.stream.getTracks().forEach(tr => tr.stop()); MIC.stream = null; MIC.warm = true; }
}
/** Record until the speaker goes quiet (or maxMs). Also runs speech
    recognition alongside when the browser has it. Returns
    { pcm, rate, url, heard: [alternatives] }. onLevel gets 0..1 for a meter. */
async function recordTake({ maxMs = 8000, onLevel, stopper } = {}) {
  const stream = await getMic();
  const ctx = audioCtx();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser(); an.fftSize = 1024; src.connect(an);
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);

  let heard = [];
  let recog = null;
  if (SR) {
    try {
      recog = new SR(); recog.lang = 'en-US'; recog.maxAlternatives = 5; recog.interimResults = false;
      recog.onresult = e => {
        const r = e.results[0]; heard = [];
        for (let i = 0; i < r.length; i++) heard.push(r[i].transcript);
      };
      recog.onerror = () => {};
      recog.start();
    } catch { recog = null; }
  }
  rec.start();
  const t0 = performance.now();
  const buf = new Float32Array(an.fftSize);
  let spoke = false, quietSince = 0; const isVoice = speechGate();
  await new Promise(res => {
    const done = () => { clearInterval(iv); res(); };
    if (stopper) stopper.stop = done;
    const iv = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      let e = 0; for (const x of buf) e += x * x;
      const rms = Math.sqrt(e / buf.length);
      if (onLevel) onLevel(Math.min(1, rms * 14));
      const now = performance.now();
      if (isVoice(rms)) { spoke = true; quietSince = 0; }
      else if (spoke) { quietSince = quietSince || now; if (now - quietSince > 1000) done(); }
      if (now - t0 > maxMs) done();
    }, 50);
  });
  const stopped = new Promise(r => rec.onstop = r);
  rec.stop();
  if (recog) try { recog.stop(); } catch {}
  await stopped;
  await wait(350); /* recognition result lands a beat after stop */
  src.disconnect();
  const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
  const ab = await blob.arrayBuffer();
  const audio = await ctx.decodeAudioData(ab);
  return { pcm: audio.getChannelData(0), rate: audio.sampleRate, url: URL.createObjectURL(blob), heard };
}
async function decodeUrl(url) {
  const ab = await (await fetch(url)).arrayBuffer();
  const audio = await audioCtx().decodeAudioData(ab);
  return { pcm: audio.getChannelData(0), rate: audio.sampleRate };
}

/* ============================ MELODY ============================
   Pitch per 10 ms frame (YIN), in semitones around the speaker's own median,
   so a deep voice and a high voice can match the same shape. Compared with
   dynamic time warping, so talking slower is not punished as wrong melody. */
function downsample(pcm, rate, to = 16000) {
  if (rate === to) return pcm;
  const k = rate / to, n = Math.floor(pcm.length / k), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.floor(i * k), b = Math.min(pcm.length, Math.floor((i + 1) * k));
    let sum = 0; for (let j = a; j < b; j++) sum += pcm[j];
    out[i] = sum / Math.max(1, b - a);
  }
  return out;
}
function pitchTrack(pcm, rate) {
  const x = downsample(pcm, rate), sr = 16000, W = 512, HOP = 160;
  const tMin = Math.floor(sr / 400), tMax = Math.floor(sr / 70);
  const frames = [], rmsAll = [];
  for (let st = 0; st + W + tMax < x.length; st += HOP) {
    let e = 0; for (let i = 0; i < W; i++) e += x[st + i] * x[st + i];
    rmsAll.push(Math.sqrt(e / W));
  }
  const loud = Math.max(...rmsAll, 1e-6);
  const d = new Float32Array(tMax + 1);
  let fi = 0;
  for (let st = 0; st + W + tMax < x.length; st += HOP, fi++) {
    if (rmsAll[fi] < loud * 0.12) { frames.push(null); continue; }
    for (let tau = 1; tau <= tMax; tau++) {
      let sum = 0;
      for (let i = 0; i < W; i++) { const q = x[st + i] - x[st + i + tau]; sum += q * q; }
      d[tau] = sum;
    }
    let run = 0, best = -1;
    for (let tau = 1; tau <= tMax; tau++) {
      run += d[tau];
      const c = d[tau] * tau / (run || 1);
      if (tau >= tMin && c < 0.15) {
        best = tau;
        while (best + 1 <= tMax) {
          let r2 = run + d[best + 1];
          const c2 = d[best + 1] * (best + 1) / r2;
          if (c2 < c) { best++; run = r2; } else break;
        }
        break;
      }
    }
    frames.push(best > 0 ? sr / best : null);
  }
  return frames;
}
function contour(frames, n = 60) {
  let a = frames.findIndex(f => f), b = frames.length - 1 - [...frames].reverse().findIndex(f => f);
  if (a < 0) return null;
  const seg = frames.slice(a, b + 1);
  const voiced = seg.filter(Boolean).sort((p, q) => p - q);
  if (voiced.length < 8) return null;
  const med = voiced[voiced.length >> 1];
  let st = seg.map(f => f ? 12 * Math.log2(f / med) : null);
  /* octave slips from the tracker: anything more than 8 semitones out is noise */
  st = st.map(v => v != null && Math.abs(v) > 8 ? null : v);
  /* fill the gaps between voiced stretches in a straight line */
  let last = st.findIndex(v => v != null);
  for (let i = 0; i < last; i++) st[i] = st[last];
  for (let i = last + 1; i < st.length; i++) {
    if (st[i] == null) {
      let j = i; while (j < st.length && st[j] == null) j++;
      const v0 = st[i - 1], v1 = j < st.length ? st[j] : v0;
      for (let k = i; k < j; k++) st[k] = v0 + (v1 - v0) * (k - i + 1) / (j - i + 1);
      i = j - 1;
    }
  }
  /* median of 5, then resample to n points */
  const sm = st.map((_, i) => { const w = st.slice(Math.max(0, i - 2), i + 3).sort((p, q) => p - q); return w[w.length >> 1]; });
  const out = [];
  for (let i = 0; i < n; i++) out.push(sm[Math.min(sm.length - 1, Math.round(i * (sm.length - 1) / (n - 1)))]);
  const mean = out.reduce((p, q) => p + q, 0) / n;
  return { pts: out.map(v => v - mean), secs: seg.length * 0.01 };
}
function melodyScore(m, u) {
  if (!m || !u) return null;
  const A = m.pts, B = u.pts, n = A.length, band = 12, INF = 1e9;
  const D = Array.from({ length: n + 1 }, () => new Float64Array(n + 1).fill(INF));
  D[0][0] = 0;
  for (let i = 1; i <= n; i++)
    for (let j = Math.max(1, i - band); j <= Math.min(n, i + band); j++)
      D[i][j] = Math.abs(A[i - 1] - B[j - 1]) + Math.min(D[i - 1][j], D[i][j - 1], D[i - 1][j - 1]);
  /* walk back the path and correlate the aligned pairs */
  const pa = [], pb = []; let i = n, j = n;
  while (i > 0 && j > 0) {
    pa.push(A[i - 1]); pb.push(B[j - 1]);
    const c = Math.min(D[i - 1][j - 1], D[i - 1][j], D[i][j - 1]);
    if (c === D[i - 1][j - 1]) { i--; j--; } else if (c === D[i - 1][j]) i--; else j--;
  }
  const mean = v => v.reduce((p, q) => p + q, 0) / v.length;
  const ma = mean(pa), mb = mean(pb);
  let sab = 0, saa = 0, sbb = 0;
  for (let k = 0; k < pa.length; k++) { const x = pa[k] - ma, y = pb[k] - mb; sab += x * y; saa += x * x; sbb += y * y; }
  const corr = sab / Math.sqrt(saa * sbb || 1);
  const sdA = Math.sqrt(saa / pa.length), sdB = Math.sqrt(sbb / pb.length);
  const range = Math.min(sdA, sdB) / Math.max(sdA, sdB, 1e-6);
  const melody = Math.round(100 * Math.max(0, 0.75 * Math.max(0, corr) + 0.25 * range));
  const ratio = u.secs / m.secs;
  const pace = Math.round(100 * Math.exp(-Math.abs(Math.log(ratio)) * 1.5));
  return { melody, pace, ratio };
}
/** Melody of a reference clip, cached. */
const MODEL_CONTOUR = {};
async function modelContour(text) {
  if (MODEL_CONTOUR[text]) return MODEL_CONTOUR[text];
  const url = clipUrl('en', text, false);
  if (!url) return null;
  const { pcm, rate } = await decodeUrl(url);
  return (MODEL_CONTOUR[text] = contour(pitchTrack(pcm, rate)));
}
function contourChart(m, u) {
  const Wd = 600, Ht = 150, pad = 12;
  const all = [...(m ? m.pts : []), ...(u ? u.pts : [])];
  const lo = Math.min(-4, ...all), hi = Math.max(4, ...all);
  const path = c => c.pts.map((v, i) =>
    (i ? 'L' : 'M') + (pad + i * (Wd - 2 * pad) / (c.pts.length - 1)).toFixed(1) + ' ' +
    (Ht - pad - (v - lo) / (hi - lo) * (Ht - 2 * pad)).toFixed(1)).join(' ');
  return s('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'contour', role: 'img' },
    m && s('path', { d: path(m), class: 'c-model' }),
    u && s('path', { d: path(u), class: 'c-user' }));
}

/* ============================ READING ALOUD ============================
   Continuous recognition while someone reads a passage. Each heard word is
   matched in order against the passage (a short lookahead lets a skipped
   word stay missed without derailing the rest), and lit as it is heard.
   Chrome ends a recognition session after a pause, so it restarts itself and
   keeps what was already heard. */
function liveRead(para, onError) {
  const spans = [...para.querySelectorAll('.w')];
  let heardOnce = false, paused = false, resumeBtn = null;
  /* the phone stopped listening and will not start again without a tap: offer the tap, keep everything heard so far */
  const pause = () => {
    if (paused || stopped) return; paused = true;
    resumeBtn = h('button', { class: 'btn primary resume', onclick: () => { paused = false; if (resumeBtn) { resumeBtn.remove(); resumeBtn = null; } try { recog.start(); } catch { pause(); } } }, t('rd_resume'));
    para.after(resumeBtn);
  };
  const want = spans.map(sp => norm(sp.textContent).split(' '));
  const hit = new Array(spans.length).fill(false);
  let kept = '', live = '', stopped = false, failed = false;
  const same = (k, w) => { const tw = want[k][want[k].length - 1]; return tw === w || want[k].includes(w) || (tw.length > 3 && lev(tw, w) <= 1); };
  const align = () => {
    hit.fill(false);
    let p = 0;
    const heard = norm(kept + ' ' + live).split(' ').filter(Boolean);
    heard.forEach((w, hi) => {
      for (let k = p; k < Math.min(p + 4, spans.length); k++) if (same(k, w)) { hit[k] = true; p = k + 1; return; }
      /* lost the place (a skipped line, a missed stretch): find it again further
         on, where this word AND the next heard word both match in order */
      const nx = heard[hi + 1];
      if (!nx) return;
      for (let k = p + 4; k < spans.length - 1; k++) if (same(k, w) && same(k + 1, nx)) { hit[k] = true; p = k + 1; return; }
    });
    spans.forEach((sp, i) => { sp.classList.toggle('said', hit[i]); sp.classList.toggle('here', i === p); });
  };
  const recog = new SR();
  recog.lang = 'en-US'; recog.continuous = true; recog.interimResults = true; recog.maxAlternatives = 1;
  recog.onresult = e => {
    heardOnce = true;
    /* Android repeats itself: each new final result carries everything said so far ("the", "the cat",
       "the cat sat"). Keep only the longest of such a run, or every word would be counted again. */
    const finals = [];
    let inter = '';
    for (let i = 0; i < e.results.length; i++) {
      const tx = e.results[i][0].transcript.trim();
      if (!e.results[i].isFinal) { inter += tx + ' '; continue; }
      const prev = finals[finals.length - 1];
      if (prev != null && norm(tx).startsWith(norm(prev)) && norm(prev)) finals[finals.length - 1] = tx; else finals.push(tx);
    }
    const fin = finals.join(' ') + (finals.length ? ' ' : '');
    live = fin + inter; recog._fin = fin; align();
  };
  recog.onaudiostart = () => { heardOnce = true; };
  recog.onerror = e => {
    if (!['not-allowed', 'service-not-allowed', 'audio-capture', 'network'].includes(e.error)) return;
    /* once it has listened, a refusal is the phone declining to restart by itself, not the person saying no */
    if (heardOnce && e.error !== 'network') return pause();
    failed = true; stopped = true; if (onError) onError(e.error);
  };
  recog.onend = () => {
    kept += ' ' + (recog._fin || ''); live = ''; recog._fin = '';
    if (stopped || paused) return;
    try { recog.start(); } catch { pause(); }
  };
  try { recog.start(); } catch { failed = true; if (onError) onError('start'); }
  return {
    /* how far the reader got, without stopping */
    peek() { return { reached: hit.lastIndexOf(true) + 1, all: spans.length, failed }; },
    stop() {
      stopped = true; try { recog.stop(); } catch {}
      if (resumeBtn) { resumeBtn.remove(); resumeBtn = null; }
      /* only words before the last one heard count as missed; the rest were not reached */
      const reached = hit.lastIndexOf(true) + 1;
      spans.forEach((sp, i) => { sp.classList.remove('here'); sp.classList.toggle('miss', i < reached && !hit[i]); });
      return { right: hit.filter(Boolean).length, total: reached, failed };
    }
  };
}

/* ============================ TEXT COMPARISON ============================ */
/* numbers as words, so "7" heard or typed matches "seven" in the text */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function spellNum(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + spellNum(n % 100) : '');
  if (n < 10000) return spellNum(Math.floor(n / 1000)) + ' thousand' + (n % 1000 ? ' ' + spellNum(n % 1000) : '');
  return String(n);
}
const norm = x => String(x).toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ')
  .replace(/\b\d{1,4}\b/g, d => spellNum(+d)).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
/** Which positions of `target` the learner got, by longest common subsequence. */
function lcsMarks(target, typed) {
  const m = target.length, n = typed.length;
  const L = Array.from({ length: m + 1 }, () => new Int16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    L[i][j] = target[i] === typed[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const got = new Array(m).fill(false); let i = 0, j = 0;
  while (i < m && j < n) {
    if (target[i] === typed[j]) { got[i] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return got;
}
function letterDiff(target, typed) {
  const tg = target.toLowerCase(), ty = norm(typed);
  const got = lcsMarks([...tg], [...ty]);
  return h('div', { class: 'diff' }, [...target].map((ch, i) => h('span', { class: got[i] || ch === ' ' ? 'ok' : 'miss' }, ch)));
}
function wordDiff(target, typed) {
  const tw = target.split(/\s+/), nw = tw.map(norm), yw = norm(typed).split(' ');
  const got = lcsMarks(nw, yw);
  return { el: h('div', { class: 'diff sent' }, tw.flatMap((w, i) => [h('span', { class: got[i] ? 'ok' : 'miss' }, w), ' '])),
           share: got.filter(Boolean).length / tw.length };
}
/** Did recognition hear the target? Returns per-word hits against the best alternative. */
function heardMatch(target, alts) {
  const tw = norm(target).split(' ');
  let best = { hits: tw.map(() => false), share: 0, text: alts[0] || '' };
  for (const alt of alts) {
    const aw = norm(alt).split(' ');
    const hits = tw.map(w => aw.some(a => a === w || (w.length > 3 && lev(a, w) <= 1)));
    const share = hits.filter(Boolean).length / tw.length;
    if (share > best.share) best = { hits, share, text: alt };
  }
  return best;
}
