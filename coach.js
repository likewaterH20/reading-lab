/* READING LAB — the coach.
   Watches every answer, finds what this learner is weakest at, steers the
   daily and the games toward it, and writes a weekly report.
   Loaded after app.js. */

/* ============================ SPELLING MISTAKE PATTERNS ============================
   When a word is misspelled, name what kind of mistake it was, so practice can
   target the pattern, not just the word. */
const PATTERNS = ['double', 'silent', 'vowels', 'endings', 'consonants'];
const SILENT_RX = /^kn|^wr|^ps|mb$|mn$|gh|pt|bt|lk|lm|stle|sten|^ho(n|u)/;
const ENDING_RX = /(tion|sion|ous|ence|ance|able|ible|ment|ed|ly|ure|ture)$/;
function spellPatterns(target, typed) {
  const tg = target.toLowerCase().replace(/[^a-z]/g, ''), ty = norm(typed).replace(/[^a-z]/g, '');
  if (!tg || tg === ty) return [];
  const got = lcsMarks([...tg], [...ty]);
  const out = new Set();
  for (let i = 0; i < tg.length; i++) {
    if (got[i]) continue;
    const c = tg[i];
    if (tg[i + 1] === c || tg[i - 1] === c) out.add('double');
    else if (SILENT_RX.test(tg) && /[kwpbghlt]/.test(c)) out.add('silent');
    else if (i === tg.length - 1 && c === 'e') out.add('silent');
    else if (i >= tg.length - 4 && ENDING_RX.test(tg)) out.add('endings');
    else if (/[aeiouy]/.test(c)) out.add('vowels');
    else out.add('consonants');
  }
  /* letters typed that are not in the word: a doubled letter where there is none, or a wrong vowel */
  if (ty.length > tg.length && !out.size) out.add(/(.)\1/.test(ty) ? 'double' : 'vowels');
  return [...out];
}
const patternOf = (w, p) => {
  const x = w.toLowerCase();
  if (p === 'double') return /([a-z])\1/.test(x);
  if (p === 'silent') return SILENT_RX.test(x) || /[^aeiou]e$/.test(x);
  if (p === 'endings') return ENDING_RX.test(x);
  if (p === 'vowels') return /(ea|ee|ie|ei|ou|oo|ai|au|oa)/.test(x);
  return /(th|ch|sh|ph|ck|qu)/.test(x);
};

/* ============================ SKILLS ============================
   One number per area, 0..1, from the last N days of what the learner did.
   An area needs enough evidence before it can be called weak. */
const DAY = 864e5;
function skills(from = Date.now() - 14 * DAY, to = Date.now()) {
  const L = LOG.filter(x => x.t >= from && x.t < to);
  const avg = a => a.length ? a.reduce((p, q) => p + q, 0) / a.length : null;
  const writes = L.filter(x => x.w);
  const meaning = L.filter(x => x.id && ITEMS[x.id] && ['trap', 'fact'].includes(ITEMS[x.id].kind));
  /* speed practice is a timed reading too: it moves the speed skill, so the
     coach can see a learner getting faster before the next test */
  const reads = L.filter(x => (x.kind === 'read' || x.kind === 'practice') && x.speed != null);
  /* every out-loud reading is evidence for pronunciation: tests, practice, daily reads */
  const aloud = L.filter(x => ['read', 'practice', 'dailyread'].includes(x.kind) && x.acc != null);
  const says = L.filter(x => x.kind === 'say');
  const pat = {};
  for (const x of writes) for (const p of (x.pat || [])) pat[p] = (pat[p] || 0) + 1;
  const stumbles = {};
  for (const x of aloud) for (const w of (x.missed || [])) stumbles[w] = (stumbles[w] || 0) + 1;
  for (const x of says) for (const w of (x.missed || [])) stumbles[w] = (stumbles[w] || 0) + 1;
  /* a common word marked "not sure" in the warm-up is a stumble too */
  for (const x of L) if (x.kind === 'warmup') for (const w of (x.missed || [])) stumbles[w] = (stumbles[w] || 0) + 1;
  const s = {
    spelling: { v: writes.length >= 5 ? avg(writes.map(x => x.g >= 3 ? 1 : 0)) : null, n: writes.length },
    meaning: { v: meaning.length >= 4 ? avg(meaning.map(x => x.g >= 3 ? 1 : 0)) : null, n: meaning.length },
    pronunciation: { v: (says.length + aloud.length) >= 3
      ? avg([...says.map(x => x.share), ...aloud.map(x => x.acc / 100)]) : null, n: says.length + aloud.length },
    melody: { v: avg(L.filter(x => x.mel != null).map(x => x.mel / 100)), n: L.filter(x => x.mel != null).length },
    speed: { v: reads.length ? avg(reads.map(x => Math.min(1.2, x.speed / (x.target || 100)))) / 1.2 : null, n: reads.length },
    comprehension: (() => { const tests = reads.filter(x => x.c != null); return { v: tests.length ? avg(tests.map(x => x.c / 3)) : null, n: tests.length }; })(),
  };
  if (s.melody.n < 3) s.melody.v = null;
  return { s, patterns: pat, stumbles };
}
/* the weakest areas with enough evidence, lowest first */
function weakest(k = 2) {
  const { s } = skills();
  return Object.entries(s).filter(([, x]) => x.v != null && x.v < 0.85).sort((a, b) => a[1].v - b[1].v).slice(0, k).map(([name]) => name);
}
function topPattern() {
  const { patterns } = skills();
  const e = Object.entries(patterns).sort((a, b) => b[1] - a[1])[0];
  return e && e[1] >= 2 ? e[0] : null;
}
function topStumbles(n = 5) {
  const { stumbles } = skills(Date.now() - 21 * DAY);
  return Object.entries(stumbles).sort((a, b) => b[1] - a[1]).map(([w]) => w)
    .map(w => ITEMS['w:' + w] || ITEMS['p:' + w]).filter(Boolean).slice(0, n);
}

/* ============================ FOCUS ============================
   What the daily adds for this learner's weak spots. Called by buildSession. */
function coachFocus(taken) {
  const out = [], now = Date.now();
  const notToday = id => !CARDS[id] || today(new Date(CARDS[id].last)) !== today();
  const add = (id, mode) => { if (!taken.has(id) && out.length < 4) { out.push({ id, mode, focus: true }); taken.add(id); } };
  const weak = weakest(3);
  /* words stumbled on out loud: learn them properly, sound and spelling */
  if (weak.includes('pronunciation') || weak.includes('speed'))
    for (const it of topStumbles(3)) if (notToday(it.id)) add(it.id, CARDS[it.id] ? 'review' : 'new');
  /* the spelling pattern they miss most: review words that have it */
  const pat = weak.includes('spelling') && topPattern();
  if (pat) {
    Object.keys(CARDS).filter(id => ITEMS[id] && ITEMS[id].kind === 'word' && !CARDS[id].seeded && notToday(id) && patternOf(ITEMS[id].en, pat))
      .sort((a, b) => FSRS.retrievability(CARDS[a], now) - FSRS.retrievability(CARDS[b], now)).slice(0, 2).forEach(id => add(id, 'review'));
  }
  /* melody: one more sentence to shadow */
  if (weak.includes('melody')) {
    const s = CONTENT.sentences.find(id => notToday(id) && !taken.has(id));
    if (s) add(s, CARDS[s] ? 'review' : 'new');
  }
  return out;
}

/* ============================ SPEED PRACTICE ============================
   Missed a reading test on speed: the passage comes back as practice (listen,
   then read it out loud again) until the practice speed clears the target. */
function notePracticeNeed(ps, g, speed, tgt, pass, missed) {
  if (pass) { if (P.practice && P.practice.pid === ps.id) P.practice = null; return; }
  if (speed < tgt) P.practice = { pid: ps.id, grade: g, target: tgt, best: speed, missed: missed || [] };
}
async function practiceFlow(host, e) {
  const my = RUN.screen;
  const pr = P.practice; if (!pr) return nextEntry();
  const L = CONTENT.levels[pr.grade - 1], ps = L.passages.find(p => p.id === pr.pid);
  if (!ps) { P.practice = null; return nextEntry(); }
  const para = passageEl(ps);
  const note = h('p', { class: 'note' }, t('pr_intro', { t: pr.target, b: pr.best }));
  const res = h('div', { class: 'result' });
  const go = primary(t('rd_aloud_go'), () => start());
  mount(host, h('div', { class: 'eyebrow' }, t('pr_title') + ' · ' + gradeName(pr.grade)), h('h2', null, ps.title), note, para, res,
    h('div', { class: 'actions' }, btn(t('rd_model'), () => sayAlong(ps.text, para), 'ghost'), btn(t('skip'), () => { stopVoice(); nextEntry(); }, 'ghost'), go));
  let reader = null, t0 = 0; // declared before any await: the button can be tapped during the model
  /* no microphone: practise silently on the clock, against the silent target */
  const silent = !SR || MIC.denied || MIC.srOff;
  const target = silent ? L.silent : pr.target;
  if (silent) { go.textContent = t('rd_start'); note.textContent = t('pr_intro', { t: target, b: pr.best }); }
  /* the model first: listening while reading is the repeated-reading step */
  await sayAlong(ps.text, para); if (!alive(my)) return;
  function start() {
    if (t0) return finish();
    stopVoice(); t0 = performance.now();
    if (!silent) { reader = liveRead(para, () => { MIC.srOff = true; }); RUN.reader = reader; }
    go.textContent = t('rd_done');
  }
  function finish() {
    if (!alive(my)) return;
    let wcpm, acc = null, missed = [];
    let quiet = silent;
    /* the mic gave up mid-read: time it on the silent clock instead of blocking Done for good */
    if (reader && reader.peek().failed) { reader.stop(); reader = null; RUN.reader = null; quiet = true; }
    if (reader) {
      const pk = reader.peek();
      if (pk.reached < pk.all * 0.9) { note.textContent = t('rd_read_all'); note.classList.add('warn'); return; }
      const r = reader.stop(); reader = null; RUN.reader = null;
      wcpm = Math.round(r.right / ((performance.now() - t0) / 60000));
      acc = Math.round(100 * r.right / r.total);
      missed = [...para.querySelectorAll('.w.miss')].map(x => norm(x.textContent).split(' ')[0]);
    } else {
      wcpm = Math.round(ps.words / ((performance.now() - t0) / 60000));
      if (wcpm > WPM_CEILING) { note.textContent = t('rd_too_soon'); note.classList.add('warn'); return; }
    }
    LOG.push({ t: Date.now(), kind: 'practice', pid: ps.id, speed: wcpm, acc, missed, mode: quiet ? 'silent' : 'oral' });
    const goal = quiet ? L.silent : target;
    const cleared = wcpm >= goal;
    const before = pr.best;
    pr.best = Math.max(pr.best, wcpm);
    if (cleared) P.practice = null;
    save();
    mount(res, 
      h('div', { class: 'scores' },
        h('div', { class: 'stat big' }, h('b', null, String(wcpm)), h('span', null, t(quiet ? 'rd_wpm' : 'rd_wcpm'))),
        h('div', { class: 'stat big' }, h('b', null, String(goal)), h('span', null, t('pr_target')))),
      h('p', { class: 'lead' + (cleared ? ' opened' : '') }, cleared ? t('pr_cleared') : t('pr_progress', { a: before, b: wcpm })));
    go.textContent = t('next'); go.onclick = () => nextEntry();
    autoNext(host, () => alive(my) && nextEntry(), 3000);
  }
}

/* ============================ PLAY OPENS LEVELS ============================
   Own three quarters of your level's words, and the next level opens at the
   end of the session without waiting for the reading test. */
function openByPractice() {
  if (P.grade >= NLEV) return null;
  const ids = levelItems(P.grade); if (ids.length < 5) return null;
  const own = ids.filter(owns).length;
  if (own < Math.ceil(ids.length * 0.75)) return null;
  const g = P.grade + 1;
  P.grade = g;
  LOG.push({ t: Date.now(), kind: 'open', g, by: 'play', own, of: ids.length });
  return { g, own, of: ids.length };
}

/* ============================ THE COACH STEPS IN ============================
   Misses in one session that share a spelling pattern, or just enough misses,
   become a two-minute fix offered on the end screen, while it is fresh. */
function runStruggle(r) {
  if (r.fix) return null;
  const L = r.results.filter(x => !x.read && x.g < 3 && ITEMS[x.id]);
  if (L.length < 2) return null;
  const pat = {};
  for (const x of L) for (const p of (x.pat || [])) pat[p] = (pat[p] || 0) + 1;
  const top = Object.entries(pat).sort((a, b) => b[1] - a[1])[0];
  const missed = [...new Set(L.map(x => x.id))];
  if (top && top[1] >= 2) {
    const p = top[0];
    const same = missed.filter(id => patternOf(ITEMS[id].en, p));
    const more = Object.keys(CARDS).filter(id => ITEMS[id] && ITEMS[id].kind === 'word' && !missed.includes(id) && patternOf(ITEMS[id].en, p))
      .sort(() => Math.random() - 0.5).slice(0, Math.max(0, 5 - same.length));
    return { pat: p, n: top[1], ids: [...same, ...more] };
  }
  return { pat: null, n: missed.length, ids: missed.slice(0, 5) };
}
function startFix(f) {
  startRun([{ intro: 'fix', key: f.pat || '', ids: f.ids }, ...f.ids.map(id => ({ id, mode: 'review', focus: true }))]);
  RUN.fix = true; // a fix never offers another fix
}
/* the letters of a word that carry a spelling pattern, for marking */
function patternRx(p) {
  if (p === 'double') return /([a-z])\1/g;
  if (p === 'silent') return /^kn|^wr|^ps|mb$|mn$|gh|pt|bt|lk|lm|stle|sten|^ho(n|u)|[^aeiou]e$/g;
  if (p === 'endings') return /(tion|sion|ous|ence|ance|able|ible|ment|ed|ly|ure|ture)$/g;
  if (p === 'vowels') return /(ea|ee|ie|ei|ou|oo|ai|au|oa)/g;
  if (p === 'consonants') return /(th|ch|sh|ph|ck|qu)/g;
  return null;
}
function markPattern(word, p) {
  const rx = patternRx(p); if (!rx) return [word];
  const out = []; let last = 0; const x = word.toLowerCase();
  for (const m of x.matchAll(rx)) { if (m.index > last) out.push(word.slice(last, m.index)); out.push(h('b', { class: 'hl' }, word.slice(m.index, m.index + m[0].length))); last = m.index + m[0].length; }
  if (last < word.length) out.push(word.slice(last));
  return out;
}

/* The arcade (9/25 - 10/15) was removed at his word: "get rid of arcade we dont need that lets just focus on the videos". It lives in git before 2026-10-15. */

/* ============================ WEEKLY REPORT ============================ */
function weekStart(d = new Date()) { const x = new Date(d); x.setHours(0, 0, 0, 0); const k = (x.getDay() + 6) % 7; x.setDate(x.getDate() - k); return x.getTime(); }
function weekNumbers(from, to) {
  const L = LOG.filter(x => x.t >= from && x.t < to);
  const days = new Set(L.map(x => today(new Date(x.t)))).size;
  const graded = L.filter(x => x.g != null && !x.kind);
  const reads = L.filter(x => ['read', 'practice', 'dailyread'].includes(x.kind));
  const dayKeys = Object.keys(DAYS).filter(k => { const t = new Date(k + 'T12:00').getTime(); return t >= from && t < to; }).sort();
  const ownedEnd = dayKeys.length ? DAYS[dayKeys[dayKeys.length - 1]].owned : null;
  const sk = skills(from, to).s;
  return {
    days, items: graded.length,
    firstTry: graded.length ? Math.round(100 * graded.filter(x => x.g >= 3).length / graded.length) : null,
    speed: reads.length ? Math.max(...reads.map(x => x.speed || 0)) : null,
    readAcc: reads.filter(x => x.acc != null).length ? Math.round(reads.filter(x => x.acc != null).reduce((p, x) => p + x.acc, 0) / reads.filter(x => x.acc != null).length) : null,
    spelling: sk.spelling.v != null ? Math.round(100 * sk.spelling.v) : null,
    melody: sk.melody.v != null ? Math.round(100 * sk.melody.v) : null,
    dreads: L.filter(x => x.kind === 'dailyread').length,
    uses: L.filter(x => x.kind === 'use').length,
    owned: ownedEnd,
  };
}
function weeklyReport() {
  const ws = weekStart(), prev = ws - 7 * DAY;
  const now = weekNumbers(ws, Date.now()), before = weekNumbers(prev, ws);
  const rows = [
    ['wk_days', now.days, before.days, ''],
    ['wk_items', now.items, before.items, ''],
    ['wk_dreads', now.dreads, before.dreads, ''],
    ['wk_use', now.uses, before.uses, ''],
    ['wk_first', now.firstTry, before.firstTry, '%'],
    ['wk_spelling', now.spelling, before.spelling, '%'],
    ['wk_speed', now.speed, before.speed, ''],
    ['wk_read_acc', now.readAcc, before.readAcc, '%'],
    ['wk_melody', now.melody, before.melody, '%'],
    ['wk_owned', now.owned, before.owned, ''],
  ].filter(r => r[1] != null || r[2] != null);
  const better = rows.filter(r => r[1] != null && r[2] != null && r[1] > r[2]).map(r => t(r[0]));
  const weak = weakest(2);
  const pat = topPattern();
  const focusLines = weak.map(w => w === 'spelling' && pat ? t('fx_spelling_' + pat) : t('fx_' + w));
  /* simple (his 10/31 word: "too much going on... overwhelming"): one sentence, three numbers, one focus line */
  const three = [
    ['wk_days', now.days, ''], ['wk_owned', now.owned, ''], ['wk_speed', now.speed, ''],
  ].filter(r => r[1] != null);
  return h('div', { class: 'card week' },
    h('div', { class: 'eyebrow' }, t('wk_title')),
    better.length ? h('p', { class: 'lead opened' }, t('wk_better') + ' ' + better.slice(0, 2).join(', ') + '.') : h('p', { class: 'lead' }, t('wk_start')),
    h('div', { class: 'hero' }, three.map(([k, v, u]) => h('div', { class: 'stat big' }, h('b', null, v + u), h('span', null, t(k))))),
    focusLines.length ? h('p', { class: 'note focus' }, focusLines[0]) : null);
}

/* ============================ DAILY READ ============================
   One short text a day, read as many times as you like. Rereading with a voice
   model builds fluency, and the ten texts together use all of the 100 most
   common words, so they become automatic. */
function todaysRead() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  const n = Math.floor(d.getTime() / DAY);
  return CONTENT.daily[((n % CONTENT.daily.length) + CONTENT.daily.length) % CONTENT.daily.length];
}
const readsToday = rid => LOG.filter(x => x.kind === 'dailyread' && x.rid === rid && today(new Date(x.t)) === today());
/* one line inside the Daily card: title, today's best, a small Read button */
function dailyReadRow() {
  const r = todaysRead(), done = readsToday(r.id);
  const best = done.length ? Math.max(...done.map(x => x.speed)) : null;
  const label = t('dr_title') + ' · ' + (r.kind === 'lyrics' ? t('dr_lyrics') + ' · ' : '') + r.title + (best ? ' · ' + t('dr_best', { w: best }) : '');
  return h('div', { class: 'row between dr-row' },
    h('span', { class: 'note' }, label),
    btn(done.length ? t('dr_again') : t('dr_read'), () => startRun([{ dread: true }]), 'ghost small'));
}
function dailyReadCard() {
  const r = todaysRead(), done = readsToday(r.id);
  const best = done.length ? Math.max(...done.map(x => x.speed)) : null;
  return h('div', { class: 'card dread' },
    h('div', { class: 'row between' }, h('h2', null, t('dr_title')), h('span', { class: 'note' }, t('dr_sub'))),
    h('p', { class: 'lead' }, (r.kind === 'lyrics' ? t('dr_lyrics') + ' · ' : '') + r.title),
    done.length ? h('p', { class: 'note' }, t('dr_attempt', { n: done.length }) + ' · ' + t('dr_best', { w: best })
      + (done.length > 1 ? ' · ' + done.map(x => x.speed).join(' → ') : '')) : null,
    h('div', { class: 'actions' }, primary(done.length ? t('dr_again') : t('dr_read'), () => startRun([{ dread: true }]))));
}
async function dailyReadFlow(host) {
  const r = todaysRead();
  const first = readsToday(r.id).length === 0;
  const canAloud = SR && !MIC.denied && !MIC.srOff;
  const round = () => {
    RUN.screen++; const me = RUN.screen;
    const para = passageEl(r);
    const n = readsToday(r.id).length + 1;
    const note = h('p', { class: 'note' }, t('dr_sub'));
    const res = h('div', { class: 'result' });
    let reader = null, t0 = 0;
    const go = primary(canAloud ? t('rd_aloud_go') : t('rd_start'), () => {
      if (t0) return finish();
      stopVoice(); t0 = performance.now();
      if (canAloud) { reader = liveRead(para, () => { MIC.srOff = true; }); RUN.reader = reader; }
      go.textContent = t('rd_done');
    });
    const finish = () => {
      if (!alive(me)) return;
      let speed, acc = null, missed = [], mode = 'silent';
      /* the mic gave up: count it as a silent read, never as an out-loud read at 0 words and 0% */
      if (reader && reader.peek().failed) { reader.stop(); reader = null; RUN.reader = null; }
      if (reader) {
        const pk = reader.peek();
        if (pk.reached < pk.all * 0.9) { note.textContent = t('rd_read_all'); note.classList.add('warn'); return; }
        const min = (performance.now() - t0) / 60000;
        /* checked before stopping, so the reader can keep going */
        if (pk.reached / min > WPM_CEILING) { note.textContent = t('rd_too_soon'); note.classList.add('warn'); return; }
        const rr = reader.stop(); reader = null; RUN.reader = null;
        speed = Math.round(rr.right / min); acc = Math.round(100 * rr.right / Math.max(1, rr.total)); mode = 'oral';
        missed = [...para.querySelectorAll('.w.miss')].map(x => norm(x.textContent).split(' ')[0]).filter(Boolean);
      } else {
        speed = Math.round(r.words / ((performance.now() - t0) / 60000));
        if (speed > WPM_CEILING) { note.textContent = t('rd_too_soon'); note.classList.add('warn'); return; }
      }
      LOG.push({ t: Date.now(), kind: 'dailyread', rid: r.id, mode, speed, acc, missed });
      snapshot(); save();
      const all = readsToday(r.id).map(x => x.speed);
      const commonBtn = btn(t('dr_common'), () => {
        const set = new Set(r.top100);
        para.querySelectorAll('.w').forEach(sp => { if (set.has(norm(sp.textContent).split(' ')[0])) sp.classList.toggle('common'); });
      }, 'ghost');
      mount(res, 
        h('div', { class: 'scores' },
          h('div', { class: 'stat big' }, h('b', null, String(speed)), h('span', null, t(mode === 'oral' ? 'rd_wcpm' : 'rd_wpm'))),
          acc != null ? h('div', { class: 'stat big' }, h('b', null, acc + '%'), h('span', null, t('rd_acc'))) : null),
        all.length > 1 ? [h('p', { class: 'note' }, t('dr_today') + ': ' + all.join(' → ')), lineChart(all, v => String(Math.round(v)))] : null,
        missed.length ? h('p', { class: 'note' }, t('rd_tap_missed')) : null,
        h('p', { class: 'note' }, t('dr_common_n', { n: r.top100.length })));
      go.replaceWith(h('span', null, commonBtn, ' ', btn(t('dr_again'), () => round()), ' ', primary(t('dr_done'), () => leave())));
    };
    mount(host, h('div', { class: 'eyebrow' }, t('dr_title') + ' · ' + t('dr_attempt', { n })), h('h2', null, r.title), note, para, res,
      h('div', { class: 'actions' }, btn(t('dr_listen'), () => sayAlong(r.text, para), 'ghost'), go));
    /* the first read of the day starts with the voice: listen while the words light up */
    if (first && n === 1) sayAlong(r.text, para);
  };
  const leave = () => { stopVoice(); if (RUN && RUN.reader) RUN.reader.stop(); RUN = null; releaseMic(); render(); };
  round();
}

/* ============================ THE WARM-UP ============================
   His 11/29 idea: "what if we added this warm up everytime your in the app your have to read 50 to 100
   common words". The 100 most common words are close to half of all English text, so reading them fast
   and without thinking is the cheapest speed there is. Once a day (not every visit: a gate on every open
   makes people stop opening), it opens by itself on the first visit and can be skipped.
     Readers: the words on one screen, read out loud against the clock. Words a minute, your fastest yet.
              Afterwards, tap any word you were not sure of: you hear it, and it comes back tomorrow
              (and reaches the coach as a stumble, so the daily practice picks it up).
     Not reading yet: the voice says each word while it lights up; you follow and say it after.
   It adapts: 60 of the top 100 words; fast and sure on those (80 a minute, two marks at most) brings in
   the top 200 at 80 words, then the top 300 at 100. No microphone on purpose: speech recognition drops
   small words like "the" and "of" from a list, and a warm-up must never get stuck. */
const WARM_STEPS = [[100, 60], [200, 80], [300, 100]];   // [how deep into the common words, how many per warm-up]
const WARM_FAST = 80, WARM_CEILING = 300;
let WARM = null;
function warmState() { P.warm = P.warm || { step: 0, best: 0 }; return P.warm; }
const warmLogs = () => LOG.filter(x => x.kind === 'warmup');
const warmDoneToday = () => warmLogs().some(x => today(new Date(x.t)) === today());
const warmDue = () => !!P && !warmDoneToday() && warmState().skip !== today();
function warmWords() {
  const st = warmState(), reads = canRead();
  const last = warmLogs().filter(x => x.mode === 'read').pop();
  /* yesterday went fast and sure: tomorrow reaches deeper into the list */
  if (last && !last.judged) { last.judged = true; if (last.speed >= WARM_FAST && (last.missed || []).length <= 2 && st.step < WARM_STEPS.length - 1) st.step++; }
  const [deep, many] = WARM_STEPS[st.step];
  const pool = CONTENT.core.map(id => ITEMS[id]).filter(it => it && it.rank && it.rank <= deep && clipUrl('en', it.en, false));
  /* the same list all day, a new order every day */
  let seed = Math.floor(new Date().setHours(0, 0, 0, 0) / 864e5) * 9301 + 49297;
  const rnd = () => { seed = (seed * 233280 + 12345) % 2147483647; return seed / 2147483647; };
  const mix = a => a.map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const back = ((last && last.missed) || []).map(w => pool.find(it => it.en.toLowerCase() === w) || ITEMS['w:' + w]).filter(Boolean);
  /* the newest reach of the list first, so a step up actually shows new words */
  const fresh = mix(pool.filter(it => it.rank > (st.step ? WARM_STEPS[st.step - 1][0] : 0))), old = mix(pool.filter(it => !fresh.includes(it)));
  const n = reads ? many : 30;
  return mix([...new Set([...back, ...fresh.slice(0, Math.ceil(n / 2)), ...old, ...fresh])].slice(0, n));
}
function warmCard() {
  if (!warmDue()) return null;
  const n = canRead() ? WARM_STEPS[warmState().step][1] : 30;
  return h('div', { class: 'card warmcard' },
    h('div', { class: 'row between' },
      h('div', null, h('b', null, t('wu_title')), h('p', { class: 'note' }, t('wu_card', { n }))),
      h('span', { class: 'row' }, btn(t('wu_skip'), () => skipWarm(), 'ghost small'), primary(t('start'), () => startWarm()))));
}
function skipWarm() { warmState().skip = today(); save(); leaveWarm(); }
function leaveWarm() { if (WARM) { WARM.over = true; WARM = null; } stopVoice(); document.body.classList.remove('running'); TAB = 'today'; window.scrollTo(0, 0); render(); }
/* 11/30, his word: "the warm up common words can be inside the learning levels not separated". It is now
   the first step of the day's level practice (buildSession puts { warm: true } first, once a day), so it
   runs inside the session's stage: startWarm({ host, done }). Called with nothing it still opens on its own. */
function startWarm(inRun) {
  stopVoice();
  const reads = canRead();
  const W = WARM = { words: warmWords(), reads, t0: 0, over: false, marked: new Set(), entry: null };
  let host;
  if (inRun) host = inRun.host;
  else {
    document.body.classList.add('running');
    host = h('div', { class: 'stage' });
    mount(APP(), h('section', { class: 'screen run' },
      h('div', { class: 'runbar' }, h('span', { class: 'eyebrow' }, t('wu_title')), h('span', { style: 'flex:1' }),
        h('button', { class: 'ghost small', onclick: () => leaveWarm() }, t('close_x'))),
      host));
  }
  window.scrollTo(0, 0);
  const alive = () => WARM === W && !W.over;
  /* finished or skipped: inside the practice the session simply moves on to the next step */
  const end = () => { if (!inRun) return leaveWarm(); if (WARM === W) { W.over = true; WARM = null; } stopVoice(); inRun.done(); };
  const skip = () => { warmState().skip = today(); save(); end(); };
  const grid = (onTap) => h('div', { class: 'warm', translate: 'no', lang: 'en' }, W.words.map(it => {
    const b = h('button', { class: 'ww' }, it.en); b._it = it; if (onTap) b.onclick = () => onTap(it, b); return b; }));

  /* ---- step 1: what this is, and Start (the clock only runs once the words are on screen) ---- */
  mount(host, inRun ? h('div', { class: 'eyebrow' }, t('wu_title')) : null,
    h('h2', null, t('wu_n', { n: W.words.length })),
    h('p', { class: 'lead' }, t(reads ? 'wu_how' : 'wu_how_listen')),
    W.reads && warmState().best ? h('p', { class: 'note' }, t('wu_best', { w: warmState().best })) : null,
    h('div', { class: 'actions' }, btn(t('wu_skip'), skip, 'ghost'), primary(t('start'), () => reads ? read() : listen())));
  if (!reads) say(P.lang, t('wu_how_listen'));

  /* ---- readers: the timed read ---- */
  function read() {
    if (!alive()) return;
    stopVoice();
    const note = h('p', { class: 'note warn' });
    mount(host, grid(null), note, h('div', { class: 'actions' }, primary(t('rd_done'), () => {
      if (!alive()) return;
      const secs = (performance.now() - W.t0) / 1000, speed = Math.round(W.words.length / (secs / 60));
      if (speed > WARM_CEILING) { note.textContent = t('rd_too_soon'); return; }
      result(secs, speed);
    })));
    window.scrollTo(0, 0);
    W.t0 = performance.now();
  }
  function result(secs, speed) {
    const st = warmState(), before = st.best || 0, fastest = speed > before;
    if (fastest) st.best = speed;
    W.entry = { t: Date.now(), kind: 'warmup', mode: 'read', n: W.words.length, secs: Math.round(secs), speed, missed: [], step: st.step };
    LOG.push(W.entry); snapshot(); save();
    const past = warmLogs().filter(x => x.mode === 'read').map(x => x.speed);
    const count = h('p', { class: 'note' });
    const tap = (it, b) => {
      if (!alive()) return;
      const w = it.en.toLowerCase(), on = !W.marked.has(w);
      if (on) { W.marked.add(w); say('en', it.en); } else W.marked.delete(w);
      b.classList.toggle('on', on);
      W.entry.missed = [...W.marked]; save();
      count.textContent = W.marked.size ? t('wu_marked', { n: W.marked.size }) : '';
    };
    mount(host,
      h('div', { class: 'scores' },
        h('div', { class: 'stat big' }, h('b', null, String(speed)), h('span', null, t('rd_wpm'))),
        h('div', { class: 'stat big' }, h('b', null, Math.floor(secs / 60) + ':' + String(Math.round(secs % 60)).padStart(2, '0')), h('span', null, t('wu_time')))),
      h('p', { class: 'lead' + (fastest && before ? ' opened' : '') }, fastest && before ? t('wu_fastest', { a: before, b: speed }) : before ? t('wu_best', { w: st.best }) : t('wu_first')),
      past.length > 1 ? lineChart(past.slice(-14), v => String(Math.round(v))) : null,
      h('p', { class: 'note focus' }, t('wu_mark')),
      grid(tap), count,
      h('div', { class: 'actions' }, primary(t('next'), () => end())));
    window.scrollTo(0, 0);
  }

  /* ---- not reading yet: listen and follow ---- */
  async function listen() {
    if (!alive()) return;
    const g = grid((it) => { if (alive()) say('en', it.en); });
    const nextBtn = primary(t('next'), () => finish());
    let finished = false;
    const finish = () => { if (finished || !alive()) return; finished = true; LOG.push({ t: Date.now(), kind: 'warmup', mode: 'listen', n: W.words.length }); snapshot(); save(); end(); };
    mount(host, h('p', { class: 'note' }, t('wu_how_listen')), g, h('div', { class: 'actions' }, nextBtn));
    window.scrollTo(0, 0);
    for (const b of g.children) {
      if (!alive() || finished) return;
      b.classList.add('lit'); b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      await say('en', b._it.en); if (!alive() || finished) return;
      await wait(650); if (!alive() || finished) return;      // the gap to say it after the voice
      b.classList.remove('lit'); b.classList.add('past');
    }
    if (alive() && !finished) finish();
  }
}


/* ============================ SING IT (karaoke) ============================
   His 11/30 go on the idea: "how can we make it more game like and memorable". Words sung (or chanted
   to a beat) are remembered better than words spoken (Ludke, Ferreira and Overy 2014), and the app
   already has six original songs with every word timed. Once a day, near the end of the level
   practice: half a song, one line at a time. Listen while the line lights up word by word, then sing
   it back. With a microphone the words light as they come through (laptop: as you sing; phone: one tap
   per line, the phone way); without one, a light runs across the line at the voice's pace and you sing
   along. Every word that comes through counts for pronunciation, the same as a say-it answer.
   The voice is the app's reading voice, in rhythm: it does not sing a melody. */
const SING_CHUNK = 6;
const SONGS = () => CONTENT.daily.filter(d => d.kind === 'lyrics' && VOICE.timings['en|' + d.text + '|norm'] && clipUrl('en', d.text, false));
function singState() { P.sing = P.sing || { si: 0, line: 0 }; return P.sing; }
const singDue = () => !!P && SONGS().length > 0 && P.singSkip !== today() && !LOG.some(x => x.kind === 'sing' && today(new Date(x.t)) === today());
/* the song cut into its lines, each with the word timings of its own words */
function songLines(song) {
  const tm = VOICE.timings['en|' + song.text + '|norm'] || [];
  const parts = wordSpans(song.text), spans = parts.filter(x => typeof x !== 'string');
  const lines = [[]]; let k = 0;
  for (const p of parts) {
    if (typeof p === 'string') { if (p.includes('\n') && lines[lines.length - 1].length) lines.push([]); continue; }
    lines[lines.length - 1].push(k++);
  }
  return lines.filter(l => l.length).map(idx => {
    const times = idx.map(i => tm[i] || ['', 0, 0]), last = times[times.length - 1];
    return { words: idx.map(i => spans[i].textContent), times, t0: times[0][1], t1: last[1] + last[2] };
  });
}
async function singFlow(host) {
  const my = RUN.screen, run = RUN;   // screen numbers restart in every session, so the session itself is checked too
  const songs = SONGS(); if (!songs.length) return nextEntry();
  const st = singState(); if (st.si >= songs.length) st.si = 0;
  const song = songs[st.si], lines = songLines(song);
  if (st.line >= lines.length) st.line = 0;
  const canMic = !!SR && !MIC.denied && !MIC.srOff;
  const S = window.SING = { song, lines: lines.slice(st.line, st.line + SING_CHUNK), i: 0, best: {}, tok: 0, over: false, busy: false,
    mode: canMic ? (MOBILE ? 'tap' : 'live') : 'along' };
  const alive = () => RUN === run && RUN.screen === my && !S.over;
  const leave = () => { if (RUN === run && RUN.screen === my) nextEntry(); };
  const skip = () => { P.singSkip = today(); save(); S.over = true; stopVoice(); stopListening(); leave(); };
  const finishAll = () => {
    if (S.over) return; S.over = true; stopVoice(); stopListening();
    const scored = Object.keys(S.best).length, right = Object.values(S.best).filter(x => x >= 0.8).length;
    LOG.push({ t: Date.now(), kind: 'sing', song: song.id, from: st.line, n: S.lines.length, scored, right, mode: S.mode });
    st.line += S.lines.length;
    const songDone = st.line >= lines.length;
    if (songDone) { st.si = (st.si + 1) % songs.length; st.line = 0; }
    snapshot(); save();
    mount(host, h('div', { class: 'eyebrow ok' }, t('sg_title') + ' · ' + song.title),
      h('h2', null, scored ? t('sg_end', { a: right, b: scored }) : t('sg_end_along', { n: S.lines.length })),
      h('p', { class: songDone ? 'lead opened' : 'note' }, t(songDone ? 'sg_song_done' : 'sg_more')),
      h('div', { class: 'actions' }, primary(t('next'), leave)));
    autoNext(host, leave, 2500);
  };

  const line = async (attempt = 0) => {
    if (!alive()) return;
    if (S.i >= S.lines.length) return finishAll();
    const tok = ++S.tok, here = () => alive() && S.tok === tok;
    const go = () => { if (here()) line(); };
    const L = S.lines[S.i], next = S.lines[S.i + 1];
    const spans = L.words.map(w => h('span', { class: 'w' }, w));
    const lineEl = h('p', { class: 'kline', translate: 'no', lang: 'en' }, spans.flatMap((x, j) => j ? [' ', x] : [x]));
    const status = h('p', { class: 'note' }, t('sg_listen'));
    const actions = h('div', { class: 'actions' });
    mount(host, h('div', { class: 'eyebrow' }, t('sg_title') + ' · ' + song.title + ' · ' + (S.i + 1) + ' / ' + S.lines.length),
      h('div', { class: 'karaoke' }, lineEl, next ? h('p', { class: 'knext', translate: 'no', lang: 'en' }, next.words.join(' ')) : null), status, actions);
    const light = j => spans.forEach((x, q) => x.classList.toggle('lit', q === j));
    /* 1. listen: the line, each word lit as it is said */
    await playSpan(song.text, L.t0, L.t1, tsec => { if (tsec < 0) return light(-1); let k = -1; L.times.forEach((tm, j) => { if (tsec >= tm[1] - 0.02) k = j; }); light(k); });
    if (!here()) return;
    light(-1); await wait(250); if (!here()) return;
    const durMs = Math.max(1500, (L.t1 - L.t0) * 1000);
    /* 2. your turn */
    const result = said => {
      if (!here()) return;
      spans.forEach((x, j) => { x.classList.remove('here'); x.classList.toggle('said', said[j]); x.classList.toggle('miss', !said[j]); });
      const share = said.filter(Boolean).length / spans.length, ok = share >= 0.8;
      LOG.push({ t: Date.now(), kind: 'say', share, missed: L.words.filter((w, j) => !said[j]).map(w => norm(w)).filter(Boolean), sing: 1 });
      S.best[S.i] = Math.max(S.best[S.i] || 0, share);
      status.textContent = ok ? t('sg_right') : t('sg_close', { p: Math.round(share * 100) });
      if (ok || attempt >= 1) { S.i++; mount(actions, primary(t('sg_next'), go)); if (ok) autoNext(host, go, 1200); }
      else mount(actions, btn(t('sg_next'), () => { if (here()) { S.i++; go(); } }, 'ghost'), primary(t('sg_again'), () => { if (here()) line(attempt + 1); }));
      save();
    };
    if (S.mode === 'along') {
      /* no microphone: a light runs across the line at the voice's pace; sing along out loud */
      status.textContent = t('sg_along');
      for (let j = 0; j < spans.length; j++) {
        if (!here()) return;
        light(j);
        const d = j + 1 < L.times.length ? L.times[j + 1][1] - L.times[j][1] : L.times[j][2];
        await wait(Math.max(180, d * 1000));
      }
      if (!here()) return;
      light(-1); spans.forEach(x => x.classList.add('said'));
      S.i++; mount(actions, primary(t('sg_next'), go)); autoNext(host, go, 700);
      return;
    }
    if (S.mode === 'live') {
      /* laptop: the words turn gold as they are heard; done when the last word comes through or time runs out */
      status.textContent = t('sg_you');
      mount(actions, btn(t('sg_next'), () => { if (here()) { stopRead(); S.i++; go(); } }, 'ghost'));
      const reader = liveRead(lineEl, err => { if (err === 'not-allowed' || err === 'audio-capture') MIC.denied = true; else MIC.srOff = true; });
      RUN.reader = reader;
      let stopped = false; const stopRead = () => { if (stopped) return null; stopped = true; RUN && (RUN.reader = null); return reader.stop(); };
      const tEnd = Date.now() + durMs * 1.8 + 2500;
      while (here() && Date.now() < tEnd) { const pk = reader.peek(); if (pk.failed || pk.reached >= spans.length) break; await wait(150); }
      const r = stopRead(); if (!here() || !r) return;
      if (r.failed && !r.right) { S.mode = 'along'; return line(attempt); }   // the mic went away: carry on singing along
      return result(spans.map(x => x.classList.contains('said')));
    }
    /* phone: one tap per line, one short listen */
    status.textContent = t('sg_tap');
    const tapBtn = primary(t('sg_tap_btn'), async () => {
      if (!here() || S.busy) return;
      S.busy = true; tapBtn.disabled = true; status.textContent = t('sg_you');
      const target = L.words.join(' ');
      const r = await listenOnce(target, { maxMs: durMs * 1.8 + 3000 });
      S.busy = false;
      if (!here()) return;
      if (['not-allowed', 'service-not-allowed', 'nosr'].includes(r.error)) { MIC.srOff = true; S.mode = 'along'; return line(attempt); }
      const alts = r.alts.length ? r.alts : r.heard ? [r.heard] : [];
      if (!alts.length) { status.textContent = t('wu_say_again'); tapBtn.disabled = false; return; }
      const m = heardMatch(target, alts);
      let k = 0;
      result(L.words.map(w => { const n = norm(w).split(' ').filter(Boolean).length; const ok = n === 0 || m.hits.slice(k, k + n).every(Boolean); k += n; return ok; }));
    });
    mount(actions, btn(t('sg_next'), () => { if (here()) { stopListening(); S.i++; go(); } }, 'ghost'), tapBtn);
  };

  mount(host, h('div', { class: 'eyebrow' }, t('sg_title') + ' · ' + song.title),
    h('h2', null, song.title),
    h('p', { class: 'lead' }, t('sg_how')),
    h('p', { class: 'note' }, t(S.mode === 'along' ? 'sg_along_how' : 'sg_mic_how')),
    h('div', { class: 'actions' }, btn(t('wu_skip'), skip, 'ghost'), primary(t('start'), () => line())));
}

/* ============================ HOW FAST CAN YOU READ? ============================
   His 12/2 go, after a reel that flashes words up to 1,000 a minute and never checks understanding.
   This is the honest version: words flash one at a time (the same one-word display), each level a
   little faster, and after every level one question about what just flashed. Your speed is the fastest
   level you still understood. The ladder stops at 500, the same ceiling as the reading test: past it,
   one-word-at-a-time reading trades understanding for speed (Rayner and colleagues' 2016 review).
   Once a week, inside the level practice, right after the warm-up. Readers only. */
const SPEED_LADDER = [200, 250, 300, 350, 400, 450, 500];
let RSVP_SCALE = 1;   // tests shrink every pause with this; the learner never sees it
const speedLogs = () => LOG.filter(x => x.kind === 'speedcheck');
const speedDue = () => !!P && canRead() && P.speedSkip !== today() && dayNumber() >= 2
  && (() => { const l = speedLogs().pop(); return !l || Date.now() - l.t >= 7 * 864e5; })();
/* sentences the learner has not met yet first (so the question tests the reading, not their memory) */
function speedFacts() {
  const used = new Set(speedLogs().flatMap(x => x.ids || []));
  const n = it => it.en.split(/\s+/).length;
  const ok = CONTENT.facts.map(id => ITEMS[id]).filter(it => it && it.q && it.a && it.a.length >= 2 && n(it) >= 9 && n(it) <= 24 && !used.has(it.id));
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  return [...mix(ok.filter(it => !CARDS[it.id])), ...mix(ok.filter(it => CARDS[it.id]))];
}
async function speedFlow(host) {
  const my = RUN.screen, run = RUN;
  const alive = () => RUN === run && RUN.screen === my;
  const leave = () => { if (alive()) nextEntry(); };
  const pause = ms => wait(ms * RSVP_SCALE);
  const facts = speedFacts();
  if (facts.length < 3) return nextEntry();
  let fi = 0, lv = 0, misses = 0, best = -1;
  const ids = [];
  const S = window.SPEEDCHK = { it: null, phase: 'intro' };
  const rsvp = (...k) => h('div', { class: 'rsvp' }, ...k);
  const big = (top, num) => h('div', { class: 'rsvp-level' }, h('span', null, top), h('b', null, num), h('span', null, t('sp_wpm_u')));
  const skip = () => { P.speedSkip = today(); save(); leave(); };

  const finish = () => {
    if (!alive()) return;
    S.phase = 'end';
    const wpm = best >= 0 ? SPEED_LADDER[best] : null;
    const prev = speedLogs().filter(x => x.wpm).pop();
    LOG.push({ t: Date.now(), kind: 'speedcheck', level: best + 1, wpm, ids, tries: fi });
    if (wpm && wpm > (P.speedBest || 0)) P.speedBest = wpm;
    P.speedLast = wpm || 0;
    snapshot(); save();
    const text = wpm ? t('sp_share_text', { w: wpm }) : '';
    const shareBtn = wpm ? btn(t('sp_share'), async () => {
      const url = location.origin + location.pathname;
      try {
        if (navigator.share) await navigator.share({ text, url });
        else { await navigator.clipboard.writeText(text + ' ' + url); shareBtn.textContent = t('sp_copied'); }
      } catch {}
    }, 'ghost') : null;
    mount(host, h('div', { class: 'eyebrow ok' }, t('sp_title')),
      rsvp(big(wpm ? t('sp_level', { n: best + 1 }) : t('sp_title_short'), wpm ? String(wpm) : '< 200')),
      h('p', { class: 'lead' + (wpm ? ' opened' : '') }, wpm ? (wpm >= SPEED_LADDER[SPEED_LADDER.length - 1] ? t('sp_top') : t('sp_result', { w: wpm })) : t('sp_none')),
      h('p', { class: 'note' }, prev && wpm ? t('sp_prev', { a: prev.wpm, b: wpm }) : t('sp_avg')),
      h('div', { class: 'actions' }, shareBtn, primary(t('next'), leave)));
  };

  const round = async () => {
    if (!alive()) return;
    if (lv >= SPEED_LADDER.length || fi >= facts.length) return finish();
    const wpm = SPEED_LADDER[lv], it = facts[fi++];
    ids.push(it.id); S.it = it; S.phase = 'flash';
    const head = h('div', { class: 'eyebrow' }, t('sp_level', { n: lv + 1 }) + ' · ' + t('sp_wpm', { w: wpm }));
    /* the level, big, then the words */
    mount(host, h('div', { class: 'eyebrow' }, t('sp_title')), rsvp(big(t('sp_level', { n: lv + 1 }), String(wpm))));
    await pause(1300); if (!alive()) return;
    const wordEl = h('div', { class: 'rsvp-word', translate: 'no', lang: 'en' }, '');
    mount(host, head, rsvp(wordEl));
    await pause(500); if (!alive()) return;
    const base = 60000 / wpm;
    for (const w of it.en.split(/\s+/)) {
      if (!alive()) return;
      wordEl.textContent = w;
      /* a beat longer on a long word and at a comma or full stop, as every one-word reader does */
      await pause(base * (/[.,;:!?]$/.test(w) ? 1.6 : w.length > 8 ? 1.25 : 1));
    }
    if (!alive()) return;
    /* one question about what just flashed; no clock on the answer */
    S.phase = 'question';
    const opts = it.a.map((a, i) => ({ a, ok: i === it.correct })).sort(() => Math.random() - 0.5);
    let done = false;
    const btns = opts.map(o => h('button', { class: 'choice', onclick: ev => {
      if (done || !alive()) return; done = true;
      ev.currentTarget.classList.add(o.ok ? 'right' : 'wrong');
      if (!o.ok) btns[opts.findIndex(x => x.ok)].classList.add('right');
      if (o.ok) { best = lv; lv++; misses = 0; } else misses++;
      host.appendChild(h('p', { class: 'note' }, o.ok ? t('sp_right') : misses >= 2 ? t('sp_stop') : t('sp_miss')));
      setTimeout(() => { if (!alive()) return; if (misses >= 2) finish(); else round(); }, (o.ok ? 900 : 1700) * Math.max(RSVP_SCALE, 0.02));
    } }, h('b', null, o.a)));
    mount(host, head, h('h2', { class: 'q' }, it.q), h('div', { class: 'choices' }, btns));
  };

  mount(host, h('div', { class: 'eyebrow' }, t('sp_title_short')),
    h('h2', null, t('sp_title')),
    h('p', { class: 'lead' }, t('sp_how')),
    h('p', { class: 'note' }, t('sp_avg')),
    h('div', { class: 'actions' }, btn(t('wu_skip'), skip, 'ghost'), primary(t('start'), () => round())));
}
