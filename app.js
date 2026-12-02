/* READING LAB v5 — the app: onboarding, one daily session, words, progress.
   Loaded after content.js, srs.js, core.js. */

/* ============================ STATE ============================ */
let P = store.get('profile', null);          // {lang, level, inds, when}
let CARDS = store.get('cards', {});          // id -> FSRS card
let LOG = store.get('log', []);              // graded events
let DAYS = store.get('days', {});            // yyyy-mm-dd -> snapshot
let SEEN = store.get('seen', {});            // intro cards already shown
let TAB = 'today';
let RUN = null;
let OB = null;
const APP = () => $('#app');
function save() {
  store.set('profile', P); store.set('cards', CARDS); store.set('log', LOG.slice(-6000));
  store.set('days', DAYS); store.set('seen', SEEN);
}

/* ============================ MEASURES ============================ */
const OWNED_S = 7; // a word is owned when you would still recall it after a week
/* owned for THIS learner: the scheduler's estimate, scaled by how this person's memory really behaves
   (the simulation showed a slower learner credited with 144 owned words when 42% were) */
const owns = id => !!CARDS[id] && CARDS[id].s * (CARDS[id].seeded ? 1 : learnerPace()) >= OWNED_S;
function ownedIds() {
  return Object.keys(CARDS).filter(id => ITEMS[id] && ITEMS[id].kind !== 'sent' && owns(id));
}
function coverage(ids = ownedIds()) {
  const seen = new Set(); let sum = 0;
  for (const id of ids) {
    const it = ITEMS[id]; const k = it.en.toLowerCase();
    if (seen.has(k)) continue; seen.add(k); sum += it.freq || 0;
  }
  return sum;
}
const pct = (x, d = 1) => (x * 100).toFixed(d).replace(/\.0$/, '');
function snapshot(extra) {
  const d = today(), cur = DAYS[d] || { n: 0, first: 0, graded: 0, mel: [] };
  if (extra) {
    cur.n += extra.n || 0; cur.first += extra.first || 0; cur.graded += extra.graded || 0;
    if (extra.mel != null) cur.mel.push(extra.mel);
  }
  cur.cov = coverage(); cur.owned = ownedIds().length;
  if (P) cur.grade = P.grade;
  DAYS[d] = cur;
}
/* when the next review is due, in words: later today, tomorrow, in N days */
function whenNext() {
  const nextDue = Object.values(CARDS).reduce((m, c) => Math.min(m, c.due), Infinity);
  if (!isFinite(nextDue)) return t('tomorrow');
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const days = Math.floor((nextDue - d0.getTime()) / FSRS.DAY);
  return days <= 0 ? t('later') : days === 1 ? t('tomorrow') : t('in_days', { n: days });
}
const dayNumber = () => Math.max(1, Object.keys(DAYS).filter(k => DAYS[k].n > 0).length);

/* ============================ SHELL ============================ */
function render() {
  stopVoice();
  if (micTest.stop) { const st = micTest.stop; micTest.stop = null; st(); }   // leaving the mic test always switches the mic off
  const nav = $('#nav');
  const inRun = !!RUN;
  document.body.classList.toggle('running', inRun || !P);
  mount(nav, P && !inRun ? [
    ['today', 'tab_today'], ['words', 'tab_words'], ['progress', 'tab_progress']
  ].map(([id, key]) => h('button', { class: 'tab' + (TAB === id ? ' on' : ''), onclick: () => { TAB = id; render(); } }, t(key))) : null);
  /* no app-wide sound on/off (his 10/31 word): volume lives on the video */
  mount($('#meta'), P && !inRun ? [
    h('span', { class: 'day' }, t('day') + ' ' + dayNumber() + ' · ' + gradeName(P.grade)),
    h('button', { class: 'ghost small pf', onclick: openProfile, 'aria-label': t('profile') },
      s('svg', { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': 'true' },
        s('circle', { cx: 12, cy: 8, r: 4, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }),
        s('path', { d: 'M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' })),
      h('span', { class: 'pf-label' }, t('profile')))
  ] : null);
  document.documentElement.lang = (P && P.lang) || (OB && OB.lang) || 'en';
  if (!P) return onboarding();
  if (RUN) return runScreen();
  if (COACH() && !P.coach && P.coachAsked !== COACH()) return joinCoach();
  if (TAB === 'words') return wordsScreen();
  if (TAB === 'progress') return progressScreen();
  return todayScreen();
}
function screen(...kids) { return mount(APP(), h('section', { class: 'screen' }, kids)); }
function btn(label, onclick, cls = '') { return h('button', { class: 'btn ' + cls, onclick }, label); }
function primary(label, onclick) { return h('button', { class: 'btn primary', 'data-primary': '1', onclick }, label); }
function chip(label) { return h('span', { class: 'chip' }, label); }
function autoNext(host, fn, ms = 1300) {
  const bar = h('div', { class: 'autobar' }, h('i'));
  host.appendChild(bar);
  const my = RUN && RUN.screen;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    bar.firstChild.style.transition = `width ${ms}ms linear`; bar.firstChild.style.width = '100%';
  }));
  setTimeout(() => { if (!RUN || RUN.screen === my) fn(); }, ms);
}
/* the wordmark is the way home from anywhere, including mid-lesson (his 10/30 word) */
function goHome() {
  stopVoice();
  if (typeof SOUND !== 'undefined' && SOUND) leaveSoundLesson();
  /* a practice challenge left running came back over the home screen a few seconds later and logged a miss */
  if (typeof PRAC !== 'undefined' && PRAC) { PRAC.over = true; PRAC = null; }
  if (typeof WARM !== 'undefined' && WARM) { WARM.over = true; WARM = null; }
  if (RUN) { if (RUN.reader) try { RUN.reader.stop(); } catch {} RUN = null; releaseMic(); }
  if (typeof EAR !== 'undefined') EAR.stop();
  stopListening();
  document.body.classList.remove('running');
  if (P) TAB = 'today';
  window.scrollTo(0, 0); render();
}
document.getElementById('home').addEventListener('click', goHome);
/* Enter presses the screen's main button */
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.shiftKey) return;
  if (e.target && e.target.tagName === 'INPUT' && e.target.dataset.enter) return; // input handles itself
  if (e.target && e.target.tagName === 'TEXTAREA') return; // text areas handle Enter themselves (a double check graded twice)
  const b = document.querySelector('[data-primary]:not([disabled])');
  if (b) { e.preventDefault(); b.click(); }
});
/* iPhone keyboard (his 10/31 word: "when you type your iphone keyboard should be available"):
   iOS only opens the keyboard when focus happens inside a tap. The next question's box is
   built a moment later, outside the tap, so the keyboard used to close between questions.
   Fix: on Return / Check, hand focus to a hidden holder input inside the same tap, which keeps
   the keyboard up; the next box takes focus from it. If a screen has no box, let go. */
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const KB = (() => { const k = document.createElement('input'); k.type = 'text'; k.setAttribute('aria-hidden', 'true'); k.tabIndex = -1; k.className = 'kbhold'; k.autocomplete = 'off'; document.body.appendChild(k); return k; })();
function holdKeyboard() { const a = document.activeElement; if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && a !== KB) { try { KB.focus({ preventScroll: true }); } catch { KB.focus(); } } }
function focusBox(el) { try { el.focus({ preventScroll: false }); } catch { el.focus(); } }
setInterval(() => { if (document.activeElement === KB && !document.querySelector('main input.answer, main textarea.answer')) KB.blur(); }, 600);
function input(onEnter, placeholder = '') {
  const el = h('input', {
    class: 'answer', type: 'text', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off',
    spellcheck: 'false', placeholder: placeholder || t('type_here'), 'data-enter': '1', lang: 'en', translate: 'no',
    inputmode: 'text', enterkeyhint: 'go'
  });
  el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); holdKeyboard(); onEnter(el.value); } });
  /* the box focuses itself as soon as it is on the page; with the holder up, iOS keeps the keyboard */
  requestAnimationFrame(() => { if (document.body.contains(el) && document.activeElement !== el && (document.activeElement === KB || !IOS)) focusBox(el); });
  return el;
}
const speakerIcon = () => s('svg', { viewBox: '0 0 24 24', width: 22, height: 22, 'aria-hidden': 'true' },
  s('path', { d: 'M4 9h4l5-4v14l-5-4H4z', fill: 'currentColor' }),
  s('path', { d: 'M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12', stroke: 'currentColor', 'stroke-width': 1.8, fill: 'none', 'stroke-linecap': 'round' }));

/** Respelling with the stressed syllable in the accent colour. */
function sayLike(it) {
  if (!it.say) return null;
  return h('div', { class: 'saylike' },
    h('span', { class: 'lbl' }, t('say_like')),
    h('span', { class: 'rs', translate: 'no' }, it.say.split(/([ -])/).map(p =>
      /[A-ZÆɅ]/.test(p) && it.say.includes('-') ? h('b', null, p.toLowerCase()) : p)));
}
/* for starter words: light up the letters that make this group's sound */
const SOUND_RX = { ae: /a/, ih: /i/, aa: /o/, uh: /u/, eh: /e/, sh: /sh/, ch: /ch/, th: /th/, ee: /ee/,
                   ae_e: /a(?=.e$)|e$/g, h: /^h/, v: /^v/, j: /^[jy]/ };
function patternWord(it) {
  const rx = it.sound && SOUND_RX[it.sound];
  if (!rx) return it.en;
  const hits = [...it.en.matchAll(new RegExp(rx.source, 'g'))].slice(0, rx.global ? 9 : 1);
  const out = []; let last = 0;
  for (const m of hits) { out.push(it.en.slice(last, m.index), h('span', { class: 'hl' }, m[0])); last = m.index + m[0].length; }
  out.push(it.en.slice(last));
  return out;
}
function glossOf(it) { return P.lang === 'es' && it.es ? h('div', { class: 'gloss' }, it.es) : null; }

/* ============================ ONBOARDING ============================ */
function onboarding() {
  OB = OB || { step: 'lang', inds: [] };
  const choose = (label, sub, fn, on) => h('button', { class: 'choice' + (on ? ' on' : ''), onclick: fn },
    h('b', null, label), sub ? h('small', null, sub) : null);
  const go = step => { OB.step = step; onboarding(); };
  const P0 = () => ({ lang: OB.lang || 'en' });

  if (OB.step === 'lang') {
    return screen(h('div', { class: 'eyebrow' }, 'Reading Lab'),
      h('h1', null, 'What language do you speak?'), h('p', { class: 'sub' }, '¿Qué idioma hablas?'),
      h('div', { class: 'choices' },
        choose('Español', null, () => { OB.lang = 'es'; go('name'); }),
        choose('English / other', null, () => { OB.lang = 'en'; go('name'); })));
  }
  /* strings follow the chosen language from here on */
  P = null; const tl = id => (UI[id][OB.lang] || UI[id].en);
  /* everyone makes their own profile: a first name, saved on this device. From a coach link the
     note says, in plain words, that the coach sees the progress. */
  if (OB.step === 'name') {
    const inp = h('input', { class: 'answer', type: 'text', autocomplete: 'given-name', maxlength: 40, placeholder: tl('nm_ph'), 'data-enter': '1', value: OB.name || '' });
    const goOn = () => { const v = inp.value.trim(); if (!v) return inp.focus(); OB.name = v; go('read'); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goOn(); } });
    screen(h('h1', null, tl('nm_q')), inp, h('p', { class: 'note' }, tl(COACH() ? 'nm_share' : 'nm_own')), h('div', { class: 'actions' }, primary(tl('next'), goOn)));
    return inp.focus();
  }
  if (OB.step === 'read') {
    say(OB.lang, tl('read_q'));
    return screen(h('h1', null, tl('read_q')), h('div', { class: 'choices' },
      /* his 10/20 word: "super forward and simple to start": no industry step; job words are picked later in Profile */
      choose(tl('read_no'), null, () => { OB.level = 'beginner'; OB.inds = []; go('primer'); }),
      choose(tl('read_yes'), null, () => { OB.level = 'reader'; OB.inds = []; go('place'); })));
  }
  if (OB.step === 'ind') {
    if (OB.level === 'beginner') say(OB.lang, tl('ind_q'));
    const toggle = id => {
      const i = OB.inds.indexOf(id);
      if (i >= 0) OB.inds.splice(i, 1); else { OB.inds.push(id); if (OB.inds.length > 2) OB.inds.shift(); }
      onboarding();
    };
    return screen(h('h1', null, tl('ind_q')),
      h('div', { class: 'choices grid' },
        CONTENT.industries.map(ind => choose(ind[OB.lang] || ind.en, null, () => toggle(ind.id), OB.inds.includes(ind.id))),
        choose(tl('ind_none'), null, () => { OB.inds = []; go(OB.level === 'beginner' ? 'primer' : 'place'); }, false)),
      h('div', { class: 'actions' }, primary(tl('start') === 'Start' ? 'Next' : 'Siguiente', () => go(OB.level === 'beginner' ? 'primer' : 'place'))));
  }
  /* "When will you practise?" was removed at his word: it is a daily tool, no question needed. Unreachable, kept for the strings it references. */
  if (OB.step === 'when') {
    if (OB.level === 'beginner') say(OB.lang, tl('when_q'));
    const pick = w => { OB.when = w; go(OB.level === 'beginner' ? 'primer' : 'place'); };
    return screen(h('h1', null, tl('when_q')), h('div', { class: 'choices' },
      ['when_morning', 'when_commute', 'when_lunch', 'when_night'].map(k => choose(tl(k), null, () => pick(k)))));
  }
  if (OB.step === 'primer') {
    OB.pi = OB.pi || 0;
    const key = ['primer1', 'primer2', 'primer3'][OB.pi];
    say(OB.lang, tl(key));
    return screen(h('div', { class: 'eyebrow' }, (OB.pi + 1) + ' / 3'), h('p', { class: 'lead' }, tl(key)),
      h('div', { class: 'actions' },
        btn(tl('replay'), () => say(OB.lang, tl(key))),
        primary(OB.pi < 2 ? tl('next') : tl('start'), () => { if (OB.pi < 2) { OB.pi++; onboarding(); } else finishOnboarding(); })));
  }
  if (OB.step === 'place') return placement(tl);
}
/* sign this learner up with the coach whose link they opened */
function enrol(name) {
  const rnd = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(36).padStart(2, '0')).join('').slice(0, n * 2);
  P.name = name; P.coach = COACH(); P.uid = rnd(8).toLowerCase(); P.tok = rnd(20);   // tok: this learner's private write key
}
/* someone who already started the app opens the coach link later: ask the name once, then share.
   Before, the link did nothing for them and the coach never saw them. */
function joinCoach() {
  document.body.classList.add('running');
  const inp = h('input', { class: 'answer', type: 'text', autocomplete: 'given-name', maxlength: 40, placeholder: t('nm_ph'), 'data-enter': '1' });
  const goOn = () => { const v = inp.value.trim(); if (!v) return inp.focus(); enrol(v); save(); syncNow(true); render(); };
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); goOn(); } });
  screen(h('h1', null, t('nm_q')), inp, h('p', { class: 'note' }, t('nm_share')),
    h('div', { class: 'actions' }, btn(t('skip'), () => { P.coachAsked = COACH(); save(); render(); }, 'ghost'), primary(t('next'), goOn)));
  inp.focus();
}
function finishOnboarding() {
  P = { lang: OB.lang, level: OB.level, inds: OB.inds, when: OB.when, created: Date.now(), grade: OB.startGrade || 1, placed: OB.startGrade || 1, passed: {} };
  if (OB.name) P.name = OB.name;
  if (COACH() && OB.name) enrol(OB.name);
  OB = null; TAB = 'today'; snapshot(); save(); render(); syncNow(true);
  /* his 10/14 word: "we have to start there". Everyone begins with lesson 1 of the Sounds of English. */
  startSoundLesson(1);
}

/* Readers prove what they already own, so nobody drills "the" for a week.
   Four words from each hundred of the core list; the highest hundred with
   three of four right gets seeded as known and spot-checked later. */
/* PLACEMENT, about 30 seconds. A maze task: a sentence from a level with one
   word missing and three choices (the standard quick measure of reading level,
   Fuchs & Fuchs). Adaptive: right goes up two levels, wrong goes down one,
   eight sentences, so it homes in on where reading starts to break. */
const shuffle = a => a.slice().sort(() => Math.random() - 0.5);
function mazeItem(g, usedSentences) {
  return mazeFromPassages(CONTENT.levels[g - 1].passages, g, usedSentences);
}
function mazeFromPassages(passages, g, usedSentences) {
  const sents = passages.flatMap(p => p.text.replace(/([.!?])\s+/g, '$1\u0001').split('\u0001')).filter(s => { const n = s.split(' ').length; return n >= 8 && n <= 24 && !usedSentences.has(s); });
  for (const s of shuffle(sents)) {
    const ws = s.split(' ');
    const idx = ws.map((w, i) => i).filter(i => i > 0 && /^[a-z]{4,}[.,!?;:]?$/.test(ws[i]));
    if (!idx.length) continue;
    const i = idx[Math.floor(Math.random() * idx.length)];
    const word = ws[i].replace(/[.,!?;:]$/, ''), punct = ws[i].slice(word.length);
    const low = s.toLowerCase();
    const pool = [...new Set(CONTENT.items.filter(it => it.kind === 'word' && /^[a-z]+$/.test(it.en) && Math.abs(it.en.length - word.length) <= 1 && it.en !== word && !low.includes(it.en)).map(it => it.en))];
    const ds = shuffle(pool).slice(0, 2);
    if (ds.length < 2) continue;
    usedSentences.add(s);
    return { g, before: ws.slice(0, i).join(' '), after: punct + ' ' + ws.slice(i + 1).join(' '), word, opts: shuffle([word, ...ds]) };
  }
  return null;
}
function placement(tl) {
  const N = 8;
  if (!OB.place) OB.place = { pos: 3, i: 0, right: [], wrong: [], used: new Set(), t0: Date.now(), words: 0 };
  const st = OB.place;
  if (st.i >= N) {
    /* placed at the highest level read right with no level below it read wrong */
    const okLevels = st.right.filter(g => !st.wrong.some(w => w < g));
    let placed = okLevels.length ? Math.max(...okLevels) : 1;
    /* and no higher than reading speed allows: the words shown over the time
       taken, against each level's silent target (guessing fast is not reading) */
    const secs = (Date.now() - st.t0) / 1000;
    const wpmEst = secs > 5 ? st.words / secs * 60 : 0;
    if (wpmEst >= 40 && wpmEst < 400) {
      /* choosing a word slows reading by about a third, so the estimate is scaled up before the comparison */
      const bySpeed = CONTENT.levels.filter(L => L.silent <= wpmEst * 1.5).length;
      placed = Math.max(1, Math.min(placed, bySpeed));
    }
    st.wpmEst = Math.round(wpmEst);
    const upto = [0, 100, 200, 300][Math.min(3, placed - 1)];
    let n = 0;
    CONTENT.core.forEach(id => { if (ITEMS[id].rank <= upto) { CARDS[id] = { ...FSRS.seed(), seeded: true }; n++; } });
    OB.startGrade = placed;
    st.seeded = n;
    /* the result: your level on the ladder of 13, in one look, and one button */
    return screen(h('div', { class: 'eyebrow' }, tl('place_title')),
      h('h1', null, tl('grade') + ' ' + placed + ' ' + tl('place_of')),
      h('p', { class: 'lead' }, tl('lv_' + placed)),
      h('div', { class: 'meter' }, h('i', { style: `width:${Math.round(100 * placed / NLEV)}%` })),
      h('p', { class: 'note' }, tl('place_next')),
      h('div', { class: 'actions' }, primary(tl('start'), finishOnboarding)));
  }
  let item = mazeItem(st.pos, st.used);
  if (!item) { st.i = N; return placement(tl); }
  st.words += (item.before + ' ' + item.after).split(/\s+/).filter(Boolean).length + 1;
  const next = ok => {
    (ok ? st.right : st.wrong).push(item.g);
    st.pos = Math.max(1, Math.min(NLEV, st.pos + (ok ? (st.pos >= 10 ? 1 : 2) : -1)));
    st.i++; onboarding();
  };
  const sentence = h('p', { class: 'sentence', translate: 'no', lang: 'en' }, item.before + ' ', h('span', { class: 'blank' }, '______'), item.after);
  let picked = false;   // one answer per sentence: a double tap used to count twice and skip the next one
  screen(h('div', { class: 'eyebrow' }, tl('place_title') + ' · ' + (st.i + 1) + ' / ' + N),
    h('h2', null, tl('place_q')),
    sentence,
    h('div', { class: 'choices grid' }, item.opts.map(o => h('button', { class: 'choice', translate: 'no', lang: 'en', onclick: ev => {
      if (picked) return; picked = true;
      ev.currentTarget.classList.add(o === item.word ? 'right' : 'wrong');
      setTimeout(() => next(o === item.word), 250);
    } }, h('b', null, o)))),
    h('p', { class: 'note' }, tl('place_skip')));
}

/* ============================ LEVELS ============================
   Everything you can learn sits in one fixed order, cut into 13 levels that
   match the 13 reading grades. Passing a grade's reading test opens the next
   level: its words start arriving in your dailies, and you can play it. */
const NLEV = 13;
const rr = lists => { // round robin: one from each list in turn
  const ls = lists.map(l => [...l]), out = [];
  while (ls.some(l => l.length)) for (const l of ls) if (l.length) out.push(l.shift());
  return out;
};
const orderKey = () => ['v3', CONTENT.items.length, P.level, P.lang, ...(P.inds || [])].join('|');
function learnOrder() {
  if (P.order && P.orderKey === orderKey()) return P.order;
  const ind = rr(P.inds.map(id => CONTENT.industries.find(x => x.id === id).words));
  const core = CONTENT.core.filter(id => !(CARDS[id] && CARDS[id].seeded));
  /* life facts, one topic at a time in turn: money, work, health, safety... */
  const facts = rr(CONTENT.topics.map(tp => CONTENT.facts.filter(id => ITEMS[id].topic === tp.id)));
  let order;
  if (P.level === 'beginner') order = [...CONTENT.starter.flatMap(g => g.words), ...rr([core.filter((_, i) => i % 2 === 0), ind, core.filter((_, i) => i % 2), facts])];
  else if (P.lang === 'es') order = rr([ind, CONTENT.shortcuts.flatMap(r => r.items), facts, rr([CONTENT.sentences, CONTENT.traps, core])]);
  else order = rr([ind, facts, rr([CONTENT.sentences, core])]);
  P.order = [...new Set(order)].filter(id => ITEMS[id]); P.orderKey = orderKey(); save();
  return P.order;
}
const STARTER_IDS = new Set(CONTENT.starter.flatMap(g => g.words));
function levelOf(id) {
  const o = learnOrder();
  if (P.level === 'beginner') {
    /* beginners: every starter sound is level 1, so level 1 can be finished */
    if (STARTER_IDS.has(id)) return 1;
    const rest = o.filter(x => !STARTER_IDS.has(x)), j = rest.indexOf(id);
    return j < 0 ? 1 : Math.floor(j * NLEV / rest.length) + 1;
  }
  const i = o.indexOf(id);
  return i < 0 ? 1 : Math.floor(i * NLEV / o.length) + 1;
}
const levelItems = g => learnOrder().filter(id => levelOf(id) === g);
/* levels, not school grades: an adult sees what they can read, not a child's year */
const gradeName = g => t('grade') + ' ' + g;
const levelLabel = g => t('lv_' + g);
const starterDone = () => CONTENT.starter.every(gr => gr.words.every(started));
const canRead = () => P.level === 'reader' || starterDone();
const readToday = () => LOG.some(x => x.kind === 'read' && today(new Date(x.t)) === today());

/* ============================ SESSION BUILDER ============================ */
const started = id => !!CARDS[id];
function buildSession() {
  const now = Date.now();
  /* THE REVIEW QUEUE (rebuilt 11/29 after a 30-day simulation). Words the app taught come first, the most
     forgotten first. Placement "spot checks" (words the learner proved they knew) only fill what is left,
     three a day at most: before, they took more than half of all review time on words already known,
     while about 200 taught words sat overdue behind a 15-a-day limit. */
  const byWeak = (a, b) => FSRS.retrievability(CARDS[a], now) - FSRS.retrievability(CARDS[b], now);
  const dueAll = Object.keys(CARDS).filter(id => ITEMS[id] && CARDS[id].due <= now)
    .filter(id => P.level === 'reader' || ['word', 'fact'].includes(ITEMS[id].kind));
  const dueMine = dueAll.filter(id => !CARDS[id].seeded).sort(byWeak);
  const dueSeed = dueAll.filter(id => CARDS[id].seeded).sort(byWeak);
  /* a normal day is up to 15 reviews; a day with a pile takes up to 25, so the pile shrinks instead of
     the session just getting shorter while words wait */
  const cap = dueMine.length > 15 ? 25 : 15;
  const due = [...dueMine.slice(0, cap), ...dueSeed.slice(0, Math.min(3, Math.max(0, 15 - dueMine.length)))];
  const waiting = Math.max(0, dueMine.length - cap);   // taught words still due after today's session

  /* new words come only from levels you have unlocked: half from your current
     level (so owning it, and opening the next, is reachable), half from the
     easier levels you skipped past, in the fixed order */
  const nWant = P.level === 'beginner' ? 4 : 8;
  const unstarted = learnOrder().filter(id => !started(id) && levelOf(id) <= P.grade);
  const mine = unstarted.filter(id => levelOf(id) === P.grade).slice(0, Math.ceil(nWant / 2));
  const fresh = [...mine, ...unstarted.filter(id => !mine.includes(id))].slice(0, nWant);
  /* reviews come first: nothing new while the pile of taught words is deeper than two days of reviews,
     half as many new words while it is deeper than one. Teaching more than someone can keep is the
     slowest way to learn. */
  const nNew = waiting > 15 ? 0 : (waiting > 0 || dueMine.length > 12) ? Math.ceil(fresh.length / 2) : fresh.length;
  /* mix the kinds (interleaved practice): job word, shortcut, job word, false friend... */
  const buckets = [];
  for (const id of fresh.slice(0, nNew)) {
    const key = ITEMS[id].kind + (ITEMS[id].src ? ITEMS[id].src[0] : '');
    let b = buckets.find(x => x.key === key);
    if (!b) buckets.push(b = { key, ids: [] });
    b.ids.push(id);
  }
  const news = [];
  while (buckets.some(b => b.ids.length)) for (const b of buckets) if (b.ids.length) news.push(b.ids.shift());

  /* interleave: one new, two reviews */
  const q = [], dq = [...due], nq = [...news];
  let easiest = null;
  if (dq.length > 1) { // end on a likely win
    easiest = dq.reduce((a, b) => FSRS.retrievability(CARDS[a], now) > FSRS.retrievability(CARDS[b], now) ? a : b);
    dq.splice(dq.indexOf(easiest), 1);
  }
  while (dq.length || nq.length) {
    if (nq.length) q.push({ id: nq.shift(), mode: 'new' });
    for (let k = 0; k < 2 && dq.length; k++) q.push({ id: dq.shift(), mode: 'review' });
  }
  /* output: two of today's new words end with a sentence of your own (readers only) */
  if (P.level === 'reader') q.filter(e => e.mode === 'new' && ITEMS[e.id].kind === 'word' && ITEMS[e.id].sentence).slice(0, 2).forEach(e => { e.use = true; });
  /* the coach: extra practice where this learner is weakest */
  const taken = new Set(q.map(e => e.id));
  coachFocus(taken).forEach((e, k) => q.splice(Math.min(q.length, 1 + k * 3), 0, e));
  if (P.practice && canRead() && !LOG.some(x => x.kind === 'practice' && today(new Date(x.t)) === today())) q.unshift({ practice: true });
  /* the day's warm-up opens the level practice: common words first, then the level's own work */
  if (warmDue()) q.unshift({ warm: true });
  /* once a week, right after the warm-up: how fast can you read, with understanding */
  if (speedDue()) q.splice(q[0] && q[0].warm ? 1 : 0, 0, { speed: true });
  /* the reading test at your grade sits before the last, easiest review.
     Speed practice replaces it, but never for more than two days in a row:
     a learner below the speed target still gets a real test every third day. */
  const lastRead = LOG.filter(x => x.kind === 'read').pop();
  const testDue = !P.practice || !lastRead || Date.now() - lastRead.t >= 3 * 864e5;
  if (canRead() && !readToday() && testDue) q.push({ read: P.grade });
  /* the song: once a day, near the end (the high point before the last, easiest review) */
  if (singDue()) q.push({ sing: true });
  if (easiest) q.push({ id: easiest, mode: 'review' });
  const out = decorate(q);
  /* a false friend asked three steps after its card can land behind the song: keep the song second to last */
  const k = out.findIndex(e => e.sing);
  if (k >= 0 && k < out.length - 2) { const [sg] = out.splice(k, 1); out.splice(out.length - (easiest ? 1 : 0), 0, sg); }
  return out;
}
/* teaching cards go right before the first item they explain */
function decorate(q) {
  const out = [], shown = new Set();
  for (const e of q) {
    if (e.read || e.practice || e.warm || e.sing || e.speed) { out.push(e); continue; }
    const it = ITEMS[e.id];
    if (e.mode === 'new') {
      if (it.kind === 'cog' && !SEEN['rule:' + it.rule] && !shown.has('rule:' + it.rule)) { out.push({ intro: 'rule', key: it.rule }); shown.add('rule:' + it.rule); }
      if (it.kind === 'trap') out.push({ intro: 'trap', key: it.id });
      if (it.kind === 'fact') out.push({ intro: 'fact', key: it.id });
      if (it.kind === 'sent' && !SEEN.melody && !shown.has('melody')) { out.push({ intro: 'melody' }); shown.add('melody'); }
      if (it.sound && P.level === 'beginner' && !shown.has('sound:' + it.sound)) { out.push({ intro: 'sound', key: it.sound }); shown.add('sound:' + it.sound); }
    }
    out.push(e);
  }
  /* a false friend is asked three items after its card, so it is recalled, not read off the screen */
  for (let i = out.length - 1; i >= 0; i--) {
    const e = out[i];
    if (!e.intro && !e.read && e.mode === 'new' && ['trap', 'fact'].includes(ITEMS[e.id].kind)) {
      out.splice(i, 1);
      let j = Math.min(out.length, i + 3);
      while (j < out.length && out[j - 1] && out[j - 1].intro) j++;
      out.splice(j, 0, e);
    }
  }
  return out;
}
/* HOW LONG TODAY WILL TAKE (12/2: the card said "about 7 minutes" for a practice that had grown to about
   12). Seconds per step, from the simulated learner's clock; checked against it day by day. */
function estimateMinutes(q) {
  let s = 0;
  for (const e of q) {
    /* calibrated 12/2: the simulated learner's real time per step, plus the listening it skips (voice, model, song) */
    if (e.warm) s += 40; else if (e.speed) s += 80; else if (e.sing) s += 60;
    else if (e.read) s += 130; else if (e.practice) s += 100; else if (e.intro) s += 12;
    else if (e.id) { const k = ITEMS[e.id] && ITEMS[e.id].kind; s += e.mode === 'new' ? (k === 'word' ? (e.use ? 55 : 35) : 20) : 11; }
  }
  return Math.max(1, Math.round(s / 60));
}
function sessionPreview() {
  const q = buildSession();
  return { due: q.filter(e => e.mode === 'review').length, fresh: q.filter(e => e.mode === 'new').length, q };
}

/* ============================ TODAY ============================ */
/* Home: two ways in. The daily (reviews + new words + your reading test) or
   play any level you have opened. */
function todayScreen() {
  const pv = sessionPreview();
  const doneToday = (DAYS[today()] || {}).n > 0;
  const nothing = !pv.q.length;
  /* a new week: the report comes first, once, then it lives in Progress */
  const ws = weekStart();
  const newWeek = P.weekSeen !== ws && LOG.some(x => x.t < ws);
  const weekCard = newWeek ? weeklyReport() : null;
  if (weekCard) weekCard.appendChild(h('div', { class: 'actions' }, primary(t('wk_ok'), () => { P.weekSeen = ws; save(); render(); })));
  /* his 9/25 word: "dailies and levels are pretty much the same". One path:
     playing your level IS the session (reviews + this level's words + the
     reading test). Then the arcade. Numbers live in Progress. */
  const plan = nothing ? t('done_today', { w: whenNext() })
    : [warmDue() ? t('wu_title') : null, speedDue() ? t('sp_title_short') : null, t('due_n', { n: pv.due }), t('new_n', { n: pv.fresh }), canRead() ? t('rd_title') : null, singDue() ? t('sg_title') : null].filter(Boolean).join(' · ') + ' · ' + t('min_today', { n: estimateMinutes(pv.q) });
  screen(
    weekCard,
    /* the Sounds of English video course comes first; the arcade was removed at his word (10/15) */
    soundsCard(),
    /* while the sounds course runs, it is the main event; the level session is the quieter second card */
    levelCard({ plan, q: nothing ? null : pv.q, more: doneToday, quiet: !soundsDone() }));
}
function levelTile(L) {
  const g = L.grade, open = g <= P.grade;
  const passed = L.passages.some(p => P.passed[p.id]);
  const ids = open ? levelItems(g) : [];
  const own = ids.filter(owns).length;
  const state = !open ? 'locked' : g === P.grade ? 'current' : 'done';
  return h('button', { class: 'level ' + state, disabled: !open, onclick: () => startLevel(g), 'aria-label': gradeName(g) },
    h('b', null, String(g)),
    h('span', { class: 'lname' }, levelLabel(g)),
    open ? h('span', { class: 'lbar' }, h('i', { style: `width:${ids.length ? Math.round(100 * own / ids.length) : 0}%` })) : h('span', { class: 'lock' }, '·'),
    passed ? h('span', { class: 'tick' }, '✓') : null);
}
/* One level at a time: your current level, and the ones you have done behind
   it. Levels ahead stay hidden until you open them. */
let LVIEW = null, LVGRADE = null;
function levelCard(today) {
  /* whenever your level changes (a test passed, a level opened by practice, a fresh start), the card goes to it */
  if (LVGRADE !== P.grade) { LVIEW = P.grade; LVGRADE = P.grade; }
  if (LVIEW == null || LVIEW > P.grade || LVIEW < 1) LVIEW = P.grade;
  const g = LVIEW, L = CONTENT.levels[g - 1];
  const ids = levelItems(g);
  const own = ids.filter(owns).length;
  const passed = L.passages.some(p => P.passed[p.id]);
  const nav = (d) => { LVIEW = g + d; render(); };
  const current = g === P.grade && today;
  /* your level plays the full session (reviews, new words, the test); an older level replays its own words */
  const quiet = today && today.quiet;
  const mk = (label, fn) => quiet ? btn(label, fn, 'ghost') : primary(label, fn);
  const play = current
    ? (today.q ? mk(today.more ? t('go_more') : t('lv_play'), () => startRun(today.q)) : null)
    : mk(t('lv_replay'), () => startLevel(g));
  return h('div', { class: 'levelcard' + (g === P.grade ? ' current' : '') + (quiet ? ' quiet' : '') },
    h('div', { class: 'row between' },
      g > 1 ? h('button', { class: 'ghost small', onclick: () => nav(-1), 'aria-label': t('lv_prev') }, '‹ ' + gradeName(g - 1)) : h('span'),
      g < P.grade ? h('button', { class: 'ghost small', onclick: () => nav(1), 'aria-label': t('lv_next') }, gradeName(g + 1) + ' ›') : h('span')),
    h('div', { class: 'lvhead' }, h('b', null, gradeName(g)), passed ? h('span', { class: 'tick' }, '✓') : null),
    h('p', { class: 'lead' }, levelLabel(g)),
    h('div', { class: 'lbar' }, h('i', { style: `width:${ids.length ? Math.round(100 * own / ids.length) : 0}%` })),
    h('p', { class: 'note' }, t('lv_owned', { a: own, b: ids.length }) + (g === P.grade ? ' · ' + t('lv_current') : '')),
    /* what the practice does and why (his 10/30 word: "i dont get how thats going help") */
    current ? h('p', { class: today.q ? 'lead' : 'lead' }, today.q ? t('lv_how') : today.plan) : null,
    current && today.q ? h('p', { class: 'note' }, today.plan) : null,
    play ? h('div', { class: 'actions' }, play) : null,
    current && canRead() ? dailyReadRow() : null);
}
/* play a level: its words (new first, then the weakest), then its reading test */
function startLevel(g) {
  const now = Date.now();
  const ids = levelItems(g).filter(id => canRead() || ['word', 'fact'].includes(ITEMS[id].kind));
  const fresh = ids.filter(id => !started(id)).slice(0, 6);
  /* words already reviewed today are left out, so replaying cannot farm 'owned' */
  const weak = ids.filter(id => started(id) && today(new Date(CARDS[id].last)) !== today()).sort((a, b) => FSRS.retrievability(CARDS[a], now) - FSRS.retrievability(CARDS[b], now)).slice(0, 8 - fresh.length);
  const q = rr([fresh.map(id => ({ id, mode: 'new' })), weak.map(id => ({ id, mode: 'review' }))]);
  if (canRead()) q.push({ read: g });
  startRun(decorate(q));
}

/* ============================ THE RUN ============================ */
function startRun(q) {
  RUN = { q, i: 0, screen: 0, t0: Date.now(), streak: 0, bestStreak: 0, results: [], retried: new Set(),
          spoken: {}, mels: [], covBefore: coverage(), ownedBefore: ownedIds().length };
  render();
}
function endRun() {
  const r = RUN; RUN = null;
  if (typeof WARM !== 'undefined' && WARM) { WARM.over = true; WARM = null; }
  /* home goes back to your own level: after a level opened, the card stayed on the old one and offered a replay, with today's practice and the daily read gone until a reload */
  LVIEW = null;
  /* leaving a session must never leave the microphone listening */
  if (r.reader) try { r.reader.stop(); } catch {}
  releaseMic();
  /* owning three quarters of your level's words opens the next one, test or no test */
  const op = openByPractice(); if (op && !r.opened) r.opened = op.g;
  calibratePace();
  setTimeout(() => syncNow(true), 0);
  /* a Sounds of English lesson is mastered when its words come out right: the gate to the next video */
  const sw = r.q.find(e => e.intro === 'soundwords');
  if (sw && r.results.length) {
    const p = Math.round(100 * r.results.filter(x => x.g >= 3).length / r.results.length);
    const st = soundsState(); st.score = st.score || {}; st.score[sw.key] = Math.max(st.score[sw.key] || 0, p);
    r.sound = { n: sw.key, p };
  }
  snapshot(); save();
  if (!r.results.length && !r.opened) { TAB = 'today'; window.scrollTo(0, 0); return render(); }
  endScreen(r);
}
function runScreen() {
  const r = RUN;
  r.screen++;
  if (r.i >= r.q.length) return endRun();
  const e = r.q[r.i];
  const host = h('div', { class: 'stage' });
  mount(APP(), h('section', { class: 'screen run' },
    h('div', { class: 'runbar' },
      h('div', { class: 'track' }, h('i', { style: `width:${(100 * r.i / r.q.length).toFixed(1)}%` })),
      r.streak >= 3 ? h('span', { class: 'streak' }, t('best_run', { n: r.streak })) : null,
      h('button', { class: 'ghost small', onclick: () => { stopVoice(); endRun(); } }, t('close_x'))),
    host));
  if (e.intro) return introCard(host, e);
  if (e.sing) return singFlow(host);
  if (e.speed) return speedFlow(host);
  if (e.warm) return startWarm({ host, done: () => { if (RUN && RUN.q[RUN.i] === e) nextEntry(); } });
  if (e.read) return readFlow(host, e.read);
  if (e.practice) return practiceFlow(host, e);
  if (e.dread) return dailyReadFlow(host);
  itemFlow(host, e);
}
const alive = my => RUN && RUN.screen === my;
function nextEntry() { RUN.i++; render(); }
async function speakPhase(id) {
  if (P.level !== 'beginner') return;
  RUN.spoken[id] = (RUN.spoken[id] || 0) + 1;
  if (RUN.spoken[id] <= 3) await say(P.lang, t(id));
}

/* each item walks through its phases; the last phase grades it */
/* a hard word is one you have missed: before or since this session */
const isHard = (it, card) => (card.lapses || 0) > 0 || (RUN && RUN.retried.has(it.id));
const hasTrick = it => !!((P.lang === 'es' && it.trick) || it.pic);
function phasesFor(it, mode, card, e) {
  const list = basePhases(it, mode, card);
  const out = mode === 'review' && isHard(it, card) && hasTrick(it) ? ['trick', ...list] : list;
  /* the output step: two words a day end with a sentence of your own */
  return e && e.use ? [...out, 'use'] : out;
}
function basePhases(it, mode, card) {
  const beg = P.level === 'beginner';
  if (it.kind === 'cog') return ['cog'];
  if (it.kind === 'trap') return ['trapq'];
  if (it.kind === 'fact') return ['factq'];
  if (it.kind === 'sent') return mode === 'new' ? ['learn', 'say'] : (card.reps % 2 ? ['say'] : ['sentence']);
  if (mode === 'new') return beg ? ['learn', 'say', 'build'] : ['pre', 'learn', 'say', 'write'];
  if (beg) return card.reps < 3 ? ['build'] : ['write'];
  return it.sentence && card.reps >= 2 && card.reps % 2 === 0 ? ['sentence'] : ['write'];
}
function itemFlow(host, e) {
  const it = ITEMS[e.id];
  const ctx = { it, e, phases: phasesFor(it, e.mode, CARDS[e.id] || { reps: 0 }, e), pi: 0, data: {} };
  ctx.next = () => { ctx.pi++; runPhase(); };
  ctx.grade = (g, extra = {}) => gradeItem(ctx, g, extra);
  const runPhase = () => {
    RUN.screen++;
    host.replaceChildren();
    const ph = ctx.phases[ctx.pi];
    PHASES[ph](host, ctx, RUN.screen);
  };
  runPhase();
}
function gradeItem(ctx, g, extra) {
  const { it, e } = ctx, now = Date.now();
  const before = CARDS[it.id];
  /* how long since this word was last looked at: a real review is a day or more */
  const gap = before && before.last ? Math.round((now - before.last) / FSRS.DAY * 10) / 10 : null;
  CARDS[it.id] = FSRS.rate(before, g, now);
  /* THIS LEARNER'S PACE (11/29, found by simulation): the scheduler's spacing is built for an average
     memory. Someone who forgets faster was being asked too late and kept about two thirds of what was
     taught. The app now measures real recall on real reviews and stretches or shrinks the wait. */
  const pace = learnerPace();
  if (g > 1 && pace !== 1) CARDS[it.id].due = now + Math.max(FSRS.DAY, (CARDS[it.id].due - now) * pace);
  const firstTry = g >= 3;
  LOG.push({ t: now, id: it.id, g, ph: ctx.phases[ctx.pi], mode: e.mode, ...(gap != null ? { gap } : {}), ...(before && before.seeded ? { seed: 1 } : {}), ...extra });
  RUN.results.push({ id: it.id, g, mode: e.mode, ...extra });
  RUN.streak = firstTry ? RUN.streak + 1 : 0;
  RUN.bestStreak = Math.max(RUN.bestStreak, RUN.streak);
  if (g === 1 && !RUN.retried.has(it.id)) { RUN.retried.add(it.id); RUN.q.push({ id: it.id, mode: 'review' }); }
  snapshot({ n: 1, first: firstTry ? 1 : 0, graded: 1, mel: extra.mel });
  save();
}
/* 1 = the scheduler as designed. Below 1 = shorter waits for someone who forgets faster; above 1 = longer
   waits for someone who was being asked too soon. Re-measured once enough new reviews are in. */
const PACE_MIN = 0.35, PACE_MAX = 1.6, PACE_N = 15;
function learnerPace() { return (typeof window !== 'undefined' && window.NOPACE) ? 1 : (P && P.pace) || 1; }
function calibratePace() {
  if (typeof window !== 'undefined' && window.NOPACE) return;
  const since = P.paceT || 0;
  /* real reviews only: a word the app taught (not a placement seed), asked a day or more after the last look */
  const rv = LOG.filter(x => x.t > since && x.g != null && x.gap >= 1 && !x.seed && !x.kind);
  if (rv.length < PACE_N) return;
  const recalled = rv.filter(x => x.g > 1).length / rv.length, was = P.pace || 1;
  /* the scheduler aims at nine in ten; under eight in ten the waits are too long, above 95 in 100 too short */
  /* a typing slip on a word you do remember also counts as a miss here, so the bar for "too long" sits
     at three in four, below the scheduler's nine in ten (the simulation over-corrected at four in five) */
  const next = recalled < 0.75 ? was * (recalled < 0.6 ? 0.75 : 0.88) : recalled > 0.93 ? was * 1.1 : was;
  P.pace = Math.max(PACE_MIN, Math.min(PACE_MAX, Math.round(next * 100) / 100));
  P.paceT = Date.now();
  if (P.pace !== was) {
    LOG.push({ t: Date.now(), kind: 'pace', from: was, to: P.pace, recalled: Math.round(recalled * 100), n: rv.length });
    /* words already waiting move with the new pace, so a slower pace takes effect today, not in a month */
    const k = P.pace / was, now = Date.now();
    for (const id of Object.keys(CARDS)) { const c = CARDS[id]; if (!c.seeded && c.due > now && c.last) c.due = Math.max(now, c.last + (c.due - c.last) * k); }
  }
}
function finishItem(host, my, ms = 1100) {
  autoNext(host, () => { if (alive(my)) nextEntry(); }, ms);
}
/* a right answer ends the item, unless a "use it" step is queued after it */
function afterRight(host, ctx, my, ms = 1100) {
  if (ctx.phases[ctx.phases.length - 1] === 'use' && ctx.phases[ctx.pi] !== 'use') {
    autoNext(host, () => { if (!alive(my)) return; ctx.pi = ctx.phases.length - 2; ctx.next(); }, ms);
  } else finishItem(host, my, ms);
}

/* ---------- shared pieces of a phase ---------- */
function listenRow(play, playSlow) {
  return h('div', { class: 'listen' },
    h('button', { class: 'play', onclick: play, 'aria-label': t('replay') }, speakerIcon()),
    playSlow ? btn(t('slow'), playSlow, 'ghost') : null);
}
/* a picture pairs the word with its meaning (dual coding) */
const picOf = (it, cls = 'pic') => it.pic ? h('img', { class: cls, src: it.pic, alt: '', loading: 'eager', decoding: 'async' }) : null;
function wordBlock(it, big = true, gloss = true) {
  return h('div', { class: 'word-block' },
    h('div', { class: big ? 'word' : 'word mid', translate: 'no', lang: 'en' }, P.level === 'beginner' ? patternWord(it) : it.en),
    sayLike(it), gloss ? glossOf(it) : null);
}
function sentenceBlock(text, term) {
  const spans = wordSpans(text);
  if (term) {
    /* underline the term, including a plural or -ed/-ing on it */
    const tw = norm(term).split(' ');
    spans.forEach(sp => {
      if (typeof sp === 'string') return;
      const w = norm(sp.textContent).split(' ')[0];
      if (tw.some(x => w === x || (w.startsWith(x) && w.length - x.length <= 3))) sp.classList.add('term');
    });
  }
  return h('p', { class: 'sentence', translate: 'no', lang: 'en' }, spans);
}
const isRight = (typed, want) => norm(typed) === norm(want) || norm(typed).replace(/ /g, '') === norm(want).replace(/ /g, '');

/* ============================ PHASES ============================ */
const PHASES = {
  /* a word you missed before gets its memory trick first: picture, sound
     hook, meaning. Then the normal recall follows. */
  async trick(host, ctx, my) {
    const { it } = ctx;
    const sentEl = it.sentence ? sentenceBlock(it.sentence, it.en) : null;
    mount(host, h('div', { class: 'eyebrow' }, t('trick_title')),
      picOf(it), wordBlock(it),
      P.lang === 'es' && it.trick ? h('p', { class: 'lead trick' }, it.trick) : null,
      sentEl,
      h('div', { class: 'actions' }, btn(t('replay'), () => say('en', it.en)), primary(t('next'), () => ctx.next())));
    await say('en', it.en, true); if (!alive(my)) return;
    await wait(300); if (!alive(my)) return; await say('en', it.en); if (!alive(my)) return;
    if (sentEl) { await wait(400); if (!alive(my)) return; await sayAlong(it.sentence, sentEl); }
  },

  /* guess first: try to write it before being taught. A miss here still helps
     the word stick (pretesting effect), and a hit skips the lesson. */
  pre(host, ctx, my) {
    const { it } = ctx; let slow = false;
    const play = () => say('en', it.en), playSlow = () => { slow = true; say('en', it.en, true); };
    const check = v => {
      if (!v.trim()) return;
      if (isRight(v, it.en)) {
        mount(host, h('div', { class: 'eyebrow ok' }, t('right')), wordBlock(it));
        ctx.grade(slow ? 3 : 4, { ok: true });
        afterRight(host, ctx, my, 1400);
      } else {
        mount(host, h('div', { class: 'eyebrow' }, t('ph_pre')), letterDiff(it.en, v));
        autoNext(host, () => alive(my) && ctx.next(), 1400);
      }
    };
    const inp = input(check);
    mount(host, h('div', { class: 'eyebrow' }, t('ph_pre')), listenRow(play, playSlow), inp,
      h('div', { class: 'actions' }, btn(t('dont_know'), () => ctx.next(), 'ghost'), primary(t('check'), () => { holdKeyboard(); check(inp.value); })));
    inp.focus();
    speakPhase('ph_pre').then(() => alive(my) && play());
  },

  /* the lesson: slow, normal, meaning, then the word inside a sentence */
  async learn(host, ctx, my) {
    const { it } = ctx;
    const isSent = it.kind === 'sent';
    const sentText = isSent ? it.en : it.sentence;
    const sentEl = sentText ? sentenceBlock(sentText, isSent ? null : it.en) : null;
    const play = async () => {
      if (isSent) { await sayAlong(it.en, sentEl, true); if (!alive(my)) return; await wait(300); if (!alive(my)) return; await sayAlong(it.en, sentEl); return; }
      await say('en', it.en, true); if (!alive(my)) return; await wait(350); if (!alive(my)) return;
      await say('en', it.en); if (!alive(my)) return;
      if (P.level === 'beginner' && P.lang === 'es' && it.es) { await wait(250); if (!alive(my)) return; await say('es', it.es); if (!alive(my)) return; }
      if (sentEl) { await wait(400); if (!alive(my)) return; await sayAlong(sentText, sentEl); }
    };
    /* explain only the symbols this word actually uses */
    const rs = (it.say || '').toLowerCase().replace(/ʌ/g, 'ʌ');
    /* 'j' alone is the soft breath; inside 'dj' it is the DJ sound */
    const has = k => k === 'j' ? /(^|[^d])j/.test(rs) : rs.includes(k);
    const keys = t('legend').split(' · ').filter(e => has(e.split(' ')[0]));
    const legend = keys.length ? h('p', { class: 'legend', translate: 'no' }, keys.join(' · ')) : null;
    mount(host, h('div', { class: 'eyebrow' }, t('ph_learn')),
      isSent ? null : [picOf(it), wordBlock(it)], legend, sentEl,
      h('div', { class: 'actions' }, btn(t('replay'), play), primary(t('next'), () => ctx.next())));
    await speakPhase('ph_learn');
    if (!alive(my)) return;
    await play();
    if (alive(my)) autoNext(host, () => alive(my) && ctx.next(), 900);
  },

  /* call and response: the model, then you, scored on words heard and on melody */
  async say(host, ctx, my) {
    const { it } = ctx;
    const isSent = it.kind === 'sent';
    const target = isSent ? it.en : (P.level === 'reader' && it.sentence) || it.en;
    const sentence = target.includes(' ') && /[.?!]$/.test(target);
    const shown = sentence ? sentenceBlock(target, isSent ? null : it.en) : wordBlock(it, true);
    const res = h('div', { class: 'result' });
    const meter = h('div', { class: 'meter' }, h('i'));
    const recBtn = primary(t('record'), () => take());
    const actions = h('div', { class: 'actions' }, btn(t('model'), () => playModel()), recBtn,
      btn(t('next'), () => done(), 'ghost'));
    mount(host, h('div', { class: 'eyebrow' }, t(isSent ? 'ph_shadow' : 'ph_say')), shown, meter, res, actions);
    const playModel = () => sentence ? sayAlong(target, shown) : say('en', target);
    let graded = false;
    const done = () => {
      if (graded) return; graded = true;
      if (isSent) {
        const m = ctx.data.mel;
        /* a phone has no melody score: there, every word heard is the good answer */
        ctx.grade(m == null ? (ctx.data.share >= 0.8 ? 3 : 2) : m >= 70 ? 3 : 2, m != null ? { mel: m } : {});
        finishItem(host, my, 300);
      } else ctx.next();
    };
    const nextIsMain = () => { const nb = actions.lastChild; nb.classList.remove('ghost'); nb.classList.add('primary'); nb.setAttribute('data-primary', '1'); };
    const canRec = MOBILE ? !!SR && !MIC.denied && !MIC.srOff : micPossible() && !MIC.denied;
    if (!canRec) { res.append(h('p', { class: 'note' }, t(MIC.denied || MIC.srOff ? 'mic_denied' : 'no_mic'))); recBtn.remove(); nextIsMain(); }
    let stopper = {}, recording = false;
    /* on a phone: one tap, one short listen, the words heard. No recording next to it (two holds on a
       phone's mic silence the recogniser), so no melody chart and no playback there. */
    async function takePhone() {
      if (recording) return;
      recording = true; stopVoice();
      recBtn.disabled = true; recBtn.textContent = t('g_say_now');
      mount(res, h('p', { class: 'cue' }, t('your_turn')));
      const r = await listenOnce(target, { maxMs: sentence ? 10000 : 5000 });
      recording = false;
      if (!alive(my)) return;
      recBtn.disabled = false; recBtn.textContent = t('record');
      if (r.error === 'not-allowed' || r.error === 'service-not-allowed' || r.error === 'nosr') { MIC.srOff = true; mount(res, h('p', { class: 'note' }, t('mic_denied'))); recBtn.remove(); return nextIsMain(); }
      const alts = r.alts.length ? r.alts : r.heard ? [r.heard] : [];
      if (!alts.length) { mount(res, h('p', { class: 'note' }, t('wu_say_again'))); return nextIsMain(); }
      const match = heardMatch(target, alts);
      ctx.data.share = Math.max(ctx.data.share || 0, match.share);
      LOG.push({ t: Date.now(), kind: 'say', share: match.share, missed: norm(target).split(' ').filter((w, i) => !match.hits[i]) });
      mount(res, h('div', { class: 'heard' }, norm(target).split(' ').map((w, i) => h('span', { class: match.hits[i] ? 'ok' : 'miss' }, w + ' '))));
      recBtn.classList.remove('primary'); nextIsMain();
      if (match.share === 1 && alive(my)) autoNext(host, () => alive(my) && done(), sentence ? 1600 : 1000);
    }
    async function take() {
      if (MOBILE) return takePhone();
      if (recording) return; // one take at a time
      recording = true;
      stopVoice();
      recBtn.disabled = true; recBtn.textContent = t('stop');
      recBtn.removeAttribute('data-primary');
      recBtn.onclick = () => stopper.stop && stopper.stop();
      recBtn.disabled = false;
      mount(res, h('p', { class: 'cue' }, t('your_turn')));
      try {
        const got = await recordTake({ maxMs: sentence ? 9000 : 4000, stopper,
          onLevel: v => { meter.firstChild.style.width = (v * 100).toFixed(0) + '%'; } });
        if (!alive(my)) return;
        meter.firstChild.style.width = '0%';
        const match = heardMatch(target, got.heard);
        if (got.heard.length) LOG.push({ t: Date.now(), kind: 'say', share: match.share, missed: norm(target).split(' ').filter((w, i) => !match.hits[i]) });
        const rows = [];
        if (got.heard.length) rows.push(h('div', { class: 'heard' }, norm(target).split(' ').map((w, i) =>
          h('span', { class: match.hits[i] ? 'ok' : 'miss' }, w + ' '))));
        let mel = null;
        if (sentence) {
          const m = await modelContour(target);
          const u = contour(pitchTrack(got.pcm, got.rate));
          const sc = melodyScore(m, u);
          if (sc) {
            mel = sc.melody; ctx.data.mel = Math.max(ctx.data.mel || 0, mel);
            RUN.mels.push({ s: target, m: mel });
            rows.push(h('div', { class: 'scores' },
              h('div', { class: 'stat' }, h('b', null, sc.melody + '%'), h('span', null, t('melody'))),
              h('div', { class: 'stat' }, h('b', null, sc.pace + '%'), h('span', null, t('pace'))),
              got.heard.length ? h('div', { class: 'stat' }, h('b', null, Math.round(match.share * 100) + '%'), h('span', null, t('words_right'))) : null),
              contourChart(m, u), h('p', { class: 'legend' }, t('mel_how')));
          }
        }
        const mine = new Audio(got.url);
        rows.push(h('div', { class: 'row' }, btn(t('mine'), () => { stopVoice(); mine.muted = MUTED(); mine.play(); }, 'ghost')));
        mount(res, ...rows);
        recBtn.textContent = t('record'); recBtn.onclick = () => take();
        recBtn.classList.remove('primary');
        nextIsMain();
        /* every word heard: solved, so the app moves on by itself (longer for a sentence, to read the melody score) */
        if (got.heard.length && match.share === 1 && alive(my)) autoNext(host, () => alive(my) && done(), sentence ? 2400 : 1200);
      } catch (err) {
        /* only a refused permission turns the mic off; a bad take just asks again */
        const refused = err && ['NotAllowedError', 'SecurityError', 'NotFoundError'].includes(err.name);
        if (refused) { MIC.denied = true; mount(res, h('p', { class: 'note' }, t('mic_denied'))); recBtn.remove(); }
        else { mount(res, h('p', { class: 'note' }, t('try_again'))); recBtn.textContent = t('record'); recBtn.onclick = () => take(); }
        nextIsMain();
      } finally { recording = false; }
    }
    await speakPhase(isSent ? 'ph_shadow' : 'ph_say');
    if (!alive(my)) return;
    await playModel();
    /* once the microphone is allowed, the take starts right after the model; on an iPhone the
       mic only starts from a tap, so there the Record button stays the way in */
    if (alive(my) && !MOBILE && (MIC.stream || MIC.warm) && !MIC.denied) take();
  },

  /* dictation from sound alone: the writing drill */
  /* USE IT: produce a sentence of your own with the word (generative use: the
     effort of producing is what makes a word yours). Checked for a full
     sentence that contains the word; then the model sentence, for comparison. */
  use(host, ctx, my) {
    const { it } = ctx;
    const w = it.en.toLowerCase();
    const fb = h('p', { class: 'note warn' });
    const area = h('textarea', { class: 'answer long', rows: 2, autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', lang: 'en', translate: 'no' });
    let tries = 0;
    const hinted = new Set();   // a form hint is given once; the same sentence sent again is accepted
    const hint = (k, id) => { if (hinted.has(k)) return false; hinted.add(k); fb.textContent = t(id); tries++; area.focus(); return true; };
    const check = () => {
      const v = area.value.trim(); if (!v) return;
      const words = v.split(/\s+/).filter(Boolean);
      /* punctuation inside the word must not block it: "walk-around", "trade-in", "don't" (the simulator's learner got stuck here for good) */
      const flat = x => ' ' + x.toLowerCase().replace(/[^a-z]+/g, ' ').trim() + ' ';
      const has = new RegExp(' ' + flat(w).trim().replace(/ /g, ' ?') + '[a-z]* ').test(flat(v)) || (flat(w).trim().includes(' ') && flat(v).includes(' ' + flat(w).replace(/ /g, '')));
      if (!has) { fb.textContent = t('use_missing', { w: it.en }); tries++; return; }
      if (words.length < 5) { fb.textContent = t('use_short'); tries++; return; }
      /* real feedback on the sentence itself (11/29): it must be yours, and it is written like a sentence */
      if (it.sentence && norm(v) === norm(it.sentence)) { fb.textContent = t('use_own'); tries++; return; }
      if (/^[a-z]/.test(v) && hint('cap', 'use_cap')) return;
      if (!/[.?!]["')\]]?$/.test(v) && hint('end', 'use_end')) return;
      LOG.push({ t: Date.now(), kind: 'use', id: it.id, len: words.length, tries, text: v.slice(0, 120) });
      const sentEl = it.sentence ? sentenceBlock(it.sentence, it.en) : null;
      mount(host, h('div', { class: 'eyebrow ok' }, t('use_ok')),
        h('p', { class: 'sentence', translate: 'no', lang: 'en' }, v), sentEl);
      (sentEl ? sayAlong(it.sentence, sentEl) : Promise.resolve()).then(() => alive(my) && finishItem(host, my, 1600));
    };
    area.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); holdKeyboard(); check(); } });
    mount(host, h('div', { class: 'eyebrow' }, t('ph_use')),
      h('h2', { class: 'q' }, t('use_q', { w: it.en })),
      h('p', { class: 'note' }, t('use_hint')),
      area, fb, h('div', { class: 'actions' }, primary(t('check'), () => { holdKeyboard(); check(); })));
    area.focus();
  },

  write(host, ctx, my) {
    const { it } = ctx; let slow = false, missed = false;
    const play = () => say('en', it.en), playSlow = () => { slow = true; say('en', it.en, true); };
    const fb = h('div', { class: 'fb' });
    const check = v => {
      if (!v.trim()) return;
      if (isRight(v, it.en)) {
        const g = missed ? 1 : slow ? 2 : 3;
        mount(host, h('div', { class: 'eyebrow ok' }, t('right')), wordBlock(it));
        ctx.grade(g, { ok: !missed, w: 1, pat: ctx.data.pat });
        say('en', it.en);
        return afterRight(host, ctx, my, 1200);
      }
      if (!missed) ctx.data.pat = spellPatterns(it.en, v);
      missed = true;
      mount(fb, letterDiff(it.en, v), h('p', { class: 'note' }, t('copy')));
      inp.value = ''; inp.focus();
      say('en', it.en, true);
    };
    const inp = input(check);
    mount(host, h('div', { class: 'eyebrow' }, t('ph_write')), listenRow(play, playSlow), inp, fb,
      picOf(it, 'pic small'), glossOf(it), h('div', { class: 'actions' }, primary(t('check'), () => { holdKeyboard(); check(inp.value); })));
    inp.focus();
    speakPhase('ph_write').then(() => alive(my) && play());
  },

  /* for people who cannot type English yet: build it from letter tiles.
     A wrong tile does not land, so the wrong spelling is never on screen. */
  build(host, ctx, my) {
    const { it } = ctx; const word = it.en.toLowerCase();
    let pos = 0, errors = 0;
    const need = [...word];
    const slots = need.map(c => h('span', { class: c === ' ' ? 'slot gap' : 'slot' }, c === ' ' ? ' ' : ''));
    const pool = need.filter(c => c !== ' ');
    const extra = 'aeioustnrl'.split('').filter(c => !pool.includes(c)).slice(0, 2);
    const tiles = [...pool, ...extra].map(c => ({ c, k: Math.random() })).sort((a, b) => a.k - b.k);
    const skipGaps = () => { while (need[pos] === ' ') pos++; };
    skipGaps();
    const tileEls = tiles.map(tl => {
      const b = h('button', { class: 'tile', translate: 'no' }, tl.c);
      b.onclick = () => {
        if (b.disabled) return;
        if (tl.c === need[pos]) {
          slots[pos].textContent = tl.c; slots[pos].classList.add('filled'); b.disabled = true; pos++; skipGaps();
          if (pos >= need.length) {
            const g = errors === 0 ? 3 : errors <= 2 ? 2 : 1;
            ctx.grade(g, { ok: errors === 0, w: 1 });
            mount(host, h('div', { class: 'eyebrow ok' }, t('right')), wordBlock(it));
            say('en', it.en);
            afterRight(host, ctx, my, 1400);
          }
        } else {
          errors++; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake');
          if (errors % 2 === 0) say('en', it.en, true);
        }
      };
      return b;
    });
    const play = () => say('en', it.en);
    mount(host, h('div', { class: 'eyebrow' }, t('ph_build')), listenRow(play, () => say('en', it.en, true)),
      h('div', { class: 'slots', translate: 'no', style: `grid-template-columns:repeat(${need.length}, minmax(0, 48px))` }, slots), h('div', { class: 'tiles' }, tileEls), picOf(it, 'pic small'), glossOf(it));
    speakPhase('ph_build').then(() => alive(my) && play());
  },

  /* whole-sentence dictation: reading, listening and spelling at once */
  sentence(host, ctx, my) {
    const { it } = ctx; const text = it.kind === 'sent' ? it.en : it.sentence;
    let slow = false;
    const play = () => say('en', text), playSlow = () => { slow = true; say('en', text, true); };
    const area = h('textarea', { class: 'answer long', rows: 3, autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', lang: 'en', translate: 'no' });
    area.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); holdKeyboard(); check(); } });
    const check = () => {
      if (!area.value.trim()) return;
      const d = wordDiff(text, area.value);
      const g = d.share === 1 ? (slow ? 2 : 3) : d.share >= 0.8 ? 2 : 1;
      ctx.grade(g, { ok: g === 3, w: 1, share: d.share });
      const sentEl = sentenceBlock(text, it.kind === 'sent' ? null : it.en);
      mount(host, h('div', { class: 'eyebrow' + (g === 3 ? ' ok' : '') }, g === 3 ? t('right') : t('ph_sentence')), d.el, sentEl);
      sayAlong(text, sentEl).then(() => finishItem(host, my, g === 3 ? 800 : 1600));
    };
    mount(host, h('div', { class: 'eyebrow' }, t('ph_sentence')), listenRow(play, playSlow), area,
      h('div', { class: 'actions' }, primary(t('check'), () => { holdKeyboard(); check(); })));
    area.focus();
    play();
  },

  /* shortcut: see the Spanish word, produce the English one by the rule */
  cog(host, ctx, my) {
    const { it } = ctx; const rule = CONTENT.shortcuts.find(r => r.id === it.rule);
    let missed = false;
    const fb = h('div', { class: 'fb' });
    const check = v => {
      if (!v.trim()) return;
      if (isRight(v, it.en)) {
        ctx.grade(missed ? 1 : 3, { ok: !missed, w: 1, pat: ctx.data.pat });
        mount(host, h('div', { class: 'eyebrow ok' }, t('right')),
          h('div', { class: 'pair' }, h('span', { class: 'es' }, it.es), h('span', { class: 'arrow' }, '→')),
          wordBlock(it, true, false), rule.same_stress ? null : h('p', { class: 'note' }, t('sc_stress')));
        say('en', it.en).then(() => alive(my) && finishItem(host, my, 900));
        return;
      }
      if (!missed) ctx.data.pat = spellPatterns(it.en, v);
      missed = true;
      mount(fb, letterDiff(it.en, v), h('p', { class: 'note' }, t('copy')));
      inp.value = ''; inp.focus(); say('en', it.en);
    };
    const inp = input(check);
    mount(host, h('div', { class: 'eyebrow' }, t('ph_cog')),
      h('div', { class: 'word es', translate: 'no', lang: 'es' }, it.es),
      /* the rule is a hint while new; on review you recall it yourself */
      ctx.e.mode === 'new' ? h('div', { class: 'row' }, chip(rule.es_end + '  →  ' + rule.en_end)) : null,
      inp, fb, h('div', { class: 'actions' }, primary(t('check'), () => { holdKeyboard(); check(inp.value); })));
    inp.focus();
    say('es', it.es);
  },

  /* a life fact comes back as a question: retrieval, not rereading */
  factq(host, ctx, my) {
    const { it } = ctx;
    const tp = CONTENT.topics.find(x => x.id === it.topic);
    const opts = it.a.map((a, i) => ({ a, ok: i === it.correct })).sort(() => Math.random() - 0.5);
    let done = false;
    const pick = (o, el) => {
      if (done) return; done = true;
      el.classList.add(o.ok ? 'right' : 'wrong');
      if (!o.ok) [...host.querySelectorAll('.choice')][opts.findIndex(x => x.ok)].classList.add('right');
      ctx.grade(o.ok ? 3 : 1, { ok: o.ok });
      const sentEl = sentenceBlock(it.en);
      setTimeout(() => {
        if (!alive(my)) return;
        mount(host, h('div', { class: 'eyebrow' + (o.ok ? ' ok' : '') }, o.ok ? t('right') : t('life') + ' · ' + (tp[P.lang] || tp.en)),
          h('div', { class: 'fact' }, sentEl), P.lang === 'es' ? h('p', { class: 'gloss' }, it.es) : null);
        sayAlong(it.en, sentEl).then(() => alive(my) && finishItem(host, my, o.ok ? 600 : 1400));
      }, o.ok ? 500 : 1200);
    };
    const btns = opts.map(o => h('button', { class: 'choice', onclick: ev => pick(o, ev.currentTarget) }, h('b', null, o.a)));
    mount(host, h('div', { class: 'eyebrow' }, t('life') + ' · ' + (tp[P.lang] || tp.en)),
      h('h2', { class: 'q' }, it.q),
      h('div', { class: 'choices' }, btns));
    /* the question is read out; people still learning to read also hear every answer */
    (async () => {
      await say('en', it.q); if (!alive(my) || done) return;
      if (P.level !== 'beginner') return;
      for (let i = 0; i < opts.length; i++) {
        await wait(250); if (!alive(my) || done) return;
        btns[i].classList.add('lit'); await say('en', opts[i].a); btns[i].classList.remove('lit');
        if (!alive(my) || done) return;
      }
    })();
  },

  /* false friend: does the look-alike mean what Spanish says it means? */
  trapq(host, ctx, my) {
    const { it } = ctx;
    const opts = Math.random() < 0.5 ? [it.means, it.es] : [it.es, it.means];
    const pickFn = o => {
      const ok = o === it.means;
      ctx.grade(ok ? 3 : 1, { ok });
      mount(host, h('div', { class: 'eyebrow' + (ok ? ' ok' : '') }, ok ? t('right') : t('trap_title')),
        h('div', { class: 'word mid', translate: 'no' }, it.en),
        h('p', { class: 'lead' }, t('trap_body', { en: it.en, es: it.es, means: it.means })),
        h('p', { class: 'lead' }, t('trap_real', { es: it.es, real: it.real })));
      say('en', it.real).then(() => alive(my) && finishItem(host, my, ok ? 900 : 1800));
    };
    mount(host, h('div', { class: 'eyebrow' }, t('ph_trap')),
      h('div', { class: 'word', translate: 'no', lang: 'en' }, it.en), sayLike(it),
      h('div', { class: 'choices' }, opts.map(o => h('button', { class: 'choice', onclick: () => pickFn(o) }, h('b', null, o)))));
    say('en', it.en);
  },
};

/* ============================ THE READING TEST ============================
   One passage at a grade. Pass = the grade's speed target AND 2 of 3 right.
   Passing your current grade opens the next level; well above target with
   all three right skips one. Beginners hear it first, then read it. */
const WPM_CEILING = 500; // faster than this nobody read it (Brysbaert 2019)
function pickPassage(L) {
  const tries = LOG.filter(x => x.kind === 'read' && x.grade === L.grade).length;
  const unpassed = L.passages.filter(p => !P.passed[p.id]);
  const pool = unpassed.length ? unpassed : L.passages;
  return pool[tries % pool.length];
}
function passageEl(ps) {
  /* tap any word to hear it */
  const spans = wordSpans(ps.text);
  spans.forEach(sp => {
    if (typeof sp === 'string') return;
    sp.addEventListener('click', () => {
      const w = norm(sp.textContent);
      if (clipUrl('en', w, false)) say('en', w); else if (clipUrl('en', w.charAt(0).toUpperCase() + w.slice(1), false)) say('en', w.charAt(0).toUpperCase() + w.slice(1));
    });
  });
  return h('p', { class: 'passage' + (ps.kind === 'lyrics' ? ' lyrics' : ''), translate: 'no', lang: 'en' }, spans);
}
async function readFlow(host, g) {
  const my = RUN.screen;
  const L = CONTENT.levels[g - 1], ps = pickPassage(L);
  const target = P.level === 'beginner' ? L.oral : L.silent;
  const head = () => [h('div', { class: 'eyebrow' }, t('rd_title') + ' · ' + gradeName(g)), h('h2', null, ps.title)];
  /* show the target that will actually be used: out loud if the mic can listen */
  const targetLine = h('p', { class: 'note' }, t('rd_target', { w: SR && !MIC.denied && !MIC.srOff ? L.oral : target }));

  const solo = () => {
    RUN.screen++; const me = RUN.screen;
    const para = passageEl(ps);
    const tooSoon = h('p', { class: 'note warn' });
    const t0 = performance.now();
    mount(host, ...head(), steps(3), h('p', { class: 'note' }, t('rd_solo')), para, tooSoon, h('div', { class: 'actions' }, primary(t('rd_done'), () => {
      if (!alive(me)) return;
      const wpm = Math.round(ps.words / ((performance.now() - t0) / 60000));
      /* faster than anyone reads: they did not read it yet, so keep the clock running */
      if (wpm > WPM_CEILING) { tooSoon.textContent = t('rd_too_soon'); return; }
      questions(wpm);
    })));
    speakPhase('rd_solo');
  };
  /* A retry is a different test: three of the five questions, the ones not
     asked last time first, in random order, with the answers shuffled. */
  const shuffle = arr => arr.map(x => [Math.random(), x]).sort((u, v) => u[0] - v[0]).map(x => x[1]);
  const lastAsked = (LOG.filter(x => x.kind === 'read' && x.pid === ps.id).pop() || {}).asked || [];
  const pool = ps.questions.map((_, i) => i);
  const asked = [...shuffle(pool.filter(i => !lastAsked.includes(i))), ...shuffle(pool.filter(i => lastAsked.includes(i)))].slice(0, 3);
  const QS = shuffle(asked).map(i => {
    const q = ps.questions[i];
    return { q: q.q, opts: shuffle(q.a.map((a, j) => ({ a, ok: j === q.correct }))) };
  });
  const questions = (wpm, qi = 0, c = 0) => {
    RUN.screen++; const me = RUN.screen;
    if (qi >= QS.length) return verdict(wpm, c);
    const q = QS[qi];
    mount(host, h('div', { class: 'eyebrow' }, ps.title + ' · ' + (qi + 1) + ' / ' + QS.length), h('h2', null, q.q),
      h('div', { class: 'choices' }, q.opts.map(o => h('button', { class: 'choice', onclick: ev => {
        if (!alive(me)) return;
        const ok = o.ok;
        ev.currentTarget.classList.add(ok ? 'right' : 'wrong');
        if (!ok) host.querySelectorAll('.choice')[q.opts.findIndex(x => x.ok)].classList.add('right');
        RUN.screen++;
        const run = RUN;
        setTimeout(() => RUN === run && questions(wpm, qi + 1, c + (ok ? 1 : 0)), ok ? 600 : 1300);
      } }, h('b', null, o.a)))));
  };
  /* The measure: if you read it out loud, words right a minute against the
     grade's oral target (the standard fluency measure). Otherwise the silent
     timed read against the silent target. */
  const verdict = (wpm, c) => {
    RUN.screen++; const me = RUN.screen;
    const mode = oral ? 'oral' : 'silent';
    const speed = oral ? oral.wcpm : wpm;
    const tgt = oral ? L.oral : target;
    const tooFast = speed > WPM_CEILING;
    /* no passing by luck: after a try at this level that missed the questions, the next pass needs all
       three right (a pure guesser passed about one test in five, and a simulated learner climbed levels that way) */
    const lastHere = LOG.filter(x => x.kind === 'read' && x.grade === g).pop();
    const needC = lastHere && !lastHere.pass && lastHere.c < 2 ? 3 : 2;
    const pass = !tooFast && speed >= tgt && c >= needC;
    let msg, opened = null;
    if (tooFast) msg = t('rd_too_fast', { w: speed });
    else if (pass && g === P.grade) {
      const jump = speed >= tgt * 1.3 && c === 3 && P.grade <= NLEV - 2 ? 2 : 1;
      if (P.grade >= NLEV) msg = t('rd_top');
      else { P.grade = Math.min(NLEV, P.grade + jump); opened = P.grade; msg = t(jump === 2 ? 'rd_jump' : 'rd_pass', { g: gradeName(P.grade) }); }
    } else if (pass) msg = t('right');
    else if (speed < tgt && c >= needC) msg = t('rd_slow', { w: speed, t: tgt });
    else if (speed < tgt) msg = t('rd_both', { w: speed, t: tgt, c });
    else msg = t('rd_missed', { c });
    /* the line going up: your last try on this same passage, same way of reading */
    const prev = LOG.filter(x => x.kind === 'read' && x.pid === ps.id && (x.mode || 'silent') === mode).pop();
    if (!tooFast) {
      if (pass) P.passed[ps.id] = Math.max(P.passed[ps.id] || 0, speed);
      LOG.push({ t: Date.now(), kind: 'read', pid: ps.id, grade: g, mode, speed, wpm: speed, target: tgt, c, pass, asked, ...(oral || {}) });
      notePracticeNeed(ps, g, speed, tgt, pass, oral && oral.missed);
      RUN.results.push({ id: ps.id, g: pass ? 3 : 2, read: true, wpm: speed });
      if (opened) RUN.opened = opened;
      snapshot(); save();
    }
    const para = passageEl(ps);
    mount(host, h('div', { class: 'eyebrow' + (pass ? ' ok' : '') }, t('rd_title') + ' · ' + gradeName(g)),
      h('div', { class: 'scores' },
        h('div', { class: 'stat big' }, h('b', null, String(speed)), h('span', null, t(oral ? 'rd_wcpm' : 'rd_wpm'))),
        h('div', { class: 'stat big' }, h('b', null, c + '/3'), h('span', null, t('rd_right'))),
        oral ? h('div', { class: 'stat big' }, h('b', null, oral.acc + '%'), h('span', null, t('rd_acc'))) : null),
      h('p', { class: 'note' }, t('rd_target', { w: tgt })),
      prev && !tooFast ? h('p', { class: 'note' }, t(oral ? 'rd_history_oral' : 'rd_history', { a: prev.speed || prev.wpm, b: speed })) : null,
      h('p', { class: 'lead' + (opened ? ' opened' : '') }, msg),
      h('div', { class: 'actions' }, btn(t('rd_model'), () => sayAlong(ps.text, para)), primary(t('next'), () => { stopVoice(); nextEntry(); })),
      para);
    /* the verdict is read, then the app moves on by itself */
    autoNext(host, () => { if (!alive(me)) return; stopVoice(); nextEntry(); }, 4000);
  };

  /* Practice before the test (repeated reading with a model):
     1 listen while the words light up, 2 read it out loud with the mic,
     3 the timed read that counts. */
  const steps = n => h('div', { class: 'steps' }, ['rd_step1', 'rd_step2', 'rd_step3'].map((k, i) =>
    h('span', { class: i + 1 === n ? 'on' : i + 1 < n ? 'past' : '' }, (i + 1) + ' ' + t(k))));
  const listen = async () => {
    RUN.screen++; const me = RUN.screen;
    const para = passageEl(ps);
    mount(host, ...head(), steps(1), targetLine, para,
      h('div', { class: 'actions' }, btn(t('skip'), () => { stopVoice(); aloud(); }, 'ghost'), primary(t('next'), () => { stopVoice(); aloud(); })));
    await speakPhase('rd_listen'); if (!alive(me)) return;
    await sayAlong(ps.text, para);
    if (alive(me)) autoNext(host, () => alive(me) && aloud(), 900);
  };
  const aloud = () => {
    RUN.screen++; const me = RUN.screen;
    if (!SR || MIC.denied || MIC.srOff) return solo();
    const para = passageEl(ps);
    const note = h('p', { class: 'note' }, t('rd_aloud_hint'));
    const res = h('div', { class: 'result' });
    let reader = null, t0 = 0, asked = false;
    const go = primary(t('rd_aloud_go'), () => {
      if (reader) return finish();
      stopVoice();
      t0 = performance.now();
      reader = liveRead(para, err => { if (err === 'not-allowed' || err === 'audio-capture') MIC.denied = true; else MIC.srOff = true; note.textContent = t('rd_aloud_off'); });
      RUN.reader = reader; // so Close can stop the microphone
      go.textContent = t('rd_done');
    });
    const finish = () => {
      if (!alive(me)) return;
      /* the test counts only a full reading: reaching 90% of the words */
      const pk = reader.peek();
      if (pk.failed) { reader.stop(); reader = null; RUN.reader = null; oral = null; return solo(); }
      if (pk.reached > 0 && pk.reached < pk.all * 0.9) {
        if (!asked) { asked = true; note.textContent = t('rd_read_all') + ' ' + t('rd_accept'); note.classList.add('warn'); return; }
        /* a second Done accepts it only past 60% of the passage; less is not a reading */
        if (pk.reached < pk.all * 0.6) { reader.stop(); reader = null; RUN.reader = null; oral = null; return solo(); }
      }
      const r = reader.stop(); reader = null; RUN.reader = null;
      if (r.failed || !r.right) { MIC.denied = MIC.denied || r.failed; return solo(); }
      const min = (performance.now() - t0) / 60000;
      oral = { wcpm: Math.round(r.right / min), acc: Math.round(100 * r.right / r.total), missed: [...para.querySelectorAll('.w.miss')].map(x => norm(x.textContent).split(' ')[0]).filter(Boolean) };
      note.textContent = t('rd_tap_missed');
      mount(res, h('div', { class: 'scores' },
        h('div', { class: 'stat big' }, h('b', null, String(oral.wcpm)), h('span', null, t('rd_wcpm'))),
        h('div', { class: 'stat big' }, h('b', null, oral.acc + '%'), h('span', null, t('rd_acc')))));
      /* reading it out loud was the test: go straight to the questions */
      go.textContent = t('next'); go.onclick = () => questions(null);
      autoNext(host, () => alive(me) && questions(null), 2000);
    };
    mount(host, ...head(), steps(2), note, para, res,
      h('div', { class: 'actions' }, btn(t('skip'), () => {
        /* skipping means the silent timed read is the test, not a half-done oral one */
        if (reader) { reader.stop(); reader = null; RUN.reader = null; }
        oral = null; solo();
      }, 'ghost'), go));
  };
  let oral = null;
  if (P.level === 'beginner' || !SEEN['read:' + ps.id]) { SEEN['read:' + ps.id] = true; save(); listen(); }
  else {
    /* seen it before: the listen step is optional */
    mount(host, ...head(), steps(1), targetLine,
      h('div', { class: 'actions' }, btn(t('rd_step1'), () => listen(), 'ghost'), primary(t('rd_step2'), () => aloud())));
  }
}

/* ============================ TEACHING CARDS ============================ */
async function introCard(host, e) {
  const my = RUN.screen;
  const next = () => { SEEN[e.intro + ':' + (e.key || '')] = true; if (e.intro === 'rule') SEEN['rule:' + e.key] = true; if (e.intro === 'melody') SEEN.melody = true; save(); nextEntry(); };
  const nb = primary(t('next'), next);
  if (e.intro === 'rule') {
    const r = CONTENT.shortcuts.find(x => x.id === e.key);
    const pairs = r.items.map(id => ITEMS[id]);
    mount(host, h('div', { class: 'eyebrow' }, t('sc_title')),
      h('h1', { class: 'rule', translate: 'no' }, r.es_end, h('span', { class: 'arrow' }, ' → '), r.en_end),
      h('p', { class: 'lead' }, t('sc_body', { a: r.es_end, b: r.en_end })),
      h('div', { class: 'pairs', translate: 'no' }, pairs.map(p => h('button', { class: 'pairrow', onclick: () => say('en', p.en) },
        h('span', { class: 'es' }, p.es), h('span', { class: 'en' }, p.en), h('span', { class: 'rs' }, sayLike(p))))),
      r.note ? h('p', { class: 'note' }, P.lang === 'es' && r.note_es ? r.note_es : r.note) : null,
      r.same_stress ? null : h('p', { class: 'note' }, t('sc_stress')),
      h('div', { class: 'actions' }, nb));
    for (const p of pairs.slice(0, 3)) {
      if (!alive(my)) return; await say('es', p.es); if (!alive(my)) return; await wait(200); if (!alive(my)) return; await say('en', p.en); await wait(300); if (!alive(my)) return;
    }
  } else if (e.intro === 'soundwords') {
    /* after a Sounds of English video: the lesson's pattern, on real words */
    const L = CONTENT.sounds.find(x => x.n === e.key);
    const ids = RUN.q.filter(x => x.id).map(x => ITEMS[x.id]).filter(Boolean);
    mount(host, h('div', { class: 'eyebrow' }, t('so_lesson', { n: L.n })),
      h('h2', null, P.lang === 'es' ? L.es : L.title),
      h('p', { class: 'lead' }, t('so_words', { p: L.pattern_name[P.lang] || L.pattern_name.en })),
      h('div', { class: 'tiles', translate: 'no', lang: 'en' }, ids.map(w => h('button', { class: 'linkish', onclick: () => say('en', w.en) }, w.en))),
      h('div', { class: 'actions' }, nb));
    for (const w of ids.slice(0, 3)) { if (!alive(my)) return; await say('en', w.en); await wait(250); }
  } else if (e.intro === 'fix') {
    /* the coach steps in after a game: the pattern you missed, on the words you missed */
    const words = (e.ids || []).map(id => ITEMS[id]).filter(Boolean);
    mount(host, h('div', { class: 'eyebrow' }, t('fix_eyebrow')),
      h('h2', null, e.key ? t('pat_' + e.key) : t('fix_words')),
      h('p', { class: 'lead' }, e.key ? t('fx_spelling_' + e.key) : t('fix_words_sub')),
      h('div', { class: 'tiles', translate: 'no', lang: 'en' }, words.map(w => h('button', { class: 'linkish', onclick: () => say('en', w.en) }, markPattern(w.en, e.key)))),
      h('p', { class: 'note' }, t('fix_tap')),
      h('div', { class: 'actions' }, nb));
    for (const w of words.slice(0, 3)) { if (!alive(my)) return; await say('en', w.en); await wait(250); }
  } else if (e.intro === 'trap') {
    const it = ITEMS[e.key];
    mount(host, h('div', { class: 'eyebrow' }, t('trap_title')),
      h('div', { class: 'traphead', translate: 'no' }, h('div', { class: 'word mid' }, it.en), h('div', { class: 'word mid es' }, it.es)),
      h('p', { class: 'lead' }, t('trap_body', { en: it.en, es: it.es, means: it.means })),
      h('p', { class: 'lead' }, t('trap_real', { es: it.es, real: it.real })),
      h('div', { class: 'actions' }, nb));
    await say('en', it.en); if (alive(my)) { await wait(300); if (!alive(my)) return; await say('en', it.real); }
  } else if (e.intro === 'fact') {
    /* a life fact: read it while it is spoken, meaning below for Spanish speakers */
    const it = ITEMS[e.key];
    const tp = CONTENT.topics.find(x => x.id === it.topic);
    const sentEl = sentenceBlock(it.en);
    mount(host, h('div', { class: 'eyebrow' }, t('life') + ' · ' + (tp[P.lang] || tp.en)),
      h('div', { class: 'fact' }, sentEl),
      P.lang === 'es' ? h('p', { class: 'gloss' }, it.es) : null,
      h('div', { class: 'actions' }, btn(t('replay'), () => sayAlong(it.en, sentEl)), nb));
    await sayAlong(it.en, sentEl);
    if (alive(my) && P.level === 'beginner' && P.lang === 'es') { await wait(300); if (!alive(my)) return; await say('es', it.es); }
  } else if (e.intro === 'melody') {
    const exF = CONTENT.sentences.map(id => ITEMS[id]).find(x => x.pattern === 'fall');
    const exR = CONTENT.sentences.map(id => ITEMS[id]).find(x => x.pattern === 'rise');
    /* the real pitch of each example, measured from the voice clip */
    const fall = h('div', { class: 'arrowline' }), rise = h('div', { class: 'arrowline' });
    modelContour(exF.en).then(m => m && fall.append(contourChart(m, null))).catch(() => {});
    modelContour(exR.en).then(m => m && rise.append(contourChart(m, null))).catch(() => {});
    mount(host, h('div', { class: 'eyebrow' }, t('mel_title')),
      h('div', { class: 'melrow' }, fall, h('div', null, h('p', { class: 'lead' }, t('mel_fall')),
        h('button', { class: 'linkish', onclick: () => say('en', exF.en) }, exF.en))),
      h('div', { class: 'melrow' }, rise, h('div', null, h('p', { class: 'lead' }, t('mel_rise')),
        h('button', { class: 'linkish', onclick: () => say('en', exR.en) }, exR.en))),
      h('div', { class: 'actions' }, nb));
    if (P.level === 'beginner') { await say(P.lang, t('mel_fall')); if (!alive(my)) return; }
    await say('en', exF.en); if (!alive(my)) return; await wait(300); if (!alive(my)) return;
    if (P.level === 'beginner') { await say(P.lang, t('mel_rise')); if (!alive(my)) return; }
    await say('en', exR.en);
  } else if (e.intro === 'sound') {
    const g = CONTENT.starter.find(x => x.id === e.key);
    const ws = g.words.map(id => ITEMS[id]);
    mount(host, h('div', { class: 'eyebrow' }, t('ph_learn')),
      h('div', { class: 'word hl-big', translate: 'no' }, g.letters.replace('_', ' … ')),
      h('p', { class: 'lead' }, g[P.lang] || g.en),
      h('div', { class: 'pairs', translate: 'no' }, ws.map(w => h('button', { class: 'pairrow', onclick: () => say('en', w.en) },
        h('span', { class: 'en' }, patternWord(w)), h('span', { class: 'es' }, P.lang === 'es' ? w.es : '')))),
      h('div', { class: 'actions' }, btn(t('replay'), () => say(P.lang, g[P.lang] || g.en)), nb));
    await say(P.lang, g[P.lang] || g.en);
    for (const w of ws) { if (!alive(my)) return; await wait(250); if (!alive(my)) return; await say('en', w.en); }
  }
  /* the card has been read out: the app moves on by itself; Next is still there for the impatient */
  if (alive(my)) autoNext(host, () => alive(my) && next(), 1600);
}

/* ============================ END (peak-end) ============================ */
function endScreen(r) {
  const graded = r.results.length;
  const first = r.results.filter(x => x.g >= 3).length;
  const covD = coverage() - r.covBefore, ownD = ownedIds().length - r.ownedBefore;
  /* the best moment: highest melody, else the longest run, else the rarest word written from sound */
  let best = null;
  const topMel = r.mels.reduce((a, b) => (!a || b.m > a.m ? b : a), null);
  const topRead = r.results.filter(x => x.read && x.g >= 3).sort((a, b) => b.wpm - a.wpm)[0];
  if (r.opened) best = t('best_open', { g: gradeName(r.opened) });
  else if (topRead) best = t('best_read', { w: topRead.wpm, s: CONTENT.levels.flatMap(L => L.passages).find(p => p.id === topRead.id).title });
  else if (topMel && topMel.m >= 60) best = t('best_mel', { n: topMel.m, s: topMel.s });
  else if (r.bestStreak >= 4) best = t('best_run', { n: r.bestStreak });
  else {
    const hard = r.results.filter(x => x.g >= 3 && x.w).map(x => ITEMS[x.id]).sort((a, b) => (a.freq || 1) - (b.freq || 1))[0];
    if (hard) best = t('best_hard', { w: hard.en });
  }
  if (P.level === 'beginner') say(P.lang, t('end_title'));
  const nextDue = Object.values(CARDS).reduce((m, c) => Math.min(m, c.due), Infinity);
  const days = Math.ceil((nextDue - Date.now()) / FSRS.DAY);
  /* the coach steps in: misses that share a pattern become a two-minute fix, offered now */
  const fix = runStruggle(r);
  screen(h('div', { class: 'eyebrow' }, t('end_title')),
    best ? h('div', { class: 'card best' }, h('div', { class: 'eyebrow' }, t('end_best')), h('p', { class: 'lead' }, best)) : null,
    r.sound ? h('p', { class: 'lead' + (r.sound.p >= 80 ? ' opened' : '') }, t(r.sound.p >= 80 ? 'so_mastered' : 'so_review', { n: r.sound.n, p: r.sound.p })) : null,
    fix ? h('div', { class: 'card week' }, h('div', { class: 'eyebrow' }, t('fix_eyebrow')),
      h('p', { class: 'lead' }, fix.pat ? t('fix_why_pat', { n: fix.n, p: t('pat_' + fix.pat) }) : t('fix_why', { n: fix.n })),
      h('div', { class: 'actions' }, primary(t('fix_go'), () => startFix(fix)))) : null,
    h('div', { class: 'hero' },
      h('div', { class: 'stat big' }, h('b', null, graded ? Math.round(100 * first / graded) + '%' : '·'), h('span', null, t('end_first'))),
      /* the last screen shows gains; a slip (a word dropping below a week) shows the total instead */
      h('div', { class: 'stat big' }, h('b', null, ownD > 0 ? '+' + ownD : String(ownedIds().length)), h('span', null, t('owned'))),
      covD >= 0.00005
        ? h('div', { class: 'stat big' }, h('b', null, '+' + pct(covD, 2) + '%'), h('span', null, t('end_cov')))
        : h('div', { class: 'stat big' }, h('b', null, String(graded)), h('span', null, t('end_items')))),
    h('p', { class: 'note' }, t('done_today', { w: whenNext() })),
    h('div', { class: 'actions' }, fix ? btn(t('next'), () => { TAB = 'today'; render(); }, 'ghost') : primary(t('next'), () => { TAB = 'today'; render(); })));
}

/* ============================ WORDS ============================ */
let WFILTER = 'all';
function wordsScreen() {
  const groups = [['all', t('w_filter_all')], ...P.inds.map(id => { const x = CONTENT.industries.find(i => i.id === id); return ['ind:' + id, x[P.lang] || x.en]; }),
    ...(P.lang === 'es' ? [['cog', t('sc_title')], ['trap', t('trap_title')]] : []), ['fact', t('life')], ['sent', t('melody')], ['core', t('w_top')]];
  const pass = it => WFILTER === 'all' ? true : WFILTER === 'fact' ? it.kind === 'fact' : WFILTER === 'cog' ? it.kind === 'cog' : WFILTER === 'trap' ? it.kind === 'trap'
    : WFILTER === 'sent' ? it.kind === 'sent' : WFILTER === 'core' ? !!it.rank : (it.src || []).includes(WFILTER);
  const now = Date.now();
  const rows = Object.keys(CARDS).map(id => ITEMS[id]).filter(Boolean).filter(pass)
    .sort((a, b) => CARDS[b.id].last - CARDS[a.id].last);
  screen(
    h('div', { class: 'row filters' }, groups.map(([k, l]) => h('button', { class: 'chip' + (WFILTER === k ? ' on' : ''), onclick: () => { WFILTER = k; render(); } }, l))),
    h('div', { class: 'list' }, rows.slice(0, 400).map(it => {
      const c = CARDS[it.id], r = FSRS.retrievability(c, now);
      const days = Math.max(0, Math.round((c.due - now) / FSRS.DAY));
      return h('button', { class: 'wrow', onclick: () => say('en', it.en) },
        h('span', { class: 'w', translate: 'no' }, it.en),
        h('span', { class: 'g' }, it.kind === 'trap' ? '≠ ' + it.es : P.lang === 'es' ? (it.es || '') : (it.say || '')),
        h('span', { class: 'sbar', title: t('w_strength') }, h('i', { style: `width:${Math.round(r * 100)}%` + (owns(it.id) ? '' : ';opacity:.55') })),
        h('span', { class: 'd' }, days === 0 ? '·' : days + 'd'));
    })));
}

/* ============================ PROGRESS ============================ */
function lineChart(vals, fmt, cls = '') {
  const Wd = 600, Ht = 160, pad = 18;
  if (vals.length < 2) vals = [vals[0] || 0, vals[0] || 0];
  const lo = Math.min(...vals), hi = Math.max(...vals, lo + 1e-9);
  const x = i => pad + i * (Wd - 2 * pad) / (vals.length - 1);
  const y = v => Ht - pad - (v - lo) / (hi - lo || 1) * (Ht - 2 * pad);
  const d = vals.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ');
  return s('svg', { viewBox: `0 0 ${Wd} ${Ht}`, class: 'chart ' + cls },
    s('path', { d, class: 'line' }),
    s('circle', { cx: x(vals.length - 1), cy: y(vals[vals.length - 1]), r: 5, class: 'dot' }),
    s('text', { x: Wd - pad, y: 14, 'text-anchor': 'end', class: 'lab' }, fmt(vals[vals.length - 1])),
    s('text', { x: pad, y: Ht - 4, class: 'lab dim' }, fmt(vals[0])));
}
function progressScreen() {
  const keys = Object.keys(DAYS).sort().filter(k => DAYS[k].n > 0 || DAYS[k].owned);
  const covs = keys.map(k => DAYS[k].cov || 0), owns = keys.map(k => DAYS[k].owned || 0);
  const writes = LOG.filter(e => e.w);
  const firstHalf = writes.slice(0, 20), lastHalf = writes.slice(-20);
  const acc = a => a.length ? Math.round(100 * a.filter(e => e.g >= 3).length / a.length) : null;
  const mels = LOG.filter(e => e.mel != null).map(e => e.mel);
  /* forecast from the last 7 practice days */
  const recent = keys.slice(-7);
  const perDay = recent.length > 1 ? (DAYS[recent[recent.length - 1]].owned - DAYS[recent[0]].owned) / (recent.length - 1) : 0;
  /* simple (his 10/30 word): three numbers, one line, one sentence */
  const all = LOG.filter(x => x.kind === 'read');
  const oralMode = all.some(x => x.mode === 'oral');
  const reads = all.filter(x => (x.mode || 'silent') === (oralMode ? 'oral' : 'silent'));
  const sounds = (P.sounds && P.sounds.done || []).length;
  const line = reads.length > 1
    ? [h('div', { class: 'eyebrow' }, t('p_speed')), lineChart(reads.map(x => x.speed || x.wpm), v => Math.round(v) + ' ' + t(oralMode ? 'rd_wcpm' : 'rd_wpm'))]
    : owns.length > 1 ? [h('div', { class: 'eyebrow' }, t('owned')), lineChart(owns, v => String(Math.round(v)))] : null;
  const speedLine = P.speedBest ? t('p_speedcheck', { w: P.speedLast || P.speedBest, b: P.speedBest }) : null;
  const sentence = perDay > 0 ? t('p_forecast', { n: Math.round(perDay * 30) }) : writes.length >= 10 && acc(lastHalf) > acc(firstHalf) ? t('p_write') + ': ' + acc(firstHalf) + '% → ' + acc(lastHalf) + '%' : t(keys.length === 1 ? 'p_sessions_1' : 'p_sessions_n', { n: keys.length });
  screen(
    P.name ? h('div', { class: 'eyebrow' }, t('p_of', { n: P.name })) : null,
    helpCard(),
    h('div', { class: 'card' },
      h('div', { class: 'hero' },
        h('div', { class: 'stat big' }, h('b', null, P.grade + ' / ' + NLEV), h('span', null, t('p_grade'))),
        h('div', { class: 'stat big' }, h('b', null, sounds + ' / ' + CONTENT.sounds.length), h('span', null, t('p_sounds'))),
        h('div', { class: 'stat big' }, h('b', null, String(ownedIds().length)), h('span', null, t('owned')))),
      line,
      speedLine ? h('p', { class: 'note' }, speedLine) : null,
      h('p', { class: 'note' }, sentence)));
}
/* WHERE YOU NEED HELP (his 11/29 word: "the app is smart enough to know where the learner needs more help
   in and what areas"). The coach already scores six skills from everything the learner does and steers the
   daily practice; this card says it out loud: the one or two weakest areas, each with its number, what the
   app is doing about it, and a button that practises exactly that. Sound lessons count too: a lesson whose
   practice answers come out under 80% is an area. */
function needs() {
  const { s } = skills(Date.now() - 30 * 864e5), out = [];
  const sp = {};
  for (const x of LOG) if (x.kind === 'soundpractice' && x.of) { const r = sp[x.n] = sp[x.n] || { right: 0, of: 0 }; r.right += x.right; r.of += x.of; }
  const weakL = Object.entries(sp).map(([n, r]) => ({ n: +n, v: r.right / r.of, of: r.of })).filter(x => x.of >= 10 && x.v < 0.8).sort((a, b) => a.v - b.v)[0];
  if (weakL) out.push({ kind: 'sound', v: weakL.v, n: weakL.n });
  for (const [name, x] of Object.entries(s)) if (x.v != null && x.v < 0.85) out.push({ kind: name, v: x.v });
  const strong = Object.entries(s).filter(([, x]) => x.v != null && x.v >= 0.85).sort((a, b) => b[1].v - a[1].v)[0];
  const seen = Object.values(s).some(x => x.v != null) || Object.keys(sp).length > 0;
  return { weak: out.sort((a, b) => a.v - b.v).slice(0, 2), strong: strong ? { kind: strong[0], v: strong[1].v } : null, seen };
}
function startFocus(nd) {
  const now = Date.now(), byWeak = (a, b) => FSRS.retrievability(CARDS[a], now) - FSRS.retrievability(CARDS[b], now);
  const mine = pass => Object.keys(CARDS).filter(id => ITEMS[id] && pass(ITEMS[id])).sort(byWeak);
  const review = ids => startRun(decorate(ids.map(id => ({ id, mode: 'review', focus: true }))));
  if (nd.kind === 'sound') return startPractice(nd.n, Math.floor(Math.random() * PRACTICE_N));
  if (nd.kind === 'spelling') {
    /* the words this learner actually misspelled, newest first; then other words with the same pattern */
    const pat = topPattern();
    const missed = [...new Set(LOG.filter(x => x.w && x.g < 3 && ITEMS[x.id] && x.t > now - 30 * 864e5 && (!pat || (x.pat || []).includes(pat) || patternOf(ITEMS[x.id].en, pat))).reverse().map(x => x.id))];
    const ids = [...new Set([...missed, ...mine(it => it.kind === 'word' && (!pat || patternOf(it.en, pat)))])].slice(0, 5);
    if (ids.length >= 2) return startFix({ pat, n: ids.length, ids });
  }
  if (nd.kind === 'pronunciation') { const ids = topStumbles(5).map(it => it.id); if (ids.length >= 2) return startFix({ pat: null, n: ids.length, ids }); }
  if (nd.kind === 'speed' && canRead()) return startRun([P.practice ? { practice: true } : { dread: true }]);
  if (nd.kind === 'comprehension' && canRead()) return startRun([{ read: P.grade }]);
  if (nd.kind === 'meaning') { const ids = mine(it => ['trap', 'fact'].includes(it.kind)).slice(0, 5); if (ids.length) return review(ids); }
  if (nd.kind === 'melody') { const ids = mine(it => it.kind === 'sent').slice(0, 3); if (ids.length) return review(ids); }
  const q = buildSession(); if (q.length) startRun(q);
}
function helpCard() {
  const nd = needs();
  const area = x => x.kind === 'sound' ? t('ar_sound', { n: x.n }) : t('ar_' + x.kind);
  const what = x => x.kind === 'sound' ? (() => { const L = CONTENT.sounds.find(l => l.n === x.n); return P.lang === 'es' ? L.es : L.title; })()
    : x.kind === 'spelling' && topPattern() ? t('fx_spelling_' + topPattern()) : t('fx_' + x.kind);
  return h('div', { class: 'card help' },
    h('div', { class: 'eyebrow' }, t('p_help')),
    !nd.seen ? h('p', { class: 'note' }, t('p_help_empty'))
      : !nd.weak.length ? h('p', { class: 'lead' }, t('p_help_none'))
      : nd.weak.map(x => h('div', { class: 'need' },
          h('div', { class: 'row between' }, h('b', null, area(x)), h('span', { class: 'note' }, Math.round(x.v * 100) + '%')),
          h('div', { class: 'lbar' }, h('i', { style: `width:${Math.round(x.v * 100)}%` })),
          h('p', { class: 'note' }, what(x)),
          h('div', { class: 'actions' }, btn(t('p_help_go'), () => startFocus(x), 'ghost')))),
    nd.strong ? h('p', { class: 'note focus' }, t('p_strong', { a: area(nd.strong), p: Math.round(nd.strong.v * 100) })) : null);
}
/* reading level and speed, one point per reading test */
function readingCard() {
  const all = LOG.filter(x => x.kind === 'read');
  const oralMode = all.some(x => x.mode === 'oral');
  const reads = all.filter(x => (x.mode || 'silent') === (oralMode ? 'oral' : 'silent'));
  return h('div', { class: 'card' },
    h('div', { class: 'eyebrow' }, t('p_grade')),
    h('div', { class: 'stat big' }, h('b', null, gradeName(P.grade)), h('span', null, t('p_grade'))),
    reads.length > 1 ? [h('div', { class: 'eyebrow' }, t('p_speed')), lineChart(reads.map(x => x.speed || x.wpm), v => Math.round(v) + ' ' + t(oralMode ? 'rd_wcpm' : 'rd_wpm'))]
      : h('p', { class: 'note' }, t('p_empty')));
}

/* ============================ COACH SYNC ============================
   His 10/31 ask: "when i send the app to my brother and he makes a user name i can
   track his progress on my side". Only a learner who opened a coach link (?coach=id)
   and gave a name sends anything: a small summary after each session, to the coach's
   Cloudflare worker. No audio, no typed sentences. The coach reads it on coach.html. */
const SYNC_URL = 'https://reading-lab-sync.likewater.workers.dev';
try {
  const c = Q.get('coach'), k = Q.get('k');
  if (c && /^[a-z0-9-]{2,40}$/.test(c)) localStorage.setItem('rl.coach', c);
  if (k && /^[A-Za-z0-9]{8,64}$/.test(k)) localStorage.setItem('rl.enrol', k);   // the coach's sign-up code, sent only with the first sync
} catch {}
const COACH = () => { try { return localStorage.getItem('rl.coach'); } catch { return null; } };
let lastSync = 0;
/* ACTIVE MINUTES (his 10/31 word: "i jsut want to be able to know if hes using the app 10mins a day"):
   a second counts when the app is on screen AND the learner touched, typed or scrolled in the
   last minute, or a lesson video / the voice is playing. A phone left open on the table stops
   counting after a minute. Stored per local day in DAYS[day].sec. */
let lastInput = 0;
for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll']) addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true, capture: true });
const mediaPlaying = () => (typeof SOUND !== 'undefined' && SOUND && SOUND.ready && SOUND.yt && SOUND.yt.getPlayerState && SOUND.yt.getPlayerState() === 1) || (VOICE.el && !VOICE.el.paused);
let activeTick = 0;
setInterval(() => {
  if (!P || document.visibilityState !== 'visible') return;
  if (Date.now() - lastInput > 60000 && !mediaPlaying()) return;
  const d = today(); DAYS[d] = DAYS[d] || { n: 0, first: 0, graded: 0, mel: [] };
  DAYS[d].sec = (DAYS[d].sec || 0) + 5;
  if (++activeTick % 6 === 0) save();                 // every 30 s
  if (activeTick % 60 === 0) syncNow(true);           // every 5 active minutes, so the coach sees today live
}, 5000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && P) { save(); syncNow(true); } });
const minutesOn = d => Math.round(((DAYS[d] && DAYS[d].sec) || 0) / 60);
function syncSummary() {
  const reads = LOG.filter(x => x.kind === 'read' && x.speed);
  const says = LOG.filter(x => x.kind === 'say' && x.share != null).slice(-30);
  const todayKey = today(), todayLog = LOG.filter(x => today(new Date(x.t)) === todayKey);
  const weak = weakest(2), pat = topPattern();
  return {
    lang: P.lang, kind: P.level, level: P.grade, placed: P.placed || null, of: NLEV,
    soundsDone: (P.sounds && P.sounds.done || []).length, soundScores: (P.sounds && P.sounds.score) || {}, soundPrac: (P.sounds && P.sounds.prac) || {},
    owned: ownedIds().length, days: Object.keys(DAYS).filter(k => DAYS[k].n > 0).length, created: P.created,
    bestSpeed: reads.length ? Math.max(...reads.map(x => x.speed)) : null,
    reads: reads.slice(-10).map(x => ({ t: x.t, speed: x.speed, target: x.target, pass: !!x.pass, level: x.grade })),
    sayRight: says.length ? Math.round(100 * says.reduce((p, x) => p + x.share, 0) / says.length) : null,
    answersToday: todayLog.filter(x => x.g != null).length, minutesToday: minutesOn(todayKey),
    /* the last 14 local days, real active minutes */
    minutes: Array.from({ length: 14 }, (_, i) => { const d = today(new Date(Date.now() - (13 - i) * 864e5)); return { d, m: minutesOn(d) }; }),
    focus: weak.map(w => w === 'spelling' && pat ? t('fx_spelling_' + pat) : t('fx_' + w)),
    stumbles: topStumbles(6).map(it => it.en), lastActive: LOG.length ? LOG[LOG.length - 1].t : P.created,
  };
}
function syncNow(force) {
  if (!SYNC_URL || !P || !P.coach || !P.uid || !P.name || !P.tok) return;
  if (!force && Date.now() - lastSync < 10 * 60e3) return;
  lastSync = Date.now();
  try {
    fetch(SYNC_URL + '/p', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coach: P.coach, uid: P.uid, tok: P.tok, enrol: (() => { try { return localStorage.getItem('rl.enrol') || undefined; } catch { return undefined; } })(), name: P.name, data: syncSummary() }) }).catch(() => {});
  } catch {}
}

/* ============================ MIC TEST ============================
   One screen that says exactly what is wrong: no permission, no sound reaching
   the mic, or sound but no words recognised. Live level bar + what it heard. */
async function micTest() {
  stopVoice();
  const meter = h('div', { class: 'meter' }, h('i'));
  const heardEl = h('p', { class: 'lead' }, '…');
  const verdict = h('p', { class: 'note focus' }, t('mt_say'));
  const close = () => { stop(); TAB = 'today'; render(); };
  screen(h('div', { class: 'eyebrow' }, t('mt_title')), h('h2', null, t('mt_say')), meter, heardEl, verdict,
    h('div', { class: 'actions' }, btn(t('mt_again'), () => { stop(); micTest(); }, 'ghost'), primary(t('close_x'), close)));
  let stream = null, iv = null, r = null, peak = 0, words = '';
  let dead = false;
  const stop = () => { dead = true; clearInterval(iv); try { r && r.stop(); } catch {} if (stream) stream.getTracks().forEach(x => x.stop()); if (micTest.stop === stop) micTest.stop = null; };
  micTest.stop = stop;
  if (MOBILE) {
    /* a phone cannot show a level meter and recognise speech at once: test the part the app uses */
    meter.style.display = 'none';
    if (!SR) { verdict.textContent = t('mt_nosr'); return; }
    let blocked = false;
    r = new SR(); r.lang = 'en-US'; r.continuous = false; r.interimResults = true;
    r.onresult = e => { words = [...e.results].map(x => x[0].transcript).join(' ').trim(); heardEl.textContent = words || '…'; };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { blocked = true; verdict.textContent = t('mt_denied'); } };
    const judge = () => { if (dead) return; verdict.textContent = blocked ? t('mt_denied') : words ? t('mt_ok') : t('mt_nowords'); if (words) { MIC.denied = false; MIC.srOff = false; } stop(); };
    r.onend = judge;
    try { r.start(); } catch { verdict.textContent = t('mt_nowords'); return; }
    setTimeout(judge, 9000);
    return;
  }
  if (!micPossible()) { verdict.textContent = t('mt_nosr'); return; }
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } }); }
  catch (e) { verdict.textContent = t('mt_denied'); MIC.denied = true; return; }
  if (dead) { stream.getTracks().forEach(x => x.stop()); return; }   // closed while the permission box was up
  MIC.denied = false; MIC.srOff = false;
  const ctx = audioCtx(); if (ctx.state === 'suspended') await ctx.resume();
  const an = ctx.createAnalyser(); an.fftSize = 1024; ctx.createMediaStreamSource(stream).connect(an);
  const buf = new Float32Array(an.fftSize);
  iv = setInterval(() => { an.getFloatTimeDomainData(buf); let e = 0; for (const x of buf) e += x * x; const rms = Math.sqrt(e / buf.length); peak = Math.max(peak, rms); meter.firstChild.style.width = Math.min(100, rms * 1400) + '%'; }, 60);
  if (SR) {
    r = new SR(); r.lang = 'en-US'; r.continuous = true; r.interimResults = true;
    r.onresult = e => { words = [...e.results].map(x => x[0].transcript).join(' ').trim(); heardEl.textContent = words || '…'; };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') verdict.textContent = t('mt_denied'); };
    try { r.start(); } catch {}
  }
  setTimeout(() => {
    if (dead) return;
    verdict.textContent = words ? t('mt_ok') : peak < 0.015 ? t('mt_quiet') : SR ? t('mt_nowords') : t('mt_nosr');
    stop();
  }, 8000);
}

/* ============================ PROFILE ============================ */
function openProfile() {
  const close = () => { dlg.remove(); render(); };
  const opt = (label, on, fn) => h('button', { class: 'chip' + (on ? ' on' : ''), onclick: () => { fn(); save(); dlg.remove(); openProfile(); } }, label);
  const dlg = h('div', { class: 'overlay', onclick: e => { if (e.target === dlg) close(); } },
    h('div', { class: 'panel' },
      h('div', { class: 'row between' }, h('h2', null, t('profile')), btn(t('close_x'), close, 'ghost small')),
      h('div', { class: 'eyebrow' }, t('pf_name')),
      (() => { const inp = h('input', { class: 'answer', type: 'text', autocomplete: 'given-name', maxlength: 40, placeholder: t('nm_ph'), value: P.name || '', 'data-enter': '1' });
        const keep = () => { const v = inp.value.trim(); if (v !== (P.name || '')) { P.name = v || undefined; save(); if (P.coach) syncNow(true); } };
        inp.addEventListener('change', keep); inp.addEventListener('blur', keep); return inp; })(),
      /* more than one person on this phone or computer: each has their own progress */
      h('div', { class: 'eyebrow' }, t('pf_people')),
      h('div', { class: 'row' }, PEOPLE.list().filter(x => x.started || x.me).map(x => h('button', { class: 'chip' + (x.me ? ' on' : ''), onclick: () => { if (!x.me) { save(); PEOPLE.go(x.id); } } }, x.name || t('pf_person', { n: x.n }))),
        h('button', { class: 'chip', onclick: () => { save(); PEOPLE.add(); } }, '+ ' + t('pf_add'))),
      h('div', { class: 'eyebrow' }, t('pf_lang')),
      h('div', { class: 'row' }, opt('Español', P.lang === 'es', () => P.lang = 'es'), opt('English', P.lang === 'en', () => P.lang = 'en')),
      h('div', { class: 'eyebrow' }, t('pf_level')),
      h('div', { class: 'row' }, opt(t('pf_reader'), P.level === 'reader', () => P.level = 'reader'),
        opt(t('pf_beginner'), P.level === 'beginner', () => P.level = 'beginner')),
      h('div', { class: 'eyebrow' }, t('pf_ind')),
      h('div', { class: 'row' }, CONTENT.industries.map(ind => opt(ind[P.lang] || ind.en, P.inds.includes(ind.id), () => {
        const i = P.inds.indexOf(ind.id);
        if (i >= 0) P.inds.splice(i, 1); else { P.inds.push(ind.id); if (P.inds.length > 2) P.inds.shift(); }
      }))),
      P.coach ? h('p', { class: 'note' }, t('nm_shared', { n: P.name })) : null,
      h('div', { class: 'eyebrow' }, t('mt_title')),
      h('div', { class: 'row' }, btn(t('mt_go'), () => { dlg.remove(); micTest(); }, 'ghost small')),
      h('div', { class: 'row danger' }, btn(t('pf_reset'), () => {
        if (!confirm(t('pf_reset_q'))) return;
        store.wipe(); P = null; CARDS = {}; LOG = []; DAYS = {}; SEEN = {}; OB = null; dlg.remove(); render();
      }, 'ghost small'))));
  document.body.appendChild(dlg);
}

/* ============================ BOOT ============================ */
if (Q.has('reset')) { store.wipe(); P = null; CARDS = {}; LOG = []; DAYS = {}; SEEN = {}; }
/* the old app-wide Sound off switch is gone: nobody stays silenced by a choice they can no longer see */
try { if (store.get('soundOff', false)) store.set('soundOff', false); } catch {}
if (P) {
  P.grade = P.grade || 1; P.passed = P.passed || {};
  P.inds = (P.inds || []).filter(id => CONTENT.industries.some(x => x.id === id));
  setTimeout(() => syncNow(false), 2000);
}
/* the warm-up no longer opens by itself: it is the first step of the level practice (11/30) */
voiceReady.then(render);
