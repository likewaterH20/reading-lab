/* SCREEN SWEEP. Run tools/mock-sr.js first. Opens every screen type for four
   learner profiles and reports throws, blank screens and page errors.
   It runs in the background (the pane's JS tool times out at 45 s):
   start it, then poll `({done: __done, log: __log})` every ~20 s. */
window.__log = []; window.__done = false;
/* LAYOUT CHECK on every screen the sweep opens: the page wider than the window, something past
   the right edge, or text squeezed into a thin column (one word per line). Run the sweep once at
   phone size too (resize_window mobile, then load this file). */
window.__layout = label => { const W = innerWidth, bad = [];
  if (document.documentElement.scrollWidth > W + 1) bad.push('page wider than the screen (' + document.documentElement.scrollWidth + ')');
  const phone = W <= 520;
  for (const el of document.querySelectorAll('main *, header *')) { const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if (getComputedStyle(el).visibility === 'hidden') continue;
    /* on a phone: a thumb needs 44px, and an input under 16px makes an iPhone zoom the page */
    if (phone && (el.tagName === 'BUTTON' || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type !== 'range')) && !el.disabled && el.className !== 'kbhold') {
      if (r.height < 43.5) bad.push('tap target under 44px: .' + el.className + ' ' + Math.round(r.height) + 'px "' + (el.textContent || '').slice(0, 14) + '"');
      if (el.tagName !== 'BUTTON' && parseFloat(getComputedStyle(el).fontSize) < 16) bad.push('input under 16px (iPhone zooms): .' + el.className); }
    const own = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ');
    if (r.right > W + 1 && r.left < W) bad.push('past the right edge: ' + el.tagName + '.' + el.className);
    if (own.length > 18 && r.width < 80 && r.height > 90) bad.push('squeezed text: ' + el.tagName + '.' + el.className + ' "' + own.slice(0, 24) + '"'); }
  if (bad.length) window.__log.push('LAYOUT ' + label + ': ' + [...new Set(bad)].slice(0, 4).join(' | ')); };
(async () => {
  const sleep = ms => new Promise(r => setTimeout(r, ms)), log = window.__log;
  const profiles = [{lang:'es', level:'reader', inds:['music','banking']}, {lang:'en', level:'reader', inds:['health']},
                    {lang:'es', level:'beginner', inds:['construction']}, {lang:'en', level:'beginner', inds:[]}];
  for (const pf of profiles) {
    store.wipe(); CARDS = {}; LOG = []; DAYS = {}; SEEN = {}; MIC.denied = false; MIC.srOff = false;
    P = { ...pf, when: 'when_night', created: Date.now() - 20 * 864e5, grade: 1, passed: {} };
    for (let d = 10; d >= 1; d--) { const t0 = Date.now() - d * 864e5;
      LOG.push({ t: t0, id: 'w:balance', g: 1, w: 1, pat: ['double'] }, { t: t0, kind: 'read', pid: 'g1-0', grade: 1, mode: 'oral', speed: 50, target: 60, c: 2, acc: 85, missed: ['morning'] });
      DAYS[today(new Date(t0))] = { n: 3, first: 1, graded: 3, mel: [], cov: 0.1, owned: 5 + d }; }
    P.practice = { pid: 'g1-0', grade: 1, target: 60, best: 50, missed: [] };
    const tag = pf.lang + '/' + pf.level; let n = 0;
    const tryE = async (label, q) => { try { RUN = null; startRun(q); n++; await sleep(120); stopVoice(); __layout(tag + ' ' + label);
      if (!document.querySelector('.stage')) log.push('NO STAGE ' + tag + ' ' + label); } catch (e) { log.push('THROW ' + tag + ' ' + label + ': ' + e.message); } };
    try { buildSession(); n++; } catch (e) { log.push('THROW ' + tag + ' build: ' + e.message); }
    for (let g = 1; g <= 13; g++) { try { RUN = null; P.grade = 13; startLevel(g); n++; await sleep(30); stopVoice(); } catch (e) { log.push('THROW ' + tag + ' level ' + g + ': ' + e.message); } }
    P.grade = 1;
    for (const k of ['word','cog','trap','fact','sent']) for (const it of CONTENT.items.filter(i => i.kind === k).slice(0, 2)) {
      delete CARDS[it.id]; await tryE(k + ' new', [{ id: it.id, mode: 'new' }]);
      for (const reps of [1, 2, 3]) { CARDS[it.id] = { s: 3, d: 5, reps, lapses: reps === 3 ? 1 : 0, last: Date.now() - 864e5, due: Date.now() - 1 };
        await tryE(k + ' r' + reps, [{ id: it.id, mode: 'review' }]); } }
    for (const intro of [{intro:'rule', key:'cion'}, {intro:'trap', key:CONTENT.traps[0]}, {intro:'melody'}, {intro:'sound', key:'th'}, {intro:'fact', key:CONTENT.facts[5]}])
      await tryE('intro ' + intro.intro, [intro]);
    for (let g = 1; g <= 13; g += 3) await tryE('read ' + g, [{ read: g }]);
    await tryE('practice', [{ practice: true }]); await tryE('dailyread', [{ dread: true }]);
    RUN = null;
    /* the coach's fix card and run, as offered after a session with two misses on one pattern */
    try { const ids = CONTENT.items.filter(i => i.kind === 'word' && /([a-z])\1/.test(i.en)).slice(0, 3).map(i => i.id);
      RUN = null; startFix({ pat: 'double', n: 2, ids }); n++; await sleep(120); stopVoice();
      if (!document.querySelector('.stage')) log.push('NO STAGE ' + tag + ' fix'); } catch (e) { log.push('THROW ' + tag + ' fix: ' + e.message); }
    RUN = null; P.weekSeen = null;
    /* the Sounds of English lesson screen (DOM only, the video is never played here) and its after-video words */
    /* every lesson: each card renders, example words light up, the coach pause finds words to say */
    for (const L of CONTENT.sounds) { try { startSoundLesson(L.n); n++; await sleep(40); const seen = new Set();
      let coached = false;
      for (let s = 0; s < L.duration && SOUND; s += 0.25) { SOUND.onTime(s);   /* the player ticks every 0.25 s */ if (!SOUND) break; if (SOUND.coachFor) coached = true; if (SOUND.cur && !seen.has(SOUND.cur)) { seen.add(SOUND.cur); __layout(tag + ' lesson ' + L.n + ' card ' + SOUND.cur.t); } }
      /* the sign-off card is never shown: reaching it finishes the lesson */
      const expect = L.blocks.length - (lessonEnd(L) < L.duration ? 1 : 0);
      if (seen.size !== expect) log.push('LESSON ' + L.n + ' showed ' + seen.size + ' of ' + expect + ' cards');
      if (lessonEnd(L) < L.duration && SOUND) log.push('LESSON ' + L.n + ' did not finish at the sign-off');
      if (lessonStart(L) <= 0 || lessonStart(L) >= lessonEnd(L)) log.push('LESSON ' + L.n + ' has a bad teaching window');
      for (const b of L.blocks) if (b.coach && coachWords(b.coach, L).length < 3) log.push('LESSON ' + L.n + ' coach pause has too few words');
      if (L.blocks.some(b => b.coach) && !coached) log.push('LESSON ' + L.n + ' coach pause never showed');
      if (SOUND) leaveSoundLesson(); } catch (e) { log.push('THROW ' + tag + ' lesson ' + L.n + ': ' + e.message); SOUND = null; } }
    try { startSoundLesson(1); n++; await sleep(150); if (!document.querySelector('.vbox')) log.push('NO VIDEO BOX ' + tag + ' sounds');
      leaveSoundLesson(); RUN = null; startRun([{ intro: 'soundwords', key: 1 }, { id: soundLessonWords(CONTENT.sounds[0])[0], mode: 'new' }]); n++; await sleep(120); stopVoice();
      if (!document.querySelector('.stage')) log.push('NO STAGE ' + tag + ' soundwords'); } catch (e) { log.push('THROW ' + tag + ' sounds: ' + e.message); }
    SOUND = null; RUN = null;
    /* the five practice challenges of every sound lesson open with five words; the wordmark leaves one for good */
    for (const L of CONTENT.sounds) for (let k = 0; k < 5; k++) { try { startPractice(L.n, k); n++; await sleep(40); stopVoice(); __layout(tag + ' practice ' + L.n + '/' + k);
      if (!document.querySelector('.stage.practice') || PRAC.words.length < 5) log.push('BAD PRACTICE ' + tag + ' lesson ' + L.n + ' #' + (k + 1));
      leavePractice(); } catch (e) { log.push('THROW ' + tag + ' practice ' + L.n + '/' + k + ': ' + e.message); PRAC = null; } }
    try { startPractice(1, 4); await sleep(60); goHome(); await sleep(5600);
      if (PRAC || document.querySelector('.stage.practice')) log.push('PRACTICE CAME BACK after home ' + tag); } catch (e) { log.push('THROW ' + tag + ' practice home: ' + e.message); }
    /* video buttons tapped before the player is ready must not throw */
    try { startSoundLesson(1); await sleep(60); SOUND.onTime(30); const row = document.querySelector('.blocklist .wrow'); if (row) row.click(); for (let s = 0; s < 400 && SOUND; s += 2) SOUND.onTime(s); if (SOUND) leaveSoundLesson(); n++; }   /* reaching the sign-off closes the lesson by itself */ catch (e) { log.push('THROW ' + tag + ' video buttons: ' + e.message); SOUND = null; }
    /* How fast can you read (12/2): weekly, right after the warm-up, readers only; climbs on right answers, stops after two misses */
    try { RUN = null; LOG = LOG.filter(x => x.kind !== 'speedcheck'); P.speedSkip = null; P.speedBest = 0;
      const q0 = buildSession(), at = q0.findIndex(e => e.speed);
      if (canRead() && at < 0) log.push('SPEED CHECK missing from the session ' + tag);
      if (!canRead() && at >= 0) log.push('SPEED CHECK offered to someone not reading yet ' + tag);
      if (at > 1) log.push('SPEED CHECK is not right after the warm-up ' + tag);
      if (canRead()) {
        RSVP_SCALE = 0.01;
        const after = { id: CONTENT.core[7], mode: 'review' };
        const until = async (fn, ms = 6000) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (fn()) return true; await sleep(20); } return false; };
        startRun([{ speed: true }, after]); n++; await sleep(60); __layout(tag + ' speed intro');
        document.querySelector('main [data-primary]').click();
        /* right, right, then wrong twice: speed = level 2 */
        for (const right of [true, true, false, false]) {
          if (!await until(() => SPEEDCHK.phase === 'question' && document.querySelectorAll('main .choice').length && !document.querySelector('main .choice.right, main .choice.wrong'))) { log.push('SPEED CHECK no question ' + tag); break; }
          __layout(tag + ' speed question');
          const it = SPEEDCHK.it, want = it.a[it.correct], cs = [...document.querySelectorAll('main .choice')];
          (right ? cs.find(c => c.textContent === want) : cs.find(c => c.textContent !== want)).click();
          await sleep(60);
        }
        if (!await until(() => SPEEDCHK.phase === 'end')) log.push('SPEED CHECK did not finish ' + tag);
        __layout(tag + ' speed result');
        const e = LOG.filter(x => x.kind === 'speedcheck').pop();
        if (!e || e.wpm !== 250 || e.level !== 2 || e.ids.length !== 4) log.push('SPEED CHECK log wrong ' + tag + ' ' + JSON.stringify(e));
        if (P.speedBest !== 250) log.push('SPEED CHECK best not kept ' + tag);
        if (speedDue()) log.push('SPEED CHECK still due after it was done ' + tag);
        document.querySelector('main [data-primary]').click(); await sleep(60);
        if (!RUN || RUN.q[RUN.i] !== after) log.push('SPEED CHECK did not move on ' + tag);
        TAB = 'progress'; RUN = null; render(); if (!/250/.test(document.querySelector('main').innerText)) log.push('SPEED CHECK not on Progress ' + tag);
        TAB = 'today'; RSVP_SCALE = 1; }
      stopVoice(); RUN = null;
    } catch (e) { log.push('THROW ' + tag + ' speed: ' + e.message); RUN = null; RSVP_SCALE = 1; }
    /* Sing it (11/30): in the session once a day near the end; one line with and without a microphone; the song moves on */
    try { RUN = null; LOG = LOG.filter(x => x.kind !== 'sing'); P.singSkip = null;
      const q0 = buildSession(), si = q0.findIndex(e => e.sing);
      if (si < 0) log.push('SING missing from the session ' + tag); else if (si < q0.length - 2) log.push('SING is not near the end ' + tag);
      const realPS = window.playSpan; window.playSpan = async (x, t0, t1, on) => { if (on) on(t0); await sleep(10); if (on) on(-1); };
      const ended = () => LOG.some(x => x.kind === 'sing');   // the summary is in the learner's language; the log is not
      const until = async (fn, ms = 9000) => { const t0 = performance.now(); while (performance.now() - t0 < ms) { if (fn()) return true; await sleep(40); } return false; };
      for (const mic of [false, true]) {
        LOG = LOG.filter(x => x.kind !== 'sing'); P.sing = { si: 0, line: 11 }; MIC.srOff = !mic; MIC.denied = false;
        const after = { id: CONTENT.core[6], mode: 'review' };
        startRun([{ sing: true }, after]); n++; await sleep(60); __layout(tag + ' sing intro');
        window.__srText = SING.lines[0].words.join(' ');
        document.querySelector('main [data-primary]').click(); await sleep(150); __layout(tag + ' sing line');
        if (mic && MOBILE) { const tb = () => [...document.querySelectorAll('main .actions button')].find(b => b.textContent === t('sg_tap_btn')); await until(tb); tb().click(); }
        if (!await until(ended)) log.push('SING did not finish (' + (mic ? 'mic' : 'no mic') + ') ' + tag);
        const e = LOG.filter(x => x.kind === 'sing').pop();
        if (!e || (mic && e.right !== 1)) log.push('SING log wrong ' + tag + ' ' + JSON.stringify(e));
        if (!(P.sing.si === 1 && P.sing.line === 0)) log.push('SING song did not move on ' + tag);
        document.querySelector('main [data-primary]').click(); await sleep(60);
        if (!RUN || RUN.q[RUN.i] !== after) log.push('SING did not move on to the next step ' + tag);
        stopVoice(); RUN = null; }
      if (singDue()) log.push('SING still due after it was sung ' + tag);
      window.playSpan = realPS; window.__srText = ''; MIC.srOff = false;
    } catch (e) { log.push('THROW ' + tag + ' sing: ' + e.message); RUN = null; }
    /* the warm-up is the first step of the day's level practice (11/30), once a day, never a card of its own */
    try { RUN = null; LOG = LOG.filter(x => x.kind !== 'warmup'); P.warm = null;
      if (!buildSession().some(e => e.warm)) log.push('WARM-UP missing from the level session ' + tag);
      if (buildSession()[0].warm !== true) log.push('WARM-UP is not the first step ' + tag);
      TAB = 'today'; render(); if (document.querySelector('.warmcard')) log.push('WARM-UP still a separate card ' + tag);
      const after = { id: CONTENT.core[5], mode: 'review' };
      startRun([{ warm: true }, after]); n++; await sleep(60); stopVoice(); __layout(tag + ' warm-up intro');
      const want = canRead() ? 60 : 30; if (!WARM || WARM.words.length !== want) log.push('WARM-UP has ' + (WARM && WARM.words.length) + ' words, wanted ' + want + ' ' + tag);
      if (canRead()) { document.querySelector('main [data-primary]').click(); await sleep(80); stopVoice(); __layout(tag + ' warm-up words');
        const real = performance.now.bind(performance); document.querySelector('main [data-primary]').click(); await sleep(30);
        if (!/./.test(document.querySelector('.note.warn').textContent)) log.push('WARM-UP accepted an instant Done ' + tag);
        performance.now = () => real() + 45000; document.querySelector('main [data-primary]').click(); performance.now = real; await sleep(60);
        if (!document.querySelector('.scores')) log.push('WARM-UP no result screen ' + tag);
        document.querySelector('.ww').click(); await sleep(30); stopVoice(); __layout(tag + ' warm-up result');
        const e = LOG.filter(x => x.kind === 'warmup').pop(); if (!e || e.missed.length !== 1 || !(e.speed > 0)) log.push('WARM-UP log is wrong ' + tag + ' ' + JSON.stringify(e));
        document.querySelector('main [data-primary]').click(); await sleep(60);
        if (!RUN || RUN.q[RUN.i] !== after) log.push('WARM-UP did not move on to the next step ' + tag);
        if (WARM || warmDue()) log.push('WARM-UP still due after it was done ' + tag);
        if (buildSession().some(e => e.warm)) log.push('WARM-UP offered twice in a day ' + tag); }
      else { const sk = [...document.querySelectorAll('main button')].find(b => b.textContent === t('wu_skip')); sk.click(); await sleep(40);
        if (!RUN || RUN.q[RUN.i] !== after) log.push('WARM-UP skip did not move on ' + tag);
        if (warmDue()) log.push('WARM-UP skip did not stick ' + tag); }
      stopVoice(); RUN = null;
    } catch (e) { log.push('THROW ' + tag + ' warm-up: ' + e.message); WARM = null; RUN = null; document.body.classList.remove('running'); }
    for (const tab of ['today','words','progress']) { try { TAB = tab; RUN = null; render(); n++; __layout(tag + ' tab ' + tab); } catch (e) { log.push('THROW ' + tag + ' tab ' + tab + ': ' + e.message); } }
    const bad = document.body.textContent.includes('[object') || document.body.textContent.includes('undefined');
    log.push(tag + ' screens ' + n + (bad ? ' | STRAY TEXT ([object / undefined) on page' : ''));
  }
  log.push('errors ' + __errs.length + (__errs.length ? ': ' + __errs.slice(0, 6).join(' | ') : ''));
  window.__done = true;
})();
'sweep started';
