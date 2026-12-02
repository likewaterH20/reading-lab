# READING LAB: handoff

**LIVE since 2026-09-25: https://likewaterh20.github.io/reading-lab/**
(GitHub Pages from `main`, repo likewaterH20/reading-lab, `.nojekyll`).
Deploy = commit + `git push origin main`; Pages rebuilds in about a minute.
Check a deploy by Content-Type, not by 200: index text/html, app.js
javascript, audio/manifest.json json, a clip audio/mpeg. HTTPS means the mic
works on phones. The "ink and paper" stylesheet shipped with it (his "go" was
"update the app and lets start testing for it to go up live today").

## 2026-12-02 late: lesson 9 drills what the video teaches (his "Fix lesson 9")

The video teaches ie (die, tie), ie as ee (field, chief), ei after c (ceiling, receipt) and igh. The
practice after it drilled igh plus magic-e i and final-y words (lessons 5 and 6) and had NO ie word:
die/tie/lie/pie were on the global `EXCEPT` list and the library had no other long-i ie word.
Now: lesson 9 pattern `(igh|ie|cei)`, chunks igh / ie / ei, and `sound_chunk(9, w)` follows the
video's rule (ie at the end of a word, or before a final s or d, must say AY; inside a word it must
say IY; cei must say IY), checked with the CMU dictionary. `LESSON_WORDS` in sounds_course.py adds
words a lesson needs that no list brought in (tie, lie, pie, die, tried, cried, chief, shield,
ceiling; Spanish glosses mine). lie/tie/pie/die left `EXCEPT`. Lesson 9 has 34 drill words, all with
a chunk. Tip rewritten (the old one said "i alone is never ee", which the lesson contradicts).
Find the sound: the blank is now as long as the lesson's longest chunk for every word (igh showed 3
dashes and ie/ei 2, which gave the answer away; affects lessons 5, 9 and 12).
`tools/sim.js`: Done watching is a small plain button since 7f74a88; the sim looked for
`[data-primary]` and never finished a lesson ("no Done watching button" every day, soundsDone 0).

## 2026-12-02: deploys reach phones at once (he saw the old lesson list after a push)

GitHub Pages sends `cache-control: max-age=600`, so for up to 10 minutes after a push a browser can
run the OLD scripts (or a mix of old and new). index.html now loads the six scripts through a small
loader: it fetches `version.txt` with no-store, then loads each file as `file.js?v=<version>`.
**Before every deploy commit run `tools/stamp.sh`** (writes version.txt from the files' content).
index.html itself (inline CSS + loader) can still be up to 10 minutes old; the loader is generic, so
that only delays CSS changes, never mixes script versions.

## 2026-12-02 late night: minimal lesson screen (his word: "all this stuff in the session is not really functioning for me... something more minimal not so much text everywhere")

`soundLessonScreen()` in sounds.js is now: runbar (Lesson n · title, Close), the video, the track, one
row (speaker, one speed button that switches 1.25x / 1.5x, time), one caption line for the current
card (`.vlive .vcap`, nothing for intro cards) with its letters or words lighting up, and a small
"Done watching". REMOVED: the live card with eyebrow and "Hear him again", the "In this lesson" list,
the Spanish-speaker tip card, "How to practise", the Loop and Coach pauses toggles, the volume slider.
The coach pause is an overlay ON the video (`.vcoach`), still self-running. The tips (`L.tip`, so_rep*)
still exist in the content if he wants them back somewhere else.

## 2026-12-02 night: the coach pause runs itself (his word: "the coach pauses is super complex and distract me from the lesson")

`showCoach()` in sounds.js: was a box with Hear him again / Hear the words / Check me / Continue. Now
the video stops, the words appear (`.letters.words`), the voice says each one (lit), a 1.6 s gap to
say it back, then the video resumes by itself. One small Continue. "Done watching" is hidden while the
pause shows (`.coachbox:not([hidden]) + .actions`). The mic "Check me" in the pause is gone; speaking
is still checked in practice 4 (Say it). `S.coachTok` keeps an old pause from resuming a new one.

## 2026-12-02 later: honest time on the level card (his "ok")

The card said "about 7 minutes" whatever was in the practice. `estimateMinutes(q)` in app.js now adds
seconds per step (warm-up 40, speed check 80, song 60, reading test 130, speed practice 100, card 12,
new word 35 or 55 with Use it, other new 20, review 11) and the card says "about N minutes today".
Calibrated against the simulated learner (sim records `promised` and `took` per day): over 14 days it
promised 8 to 13 for 7 to 12 actually taken, slightly high on purpose because the sim skips listening.
The separate video lesson and its practice challenges are not in this number.

## 2026-12-02: How fast can you read? (his go after the @davidreadsfast reel)

`speedFlow()` in coach.js; `{ speed: true }` right after the warm-up in `buildSession()`, once a week
(`speedDue()`: readers, practised 2+ days, 7 days since the last check, `P.speedSkip`). Ladder
`SPEED_LADDER` 200 to 500 by 50 (500 = the app's reading ceiling). Each level: a level card, then a
fact sentence flashed one word at a time (unseen facts first, never one used in an earlier check;
+60% at punctuation, +25% on long words), then its 4-choice question with no clock. Right = next
level; two misses in a row = stop. Result = fastest level understood; `P.speedBest`, `P.speedLast`,
LOG kind `speedcheck` {level, wpm, ids, tries}; Share button (navigator.share, else copy). Progress
shows "Speed check: N words a minute, understood. Best M." It does not feed the speed skill (one
word at a time is not normal reading). `RSVP_SCALE` shrinks every pause for tests (sweep 0.01, sim 0.02).
Known limit: 4 choices means a guess passes 1 time in 4; two misses in a row stops a lucky run.

## 2026-11-30 later still: Sing it (karaoke), his go after "how can we make it more game like and memorable"

`singFlow()` in coach.js, `{ sing: true }` second to last in `buildSession()` once a day (`singDue()`,
`P.singSkip`). Half a song a day (`SING_CHUNK` 6 lines, `P.sing = { si, line }`), six songs in turn.
Each line: listen (`playSpan()` in core.js plays only that line of the song's clip, words lit from the
timings; the clip is loaded once as a blob so it can be jumped into on any server), then your turn:
laptop = `liveRead` on the line, phone = one tap + `listenOnce`, no mic = a light runs across at the
voice's pace. 80% of the words = right; one Again, then on. Every scored line logs a `say` (feeds
pronunciation); the step logs `sing` {song, from, n, scored, right, mode}. Honest limit: the voice is
the reading voice in rhythm, not a sung melody (real singing would need a music generator).
Lines come from `songLines(song)` (wordSpans split at line breaks). Tests: the sweep sings one line
with and without a mic for all four learners; Mateo sings every day.
Found: a muted clip in a hidden tab is paused by Chrome, so test `playSpan` with volume 0, not mute.

## 2026-11-30 late: the warm-up is inside the level practice (his word: "the warm up common words can be inside the learning levels not separated")

`buildSession()` puts `{ warm: true }` first once a day (`warmDue()`); `runScreen` runs it inside the
session stage with `startWarm({ host, done })`; Skip and Next move on to the next step. The home card,
the auto-open on the first visit and `?nowarm` are gone; the level card's plan line now starts with
"Warm-up". Older levels replayed from the level card do not include it.

## 2026-11-30 night: lessons start at the teaching (his word: "skip any video fluff and go into where we are learning right away")

`lessonStart(L)` / `lessonEnd(L)` in sounds.js: a lesson opens at its first card that is not kind
`intro` (player `start` + the live card), and playing into the closing `intro` card calls
`finishSoundLesson()`. Cuts about 10 of the course's 34 minutes (lesson 1: 6:09 -> 4:00). The home
card's minutes use the trimmed length. The intro stays in "In this lesson" (tap 0:00). A saved
position still resumes. So when authoring blocks: `intro` = talk that can be skipped, never teaching.
Also: the run header's label now shrinks with an ellipsis (it overflowed under 320px).

## 2026-11-30 later: speaking on a phone (his word: "the speaking into the phone part didnt work smoothly")

I could not hear his phone; these are the causes found by reading the code, all fixed:
- Two holds on the mic at once (getUserMedia next to SpeechRecognition) silences recognition on phones.
- The always-open ear heard the app's own voice through the speaker and marked the next word wrong.
- "Tap, then say it" could do nothing when the ear was stale; the 7 s limit ran before the tap.
- A refused restart mid-passage set `MIC.denied` and switched the mic off for the whole session.
- Android repeats cumulative final results, so read-aloud counted words twice.
Now `MOBILE` (core.js): `listenOnce(target)` = one tap, one short recognition, nothing else on the mic.
Used by practice 4 "Say it" (two tries, then on), the session say step (`takePhone`: heard words, no
melody chart or playback on a phone), the mic test (recognition only). `liveRead` shows "Tap to keep
listening" when the phone pauses it and drops Android's repeats. "Check me" in the coach pause is
laptop only. Tested with mock-sr under the pane's phone emulation (Android user agent). **A real phone
and a real voice are still his to test: ask which screen and what it did if it is still rough.**

## 2026-11-30: the learning simulation (his ask: "run a simulation to make sure its efficient and you can learn from it")

`tools/sim.js` now simulates a learner who FORGETS. Each word has a hidden stability s (days); recall after
t days is 0.9^(t/s); a recall that works grows s (more when nearly forgotten), a miss cuts it to a third;
`rate` = how fast the person learns. A clock adds the seconds a person would spend (`budget` = minutes a
day). At the end `R.study` asks the hidden memory what was really kept and compares it with the app.
Knobs: `window.SIM = { days, ability, wpm, seed, budget, rate, weak, vocab, reads: false (cannot read yet) }`.
Timers run through a MessageChannel, so a hidden pane no longer slows a run (30 days = about 3 minutes;
four learners can run in four tabs, each under its own person `rl.who`).

Four learners, 30 days, 12-minute budget. BEFORE = build bd9a1bc+warm-up, AFTER = this commit:
- Mateo (reads, average memory, weak on double letters): kept 63% -> 93% of what was taught; reviews
  that came too late 49% -> 7%; overdue pile 156 average (220 peak) -> 11 average; 11 minutes a day.
- Rosa (cannot read yet, slow memory): kept 40% -> 95%; "owned" words that were truly owned 42% -> 64%.
- Dana (strong reader, fast memory): 93% both; the app now stretches her waits (pace 1.6), 8.5 min a day.
- Slow reader (rate 0.6): kept 86%, pace settles near 0.5.

What the simulation found, and the fix in the app:
1. Practice challenges added every word they touched to the review pile (about 25 a day). Now a practice
   answer only strengthens a word already being studied (`practiceGrade`).
2. Placement spot checks took more than half of review time on words already known. Now taught words come
   first, at most 3 spot checks a day, first check spread over 120 days (`buildSession`, `FSRS.seed`).
3. The 15-a-day limit hid the pile. Now up to 25 on a day with a pile, and no new words while more than
   15 taught words would still be waiting after today.
4. Fixed spacing fits an average memory. `learnerPace()` / `calibratePace()`: every 15 real reviews (a day
   or more old, taught words) the app measures recall and shortens or lengthens every wait (0.35 to 1.6).
   `owns(id)` scales "owned" by the same pace. LOG kind `pace`; graded entries carry `gap` and `seed`.
5. A reading test could be passed by guessing after enough tries. After a try that missed the questions,
   the next pass at that level needs 3 of 3.
6. Bug: "use it" could never accept a hyphenated word (walk-around, trade-in).

Limits, said plainly: the memory model is mine, not measured on people. The numbers show the app's logic
is efficient against a forgetting learner; they do not prove a person learns. Level climbing in the sim
rests on my assumption that reading speed grows 2 to 4 words a minute per day. Still weak after the
fixes: a slow beginner's reviews come late about half the time while the pace is still settling.

## 2026-11-29 night: the warm-up (his idea: "everytime your in the app your have to read 50 to 100 common words")

- `coach.js` bottom: `startWarm()`, `warmWords()`, `warmCard()`, `warmDue()`. **Once a day**, opens by
  itself on the first visit (boot, only when the learner has a LOG), a card on home until done or skipped
  (`P.warm.skip`). `?nowarm=1` keeps tests on home.
- Readers: 60 of the top 100 words on one screen, read out loud on the clock, words a minute, "your
  fastest", a line against earlier days; then tap any unsure word (hear it, it comes back tomorrow and
  counts as a stumble for the coach). LOG kind `warmup` {mode, n, secs, speed, missed, step}.
- Steps up when fast and sure (80 a minute, at most 2 marks): top 200 at 80 words, top 300 at 100.
- Not reading yet: 30 words, the voice says each one while it lights up.
- **No microphone on purpose** (recognisers drop "the", "of" from a list). Revisit once a real tester
  confirms the mic. Over 300 words a minute is refused as too fast.

## 2026-11-29 later: own profile + "where you need help" (his words: "someone with the link can make their own profile and track their own work and the app is smart enough to know where the learner needs more help in and what areas")

- **Everyone gives a first name** in onboarding (language, name, can you read, placement). Saved on the
  device: no account, no password (`nm_own`). A coach link shows the sharing note instead.
- **People on one device**: `PEOPLE` in core.js. The first person keeps the old `rl5.*` keys; each added
  person gets `rl5u.<id>.*` (`rl.who` = active id, `rl.people` = ids). Profile panel: Name, "Who is
  learning here" chips, "+ Add a person". Switching reloads the page. **Test under your own person**
  (`localStorage.rl.who = 'zztest'`) so the sweep's `store.wipe()` never touches what he made.
- **Progress** opens with "Where you need help" (`needs()`, `helpCard()`, `startFocus()` in app.js): the
  two weakest areas out of six skills plus any sound lesson under 80%, each with its percent, what the app
  does about it and a "Practise this" button; then the strongest area in one line.
- NOT built: accounts that follow you to another phone. Progress lives in one browser. That needs the
  Cloudflare worker to store learner data and a sign-in; ask him before building it.

## 2026-11-29: depth pass + mobile (his words: "build it", "this also has to be MOBILE friendly and work perfectly on mobile")

- **Lesson cards**: lessons 3-7 and 9-12 follow the video like lesson 1 (4 to 8 cards, example words that
  light up, one coach pause). Authored in `build/sounds_course.py` (`BLOCKS`) from the YouTube captions:
  card times come from the narration (reliable), example words are only the ones the captions give
  clearly and that fit the spelling (lit at about the second he says them). **Nobody has watched these
  against the video yet**: Rafael should play one lesson and say if a card is early or late.
  Lesson 2 has no captions; it and lesson 8 keep chapter cards plus one coach pause.
  Captions: `yt-dlp --skip-download --write-auto-subs --sub-format json3` (never the video).
- **Sound-checked drill words**: a spelling pattern lies ("young" has ou, "by" ends in y, "going" has oi,
  "work" has or). `make_content.py` now checks every drill word against the CMU dictionary and ships
  `L.words = [[word, chunk], ...]` per lesson; `lessonWords(L)` / `chunkOf(L, en)` in sounds.js use it for
  the five practice challenges and the coach pause. Build prints the count per lesson and asserts >= 12.
- **Use it**: three new checks: not the example sentence (blocks), capital letter and end mark (each
  hinted once, then accepted). Part of speech is NOT checked (not possible offline).
- **Intro card 2** in English no longer mentions Spanish (new clip).
- **Mobile**: every control is at least 44px on touch or narrow screens; the header fits 320px.
  `tools/sweep.js` now runs a layout check on every screen (page wider than the window, element past the
  right edge, squeezed text, tap target under 44px, input under 16px) and plays every lesson's cards.
  **Run the sweep three times: desktop, 375 wide and 320 wide** (`resize_window`). All clean: 4 x 145.
- Build venv: `python3 -m venv $SP/wf && $SP/wf/bin/pip install wordfreq pronouncing edge-tts`.

Paste this into a new chat. Current as of 2026-09-24.
Also read `CLAUDE.md` (rules, loaded automatically in this folder) and
`RESEARCH.md` (evidence, graded honestly).

## Start of every chat (5 minutes)

1. Recreate the two servers in the NEW session's scratchpad (it is wiped):
   ```bash
   SP="<this session's scratchpad>"
   mkdir -p "$SP/site" "$SP/test/site"
   # serve.py: SimpleHTTPRequestHandler on 127.0.0.1:4400, Cache-Control no-store,
   # directory = $SP/site. test/serve.py: same on 4401, directory = $SP/test/site.
   rsync -a --delete --exclude _v4 --exclude build --exclude .git \
     "/Users/waterbox/Documents/(claude code) apps/reading-lab/" "$SP/site/"
   ```
   Run each `python3 serve.py` as a **background Bash process**. Update the
   `reading-lab` entry in the apps folder's `.claude/launch.json`.
2. Rebuild the build venv if you will touch content:
   `python3 -m venv $SP/wf && $SP/wf/bin/pip install wordfreq pronouncing edge-tts`
3. In the Browser pane, open `http://localhost:4401/?mute=1` and run:
   ```js
   for (const f of ['tools/mock-sr.js','tools/sweep.js']) (0,eval)(await (await fetch(f)).text());
   (0,eval)(await (await fetch('tools/content-check.js')).text())
   ```
   Then poll `({done: __done, log: __log})`. Baseline on handoff: 4 profiles x
   70 screens, `errors 0`; content check 0 missing, 0 misaligned.

Rafael plays on **4400**. Build and test on **4401**. Release with rsync to the
4400 mirror only after a clean sweep, then tell him to refresh.

## What the app is now

An adult reading and pronunciation coach for Spanish-English bilinguals and
for adults who cannot read English yet. Neural voices (Andrew EN, Dalia ES).

**Home (2026-09-25, his word "dailies and levels are pretty much the same.
lets get rid of dailies and make it some type of fun arcade style of word and
reading game"):** ONE level card (your level = the full session: reviews +
this level's words + use-it + the reading test, via buildSession; older
levels replay their own words via startLevel) with the daily read as a row
inside it, then the ARCADE card. Stats live in Progress.

**10/20, his word: "i need it to be super forward and simple to start
learning and keep track of progress i need the Ui super minimal and the
intro screen we need to work on the section where we find out your level of
knowledge. i want the reading to be basic knowledge and facts everyone should
know."** Done: onboarding = language, can you read, placement (the industry
step is gone; industries are picked in Profile); the placement result is one
look: "Level 5 of 13", its label, a bar on the ladder of 13, "Each level opens
the next. First, the sounds of English: lesson 1 starts now.", Start. Eleven
story passages were replaced by basic-knowledge ones at the same level (hand
washing, water, smoke alarms, how a cold spreads, seasons, electricity to the
home, how a law is made, the heart, rights when police stop you, moon phases,
how the internet carries a message), 5 questions inline each. Duplicate
title fixed ("What a Pay Stub Shows" at level 8).

**10/15, his word: "get rid of arcade we dont need that lets just focus on
the videos and use the underneath area for more tips and repition advice like
the arabic app" and "make this app super minimal and easy for anyone to start
learning. this app needs to be super intelligent and fun to go through."**
Arcade REMOVED (code gone from coach.js, in git before 10/15). Home = Sounds
card + level card. Under the video: the Now card, "In this lesson" (every
block, tap to jump, the current one marked), the Spanish-speaker tip, and
"How to practise" (four lines: say everything out loud, loop a hard block
three times, do the words right after, the app brings the lesson back).
Spaced rewatch ladder 3 / 7 / 21 days (`P.sounds.last`, `P.sounds.reps`,
`soundsDue()`): the card shows "Rewatch lesson n: due today" or "comes back
in d days".

**10/14, his word: "we have to start there... make it like two tiers of
speed... start it going a little faster... everything has to be super
intelligent... so people could start building their confidence in reading,
especially bilingual people."** Now: lesson 1 opens automatically right after
onboarding (`finishOnboarding` -> `startSoundLesson(1)`); two speeds, Normal
= 1.25x (default) and Fast = 1.5x (`P.soundsRate`, `setPlaybackRate`); a
Spanish-speaker tip per lesson (`tip` en/es in sounds_course.py, shown under
the title); the coach pause has "Check me" when the mic can listen (EAR, one
word at a time, logged as `say`); a lesson is MASTERED at 80% of its
after-video words right (`P.sounds.score[n]`, set in `endRun`); the home
card offers "Review lesson n" first when the last finished lesson scored
under 80, with "Go on" as the ghost choice. Lessons 2-12 blocks: chapter
cards now; word-level blocks from the captions are the next authoring job
(captions in the scratchpad `soe/` folder, refetch with yt-dlp if wiped).

**The Sounds of English** (sounds.js, 2026-10-12, his ask: "the pronunciation
is the intro of reading... use the video how we made the learning arabic
webapp"): EnglishAnyone's 12 phonics videos (2011, 2-6 min each), watched in
order from a home card that sits first until all 12 are done. The video stays
on YouTube (IFrame API, nocookie host, controls hidden behind a poster and a
tap shield, our own track and controls). A live card follows the timeline
(`blocks` with `t`/`end`; lesson 1 authored from the official captions, with
26 alphabet letters and the 5 short vowels highlighted in time, approximate),
coach pauses after a repeat-after-me block (say it, then hear the app say
real words: short vowels from the starter groups, hard/soft c and g from the
library). After the video, "Finish, do the words" runs the item flow on 6
library words that carry the lesson's `pattern` (regex in
`build/sounds_course.py`, `EXCEPT` list for rule-breakers), so the drill
feeds memory. Progress `P.sounds = {done, pos}`, LOG kind `sound`. Lessons
2-12 have no blocks yet (chapters/captions fetched in the scratchpad, to be
authored). The pane cannot play YouTube: test by driving `SOUND.onTime(s)`.

**Arcade** (coach.js), upgraded 2026-10-07 at his word ("doing arcades
should make you better for levels and remember this is an intelligent app"):
- the coach builds the run: words DUE today first (a right answer is a
  review, counted as `cleared`), then stumbles + the weak pattern, then this
  level's unowned words, then started words (`arcadePool`);
- the coach picks round kinds by weakness (`arcWaveKinds`): weak spelling =
  more type-it, weak comprehension/speed = more read-and-fill, say-it rounds
  through `EAR` when the mic can listen (weight up if pronunciation is weak);
  never the same kind two waves running;
- every third wave is the BOSS: read-and-fill from the passage your next
  reading test will use (`pickPassage` of your level); at most one miss in
  the wave wins it (+50, LOG kind `boss`);
- end screen says what the run paid: "{n} reviews cleared", "Boss beaten:
  {title}", "+k words owned";
- waves of 8, 12% faster every 3 waves, combo points, 3 misses end the run,
  record + ghost (`P.arcade`). LOG `arcade` now carries `cleared` and `boss`.
Adult: points, waves, record only.

**His rules from 2026-09-24, verbatim:** "This app needs to be user-friendly
super extremely minimal but effective." "We need built-in automation like move
onto the next thing once ... it's solved." "once the user is struggling is when
you activate and really start helping". Lyrics must be ORIGINAL (no copyrighted
lyrics, ever). The new look ("ink and paper", index.html at HEAD) is on 4401
only until he says "go"; the 4400 mirror carries the OLD stylesheet
(`git show 506f70f:index.html`) plus two rules (`.passage.lyrics`,
`.sentence .blank`) appended.

- **Daily**: FSRS reviews + new items from opened levels, interleaved; coach
  focus items for weak spots; speed practice first when owed; the reading test
  at your level once a day; ends on the easiest review.
- **Reading test**: listen with highlighting, read aloud (words right a minute
  vs the level's oral target; matcher understands numbers, re-anchors after a
  skipped line, needs 90%), 3 of 5 questions at random with shuffled answers.
  Silent timed read only without a mic. Pass opens the next level; far above
  target with 3/3 skips one.
- **Speed practice**: a failed-on-speed passage comes back (listen, reread)
  until you clear the target. Stumbled words become practice items.
- **Daily Read**: one of 10 short texts per day, reread as often as you like,
  speed line through the day. Together the 10 cover all top-100 words.
- **Coach** (coach.js): classifies misspellings (double, silent, vowels,
  endings, consonants), tracks stumbled words, scores 6 skills, picks the two
  weakest, feeds them into the daily and the game.
- **Placement** (onboarding, readers only): adaptive maze, 8 sentences with a
  missing word and 3 choices, right +2 levels / wrong -1, starts at level 3;
  placed = highest level read right with no lower level read wrong. ~30 s.
- **Play opens levels**: `openByPractice()` at the end of every session; own
  75% of your level's words (s >= 7) and the next level opens.
- **The coach steps in**: `runStruggle(r)` on the end screen; two misses in a
  session sharing a spelling pattern offer "Work on it now" = a fix run
  (`intro: 'fix'` card with the pattern letters marked, then those words).
- **Auto-advance**: `autoNext` bar after every solved step (write, build,
  choices, say phase with all words heard, oral read result, verdict, intro
  cards, speed practice). Next stays for the impatient; decision screens wait.
- **Lyrics**: 6 original songs (d11-d16, `kind: "lyrics"`) in the Daily Read
  rotation, line breaks kept (`wordSpans` keeps real whitespace,
  `.passage.lyrics` is pre-line). Card shows "Lyrics · Title".
- **EAR** (core.js): a persistent always-listening recogniser built for the
  game. Now UNUSED; keep or wire into the say phase, do not delete blindly.
- **Weekly report**: this week vs last, what got better, focus in plain words,
  stumbled words. Home once per new week; always in Progress.
- **Use it** (output step, his "best approach" ask 9/24): two of the day's
  new words end with a sentence of your own (5+ words, must contain the
  word), then the model sentence for comparison. LOG kind `use`; weekly row.
- **Content**: 13 levels (Nivel 1-13 with plain labels) x 4 passages (52;
  the extra 26 live in `build/levels_more.js`, 5 questions inline, merged by
  make_content); 26 industries x 20 terms (Car Sales + Educated English =
  Academic Word List, added 9/24) with sentences and Spanish glosses; 200+ memory tricks;
  18 Spanish-English shortcut rules; 12 false friends; 20 melody sentences;
  96 Life facts (money, work, health, safety, home, rights, civics, food,
  online safety, driving, science, manners); 13 beginner sound groups; every
  passage word as a pronunciation item. 7,646 clips, 684 timed texts.
- Onboarding: language, can-you-read, industries, then placement (readers)
  or primer (beginners). The "when will you practise" step is gone.

## Files

| File | What it holds |
|---|---|
| `index.html` | shell, all CSS, script order: content, srs, core, app, coach |
| `content.js` | generated, never edit by hand |
| `srs.js` | FSRS-5 scheduler |
| `core.js` | `h()`/`mount()`, storage, voice `say`/`sayAlong` (stall watchdog), mic, `liveRead` (read-aloud matcher), pitch + melody score, `norm` (numbers to words), diffs |
| `app.js` | onboarding, placement, learnOrder/levels, buildSession/decorate, item phases, readFlow, intro cards, end screen, Words, Progress, Profile, level card |
| `coach.js` | spelling patterns, skills, focus, speed practice, play-opens-levels, coach step-in (runStruggle/startFix/markPattern), weekly report, Daily Read |
| `build/content_src.py` | hand content: glosses, starter, shortcuts, traps, industries, tricks, pics, facts, respell overrides |
| `build/strings_src.py` | every UI string, en + es |
| `build/levels_en.js`, `extra_questions.py`, `daily_reads.py` | reading content |
| `build/make_content.py` | generator with asserts; `build/tts.py` renders audio |
| `tools/` | mock-sr, sweep, content-check, **sim (Mateo, the simulated learner: run after any change to sessions, levels, placement, coach)** |

State lives in localStorage `rl5.*`: `profile` (P: lang, level, inds, grade,
passed, order, practice, weekSeen; old profiles may still carry `games`),
`cards`, `log`, `days`, `seen`.
LOG kinds: graded items (`id,g,w,pat,mel`), `read`, `practice`, `dailyread`,
`say`, `open` (level opened by play). Old logs may carry `game`.

## What the simulator found (2026-09-24, 14 days of Mateo, 38, reads 110 wpm)

Before: placed at level 4, he stayed at level 4 for 14 days with ONE reading
test and zero passes, because speed practice (target 150 wpm) replaced the
test every day and practice did not feed the speed skill; new words came
from level 1 first, so owning level 4 was unreachable. Fixed: the test returns
every third day while practice is pending; practice counts toward the speed
skill; half the new words come from the current level; the placement caps the
level by reading speed (words shown over time taken, x1.5, vs silent targets).
After: placed at level 3 (maze said 5, speed said 3), level 4 opened on day
9, 6 tests, speed skill 71 -> 92, owned 201 -> 239, coach focus moved from
"vowels" to "double letters", 0 stalls, 0 errors. Run: `window.SIM = {days:
14, ability: 4, wpm: 110, seed: 7}` then load mock-sr.js + sim.js on 4401.
The say-it phase and out-loud reading cannot be simulated (no mic in the pane).

## Verified vs not

- Verified in the pane: every screen for 4 profiles, full sessions played by a
  bot, coach picks the right focus on a fake learner, all paths with and
  without a mic, content integrity.
- **Not verifiable here:** real speech. The pane blocks the mic. Rafael's
  Chrome works (he read Grade 6 aloud at 128 words right a minute). Treat his
  screenshots as the only real-voice data.

## Next, in priority order (with the reason)

1. **Keep growing the library.** Reading a lot of easy text is the best-supported
   route to "read anything" (Jeon & Day 2016); the app now has 52 passages +
   16 daily reads (9/24). Add more short texts per level in
   `build/levels_more.js`, FK-gated (write short sentences, measure with
   `readability.fk_grade` BEFORE building), adult topics, 5 questions each.
   Ask him which topics he wants next.
1b. **Output with feedback.** The "Use it" step checks form only (has the
   word, 5+ words). Real feedback on his sentences needs a model or a human;
   he types, so an offline grammar pass or a paste-to-Claude flow is the next
   honest step. Spoken version (say your sentence, mic checks the word) is a
   small add once the mic is trusted in Chrome.
2. **Calibrate on real use.** After a week of his LOG: check oral targets for
   adults, the 90% rule, melody thresholds. Export his LOG from the Chrome
   console and analyse it; do not guess.
3. **Sound American track.** Flap T (water), reductions (gonna), linking (pick
   it up), schwa, the three -ed endings, ship/sheep. Strong evidence for
   pronunciation instruction (Lee, Jang & Plonsky 2015).
4. **Phrase reading** for fluency: common chunks read as units.
5. **Pictures** (needs his go, ~$0.08 sample then ~$2.61).
6. **GitHub Pages** when he says it is ready (https also enables the mic on
   phones). Consider offline support.
7. Arabic and Korean UI; paste-your-own-text.

## Working with Rafael

Short replies, no em dashes, lead with the answer. He voice-types; read intent,
not grammar. When he sends a screenshot of a bug, fix the class of bug, not
just the instance. He says "go" to approve. He plays while you build, so
never touch 4400 mid-build.
