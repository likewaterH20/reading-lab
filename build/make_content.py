#!/usr/bin/env python3
"""Build content.js + build/clips.json from content_src.py and strings_src.py.

Run with the scratch venv that has wordfreq + pronouncing:
    <venv>/bin/python build/make_content.py
Every number the app shows about English (coverage, frequency) comes from
wordfreq here. Nothing is typed by hand.
"""
import json, os, re, sys
from wordfreq import top_n_list, word_frequency
import pronouncing

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import content_src as C
import strings_src as U

fails = []
def check(cond, msg):
    if not cond: fails.append(msg)

# ---------------- say-it-like respelling from the CMU dictionary ----------------
VOW = {"AA": "a", "AE": "æ", "AO": "o", "AW": "au", "AY": "ai", "EH": "e", "ER": "er",
       "EY": "ei", "IH": "i", "IY": "ii", "OW": "ou", "OY": "oi", "UH": "u", "UW": "uu"}
CON = {"B": "b", "CH": "ch", "D": "d", "DH": "dh", "F": "f", "G": "g", "HH": "j", "JH": "dj",
       "K": "k", "L": "l", "M": "m", "N": "n", "NG": "ng", "P": "p", "R": "r", "S": "s",
       "SH": "sh", "T": "t", "TH": "th", "V": "v", "W": "w", "Y": "y", "Z": "z", "ZH": "zh"}

def respell_word(w):
    ph = pronouncing.phones_for_word(w.lower())
    if not ph: return None, None
    ps = ph[min(C.PRON_PICK.get(w.lower(), 0), len(ph) - 1)].split()
    vi = [i for i, p in enumerate(ps) if p[-1].isdigit()]
    if not vi: return None, None
    # syllable boundaries: one consonant between vowels goes right, a cluster splits after the first
    cuts = []
    for a, b in zip(vi, vi[1:]):
        n = b - a - 1
        cuts.append(a + 1 if n <= 1 else a + 2)
        if n == 1: cuts[-1] = a + 1
    bounds = [0] + cuts + [len(ps)]
    syl, stressed = [], None
    for k in range(len(bounds) - 1):
        chunk, s, st = ps[bounds[k]:bounds[k + 1]], "", False
        for p in chunk:
            if p[-1].isdigit():
                base, d = p[:-1], p[-1]
                if d == "1": st = True
                if base == "AH": s += "ʌ" if d == "1" else "ə"
                elif base == "ER" and d == "0": s += "ər"
                else: s += VOW[base]
            else:
                s += CON[p]
        if st: stressed = k
        syl.append(s.upper() if st and len(vi) > 1 else s)
    return "-".join(syl), stressed

def respell(text):
    if text.lower() in C.RESPELL: return C.RESPELL[text.lower()]
    parts = [respell_word(w) for w in re.findall(r"[A-Za-z']+", text)]
    if any(p[0] is None for p in parts): return None
    return " ".join(p[0] for p in parts)

def freq(text): return word_frequency(text.lower(), "en")

# ---------------- word items ----------------
items, by_en = [], {}
def add_word(en, es, src, sentence=None, extra=None):
    key = en.lower()
    if key in by_en:
        it = by_en[key]
        it["src"].append(src)
        if sentence and not it.get("sentence"): it["sentence"] = sentence
        return it
    it = {"id": "w:" + key, "kind": "word", "en": en, "es": es, "src": [src],
          "freq": round(freq(en), 8), "say": respell(en)}
    if sentence: it["sentence"] = sentence
    if extra: it.update(extra)
    items.append(it); by_en[key] = it
    return it

starter = []
for g in C.STARTER:
    check(len(g["words"]) == 4, "starter %s needs 4 words" % g["id"])
    for en, es in g["words"]: add_word(en, es, "starter:" + g["id"], extra={"sound": g["id"]})
    starter.append({"id": g["id"], "letters": g["letters"], "es": g["es"], "en": g["en"],
                    "words": ["w:" + w[0] for w in g["words"]]})

industries = []
check(len(C.INDUSTRIES) == 26, "want 26 industries, have %d" % len(C.INDUSTRIES))
for ind in C.INDUSTRIES:
    check(len(ind["terms"]) == 20, "%s has %d terms, want 20" % (ind["id"], len(ind["terms"])))
    ids = []
    for en, es, sent in ind["terms"]:
        check(en.lower() in sent.lower(), "%s: sentence lacks the term: %s" % (en, sent))
        check(sent[-1] in ".?!", "sentence needs end punctuation: " + sent)
        check(("w:" + en.lower()) not in ids, "dup term in %s: %s" % (ind["id"], en))
        it = add_word(en, es, "ind:" + ind["id"], sentence=sent)
        ids.append(it["id"])
    industries.append({"id": ind["id"], "en": ind["en"], "es": ind["es"], "words": ids})
all_terms = [t[0].lower() for ind in C.INDUSTRIES for t in ind["terms"]]
dups = {t for t in all_terms if all_terms.count(t) > 1}
check(not dups, "terms shared across industries: %s" % dups)

core_list = [w for w in top_n_list("en", 1200)
             if re.fullmatch(r"[a-z]+", w) and (len(w) > 1 or w in ("a", "i")) and w not in C.CORE_BLOCK][:C.CORE_N]
core_ids = []
for rank, w in enumerate(core_list, 1):
    check(w in C.CORE_GLOSS, "core word lacks a gloss: " + w)
    it = add_word("I" if w == "i" else w, C.CORE_GLOSS.get(w, ""), "core")
    it["rank"] = rank
    core_ids.append(it["id"])

# words a sound lesson teaches that no other list brought in (sounds_course.LESSON_WORDS)
import sounds_course as SC
for n, pairs in SC.LESSON_WORDS.items():
    for en, es in pairs: add_word(en, es, "sounds:%d" % n)

# ---------------- shortcut (cognate) items ----------------
shortcuts, cog_seen = [], set()
for r in C.SHORTCUTS:
    check(len(r["pairs"]) == 5, "shortcut %s needs 5 pairs" % r["id"])
    ids = []
    for es, en in r["pairs"]:
        check(en not in cog_seen, "cognate reused: " + en); cog_seen.add(en)
        it = {"id": "c:" + en, "kind": "cog", "en": en, "es": es, "rule": r["id"],
              "freq": round(freq(en), 8), "say": respell(en)}
        check(it["say"] is not None, "no respelling for cognate " + en)
        items.append(it); ids.append(it["id"])
    shortcuts.append({"id": r["id"], "es_end": r["es_end"], "en_end": r["en_end"], "note": r["note"],
                      "note_es": r.get("note_es", ""), "same_stress": r.get("same_stress", False), "items": ids})
    check(not r["note"] or r.get("note_es"), "rule note needs Spanish: " + r["id"])

traps = []
for es, looks, looks_means, real in C.TRAPS:
    it = {"id": "t:" + es, "kind": "trap", "es": es, "en": looks, "means": looks_means,
          "real": real, "freq": round(freq(looks), 8), "say": respell(looks)}
    items.append(it); traps.append(it["id"])

sentences = []
for s, pat in C.MELODY_SENTENCES:
    check(pat in ("fall", "rise"), "bad pattern " + pat)
    it = {"id": "s:" + s, "kind": "sent", "en": s, "pattern": pat}
    items.append(it); sentences.append(it["id"])

# ---------------- life facts ----------------
topic_ids = [tp[0] for tp in C.LIFE_TOPICS]
facts, fact_seen = [], set()
for k, (topic, en, es, q, opts) in enumerate(C.FACTS):
    check(topic in topic_ids, "unknown fact topic " + topic)
    check(len(opts) == 4 and len(set(opts)) == 4, "fact needs 4 distinct options: " + en[:40])
    check(en[-1] in ".?!" and es[-1] in ".?!", "fact needs end punctuation: " + en[:40])
    check(en not in fact_seen, "duplicate fact: " + en[:40]); fact_seen.add(en)
    fid = "f:%s-%d" % (topic, sum(1 for f in facts if f["topic"] == topic))
    items.append({"id": fid, "kind": "fact", "topic": topic, "en": en, "es": es, "q": q, "a": opts, "correct": 0})
    facts.append({"id": fid, "topic": topic})
for tp in topic_ids:
    check(sum(1 for f in facts if f["topic"] == tp) == 8, "topic %s needs 8 facts" % tp)

# ---------------- the grade ladder: 13 levels, Flesch-Kincaid gated ----------------
import readability as RD
import extra_questions as XQ
levels = []
# the library: levels_en.js holds the first two passages per level; levels_more.js adds the rest
more = {lv["grade"]: lv["passages"] for lv in RD.load_levels(os.path.join(HERE, "levels_more.js"), "LEVELS_MORE")} if os.path.exists(os.path.join(HERE, "levels_more.js")) else {}
for lv in RD.load_levels(os.path.join(HERE, "levels_en.js"), "LEVELS_EN"):
    ps = []
    for k, p in enumerate(lv["passages"] + more.get(lv["grade"], [])):
        fk = RD.fk_grade(p["text"])
        check(abs(fk - lv["grade"]) <= RD.TOL or lv["grade"] == 13 and fk >= 12.1,
              "G%d '%s' reads at FK %.1f" % (lv["grade"], p["title"], fk))
        check(3 <= len(p["questions"]) <= 5 and all(0 <= q["correct"] < len(q["a"]) for q in p["questions"]),
              "G%d '%s' needs 3 to 5 valid questions" % (lv["grade"], p["title"]))
        pid = "g%d-%d" % (lv["grade"], k)
        # a pool of five questions per passage; the app asks three at random
        qs = p["questions"] + ([{"q": q, "a": opts, "correct": 0} for q, opts in XQ.EXTRA.get(pid, [])] if len(p["questions"]) < 5 else [])
        check(len(qs) == 5, "%s needs 5 questions, has %d" % (pid, len(qs)))
        check(all(len(set(q["a"])) == len(q["a"]) for q in qs), pid + " has duplicate answer options")
        check(len({q["q"] for q in qs}) == len(qs), pid + " repeats a question")
        ps.append({"id": pid, "title": p["title"], "text": p["text"],
                   "words": len(p["text"].split()), "fk": round(fk, 1), "questions": qs})
    levels.append({"grade": lv["grade"], "name": lv["name"], "oral": lv["oral"], "silent": lv["silent"], "passages": ps})
check(len(levels) == 13, "want 13 grades")

# ---------------- daily reads: reread all day, cover the top 100 words ----------------
import daily_reads as DR
top100 = core_list[:100]
daily, covered = [], set()
for r in DR.DAILY_READS:
    fk = RD.fk_grade(r["text"])
    check(fk <= 5.5, "daily read %s reads at FK %.1f, keep it at 5 or under" % (r["id"], fk))
    toks = set(w.lower().strip("'") for w in re.findall(r"[A-Za-z][A-Za-z']*", r["text"]))
    has = [w for w in top100 if w in toks]
    covered |= set(has)
    daily.append({"id": r["id"], "title": r["title"], "text": r["text"], "words": len(r["text"].split()),
                  "fk": round(fk, 1), "top100": has, "kind": r.get("kind", "text")})
missing100 = [w for w in top100 if w not in covered]
check(not missing100, "daily reads miss these top-100 words: %s" % missing100)

# ---------------- every word in the passages, for pronunciation practice ----------------
# Words someone stumbles on when reading aloud become practice items, so each
# needs its own clip and respelling. They are not part of the level order.
passage_words = []
for text in [ps["text"] for lv in levels for ps in lv["passages"]] + [d["text"] for d in daily]:
    if True:
        for tok in re.findall(r"[A-Za-z][A-Za-z']*", text):
            w = tok.lower().strip("'")
            if w.endswith("'s"): w = w[:-2]
            if len(w) < 2 and w not in ("a", "i"): continue
            if w in by_en or ("p:" + w) in passage_words: continue
            rs = respell(w)
            if not rs: continue
            it = {"id": "p:" + w, "kind": "word", "en": "I" if w == "i" else w, "es": "", "src": ["passage"],
                  "freq": round(freq(w), 8), "say": rs}
            items.append(it); passage_words.append(it["id"])

# ---------------- memory tricks and pictures ----------------
industry_terms = {t[0].lower() for ind in C.INDUSTRIES for t in ind["terms"]}
first8 = {t[0].lower() for ind in C.INDUSTRIES[:8] for t in ind["terms"]}
check(first8 <= set(C.TRICKS), "first 8 industries need tricks: missing %s" % sorted(first8 - set(C.TRICKS)))
check(set(C.TRICKS) <= industry_terms, "tricks for words that are not terms: %s" % sorted(set(C.TRICKS) - industry_terms))
for en, trick in C.TRICKS.items():
    if en in by_en: by_en[en]["trick"] = trick

STYLE = ("Flat minimalist editorial illustration for an adult vocabulary flashcard. "
         "One clear centered subject: {subject}. Simple geometric shapes, soft paper grain, "
         "limited palette of deep teal, charcoal, warm cream and one muted coral accent, "
         "plain dark charcoal background, generous empty margin around the subject. "
         "Absolutely no text, no letters, no numbers, no labels, no logos, no brand marks anywhere in the image.")
slug = en_ = None
pic_jobs = []
IMG = os.path.join(ROOT, "img")
for en, subject in C.PICS.items():
    check(en in by_en, "picture for a word that is not an item: " + en)
    if en not in by_en: continue
    sl = re.sub(r"[^a-z0-9]+", "-", en.lower()).strip("-")
    pic_jobs.append({"slug": sl, "en": en, "prompt": STYLE.format(subject=subject)})
    if os.path.exists(os.path.join(IMG, sl + ".jpg")):
        by_en[en]["pic"] = "img/%s.jpg" % sl
with open(os.path.join(HERE, "pic_jobs.json"), "w", encoding="utf-8") as f:
    json.dump(pic_jobs, f, ensure_ascii=False, indent=1)

# ---------------- checks on respelling coverage ----------------
words = [i for i in items if i["kind"] == "word"]
missing = [i["en"] for i in words if not i["say"]]
check(len(missing) <= len(words) * 0.05, "too many words without respelling: %s" % missing)

# the whole-language mass the coverage figure is measured against
MASS_N = 3000
total_mass = sum(word_frequency(w, "en") for w in top_n_list("en", MASS_N))

# ---------------- audio jobs ----------------
jobs = set()
def want(lang, text, slow=False, timed=False):
    text = (text or "").strip()
    if text: jobs.add((lang, text, slow, timed))
for it in items:
    k = it["kind"]
    if k in ("word", "cog"):
        want("en", it["en"], False); want("en", it["en"], True)
        if it["es"]: want("es", it["es"])
        if it.get("sentence"): want("en", it["sentence"], False, True); want("en", it["sentence"], True)
    if k == "trap":
        want("en", it["en"]); want("en", it["en"], True); want("es", it["es"]); want("en", it["real"])
        want("es", it["means"])
    if k == "sent":
        want("en", it["en"], False, True); want("en", it["en"], True)
    if k == "fact":
        want("en", it["en"], False, True); want("en", it["en"], True); want("es", it["es"])
        want("en", it["q"])
        for o in it["a"]: want("en", o)
for g in C.STARTER: want("es", g["es"]); want("en", g["en"])
for lv in levels:
    for ps in lv["passages"]:
        want("en", ps["text"], False, True)
for d in daily:
    want("en", d["text"], False, True)
for sid, row in U.UI.items():
    if sid in U.SPOKEN:
        for lang in ("en", "es"): want(lang, row[lang])

# ---------------- write ----------------
if fails:
    print("FAILED %d checks:" % len(fails)); [print("  -", f) for f in fails]; sys.exit(1)

# ---------------- the Sounds of English video course ----------------
import sounds_course as SC
check(len(SC.LESSONS) == 12, "want 12 sound lessons, have %d" % len(SC.LESSONS))
single_words = [it for it in items if it["kind"] == "word" and " " not in it["en"] and it["en"].islower() and it["en"] not in SC.EXCEPT]
for L in SC.LESSONS:
    rx = re.compile(L["pattern"])
    hits = [it for it in single_words if rx.search(it["en"])]
    check(len(hits) >= 8, "sound lesson %d (%s) matches only %d library words" % (L["n"], L["title"], len(hits)))
    for b in L.get("blocks", []):
        check(b["t"] < b["end"] <= L["duration"], "sound lesson %d block at %s has bad times" % (L["n"], b["t"]))
        for m in b.get("marks", []):
            check(b["t"] <= m["t"] < b["end"], "sound lesson %d: mark %s at %s is outside its block %s-%s" % (L["n"], m["x"], m["t"], b["t"], b["end"]))
    bl = L.get("blocks", [])
    check(bl and bl[0]["t"] == 0 and bl[-1]["end"] == L["duration"], "sound lesson %d: blocks must cover the whole video" % L["n"])
    for x, y in zip(bl, bl[1:]):
        check(x["end"] == y["t"], "sound lesson %d: gap or overlap between blocks at %s" % (L["n"], x["end"]))
sounds = [{**{k: v for k, v in L.items()}, "chunks": SC.CHUNKS[L["n"]]} for L in SC.LESSONS]
for L in sounds:
    with_chunk = [it for it in single_words if re.search(L["pattern"], it["en"]) and any(c in it["en"] for c in L["chunks"])]
    check(len(with_chunk) >= 10, "sound lesson %d: only %d library words carry one of its chunks" % (L["n"], len(with_chunk)))


# ---------------- sound-checked drill words (11/29) ----------------
# A lesson's pattern is a SPELLING pattern, and English spelling lies: "young" has ou but not the
# ou of "out", "by" ends in y but is not a long e, "going" has oi across two syllables, "work" has
# or but says er. Every drill word is therefore checked against the CMU pronouncing dictionary:
# the letters that carry the lesson's chunk must line up with the lesson's sound. A word that
# cannot be lined up is left out (strict on purpose). Shipped as L["words"] = [[word, chunk], ...].
VOWL = set("aeiou")
ARPA_V = {"AA","AE","AH","AO","AW","AY","EH","ER","EY","IH","IY","OW","OY","UH","UW"}
def vowel_groups(w):
    gs, i, n = [], 0, len(w)
    while i < n:
        c = w[i]
        isv = c in VOWL or (c == "y" and i > 0)
        if c == "u" and i > 0 and w[i-1] == "q": isv = False
        if isv:
            j = i
            while j < n and (w[j] in VOWL or w[j] == "y"): j += 1
            gs.append((i, j)); i = j
        else: i += 1
    if len(gs) > 1 and gs[-1] == (n - 1, n) and w[-1] == "e":          # silent final e
        if not (n >= 3 and w[-2] == "l" and w[-3] not in VOWL and w[-3] != "y"): gs.pop()   # -le keeps its syllable
    return gs
def prons(w):
    return [[re.sub(r"\d", "", p) for p in pr.split()] for pr in pronouncing.phones_for_word(w)]
def vowel_at(w, s, e, allowed, then_r=False):
    """True if the vowel letters w[s:e] are one whole vowel group that says one of `allowed`."""
    gs = vowel_groups(w)
    if (s, e) not in gs: return False
    gi = gs.index((s, e))
    for ph in prons(w):
        vs = [k for k, x in enumerate(ph) if x in ARPA_V]
        if len(vs) != len(gs): continue
        k = vs[gi]; v = ph[k]
        if v not in allowed: continue
        if then_r and v != "ER" and not (k + 1 < len(ph) and ph[k+1] == "R"): continue
        return True
    return False
def has_seq(w, seq, start=False):
    for ph in prons(w):
        if start:
            if ph[:len(seq)] == seq: return True
        elif any(ph[i:i+len(seq)] == seq for i in range(len(ph))): return True
    return False
SHORT = {"a": {"AE"}, "e": {"EH"}, "i": {"IH"}, "o": {"AA", "AO"}, "u": {"AH"}}
LONGV = {"a": {"EY"}, "e": {"IY"}, "i": {"AY"}, "o": {"OW"}, "u": {"UW"}}
BLEND = {"bl":"B L","br":"B R","cl":"K L","cr":"K R","dr":"D R","fl":"F L","fr":"F R","gl":"G L","gr":"G R","pl":"P L","pr":"P R",
         "sc":"S K","sk":"S K","sl":"S L","sm":"S M","sn":"S N","sp":"S P","st":"S T","sw":"S W","tr":"T R","tw":"T W"}
DIGR = {"ch": [["CH"]], "sh": [["SH"]], "th": [["TH"], ["DH"]], "wh": [["W"]], "ph": [["F"]], "ck": [["K"]], "ng": [["NG"]]}
VCH = {"ai": {"EY"}, "ay": {"EY"}, "ee": {"IY"}, "ea": {"IY"}, "igh": {"AY"}, "oa": {"OW"}, "ue": {"UW"}, "ew": {"UW"},
       "oi": {"OY"}, "oy": {"OY"}, "ou": {"AW"}, "ow": {"AW"}, "au": {"AO", "AA"}, "aw": {"AO", "AA"}, "oo": {"UW", "UH"}}
RCH = {"ar": {"AA"}, "er": {"ER"}, "ir": {"ER"}, "or": {"AO"}, "ur": {"ER"}}
def vchunk(w, c, allowed):
    """the chunk's vowel letters must be a whole vowel group saying the sound; returns True/False"""
    vp = len(c) - len(c.lstrip("aeiouy"))            # leading vowel letters of the chunk (igh -> i, ew -> e)
    for m in re.finditer(c, w):
        if vowel_at(w, m.start(), m.start() + vp, allowed): return True
    return False
def magic_e(w, letter=None):
    m = re.match(r"^[%s]{1,3}([aeiou])[%s]e$" % (SC.CONSONANTS, SC.CONSONANTS), w)
    if not m or (letter and m.group(1) != letter): return False
    return vowel_at(w, m.start(1), m.start(1) + 1, LONGV[m.group(1)])
def final_y(w, allowed, short_only=False):
    if not re.search(r"[%s]y$" % SC.CONSONANTS, w): return False
    if short_only and not re.match(r"^[%s]{1,3}y$" % SC.CONSONANTS, w): return False
    return vowel_at(w, len(w) - 1, len(w), allowed)
def sound_chunk(n, w):
    """the chunk of lesson n that word w really carries: a chunk string, "" (fits, no chunk), or None"""
    if n in (1, 2):
        m = re.match(r"^[%s]{1,2}([aeiou])[%s]{1,2}$" % (SC.CONS_NOY, SC.CONS_NOY), w)
        return m.group(1) if m and vowel_at(w, m.start(1), m.start(1) + 1, SHORT[m.group(1)]) else None
    if n == 3:
        for b in sorted(BLEND, key=len, reverse=True):
            if w.startswith(b) and has_seq(w, BLEND[b].split(), start=True): return b if b in SC.CHUNKS[3] else ""
        return None
    if n == 4:
        for c in SC.CHUNKS[4]:
            if c in w and any(has_seq(w, q) for q in DIGR[c]): return c
        return None
    if n == 6:
        for c in SC.CHUNKS[6]:
            for m in re.finditer(c, w):
                nxt = w[m.end():m.end() + 1]
                if nxt in VOWL or nxt == "y": continue        # around, very, parent: the r starts the next syllable
                if vowel_at(w, m.start(), m.start() + 1, RCH[c], then_r=True): return c
        return "" if magic_e(w) else None
    if n == 9:
        # what the video teaches: igh says long i; ie says long i at the end of a word (tie, tried, cries)
        # and ee inside it (field, piece); after c it is spelled ei and says ee (receipt, ceiling)
        if "igh" in w and vchunk(w, "igh", VCH["igh"]): return "igh"
        for m in re.finditer("ie", w):
            at_end = re.fullmatch(r"[sd]?", w[m.end():]) is not None
            if vowel_at(w, m.start(), m.end(), {"AY"} if at_end else {"IY"}): return "ie"
        for m in re.finditer("cei", w):
            if vowel_at(w, m.start() + 1, m.end(), {"IY"}): return "ei"
        return None
    own = {5: ["ai", "ay", "ee", "ea", "igh", "oa", "ue", "ew"], 7: ["ai", "ay"], 8: ["ee", "ea"], 10: ["oa"],
           11: ["ue", "ew"], 12: ["oi", "oy", "ou", "ow", "au", "aw", "oo"]}[n]
    for c in own:
        if c in w and vchunk(w, c, VCH[c]): return c
    if n == 5 and magic_e(w): return ""
    if n == 7 and magic_e(w, "a"): return ""
    if n == 8 and final_y(w, {"IY"}): return ""
    if n == 10 and (magic_e(w, "o") or (re.search(r"ol[dt]$", w) and vowel_at(w, w.index("ol"), w.index("ol") + 1, {"OW"}))): return ""
    if n == 11 and magic_e(w, "u"): return ""
    return None
drill = sorted({it["en"] for it in single_words if len(it["en"]) <= 8 and it["en"].isalpha()})
for L in sounds:
    ws = [[w, c] for w in drill for c in [sound_chunk(L["n"], w)] if c is not None and re.search(L["pattern"], w)]
    L["words"] = ws
    chunked = [x for x in ws if x[1]]
    check(len(ws) >= 12, "sound lesson %d: only %d sound-checked words" % (L["n"], len(ws)))
    check(len(chunked) >= 8, "sound lesson %d: only %d sound-checked words carry a chunk (find the sound needs them)" % (L["n"], len(chunked)))
    print("  lesson %2d: %3d sound-checked words, %3d with a chunk" % (L["n"], len(ws), len(chunked)))
if fails:
    print("FAILED %d checks:" % len(fails)); [print("  -", f) for f in fails]; sys.exit(1)

content = {"items": items, "levels": levels, "daily": daily, "facts": [f["id"] for f in facts], "sounds": sounds, "soundsChannel": SC.CHANNEL_URL, "soundsExcept": sorted(SC.EXCEPT),
           "topics": [{"id": t[0], "en": t[1], "es": t[2]} for t in C.LIFE_TOPICS], "starter": starter, "industries": industries, "core": core_ids,
           "shortcuts": shortcuts, "traps": traps, "sentences": sentences, "ui": U.UI,
           "spoken": sorted(U.SPOKEN),
           "coverage": {"mass": round(total_mass, 6), "massN": MASS_N,
                        "top100": round(sum(word_frequency(w, "en") for w in top_n_list("en", 100)), 4),
                        "top1000": round(sum(word_frequency(w, "en") for w in top_n_list("en", 1000)), 4)}}
with open(os.path.join(ROOT, "content.js"), "w", encoding="utf-8") as f:
    f.write("/* generated by build/make_content.py, do not edit */\nconst CONTENT = ")
    json.dump(content, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")
with open(os.path.join(HERE, "clips.json"), "w", encoding="utf-8") as f:
    json.dump(sorted(jobs), f, ensure_ascii=False)

kinds = {}
for i in items: kinds[i["kind"]] = kinds.get(i["kind"], 0) + 1
print("items", kinds, "| clips wanted", len(jobs), "| no respelling:", missing)
print("core mass %.3f of top-%d mass %.3f" % (sum(i["freq"] for i in words if i.get("rank")), MASS_N, total_mass))
for w in ["receipt", "information", "aisle", "colleague", "scaffold", "the", "nation"]:
    it = by_en.get(w) or next((i for i in items if i["en"] == w), None)
    print("  ", w, "->", it and it["say"])
