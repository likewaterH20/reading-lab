# THE SOUNDS OF ENGLISH: EnglishAnyone's 12 phonics lessons (2011), watched in
# order inside the app with a learning layer on top (his 10/12 ask: "the
# pronunciation is the intro of reading... use the video how we made the
# learning arabic webapp"). The videos stay on YouTube (embedded, controls
# hidden); nothing is downloaded or re-hosted. Blocks carry the second the
# teacher says each thing; lesson 1 was authored from the official captions,
# letter times inside a run are spread evenly (approximate). Each lesson names
# the spelling pattern it teaches; after the video the app drills real words
# from the library that carry that pattern, so the drill is the lesson.
CHANNEL = "EnglishAnyone"
CHANNEL_URL = "https://www.youtube.com/@EnglishAnyone"
CONSONANTS = "bcdfghjklmnpqrstvwxyz"
CONS_NOY = "bcdfghjklmnpqrstvwxz"   # y is a vowel at the end of duty, city, lying
# the sound chunks each lesson teaches, for the "find the sound" practice: a word from the
# lesson with its chunk blanked, choose the chunk from three
CHUNKS = {
 1: ["a", "e", "i", "o", "u"], 2: ["a", "e", "i", "o", "u"],
 3: ["bl", "br", "cl", "cr", "dr", "fl", "fr", "gl", "gr", "pl", "pr", "sk", "sl", "sm", "sn", "sp", "st", "sw", "tr"],
 4: ["ch", "sh", "th", "wh", "ph", "ck", "ng"],
 5: ["ai", "ay", "ee", "ea", "igh", "oa", "ue", "ew"],
 6: ["ar", "er", "ir", "or", "ur"],
 7: ["ai", "ay", "ee", "oa"], 8: ["ee", "ea", "ai", "oa"], 9: ["igh", "ie", "ei"],
 10: ["oa", "ee", "ai", "igh"], 11: ["ue", "ew", "oo", "ee"], 12: ["oi", "oy", "ou", "ow", "au", "aw", "oo"],
}
# words that look like a pattern but do not sound like it: never used as examples of a rule
EXCEPT = set("""was her his for but says said give live love come some done one gone none have aisle were where there their
great break steak been pretty busy women friend does goes shoe blood flood door floor poor your four our hour bread head dead
heavy weather sweater ready already instead health wealth death breath meant dealt heaven measure pleasure treasure feather
leather sure pure who whom whose two too through though thought tough rough cough enough laugh move prove lose whole only
most both gold cold hold told sold post host ghost father water warm war want wash watch what wand swan quality sugar put
push pull full bull bush could would should area idea again against any many body copy very every eye bye dye
key they obey grey prey hey eight weight neigh sleigh people police machine unique improve approve remove anyone everyone someone none above glove dove shove come become from front son won ton month sex sexy damn hell ass""".split())

# words a lesson teaches that the library did not have; added to the library so the drill after the
# video can use them (12/2: lesson 9 teaches ie and ei, and the library had no long-i ie word at all)
LESSON_WORDS = {
 9: [("tie", "corbata; atar"), ("lie", "mentira; mentir"), ("pie", "pastel, tarta"), ("die", "morir"),
     ("tried", "intentó, probó"), ("cried", "lloró"), ("chief", "jefe; principal"), ("shield", "escudo; proteger"),
     ("ceiling", "techo (de una habitación)")],
}

def spread(letters, t0, t1):
    n = len(letters); step = (t1 - t0) / n
    return [{"t": round(t0 + i * step, 1), "x": ch} for i, ch in enumerate(letters)]

LESSONS = [
 {"n": 1, "id": "NzHVmX1pnc8", "duration": 369, "title": "The alphabet and letter sounds",
  "es": "El alfabeto y los sonidos de las letras",
  "pattern": "^[%s]{1,2}[aeiou](?![rwy])[%s]{1,2}$" % (CONS_NOY, CONS_NOY),
  "pattern_name": {"en": "short vowel words", "es": "palabras con vocal corta"}, "tip": {"en": "In Spanish every letter has one sound. In English the same letter changes sound by its neighbours. Learn the sounds, not the names.", "es": "En español cada letra tiene un sonido. En inglés la misma letra cambia según sus vecinas. Aprende los sonidos, no los nombres."},
  "blocks": [
   {"t": 0, "end": 118, "kind": "intro", "en": "Letters change their sound. The 26 letters make more than 40 sounds. This series teaches the rules, and the words that break them.",
    "es": "Las letras cambian de sonido. Las 26 letras hacen más de 40 sonidos. Esta serie enseña las reglas y las palabras que las rompen."},
   {"t": 118, "end": 130, "kind": "rule", "en": "Letter sounds change. Letter names do not.", "es": "Los sonidos de las letras cambian. Los nombres no."},
   {"t": 130, "end": 191, "kind": "say", "en": "The alphabet. Repeat after him.", "es": "El alfabeto. Repite después de él.",
    "marks": spread("abcdefghijklmnopqrstuvwxyz", 133, 191)},
   {"t": 191, "end": 221, "kind": "rule", "en": "The sounds of English are music. The vowels a, e, i, o, u (and sometimes y) are the melody.",
    "es": "Los sonidos del inglés son música. Las vocales a, e, i, o, u (y a veces y) son la melodía."},
   {"t": 221, "end": 237, "kind": "say", "en": "The five short vowel sounds. Repeat after him.", "es": "Los cinco sonidos cortos de las vocales. Repite.",
    "marks": spread("aeiou", 222, 237), "coach": "vowels"},
   {"t": 237, "end": 262, "kind": "rule", "en": "The consonants are the beat.", "es": "Las consonantes son el ritmo."},
   {"t": 262, "end": 305, "kind": "rule", "en": "c and g have two sounds. Before a, o, u they are hard (cat, go). Before e, i they are soft (city, gem).",
    "es": "c y g tienen dos sonidos. Antes de a, o, u son duras (cat, go). Antes de e, i son suaves (city, gem).", "coach": "cg"},
   {"t": 305, "end": 358, "kind": "say", "en": "The short consonant sounds. Repeat after him.", "es": "Los sonidos cortos de las consonantes. Repite.",
    "marks": spread("bdfghjklmnpqrstvwxyz", 308, 358)},
   {"t": 358, "end": 369, "kind": "intro", "en": "Lesson 2 builds words from these sounds.", "es": "La lección 2 arma palabras con estos sonidos."},
  ]},
 {"n": 2, "id": "-LVabbIvDcc", "duration": 154, "title": "Three-letter words (CVC)", "es": "Palabras de tres letras",
  "pattern": "^[%s][aeiou](?![rwy])[%s]$" % (CONS_NOY, CONS_NOY), "pattern_name": {"en": "three-letter words", "es": "palabras de tres letras"}, "tip": {"en": "Short vowels are relaxed and quick. Spanish vowels are pure and tense: bit is not beat, cut is not coot.", "es": "Las vocales cortas son relajadas y rápidas. Las del español son puras y tensas: bit no es beat, cut no es coot."},
  "blocks": [{"t": 0, "end": 16, "kind": "intro", "en": "Intro. Repeat every word after him.", "es": "Introducción. Repite cada palabra después de él."}, {"t": 16, "end": 64, "kind": "rule", "en": "Building Simple Words. Repeat every word after him.", "es": "Armar palabras simples. Repite cada palabra después de él."}, {"t": 64, "end": 154, "kind": "rule", "en": "Learning Simple Words. Repeat every word after him.", "es": "Aprender palabras simples. Repite cada palabra después de él."}]},
 {"n": 3, "id": "sB2-mFb_O0E", "duration": 113, "title": "Consonant blends", "es": "Grupos de consonantes",
  "pattern": "^(bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr|sc|sk|sl|sm|sn|sp|st|sw|tr|tw)", "pattern_name": {"en": "words that start with a blend", "es": "palabras que empiezan con dos consonantes"}, "tip": {"en": "Spanish never starts a word with s plus a consonant (it says es-). In English stop, speak, small start on the s, no e before it.", "es": "El español nunca empieza con s más consonante (dice es-). En inglés stop, speak, small empiezan en la s, sin e delante."},
  "blocks": [{"t": 0, "end": 30, "kind": "intro", "en": "Introduction to blending. Repeat every word after him.", "es": "Cómo unir sonidos. Repite cada palabra después de él."}, {"t": 30, "end": 96, "kind": "rule", "en": "Practicing blend words. Repeat every word after him.", "es": "Practicar palabras con grupos de consonantes. Repite cada palabra después de él."}, {"t": 96, "end": 113, "kind": "rule", "en": "Review and next steps. Repeat every word after him.", "es": "Repaso y lo que sigue. Repite cada palabra después de él."}]},
 {"n": 4, "id": "XUoRQiZqI6E", "duration": 155, "title": "Consonant digraphs", "es": "Dígrafos de consonantes",
  "pattern": "(ch|sh|th|wh|ph|ck|ng)", "pattern_name": {"en": "words with ch, sh, th, wh, ph, ck, ng", "es": "palabras con ch, sh, th, wh, ph, ck, ng"}, "tip": {"en": "th is tongue between the teeth. sh is not ch: ship is not chip. Spanish has neither sh nor the English th.", "es": "th es con la lengua entre los dientes. sh no es ch: ship no es chip. El español no tiene sh ni la th inglesa."},
  "blocks": [{"t": 0, "end": 13, "kind": "intro", "en": "Introduction to new sounds. Repeat every word after him.", "es": "Sonidos nuevos. Repite cada palabra después de él."}, {"t": 13, "end": 83, "kind": "rule", "en": "Sounds using the letter H. Repeat every word after him.", "es": "Sonidos con la letra h. Repite cada palabra después de él."}, {"t": 83, "end": 112, "kind": "rule", "en": "Common consonant combinations. Repeat every word after him.", "es": "Combinaciones comunes de consonantes. Repite cada palabra después de él."}, {"t": 112, "end": 155, "kind": "rule", "en": "Silent letters and conclusion. Repeat every word after him.", "es": "Letras mudas y cierre. Repite cada palabra después de él."}]},
 {"n": 5, "id": "qRVUULcS_xU", "duration": 176, "title": "Long vowel sounds", "es": "Vocales largas",
  "pattern": "(ai|ay|ee|ea|igh|oa|ue|ew|^[%s]{1,3}[aeiou][%s]e$)" % (CONSONANTS, CONSONANTS), "pattern_name": {"en": "long vowel words", "es": "palabras con vocal larga"}, "tip": {"en": "A long vowel says its own name: a as in day, e as in see, i as in my. The silent e at the end is the signal.", "es": "La vocal larga dice su nombre: a como en day, e como en see, i como en my. La e muda al final es la señal."},
  "blocks": [{"t": 0, "end": 74, "kind": "intro", "en": "Introduction to long vowels. Repeat every word after him.", "es": "Las vocales largas. Repite cada palabra después de él."}, {"t": 74, "end": 120, "kind": "rule", "en": "Long vowel sound of Y. Repeat every word after him.", "es": "La y como vocal larga. Repite cada palabra después de él."}, {"t": 120, "end": 153, "kind": "rule", "en": "Long vowel sound of Y as E. Repeat every word after him.", "es": "La y que suena como e larga. Repite cada palabra después de él."}, {"t": 153, "end": 176, "kind": "rule", "en": "The letter I as a long E. Repeat every word after him.", "es": "La i que suena como e larga. Repite cada palabra después de él."}]},
 {"n": 6, "id": "q6LSxjSiu3w", "duration": 214, "title": "R-controlled vowels and magic e", "es": "Vocales con r y la e mágica",
  "pattern": "([aeiou]r|^[%s]{1,3}[aeiou][%s]e$)" % (CONSONANTS, CONSONANTS), "pattern_name": {"en": "words with ar, er, ir, or, ur, or a silent e", "es": "palabras con ar, er, ir, or, ur o e muda"}, "tip": {"en": "ar, er, ir, or, ur: the r changes the vowel, and the English r never trills. Keep the tongue back and relaxed.", "es": "ar, er, ir, or, ur: la r cambia la vocal, y la r inglesa nunca vibra. Lengua atrás y relajada."},
  "blocks": [{"t": 0, "end": 64, "kind": "intro", "en": "R-controlled vowels. Repeat every word after him.", "es": "Vocales seguidas de r. Repite cada palabra después de él."}, {"t": 64, "end": 160, "kind": "rule", "en": "The magic e rule. Repeat every word after him.", "es": "La regla de la e mágica. Repite cada palabra después de él."}, {"t": 160, "end": 214, "kind": "rule", "en": "Soft letters and exceptions. Repeat every word after him.", "es": "Letras suaves y excepciones. Repite cada palabra después de él."}]},
 {"n": 7, "id": "iRuoRzU0MPE", "duration": 145, "title": "Long A", "es": "La A larga",
  "pattern": "(ai|ay|^[%s]{1,3}a[%s]e$)" % (CONSONANTS, CONSONANTS), "pattern_name": {"en": "long a words", "es": "palabras con a larga"}, "tip": {"en": "ai and ay sound like the Spanish ei in rey, not like the Spanish ai in aire.", "es": "ai y ay suenan como el ei de rey, no como el ai de aire."},
  "blocks": [{"t": 0, "end": 49, "kind": "intro", "en": "Introduction to long vowels. Repeat every word after him.", "es": "Las vocales largas. Repite cada palabra después de él."}, {"t": 49, "end": 88, "kind": "rule", "en": "Making long a with ai and ay. Repeat every word after him.", "es": "La a larga con ai y ay. Repite cada palabra después de él."}, {"t": 88, "end": 102, "kind": "rule", "en": "Spelling rules for long a. Repeat every word after him.", "es": "Reglas para escribir la a larga. Repite cada palabra después de él."}, {"t": 102, "end": 145, "kind": "rule", "en": "Alternative long a spellings. Repeat every word after him.", "es": "Otras formas de escribir la a larga. Repite cada palabra después de él."}]},
 {"n": 8, "id": "-zNRhmQ6AMw", "duration": 114, "title": "Long E", "es": "La E larga",
  "pattern": "(ee|ea|[%s]y$)" % CONSONANTS, "pattern_name": {"en": "long e words", "es": "palabras con e larga"}, "tip": {"en": "ee and ea are the Spanish i, held a little longer: see, eat. A y at the end of a long word also says ee: happy.", "es": "ee y ea son la i del español, un poco más larga: see, eat. Una y al final de una palabra larga también dice i: happy."},
  "blocks": [{"t": 0, "end": 21, "kind": "intro", "en": "Introduction to long E. Repeat every word after him.", "es": "La e larga. Repite cada palabra después de él."}, {"t": 21, "end": 29, "kind": "rule", "en": "Spelling with e. Repeat every word after him.", "es": "Escrita con e. Repite cada palabra después de él."}, {"t": 29, "end": 48, "kind": "rule", "en": "Spelling with ea. Repeat every word after him.", "es": "Escrita con ea. Repite cada palabra después de él."}, {"t": 48, "end": 53, "kind": "rule", "en": "Spelling with ee. Repeat every word after him.", "es": "Escrita con ee. Repite cada palabra después de él."}, {"t": 53, "end": 60, "kind": "rule", "en": "Spelling with ee and e. Repeat every word after him.", "es": "Escrita con ee y e. Repite cada palabra después de él."}, {"t": 60, "end": 66, "kind": "rule", "en": "Spelling with e. Repeat every word after him.", "es": "Escrita con e. Repite cada palabra después de él."}, {"t": 66, "end": 71, "kind": "rule", "en": "Spelling with ee. Repeat every word after him.", "es": "Escrita con ee. Repite cada palabra después de él."}, {"t": 71, "end": 94, "kind": "rule", "en": "Spelling with ey. Repeat every word after him.", "es": "Escrita con ey. Repite cada palabra después de él."}, {"t": 94, "end": 114, "kind": "rule", "en": "Practice and conclusion. Repeat every word after him.", "es": "Práctica y cierre. Repite cada palabra después de él."}]},
 {"n": 9, "id": "WBwwcBRM3Rc", "duration": 141, "title": "Long I", "es": "La I larga",
  "pattern": "(igh|ie|cei)", "pattern_name": {"en": "words with igh, ie and ei", "es": "palabras con igh, ie y ei"}, "tip": {"en": "Long i is the Spanish ai in aire: tie, night. But ie inside a word, and ei after c, say the Spanish i: field, receipt.", "es": "La i larga es el ai de aire: tie, night. Pero ie dentro de la palabra, y ei después de c, suenan como la i española: field, receipt."},
  "blocks": [{"t": 0, "end": 141, "kind": "intro", "en": "Watch, and repeat every word after him.", "es": "Mira y repite cada palabra después de él."}]},
 {"n": 10, "id": "l2nH1KfOVXA", "duration": 141, "title": "Long O", "es": "La O larga",
  "pattern": "(oa|^[%s]{1,3}o[%s]e$|old$|olt$)" % (CONSONANTS, CONSONANTS), "pattern_name": {"en": "long o words", "es": "palabras con o larga"}, "tip": {"en": "Long o is the Spanish ou, with the lips rounding at the end: go, home, boat.", "es": "La o larga es como ou, con los labios cerrándose al final: go, home, boat."},
  "blocks": [{"t": 0, "end": 29, "kind": "intro", "en": "Introduction to long O. Repeat every word after him.", "es": "La o larga. Repite cada palabra después de él."}, {"t": 29, "end": 74, "kind": "rule", "en": "OA and OE letter patterns. Repeat every word after him.", "es": "Los patrones oa y oe. Repite cada palabra después de él."}, {"t": 74, "end": 93, "kind": "rule", "en": "OW letter patterns. Repeat every word after him.", "es": "El patrón ow. Repite cada palabra después de él."}, {"t": 93, "end": 116, "kind": "rule", "en": "Exceptions to the rule. Repeat every word after him.", "es": "Excepciones a la regla. Repite cada palabra después de él."}, {"t": 116, "end": 141, "kind": "rule", "en": "Conclusion and next lesson. Repeat every word after him.", "es": "Cierre y próxima lección. Repite cada palabra después de él."}]},
 {"n": 11, "id": "J_s1eBCtaiI", "duration": 126, "title": "Long U", "es": "La U larga",
  "pattern": "(ue|ew|^[%s]{1,3}u[%s]e$)" % (CONSONANTS, CONSONANTS), "pattern_name": {"en": "long u words", "es": "palabras con u larga"}, "tip": {"en": "Long u is you: use, cute, few. In some words it is only oo: blue, true.", "es": "La u larga es you: use, cute, few. En algunas palabras es solo u: blue, true."},
  "blocks": [{"t": 0, "end": 31, "kind": "intro", "en": "Introduction to long U. Repeat every word after him.", "es": "La u larga. Repite cada palabra después de él."}, {"t": 31, "end": 48, "kind": "rule", "en": "Words ending in U sounds. Repeat every word after him.", "es": "Palabras que terminan en sonido u. Repite cada palabra después de él."}, {"t": 48, "end": 70, "kind": "rule", "en": "Examples with EW and UE. Repeat every word after him.", "es": "Ejemplos con ew y ue. Repite cada palabra después de él."}, {"t": 70, "end": 90, "kind": "rule", "en": "Examples with UI and OO. Repeat every word after him.", "es": "Ejemplos con ui y oo. Repite cada palabra después de él."}, {"t": 90, "end": 126, "kind": "rule", "en": "Conclusion and practice. Repeat every word after him.", "es": "Cierre y práctica. Repite cada palabra después de él."}]},
 {"n": 12, "id": "DBIUeqkbCgI", "duration": 210, "title": "Vowel digraphs and diphthongs", "es": "Dígrafos y diptongos",
  "pattern": "(oi|oy|ou|ow|au|aw|oo)", "pattern_name": {"en": "words with oi, oy, ou, ow, au, aw, oo", "es": "palabras con oi, oy, ou, ow, au, aw, oo"}, "tip": {"en": "oi and oy are the Spanish oi in hoy. ou and ow are au in auto. oo has two sounds: food (long) and good (short).", "es": "oi y oy son el oi de hoy. ou y ow son el au de auto. oo tiene dos sonidos: food (larga) y good (corta)."},
  "blocks": [{"t": 0, "end": 28, "kind": "intro", "en": "Introduction to Lesson 12. Repeat every word after him.", "es": "Introducción a la lección 12. Repite cada palabra después de él."}, {"t": 28, "end": 58, "kind": "rule", "en": "Pronouncing the a sound. Repeat every word after him.", "es": "El sonido a de au y aw. Repite cada palabra después de él."}, {"t": 58, "end": 83, "kind": "rule", "en": "Understanding ow and ou. Repeat every word after him.", "es": "Los sonidos ow y ou. Repite cada palabra después de él."}, {"t": 83, "end": 111, "kind": "rule", "en": "Blending the oi sound. Repeat every word after him.", "es": "El sonido oi. Repite cada palabra después de él."}, {"t": 111, "end": 146, "kind": "rule", "en": "Short e sound with ea. Repeat every word after him.", "es": "La e corta escrita ea. Repite cada palabra después de él."}, {"t": 146, "end": 179, "kind": "rule", "en": "Pronouncing the short oo. Repeat every word after him.", "es": "La oo corta. Repite cada palabra después de él."}, {"t": 179, "end": 210, "kind": "rule", "en": "Conclusion and resources. Repeat every word after him.", "es": "Cierre y recursos. Repite cada palabra después de él."}]},
]

# ---------------------------------------------------------------------------
# 11/29: lessons 3-7 and 9-12 get the same follow-along as lesson 1 (his go:
# "build it"). Authored from the videos' captions: card times come from the
# teacher's narration (clear speech, reliable to about a second); example
# words are only the ones the captions give clearly AND that fit the lesson's
# spelling, lit at the second he says them (approximate). A "coach": "lesson"
# pause stops the video after a repeat-after-me stretch and has the learner
# say real library words with that lesson's pattern.
# Lesson 2 has no captions on YouTube; it keeps its chapter cards.
def W(*pairs): return [{"t": t, "x": w} for t, w in pairs]
def B(t, end, kind, en, es, marks=None, coach=None):
    b = {"t": t, "end": end, "kind": kind, "en": en, "es": es}
    if marks: b["marks"] = marks
    if coach: b["coach"] = coach
    return b

BLOCKS = {
 3: [
  B(0, 33, "intro", "Two or three consonants side by side blend. Each letter keeps its own sound. You just say them fast.",
    "Dos o tres consonantes juntas se unen. Cada letra conserva su sonido. Solo las dices rápido."),
  B(33, 67, "say", "Blends at the start of a word. Repeat each word after him.", "Grupos al inicio de la palabra. Repite cada palabra después de él.",
    W((37.6, "crab"), (47.2, "step"), (55, "clip"), (61, "flag"), (64.8, "frog"))),
  B(67, 96, "say", "More blends: sk, sl, sw, str. Repeat each word.", "Más grupos: sk, sl, sw, str. Repite cada palabra.",
    W((72, "skunk"), (79.1, "sled"), (85, "swan"), (88.7, "strap")), "lesson"),
  B(96, 113, "intro", "You can read many short words now. Next: letters that join to make a new sound.",
    "Ya puedes leer muchas palabras cortas. Sigue: letras que se juntan y hacen un sonido nuevo."),
 ],
 4: [
  B(0, 30, "intro", "A consonant next to the letter h makes a new sound: ch, sh, th, wh, ph. These are very common.",
    "Una consonante junto a la h hace un sonido nuevo: ch, sh, th, wh, ph. Son muy comunes."),
  B(30, 83, "say", "The h sounds. Repeat each word after him.", "Los sonidos con h. Repite cada palabra después de él.",
    W((35.4, "check"), (46.1, "punch"), (57, "graph"), (62.2, "fish"), (66, "shop"))),
  B(83, 112, "say", "ng and ck are also common, and qu says kw. Repeat each word.", "ng y ck también son comunes, y qu suena kw. Repite cada palabra.",
    W((99, "ring"), (105.3, "duck"), (109.7, "squeeze")), "lesson"),
  B(112, 141, "say", "k and w are sometimes silent: kn says n, wr says r.", "La k y la w a veces son mudas: kn suena n, wr suena r.",
    W((132, "knot"), (137.2, "wrist"))),
  B(141, 155, "intro", "You can read and spell many words now. Next: the long vowel sounds.",
    "Ya puedes leer y escribir muchas palabras. Sigue: las vocales largas."),
 ],
 5: [
  B(0, 40, "intro", "First the short vowels again. Then the long ones: a long vowel says the name of its letter, a, e, i, o, u.",
    "Primero las vocales cortas otra vez. Luego las largas: la vocal larga dice el nombre de su letra, a, e, i, o, u."),
  B(40, 62, "say", "One letter, long sound. Repeat each word after him.", "Una letra, sonido largo. Repite cada palabra después de él.",
    W((50.3, "child"), (58, "hold"), (60.2, "gold"))),
  B(62, 74, "rule", "I, he, she, we: small words where the vowel says its own name. You will see them everywhere.",
    "I, he, she, we: palabras pequeñas donde la vocal dice su nombre. Las verás en todas partes."),
  B(74, 98, "rule", "y at the end of a word. One sound in the word: y says i, as in my. Two or more sounds: y says ee, as in happy.",
    "La y al final. Si la palabra tiene un solo sonido, la y suena ai, como en my. Si tiene dos o más, suena i, como en happy."),
  B(98, 121, "say", "y says i. Repeat each word.", "La y suena ai. Repite cada palabra.",
    W((103, "cry"), (109, "fly"), (113.5, "sky"), (117.5, "spy"))),
  B(121, 153, "say", "y says ee. Repeat each word.", "La y suena i. Repite cada palabra.",
    W((131.2, "baby"), (142.9, "candy"), (150, "happy")), "lesson"),
  B(153, 165, "rule", "i at the end of a word usually says ee: ski, taxi.", "La i al final de una palabra casi siempre suena i: ski, taxi."),
  B(165, 176, "intro", "Next: spelling rules and more new sounds.", "Sigue: reglas de ortografía y más sonidos nuevos."),
 ],
 6: [
  B(0, 26, "intro", "A vowel plus r makes a new sound. And a final e can make a vowel say its own name.",
    "Una vocal más r hace un sonido nuevo. Y una e final puede hacer que la vocal diga su nombre."),
  B(26, 60, "say", "ar, er, ir, or, ur. Repeat each word after him.", "ar, er, ir, or, ur. Repite cada palabra después de él.",
    W((28.9, "star"), (35, "her"), (38.5, "fur"), (45.2, "bird"), (52, "fork"), (54.4, "surf")), "lesson"),
  B(60, 105, "rule", "Magic e: vowel, consonant, e. The vowel says its name and the e stays silent, because it does not touch the vowel.",
    "La e mágica: vocal, consonante, e. La vocal dice su nombre y la e queda muda, porque no toca la vocal."),
  B(105, 160, "say", "Magic e words. Repeat each word.", "Palabras con e mágica. Repite cada palabra.",
    W((123.5, "kite"), (140.2, "phone"), (144, "broke"), (152.2, "flute"), (159, "cube"))),
  B(160, 185, "say", "Before the final e, c and g go soft.", "Antes de la e final, la c y la g son suaves.",
    W((172.6, "face"), (183.4, "cage"))),
  B(185, 201, "rule", "Rules are not perfect. love, give and have look like magic e words but do not follow it.",
    "Las reglas no son perfectas. love, give y have parecen de e mágica pero no la siguen."),
  B(201, 214, "intro", "Next: two vowels together that make a long vowel sound.", "Sigue: dos vocales juntas que hacen un sonido largo."),
 ],
 7: [
  B(0, 49, "intro", "Lessons 7 to 11: two vowels together. The first one speaks and the others stay silent. These lists are not complete, and you will meet exceptions.",
    "Lecciones 7 a 11: dos vocales juntas. La primera habla y las otras callan. Las listas no están completas y hay excepciones."),
  B(49, 87, "say", "ai and ay say long a. Repeat each word after him.", "ai y ay suenan a larga. Repite cada palabra después de él.",
    W((58.5, "rain"), (67.2, "chain"), (74, "train"), (79, "day"), (83.8, "tray"))),
  B(87, 100, "rule", "In the middle of a word it is spelled ai. At the end of a word it is spelled ay.",
    "En medio de la palabra se escribe ai. Al final de la palabra se escribe ay."),
  B(100, 123, "say", "ea and eigh can also say long a.", "ea y eigh también pueden sonar a larga.",
    W((112.9, "steak"), (121, "eight")), "lesson"),
  B(123, 145, "intro", "These letter pairs take time. Next: the long e sound.", "Estos pares de letras toman tiempo. Sigue: la e larga."),
 ],
 9: [
  B(0, 22, "intro", "Long i: the common spellings are ie and igh.", "La i larga: se escribe sobre todo ie e igh."),
  B(22, 54, "say", "ie can say long i. Repeat each word after him.", "ie puede sonar i larga. Repite cada palabra después de él.",
    W((49, "die"), (51.9, "tie"))),
  B(54, 68, "say", "ie can also say long e.", "ie también puede sonar e larga.",
    W((62, "field"), (64, "chief"))),
  B(68, 84, "rule", "In the middle of a word, ie usually says ee. At the end of a word, it says long i.",
    "En medio de la palabra, ie casi siempre suena i. Al final, suena ai."),
  B(84, 101, "say", "After the letter c it turns into ei and says ee.", "Después de la c se vuelve ei y suena i.",
    W((93, "ceiling"), (94.6, "receipt"), (97.5, "receive"))),
  B(101, 124, "say", "igh says long i. Repeat each word.", "igh suena i larga. Repite cada palabra.",
    W((110.2, "light"), (116.5, "night")), "lesson"),
  B(124, 141, "intro", "Look for these letter pairs in what you read. Next: the long o sound.",
    "Busca estos pares de letras en lo que leas. Sigue: la o larga."),
 ],
 10: [
  B(0, 30, "intro", "When o comes before another vowel it usually says long o: oa, oe, ow. You will meet exceptions.",
    "Cuando la o va antes de otra vocal casi siempre suena o larga: oa, oe, ow. Hay excepciones."),
  B(30, 76, "say", "oa and oe. Repeat each word after him.", "oa y oe. Repite cada palabra después de él.",
    W((34, "boat"), (39.1, "coat"), (45.4, "goat"), (67, "toe"))),
  B(76, 95, "say", "ow can say long o. Repeat each word.", "ow puede sonar o larga. Repite cada palabra.",
    W((78, "crow"), (81.8, "snow"), (90.3, "window")), "lesson"),
  B(95, 116, "say", "Some words end in oe but do not say long o.", "Algunas palabras terminan en oe pero no suenan o larga.",
    W((108.8, "canoe"), (114, "shoe"))),
  B(116, 141, "intro", "Lessons 11 and 12 show other ways to read o and ow. Next: the long u sound.",
    "Las lecciones 11 y 12 muestran otras formas de leer o y ow. Sigue: la u larga."),
 ],
 11: [
  B(0, 32, "intro", "Long u sounds more like oo than like the name of the letter. It can be spelled ew, ue, ui and oo.",
    "La u larga suena más como u que como el nombre de la letra. Se escribe ew, ue, ui y oo."),
  B(32, 62, "say", "ew and ue. Repeat each word after him.", "ew y ue. Repite cada palabra después de él.",
    W((51, "screw"), (55.4, "blew"), (60, "blue"))),
  B(62, 82, "say", "ui. Repeat each word.", "ui. Repite cada palabra.",
    W((65.4, "fruit"), (78.6, "suit"))),
  B(82, 110, "say", "o and oo can make the same sound. Repeat each word.", "o y oo pueden hacer el mismo sonido. Repite cada palabra.",
    W((93.9, "move"), (106.4, "zoo")), "lesson"),
  B(110, 126, "intro", "One lesson left: a few more letter pairs and the sounds they make.",
    "Queda una lección: unos pares de letras más y los sonidos que hacen."),
 ],
 12: [
  B(0, 28, "intro", "The last lesson: a few more common sounds. Some are hard to make, so take your time and listen again.",
    "La última lección: unos sonidos comunes más. Algunos cuestan, así que tómate tu tiempo y escucha otra vez."),
  B(28, 58, "say", "au and aw. Let your mouth hang open. Repeat each word after him.", "au y aw. Deja la boca bien abierta. Repite cada palabra después de él.",
    W((50, "August"), (55.5, "saw"))),
  B(58, 82, "say", "ou and ow. Repeat each word.", "ou y ow. Repite cada palabra.",
    W((76, "cloud"), (79.5, "cow"))),
  B(82, 111, "say", "oi and oy: two vowel sounds said quickly. Repeat each word.", "oi y oy: dos sonidos de vocal dichos rápido. Repite cada palabra.",
    W((98.5, "boy"), (102.5, "coin"), (106.4, "toy")), "lesson"),
  B(111, 146, "say", "ea can also say short e, as in bread and head.", "ea también puede sonar e corta, como en bread y head.",
    W((142.4, "thread"))),
  B(146, 180, "say", "oo can be short. Repeat each word.", "oo puede ser corta. Repite cada palabra.",
    W((170, "book"), (177, "hook"))),
  B(180, 210, "intro", "You have learned many sounds. Review them as you study and your pronunciation keeps improving.",
    "Has aprendido muchos sonidos. Repásalos mientras estudias y tu pronunciación seguirá mejorando."),
 ],
}
for _L in LESSONS:
    if _L["n"] in BLOCKS: _L["blocks"] = BLOCKS[_L["n"]]
    # lessons 2 and 8 keep their chapter cards and gain one coach pause mid-lesson
    if _L["n"] == 2: _L["blocks"][1]["coach"] = "lesson"
    if _L["n"] == 8: _L["blocks"][-2]["coach"] = "lesson"
