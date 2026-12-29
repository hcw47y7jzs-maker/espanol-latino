"""Construye el módulo Prononciation del francés: frances/packs/fr-FR/pron.json y lessons/pron/*.md.

La pronunciación y el corte en sílabas vienen de Lexique 3.83 (CC BY-SA 4.0). Uso: python3 tools/fr/build_pron.py
"""
import json, pathlib, random, re, sys
from collections import Counter

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import lexique as L

PACK = pathlib.Path(__file__).resolve().parents[2] / "frances/packs/fr-FR"
LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"]
SOUND_TAGS = ["uou", "fin", "emu", "nas", "r", "eu", "sz", "jch", "vb", "lia", "semi"]
rnd = random.Random(7)
errors, lessons = [], []
groups = lambda s: [[x.strip() for x in g.split(",") if x.strip()] for g in s.split("|") if g.strip()]
for path in sorted((PACK / "pron_src").glob("p*.md")):
    head, body = re.match(r"^---\n(.*?)\n---\n(.*)$", path.read_text(encoding="utf-8"), re.S).groups()
    m = {k.strip(): v.strip() for k, _, v in (l.partition(":") for l in head.splitlines())}
    lessons.append({"id": m["id"], "level": m["level"], "title": m["title"], "es": m["es"], "tag": m["tag"], "pairs": groups(m.get("pairs", "")), "same": groups(m.get("same", "")),
                    "sentences": [s.strip() for s in m["sentences"].split(" | ") if s.strip()], "md": f"lessons/pron/{m['id']}.md"})
    out = PACK / lessons[-1]["md"]
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(body.strip() + "\n", encoding="utf-8")

NAS = {"@": "an", "§": "on", "5": "in", "1": "in"}
SOUNDS = {  # etiqueta de sonido -> opciones y respuesta
    "u": {"o": ["u de rue", "ou de roue", "eu de deux"], "ans": "u de rue"},
    "ou": {"o": ["u de rue", "ou de roue", "eu de deux"], "ans": "ou de roue"},
    "eu": {"o": ["u de rue", "ou de roue", "eu de deux"], "ans": "eu de deux"},
    "an": {"o": ["an de vent", "on de bon", "in de vin"], "ans": "an de vent"},
    "on": {"o": ["an de vent", "on de bon", "in de vin"], "ans": "on de bon"},
    "in": {"o": ["an de vent", "on de bon", "in de vin"], "ans": "in de vin"},
    "z": {"o": ["z de rose", "s de tasse"], "ans": "z de rose"},
    "s": {"o": ["z de rose", "s de tasse"], "ans": "s de tasse"},
    "j": {"o": ["j de jour", "ch de chat"], "ans": "j de jour"},
    "ch": {"o": ["j de jour", "ch de chat"], "ans": "ch de chat"},
    "v": {"o": ["v de vin", "b de bain", "f de fin"], "ans": "v de vin"},
    "b": {"o": ["v de vin", "b de bain", "f de fin"], "ans": "b de bain"},
}
WHY = {
    "u": "tiene la *u* de *rue*: decí « i » con los labios redondos", "ou": "tiene la *ou* de *roue*, nuestra « u »", "eu": "tiene la *eu* de *deux*: boca de « o », voz de « e »",
    "an": "tiene la vocal nasal de *vent*, con la boca abierta", "on": "tiene la vocal nasal de *bon*, con los labios redondos", "in": "tiene la vocal nasal de *vin*, sonriendo",
    "z": "tiene una *z* que vibra, como en *rose*", "s": "tiene una *s* que no vibra, como en *tasse*", "j": "tiene la *j* de *jour*, con voz", "ch": "tiene la *ch* de *chat*, sin voz",
    "v": "tiene una *v*: los dientes tocan el labio", "b": "tiene una *b*: los labios se cierran",
}
it = lambda s: f'<i lang="fr">{s}</i>'
MUTE = re.compile(r"(?<=[a-zéèêàâîôûœ])[tdspxz]$")


def tags_for(w, p):
    t = set()
    if re.search("[yu]", p): t.add("uou")
    if MUTE.search(w) and p and p[-1] not in {"t": "t", "d": "dt", "s": "sz", "p": "p", "x": "sz", "z": "z"}[w[-1]]: t.add("fin")
    if re.search("[éèê]", w) or re.search("e.?[eE]", p): t.add("emu")
    if re.search("[@§51]", p): t.add("nas")
    if "R" in p: t.add("r")
    if re.search("[29]", p): t.add("eu")
    if "z" in p or re.search("ss|s$", w) and "s" in p: t.add("sz")
    if re.search("[SZ]", p): t.add("jch")
    if re.search("[vb]", p): t.add("vb")
    if re.search("[8wj]", p): t.add("semi")
    return t


def son_for(p):
    for keys in (("nas", {"@": "an", "§": "on", "5": "in", "1": "in"}), ("voy", {"y": "u", "u": "ou", "2": "eu", "9": "eu"}), ("jch", {"Z": "j", "S": "ch"}), ("sz", {"z": "z", "s": "s"}), ("vb", {"v": "v", "b": "b"})):
        found = {keys[1][c] for c in p if c in keys[1]}
        if len(found) == 1:
            yield found.pop()


bank = {}
L.phon.update({"vrai": "vRE", "faux": "fo", "jeanne": "Zan", "jean": "Z@", "relou": "R°lu", "chelou": "S°lu", "kiffer": "kife", "taffer": "tafe", "importons": "5pORt§", "importerai": "5pORt°RE", "semblerai": "s@bl°RE"})
KNOWN = set(L.phon)


def syl(w):
    s = L.syll.get(w, ("", w))[1]
    out = [x for x in s.replace(" ", "-").split("-") if x]
    return out if "".join(out) == w else [w]


def alts(w, p):
    """Escrituras falsas pero creíbles, que no sean otra palabra."""
    c = []
    def sub(a, b):
        if re.search(a, w): c.append(re.sub(a, b, w, count=1))
    if "y" in p: sub(r"(?<![oeaqg])u(?![ien])", "ou")
    if "u" in p: sub("ou", "u")
    sub("é", "e"); sub("è", "é"); sub("ê", "e"); sub("eau", "au"); sub("au", "o"); sub("ai", "é"); sub("ç", "c")
    sub("an(?![aeiouyn])", "en"); sub("en(?![aeiouynt])", "an"); sub("ain", "in"); sub("in(?![aeiouyn])", "ein"); sub("ph", "f"); sub("qu", "k")
    sub("([lmnprstf])\\1", r"\1"); sub("(?<=[aeiou])s(?=[aeiou])", "z"); sub("^h", ""); sub("œu", "eu"); sub("oi", "oa"); sub("ille", "ie"); sub("ch", "sh"); sub("gn", "ñ" if False else "ni")
    if MUTE.search(w): c.append(w[:-1])
    c = [x for x in dict.fromkeys(c) if x != w and x not in KNOWN and L.oe(x) not in KNOWN]
    return [c[0]] + rnd.sample(c[1:], 1) if len(c) > 1 else c


def add(w, lvl, src, rank=None, extra=()):
    w = w.lower().strip()
    if not re.fullmatch(r"[a-zà-ÿœ]+(-[a-zà-ÿœ]+)*", w): return
    if w in bank:
        bank[w]["tags"] = sorted(set(bank[w]["tags"]) | set(extra))
        if LEVELS.index(lvl) < LEVELS.index(bank[w]["lvl"]): bank[w]["lvl"] = lvl
        return
    p = L.phon.get(w, "")
    s = syl(w)
    b = {"w": w, "syl": s, "st": len(s) - 1, "lvl": lvl, "src": src, "tags": sorted(tags_for(w, p) | set(extra)), "p": p}
    if rank: b["rank"] = rank
    sons = list(son_for(p))
    if sons: b["son"] = rnd.choice(sons)
    a = alts(w, p) if p else []
    if a: b["alt"] = a
    why = [WHY[b["son"]]] if sons else []
    if "fin" in b["tags"]: why.append(f"la *{w[-1]}* final no suena")
    if w[0] == "h": why.append("la *h* es muda")
    b["rule"] = re.sub(r"\*([^*]+)\*", lambda m: it(m[1]), f"*{w}*" + (f" ({'·'.join(s)})" if len(s) > 1 else "") + (": " + "; ".join(why) if why else ": escuchala y repetila") + ".")
    bank[w] = b


vocab = json.loads((PACK / "vocab.json").read_text(encoding="utf-8"))["words"]
verbs = json.loads((PACK / "verbs.json").read_text(encoding="utf-8"))["verbs"]
for v in vocab: add(re.sub(r"\s*\(.*", "", v["es"]), v["lvl"], "vocab", v.get("rank"))
for v in verbs:
    add(v["inf"], v["lvl"], "verbe", v["rank"])
    for t, i in (("presente", 5), ("presente", 3), ("futuro", 0)):
        if v["rank"] and verbs.index(v) < 150: add(v["t"][t][i].split("|")[0], "B1" if t == "presente" else "B2", "forma")
for l in lessons:
    for g in l["pairs"] + l["same"]:
        if len(set(g)) != len(g) or len(g) < 2: errors.append(f"{l['id']}: {g}")
        for w in g:
            if " " not in w and "'" not in w: add(w, l["level"], "par", None, (l["tag"],) if l["tag"] in SOUND_TAGS else ())

# Homófonos: la misma pronunciación en la banca de palabras.
clean = lambda p: p.replace("°", "").replace("1", "5")
for l in lessons:
    ph = lambda w: clean("".join(L.phon.get(x, "?") for x in re.split(r"[ '’]", w)))
    for g in l["same"]:
        if len({ph(w).replace("E", "e").replace("O", "o") for w in g}) != 1: print("  same dudoso", l["id"], g, [ph(w) for w in g])
    for g in l["pairs"]:
        if len({ph(w) for w in g}) != len(g): print("  par dudoso", l["id"], g, [ph(w) for w in g])

LIAISON = re.compile(r"\b(les|des|mes|tes|ses|ces|nos|vos|leurs|un|on|en|nous|vous|ils|elles|deux|trois|six|dix|petit|grand|très|chez|dans|sans|mon|ton|son|aux|est|quand) [aeiouéèêàâîôûœyh]", re.I)
sentences = [{"s": s, "lvl": l["level"], "lesson": l["id"]} for l in lessons for s in l["sentences"]]
for e in json.loads((PACK / "expressions.json").read_text(encoding="utf-8"))["items"]:
    if len(e["ex"]) <= 90 and not e["ex"].startswith("—"): sentences.append({"s": e["ex"], "lvl": e["lvl"], "lesson": None, "fr": e["exFr"]})
forms = {}
for st in sentences:
    toks = re.findall(r"[a-zà-ÿœ]+", st["s"].lower())
    c = Counter(t for x in toks for t in tags_for(x, L.phon.get(x, "")))
    st["tags"] = sorted([t for t, n in c.items() if n >= 2 or t in ("nas", "sz", "jch", "vb", "eu") and n] + (["lia"] if LIAISON.search(st["s"]) else []))
    for x in toks:
        if x in L.phon and x not in bank: forms[x] = L.phon[x]
for d in ("grammar/grammar.json",):  # palabras de las frases para leer en voz alta
    for v in json.loads((PACK / d).read_text(encoding="utf-8"))["ex"].values():
        for i in v:
            for x in re.findall(r"[a-zà-ÿœ]+", (i.get("full") or "").lower()):
                if x in L.phon and x not in bank: forms[x] = L.phon[x]
if errors: sys.exit("\n".join(errors))
words = sorted(bank.values(), key=lambda b: (LEVELS.index(b["lvl"]), b.get("rank", 99999), b["w"]))
data = {"soundTags": SOUND_TAGS, "sounds": SOUNDS, "lessons": lessons, "words": words, "sentences": sentences, "forms": forms}
(PACK / "pron.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(lessons), "lecciones", len(words), "palabras", len(sentences), "frases", len(forms), "formas")
print(dict(Counter(w["lvl"] for w in words)), dict(Counter(t for w in words for t in w["tags"])), "sin p:", sum(not w["p"] for w in words), [w["w"] for w in words if not w["p"]][:40])
