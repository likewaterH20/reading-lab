/* SIMULATED LEARNER. "Mateo", 38, Spanish speaker, literate, reads English at
   about level 4. Plays the REAL app through the real screens, one day at a
   time, for SIM.days days, and reports what worked and where he got stuck.
   Load mock-sr.js first (error capture), then this file, on the muted test
   copy (4401/?mute=1). Poll `({done: __simDone, report: __simReport})`.

   What is simulated: word knowledge by frequency, learning from exposure,
   spelling weak on double and silent letters, reading speed that grows,
   comprehension that drops above his level. The clock is shifted so a day
   passes per loop. The microphone cannot be simulated in the pane, so the
   say-it phase and out-loud reading take the no-mic path.

   Knobs: window.SIM = { days, fast, ability, wpm, seed } before loading. */
window.__simDone = false; window.__simReport = null;
(async () => {
  const S = Object.assign({ days: 14, fast: true, ability: 4, wpm: 110, seed: 7, lang: 'es', inds: ['carsales', 'music'], weak: true, rate: 1 }, window.SIM || {});
  /* deterministic randomness */
  let rs = S.seed; const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
  const chance = p => rnd() < p;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const R = { days: [], issues: [], errs: [] };
  const issue = (day, what, where) => { R.issues.push({ day, what, where: (where || '').slice(0, 160) }); };

  /* ---- time travel: the app reads Date and performance.now ---- */
  const RealDate = Date; let SHIFT = 0; let PSHIFT = 0;
  window.Date = class extends RealDate {
    constructor(...a) { if (a.length) super(...a); else super(RealDate.now() + SHIFT); }
    static now() { return RealDate.now() + SHIFT; }
  };
  const realPerf = performance.now.bind(performance);
  performance.now = () => realPerf() + PSHIFT;

  /* ---- speed: silence the voice and shorten the auto-advance bar ---- */
  if (S.fast) {
    window.say = async () => {}; window.sayAlong = async () => {}; window.speakPhase = async () => {};
    const realAuto = window.autoNext;
    window.autoNext = (host, fn) => realAuto(host, fn, 25);
    window.wait = ms => sleep(Math.min(ms, 10));
    window.playSpan = async (x, t0, t1, on) => { if (on) on(-1); };
    RSVP_SCALE = 0.02;
  }
  /* the pane has no microphone: Mateo takes the no-mic path everywhere (mock-sr would otherwise open the out-loud read) */
  MIC.srOff = true;
  /* the practice challenges pace themselves with real timers (0.7 s after a right answer, 5 s quick ear): run them ten times faster */
  /* ...and on a clock the browser does not slow down: a hidden tab only wakes its timers about once a
     second, which turned a 3-minute run into half an hour. Timers are queued here and pumped through a
     MessageChannel, which is not throttled. */
  const realST = window.setTimeout, realCT = window.clearTimeout;
  if (S.fast) {
    const tq = [], ch = new MessageChannel(); let tid = 1e9, pumping = false;
    ch.port1.onmessage = () => {
      const now = realPerf(); tq.sort((x, y) => x.at - y.at);
      while (tq.length && tq[0].at <= now) { const tk = tq.shift(); try { tk.fn(...tk.a); } catch (e) { (window.__errs = window.__errs || []).push('timer: ' + e.message); } }
      if (tq.length) ch.port2.postMessage(0); else pumping = false;
    };
    window.setTimeout = (fn, ms = 0, ...a) => { if (typeof fn !== 'function') return realST(fn, ms, ...a); const id = ++tid; tq.push({ id, at: realPerf() + (ms >= 100 ? ms / 10 : ms), fn, a }); /* sing-along waits are 0.2-0.4 s a word: scale those too */ if (!pumping) { pumping = true; ch.port2.postMessage(0); } return id; };
    window.clearTimeout = id => { const i = tq.findIndex(x => x.id === id); if (i >= 0) tq.splice(i, 1); else realCT(id); };
  }

  /* ---- A LEARNER WHO FORGETS (11/29, his ask: "run a simulation to make sure its efficient and you can learn
     from it"). The app cannot see this memory; it only sees answers. Each word has a stability s in days:
     the chance of recalling it t days after the last look is 0.9^(t/s), the same meaning the app's scheduler
     gives the word. A recall that works makes s grow, and grows it more when the word was nearly forgotten
     (the spacing effect); a miss cuts it to a third. `rate` is how fast this person learns. At the end the
     simulator asks the hidden memory what was really kept, and compares it with what the app believes. ---- */
  const MEM = {}, RATE = S.rate || 1, DAYMS = 864e5;
  const TIMING = { early: 0, good: 0, late: 0 }, TIMING_KNOWN = { early: 0, good: 0, late: 0 }, REVIEWS = { n: 0, right: 0 };
  const priorP = it => { const r = rankOf(it); const b = r <= 400 ? 0.92 : r <= 1500 ? 0.7 : r <= 3000 ? 0.4 : 0.15; return Math.max(0, Math.min(0.98, (b + (S.vocab || 0)) * (S.reads === false ? 0.3 : 1))); };
  const mem = it => { if (!(it.id in MEM)) MEM[it.id] = chance(priorP(it)) ? { s: 200, last: Date.now(), prior: true } : null; return MEM[it.id]; };
  const recallP = it => { const m = mem(it); return m ? Math.pow(0.9, Math.max(0, Date.now() - m.last) / DAYMS / m.s) : 0.04; };
  const expose = it => { if (!mem(it)) MEM[it.id] = { s: 0.8 * RATE, last: Date.now(), taught: Date.now() }; };
  const retrieve = (it, ok, p, mode) => { const m = mem(it); if (!m) return expose(it);
    /* timing is judged on real reviews (a day or more since the last look) of words the app taught; words he already knew are counted apart */
    if (mode === 'review' && Date.now() - m.last >= 0.9 * DAYMS) { const T = m.taught ? TIMING : TIMING_KNOWN; if (m.taught) { REVIEWS.n++; if (ok) REVIEWS.right++; } if (p > 0.95) T.early++; else if (p >= 0.7) T.good++; else T.late++; }
    m.s = ok ? Math.min(400, m.s * (1 + RATE * 3 * (1.2 - p))) : Math.max(0.6 * RATE, m.s * 0.3); m.last = Date.now(); };
  /* ---- the clock: seconds a real person would spend, by activity ---- */
  let DAYT = {}; const spend = (cat, secs) => { DAYT[cat] = (DAYT[cat] || 0) + secs; };
  const daySecs = () => Object.values(DAYT).reduce((a, b) => a + b, 0);
  const overBudget = () => !!S.budget && daySecs() >= S.budget * 60;
  const COST = [[/^warm/, 0], [/^sing/, 7], [/^speed/, 12], [/^type ok/, 7], [/^type miss/, 15], [/^use/, 30], [/^sentence/, 25], [/^tile/, 1.6], [/^choice/, 6], [/^start read/, 2], [/^skip listen/, 1], [/^daily read done/, 2], [/^takes the fix/, 3], [/^primary/, 5], [/^next/, 5]];
  const weakHits = [];   // every spelling answer on a double-letter word: [day, right]

  /* ---- Mateo's head ---- */
  const known = {};            // id -> 0..1 how well he knows the word
  const rankOf = it => it.rank || (it.freq ? Math.round(1 / (it.freq * 60)) : 4000);
  const knows = it => {
    if (known[it.id] == null) known[it.id] = rankOf(it) <= 400 ? 0.92 : rankOf(it) <= 1500 ? 0.7 : rankOf(it) <= 3000 ? 0.4 : 0.15;
    return known[it.id];
  };
  const learn = (it, ok) => { known[it.id] = Math.min(0.98, knows(it) + (ok ? 0.12 : 0.22)); };
  const weakPattern = w => /([a-z])\1/.test(w) ? 0.35 : /^kn|^wr|mb$|gh|[^aeiou]e$/.test(w) ? 0.25 : /(ea|ee|ou|ie|ei)/.test(w) ? 0.15 : 0.05;
  const misspell = w => {
    if (/([a-z])\1/.test(w)) return w.replace(/([a-z])\1/, '$1');
    if (/[^aeiou]e$/.test(w)) return w.slice(0, -1);
    if (/(ea|ee|ou|ie|ei)/.test(w)) return w.replace(/ea|ee|ou|ie|ei/, m => ({ ea: 'ee', ee: 'ea', ou: 'ow', ie: 'ei', ei: 'ie' })[m]);
    return w.slice(0, -1) + (w.endsWith('s') ? 'z' : 's');
  };
  const hasWeak = w => !!S.weak && /([a-z])\1/.test(w);
  const slip = w => S.weak ? weakPattern(w) : 0.05;
  const mcRight = level => chance(level <= S.ability ? 0.88 : level <= S.ability + 2 ? 0.6 : 0.4);
  let wpm = S.wpm;

  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const btnBy = rx => $$('main button').find(b => rx.test(b.textContent.trim()));
  const text = () => ($('main') || document.body).innerText.replace(/\s+/g, ' ').slice(0, 200);
  const typeInto = (el, v) => { el.value = v; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); };

  /* ---- one screen: look, decide, act. Returns a label for the log ---- */
  const passageByTitle = title => CONTENT.levels.flatMap(L => L.passages).find(p => p.title === title) || CONTENT.daily.find(d => d.title === title);
  const tileErr = {};
  async function act(day, label) {
    const e = RUN && RUN.q[RUN.i];
    const it = e && e.id ? ITEMS[e.id] : null;
    const inp = $('input.answer'), area = $('textarea.answer'), tiles = $$('.tile:not(:disabled)'), choices = $$('.choice');
    /* how fast can you read (12/2): he understands one word at a time up to about 1.8 times his normal pace */
    if (e && e.speed) {
      const S = window.SPEEDCHK, cs = $$('main .choice');
      if (S && S.phase === 'question' && cs.length && !$('main .choice.right, main .choice.wrong')) {
        const lv = SPEED_LADDER.find(w => document.querySelector('main .eyebrow').textContent.includes(String(w))) || 200;
        const ok = chance(lv <= wpm * 1.8 ? 0.9 : 0.3), want = S.it.a[S.it.correct];
        (ok ? cs.find(c => c.textContent === want) : cs.find(c => c.textContent !== want)).click();
        return 'speed answer ' + (ok ? 'ok' : 'miss');
      }
      const b = $('main [data-primary]'); if (b && (!S || S.phase === 'intro' || S.phase === 'end')) { b.click(); return 'speed ' + b.textContent; }
      return null;
    }
    /* the song near the end of the practice (11/30): he has no microphone here, so he sings along with the light */
    if (e && e.sing) { const b = $('main [data-primary]'); if (b) { b.click(); return 'sing ' + b.textContent; } return null; }
    /* the warm-up opens the level practice (11/30): read the common words at his pace, mark the shaky ones */
    if (e && e.warm && WARM && !WARM.over) {
      if (!WARM.reads) { if (!WARM._sim) { WARM._sim = 1; for (const w of WARM.words) expose(w); spend('warmup', WARM.words.length * 1.6); } const b = $('main [data-primary]'); if (b) b.click(); return 'warm listen'; }
      if (!$('.warm')) { const b = $('main [data-primary]'); if (b) b.click(); return 'warm start'; }
      if (!$('.scores')) { const n = WARM.words.length, pace = Math.max(40, Math.min(150, Math.round(wpm * 0.85)));
        PSHIFT += n / pace * 60000; spend('warmup', n / pace * 60 + 8); $('main [data-primary]').click(); return 'warm read'; }
      if (!WARM._marked) { WARM._marked = 1; for (const b of $$('.ww')) { const p = recallP(b._it), ok = chance(Math.min(0.995, p + 0.03)); retrieve(b._it, ok, p, 'warmup'); if (!ok) b.click(); } }
      $('main [data-primary]').click(); return 'warm done';
    }
    /* a card that shows the word or the fact teaches it */
    if (e && e.intro && e.key && ITEMS[e.key]) expose(ITEMS[e.key]);
    if (it && !inp && !area && !tiles.length && !choices.length) expose(it);
    if (inp && it) {
      const target = it.en;
      const p = recallP(it), ok = chance(p * (1 - slip(it.en.toLowerCase()))); retrieve(it, ok, p, e.mode);
      if (hasWeak(it.en.toLowerCase())) weakHits.push([day, ok ? 1 : 0]);
      typeInto(inp, ok ? target : misspell(target.toLowerCase()));
      if (!ok) { await sleep(40); const again = $('input.answer'); if (again) typeInto(again, target); }
      return 'type ' + (ok ? 'ok' : 'miss');
    }
    if (area && it && /^(Use it|Úsala)$/i.test(($('main .eyebrow') || {}).textContent || '')) {
      /* the output step: Mateo writes his own sentence; sometimes too short first */
      const short = chance(0.25);
      area.value = short ? 'I ' + it.en + ' today.' : 'At work I ' + (it.en.includes(' ') ? 'talk about the ' + it.en : 'use the word ' + it.en) + ' with my boss every day.';
      area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      if (short) { await sleep(40); const again = $('textarea.answer'); if (again) { again.value = 'At work I use the word ' + it.en + ' with my boss every day.'; again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); } }
      return 'use ' + (short ? 'short-then-ok' : 'ok');
    }
    if (area && it) {
      const target = it.kind === 'sent' ? it.en : it.sentence;
      const p = recallP(it), ok = chance(0.75 * p + 0.1); retrieve(it, ok, p, e.mode);
      area.value = ok ? target : target.split(' ').filter((w, i) => i !== 3).join(' ');
      area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      return 'sentence ' + (ok ? 'ok' : 'miss');
    }
    if (tiles.length && it) {
      const filled = $$('.slot.filled').length + $$('.slot.gap').filter((g, i) => i < filled).length;
      const need = it.en.toLowerCase().replace(/ /g, '');
      const pos = $$('.slot.filled').length;
      const want = need[pos];
      const right = tiles.find(t => t.textContent === want);
      if (!right) return 'build stuck';
      const p = recallP(it);
      if (chance(0.5 * (1 - p))) { const wrong = tiles.find(t => t.textContent !== want); if (wrong) { wrong.click(); await sleep(10); tileErr[it.id] = 1; } }
      if (pos === need.length - 1) { retrieve(it, !tileErr[it.id], p, e.mode); delete tileErr[it.id]; }
      right.click();
      return 'tile';
    }
    if (choices.length) {
      /* what is the right answer? fact and false friend from the item, a reading question from the passage */
      let correct = null, level = P.grade;
      const h2 = $('main h2') && $('main h2').textContent;
      if (it && it.kind === 'fact') correct = it.a[it.correct];
      else if (it && it.kind === 'trap') correct = it.means;
      else {
        const eb = $('main .eyebrow') && $('main .eyebrow').textContent;
        const title = eb && eb.split(' · ')[0];
        const ps = title && passageByTitle(title);
        const q = ps && ps.questions && ps.questions.find(q => q.q === h2);
        if (q) { correct = q.a[q.correct]; level = CONTENT.levels.find(L => L.passages.includes(ps)).grade; }
      }
      const right = correct && choices.find(c => c.textContent.trim() === correct);
      const p = it ? Math.max(recallP(it), 1 / choices.length) : null;
      const ok = right ? (it ? chance(p) : mcRight(level)) : false;
      (ok ? right : choices.find(c => c !== right) || choices[0]).click();
      if (it) retrieve(it, ok, recallP(it), e.mode);
      return 'choice ' + (ok ? 'ok' : right ? 'miss' : 'unknown');
    }
    /* silent timed reading: Mateo reads at his speed, the clock moves, then Done */
    const done = btnBy(/^(Done|Terminé)$/);
    if (done && $('.passage')) {
      const title = $('main h2') && $('main h2').textContent;
      const ps = passageByTitle(title);
      const words = ps ? ps.words || ps.text.split(/\s+/).length : $$('.passage .w').length;
      PSHIFT += words / wpm * 60000; spend(label === 'daily read' ? 'dailyRead' : 'reading', words / wpm * 60);
      done.click();
      return 'read ' + words + 'w @' + wpm;
    }
    const start = btnBy(/^(Start reading|Start reading out loud|Empezar a leer|Leer en voz alta)$/);
    if (start) { start.click(); return 'start read'; }
    const drDone = btnBy(/^(Done|Listo)$/);
    if (drDone) { drDone.click(); return 'daily read done'; }
    const fix = btnBy(/^(Work on it now|Trabajarlo ahora)$/);
    if (fix && chance(0.7)) { fix.click(); return 'takes the fix'; }
    const skipListen = btnBy(/^(Skip|Saltar)$/);
    if (skipListen && $('.steps')) { skipListen.click(); return 'skip listen'; }
    const primary = $('main [data-primary]:not(:disabled)');
    if (primary) { primary.click(); return 'primary: ' + primary.textContent.trim(); }
    const next = btnBy(/^(Next|Siguiente|Got it|Entendido)$/);
    if (next) { next.click(); return 'next'; }
    return null;
  }

  async function drive(day, label, maxSteps = 900) {   // a full day now holds the warm-up and a song as well
    let last = '', same = 0, steps = 0;
    while (RUN && steps < maxSteps) {
      await sleep(S.fast ? 30 : 400);
      const before = text();
      const what = await act(day, label);
      steps++;
      if (what && !/^read /.test(what)) { const c = COST.find(x => x[0].test(what)); spend(label === 'daily read' ? 'dailyRead' : 'session', c ? c[1] : 3); }
      /* a wrong answer keeps its screen up to 1.8 s on purpose; only 4 s of no change is a stall */
      if (before === last) { same++; if (same >= 130) { issue(day, 'STUCK in ' + label + ' (' + what + ')', before); RUN = null; render(); break; } }
      else same = 0;
      last = before;
    }
    if (steps >= maxSteps) issue(day, 'RUNAWAY ' + label + ' (' + maxSteps + ' steps)', text());
    return steps;
  }

  /* ---- a fresh Mateo: through the real onboarding and the placement, at his reading speed ---- */
  store.wipe(); CARDS = {}; LOG = []; DAYS = {}; SEEN = {}; RUN = null; LVIEW = null; P = null; OB = null;
  render(); await sleep(30);
  const clickText = rx => { const b = btnBy(rx); if (b) b.click(); return !!b; };
  clickText(S.lang === 'es' ? /^Español$/ : /^English/); await sleep(30);
  /* everyone gives a first name now */
  const nameBox = $('main input.answer'); if (nameBox) { nameBox.value = 'Mateo'; $('main [data-primary]').click(); await sleep(30); }
  else issue(0, 'no name step in onboarding', text());
  if (S.reads === false) { clickText(/^(Todavía|Not yet)/); await sleep(30); for (let i = 0; i < 3 && OB; i++) { const b = $('main [data-primary]'); if (b) b.click(); await sleep(40); } }
  else { clickText(/^(Sí|Yes)/); await sleep(30); }
  /* onboarding is language, can you read, placement (10/20); job words are picked in Profile, so they are set after it */
  const placeLog = [];
  for (let i = 0; i < 12 && OB && OB.place && !OB.startGrade; i++) {
    const level = OB.place.pos;
    const sentence = $('.sentence') ? $('.sentence').textContent : '';
    const words = sentence.split(/\s+/).filter(Boolean).length;
    SHIFT += words / wpm * 60000 + 1500;            // he reads the sentence, then picks
    const choices = $$('.choice'); if (!choices.length) break;
    const blank = OB.place.used && [...OB.place.used].pop();
    const right = choices.find(c => blank && new RegExp('(^|\\W)' + c.textContent.trim() + '(\\W|$)').test(blank));
    const ok = right ? mcRight(level) : false;
    (ok ? right : choices.find(c => c !== right) || choices[0]).click();
    placeLog.push('L' + level + (ok ? '+' : '-'));
    await sleep(350);
  }
  R.placement = { items: placeLog.join(' '), placed: OB && OB.startGrade, wpmEst: OB && OB.place && OB.place.wpmEst };
  clickText(/^(Start|Empezar)$/); await sleep(50);
  if (!P) { issue(0, 'onboarding did not finish', text()); P = { lang: S.lang, level: S.reads === false ? 'beginner' : 'reader', inds: S.inds, when: 'when_night', created: Date.now(), grade: S.ability, passed: {} }; save(); }
  /* lesson 1 of the Sounds of English opens by itself after onboarding; he comes back to it on day 1 */
  if (SOUND) leaveSoundLesson();
  P.inds = S.inds.filter(id => CONTENT.industries.some(x => x.id === id)); P.order = null; save();
  SHIFT = 0; TAB = 'today';

  /* ---- the Sounds of English: one lesson a day. Watch (Done watching), then the five practice challenges ---- */
  let earN = 0;
  async function drivePractice(day) {
    let steps = 0, stuck = 0;
    while (PRAC && !PRAC.over && steps < 80) {
      const A = PRAC, i = A.i, it = A.words[i];
      await sleep(30);
      if (PRAC !== A || A.over || A.i !== i) continue;
      /* a practice challenge tests the ear for a sound, not memory of the word: a reader hears it right about
         nine times in ten, someone new to English sounds starts near three in four and improves with practice */
      const pk = recallP(it); earN++;
      const ear = S.reads === false ? Math.min(0.92, 0.76 + earN * 0.0006) : 0.9;
      const ok = chance(ear * (A.kind === 'type' ? 1 - slip(it.en) * 0.5 : 1)); if (mem(it)) retrieve(it, ok, pk, 'practice');
      const choices = $$('.stage.practice .choice'), inp = $('.stage.practice input.answer');
      if (choices.length && !choices.some(c => /right|wrong/.test(c.className))) {
        const c = A.kind === 'find' ? chunkOf(A.L, it.en) : it.en;
        const right = choices.find(b => b.textContent.trim() === c);
        if (!right) { issue(day, 'practice: right answer not among the choices', A.kind + ' ' + it.en + ' | ' + choices.map(b => b.textContent).join(',')); leavePractice(); return steps; }
        (ok ? right : choices.find(b => b !== right)).click(); steps++;
      } else if (inp && !$('.stage.practice .diff')) { typeInto(inp, ok ? it.en : misspell(it.en)); steps++; }
      else if (!choices.length && !inp) { issue(day, 'practice: nothing to answer', A.kind + ' ' + text()); leavePractice(); return steps; }
      /* wait for the next word or the end screen */
      let w = 0; while (PRAC === A && !A.over && A.i === i && w++ < 60) await sleep(30);
      if (w >= 60) { if (++stuck > 2) { issue(day, 'STUCK in practice ' + A.kind, text()); leavePractice(); return steps; } }
    }
    return steps;
  }
  async function soundsDay(day) {
    if (soundsDone()) return { steps: 0, fails: 0 };
    const doneBefore = soundsState().done.length; let steps = 0, fails = 0;
    for (let guard = 0; guard < 14 && soundsState().done.length === doneBefore && !overBudget(); guard++) {
      PRAC = null; RUN = null; TAB = 'today'; render(); await sleep(30);
      const b = $('.card.main [data-primary]');
      if (!b) { issue(day, 'no button on the Sounds card', text()); break; }
      b.click(); await sleep(40);
      if (SOUND) {
        const fin = $('main .actions [data-primary]') || $('main .actions button');   /* 12/2: Done watching is a small plain button now */
        if (!fin) { issue(day, 'no Done watching button', text()); leaveSoundLesson(); break; }
        spend('video', SOUND.L.duration / (P.soundsRate || 1.25) + 15);
        fin.click(); await sleep(40);
        if (SOUND) { issue(day, 'Done watching did not close the lesson', text()); leaveSoundLesson(); break; }
      } else if (PRAC) {
        const ps = await drivePractice(day); steps += ps; spend('practice', ps * 5 + 4);
        const last = LOG.filter(x => x.kind === 'soundpractice').pop(); if (last && !last.pass) fails++;
        if (!$('.stage.practice .pdots.big')) issue(day, 'no practice result screen', text());
      } else { issue(day, 'Sounds card button opened nothing', text()); break; }
    }
    PRAC = null; document.body.classList.remove('running');
    return { steps, fails };
  }

  const errsAt = () => (window.__errs || []).length;
  for (let day = 1; day <= S.days; day++) {
    SHIFT = (day - 1) * 864e5; PSHIFT = 0;
    const e0 = errsAt();
    render(); await sleep(50);
    /* a new week: the report card comes first; he reads it and taps Got it */
    const ok = btnBy(/^(Got it|Entendido)$/); if (ok) { ok.click(); await sleep(30); }
    const gradeBefore = P.grade, ownedBefore = ownedIds().length;
    DAYT = {};
    const dueNow = Object.keys(CARDS).filter(id => ITEMS[id] && CARDS[id].due <= Date.now() && (P.level === 'reader' || ['word', 'fact'].includes(ITEMS[id].kind)));
    const backlog = dueNow.filter(id => !CARDS[id].seeded).length, backlogSeed = dueNow.length - backlog;
    const snd = await soundsDay(day);
    TAB = 'today'; render(); await sleep(30);
    /* the level card's one action: today's practice (or one more round) */
    const go = $('.levelcard .actions button');
    /* what the card promised, to check against the time the practice really took */
    const promised = (() => { try { return estimateMinutes(buildSession()); } catch (e) { return null; } })(), before = { ...DAYT };
    let steps = 0, sessions = 0;
    if (go && !overBudget()) { go.click(); sessions++; steps += await drive(day, 'daily'); }
    else if (!go) issue(day, 'no session button on home', text());
    const tookSec = Object.entries(DAYT).filter(([k]) => k !== 'video' && k !== 'practice' && k !== 'dailyRead').reduce((a, [k, v]) => a + v - (before[k] || 0), 0);
    /* the end screen may offer the fix; drive() handled it if he took it. Then the daily read, once. */
    render(); await sleep(30);
    const dr = $('.levelcard .dr-row button');
    if (dr && !overBudget()) { dr.click(); await sleep(30); steps += await drive(day, 'daily read', 60); }
    else if (!dr && canRead()) issue(day, 'no daily read button', text());
    render(); await sleep(30);
    const d = DAYS[today()] || {};
    const sk = skills().s;
    R.days.push({ day, level: P.grade, opened: P.grade > gradeBefore ? P.grade : '', owned: ownedIds().length, gained: ownedIds().length - ownedBefore,
      items: d.graded || 0, firstTry: d.graded ? Math.round(100 * (d.first || 0) / d.graded) : null,
      speed: sk.speed.v != null ? Math.round(100 * sk.speed.v) : null, spelling: sk.spelling.v != null ? Math.round(100 * sk.spelling.v) : null,
      focus: weakest(2).join('+') || '', pattern: topPattern() || '', practice: P.practice ? 'yes' : '',
      sounds: soundsState().done.length, pracSteps: snd.steps, pracFails: snd.fails,
      mins: Math.round(daySecs() / 6) / 10, split: Object.fromEntries(Object.entries(DAYT).map(([k, v]) => [k, Math.round(v / 6) / 10])),
      backlog, backlogSeed, pace: P.pace || 1, promised, took: Math.round(tookSec / 6) / 10,
      taught: Object.values(MEM).filter(m => m && m.taught).length, warm: (LOG.filter(x => x.kind === 'warmup' && x.speed).pop() || {}).speed || null,
      steps, minutes: Math.round(PSHIFT / 60000 * 10) / 10, errors: errsAt() - e0 });
    wpm = Math.round(wpm + 2 + rnd() * 2);   // he gets a little faster every day he reads
  }
  R.final = { level: P.grade, owned: ownedIds().length, coverage: Math.round(coverage() * 1000) / 10, log: LOG.length,
    opens: LOG.filter(x => x.kind === 'open').length, reads: LOG.filter(x => x.kind === 'read').length, passes: LOG.filter(x => x.kind === 'read' && x.pass).length,
    weekly: (() => { try { return weeklyReport().innerText.replace(/\s+/g, ' ').slice(0, 300); } catch (e) { return 'THROW ' + e.message; } })() };
  /* ---- what was really learned: ask the hidden memory ---- */
  const now = Date.now(), Rn = m => Math.pow(0.9, Math.max(0, now - m.last) / DAYMS / m.s);
  const taught = Object.entries(MEM).filter(([, m]) => m && m.taught);
  const kept = taught.filter(([, m]) => Rn(m) >= 0.7).length;
  const older = taught.filter(([, m]) => now - m.taught >= 7 * DAYMS), olderKept = older.filter(([, m]) => Rn(m) >= 0.7).length;
  const appCards = Object.keys(CARDS).filter(id => ITEMS[id] && !CARDS[id].seeded && ITEMS[id].kind !== 'sent' && MEM[id]);
  const appOwned = appCards.filter(id => CARDS[id].s >= 7), trulyOwned = id => MEM[id].s >= 7 && Rn(MEM[id]) >= 0.8;
  const seeded = Object.keys(CARDS).filter(id => CARDS[id].seeded && ITEMS[id]);
  const mins = R.days.map(d => d.mins), avg = a => a.length ? Math.round(10 * a.reduce((p, q) => p + q, 0) / a.length) / 10 : null;
  const split = {}; for (const d of R.days) for (const [k, v] of Object.entries(d.split)) split[k] = (split[k] || 0) + v;
  const wk = (a, b) => { const x = weakHits.filter(h => h[0] >= a && h[0] <= b); return x.length ? Math.round(100 * x.reduce((p, h) => p + h[1], 0) / x.length) + '% of ' + x.length : null; };
  const allType = LOG.filter(x => x.w && ITEMS[x.id]), dbl = x => /([a-z])\1/.test(ITEMS[x.id].en);
  const libDouble = CONTENT.items.filter(i => i.kind === 'word' && /([a-z])\1/.test(i.en)).length / CONTENT.items.filter(i => i.kind === 'word').length;
  const totalMin = mins.reduce((p, q) => p + q, 0);
  R.study = {
    who: { reads: S.reads !== false, ability: S.ability, wpm: S.wpm, rate: RATE, weak: !!S.weak, budget: S.budget || 'none', days: S.days },
    minutesPerDay: avg(mins), minutesMax: Math.max(...mins), minutesSplit: Object.fromEntries(Object.entries(split).map(([k, v]) => [k, Math.round(v)])),
    taught: taught.length, keptNow: kept, keptPct: taught.length ? Math.round(100 * kept / taught.length) : null,
    taughtOverAWeekAgo: older.length, ofThoseKept: older.length ? Math.round(100 * olderKept / older.length) + '%' : null,
    keptPerHour: totalMin ? Math.round(10 * kept / (totalMin / 60)) / 10 : null,
    reviews: REVIEWS.n, reviewsRight: REVIEWS.n ? Math.round(100 * REVIEWS.right / REVIEWS.n) + '%' : null,
    reviewTiming: (() => { const t = TIMING.early + TIMING.good + TIMING.late || 1; return { n: t, tooEarly: Math.round(100 * TIMING.early / t) + '%', wellTimed: Math.round(100 * TIMING.good / t) + '%', tooLate: Math.round(100 * TIMING.late / t) + '%' }; })(),
    reviewsOfWordsAlreadyKnown: TIMING_KNOWN.early + TIMING_KNOWN.good + TIMING_KNOWN.late,
    lost: taught.filter(([, m]) => Rn(m) < 0.5).length,
    backlogAvg: avg(R.days.map(d => d.backlog)), backlogMax: Math.max(...R.days.map(d => d.backlog)), backlogEnd: R.days[R.days.length - 1].backlog,
    pace: P.pace || 1, paceLog: LOG.filter(x => x.kind === 'pace').map(x => x.from + '>' + x.to + ' at ' + x.recalled + '%'),
    newPerDay: avg(R.days.map((d, i) => d.taught - (i ? R.days[i - 1].taught : 0))),
    appSaysOwned: appOwned.length, ofThoseTrulyOwned: appOwned.length ? Math.round(100 * appOwned.filter(trulyOwned).length / appOwned.length) + '%' : null,
    trulyOwnedButAppSaysNo: appCards.filter(id => CARDS[id].s < 7 && trulyOwned(id)).length,
    seededByPlacement: seeded.length, seededTrulyKnown: seeded.length ? Math.round(100 * seeded.filter(id => { const m = mem(ITEMS[id]); return m && Rn(m) >= 0.8; }).length / seeded.length) + '%' : null,
    weakPattern: S.weak ? { firstThird: wk(1, Math.floor(S.days / 3)), lastThird: wk(S.days - Math.floor(S.days / 3) + 1, S.days),
      shareOfTypedPractice: allType.length ? Math.round(100 * allType.filter(dbl).length / allType.length) + '%' : null, shareOfLibrary: Math.round(100 * libDouble) + '%', coachSawIt: topPattern() } : null,
    level: [R.placement && R.placement.placed || P.placed || 1, P.grade], soundsDoneOnDay: (R.days.find(d => d.sounds >= 12) || {}).day || null, soundsDone: soundsState().done.length,
    warmup: { first: (R.days.find(d => d.warm) || {}).warm || null, last: (R.days.slice().reverse().find(d => d.warm) || {}).warm || null, step: P.warm ? P.warm.step : null },
    needs: (() => { try { return needs().weak.map(x => x.kind + ' ' + Math.round(x.v * 100) + '%'); } catch (e) { return 'THROW ' + e.message; } })(),
    issues: R.issues.length, errors: (window.__errs || []).length,
  };
  R.errs = (window.__errs || []).slice();
  window.Date = RealDate; performance.now = realPerf; window.setTimeout = realST; window.clearTimeout = realCT;
  window.__simReport = R; window.__simDone = true;
})();
