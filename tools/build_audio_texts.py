"""Liste tous les textes que l'app peut lire à voix haute -> packs/<pack>/audio/texts.json.

Le workflow GitHub « Audios » lit ce fichier et enregistre les textes manquants avec la voix Piper.
Usage : python3 tools/build_audio_texts.py [es-419]

La clé d'un texte (speech_key) doit rester identique à celle de core/audio.js.
"""
import json, pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACK_ID = sys.argv[1] if len(sys.argv) > 1 else "es-419"
PACK = ROOT / PACK_ID if "/" in PACK_ID else ROOT / "packs" / PACK_ID
FR = PACK.name.startswith("fr")


def speech_key(text: str) -> str:
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", text).strip().lower())


pack = json.loads((PACK / "pack.json").read_text(encoding="utf-8"))
texts: dict[str, str] = {}


def add(text: str, source: str) -> None:
    text = text.strip()
    if not text or text.startswith("-") or not re.search(r"[a-zà-ÿœ]", text, re.I):
        return  # les terminaisons seules (« -ar ») restent lues par la voix de l'appareil
    texts.setdefault(speech_key(text), text)


# ---- Verbes : infinitif, chaque forme seule, et « pronom + forme » des tableaux ----
speech = pack["persons"]["speech"]
order = pack["persons"]["order"]
main_tenses = [t["id"] for t in pack["verbs"]["tenses"]]
verbs = json.loads((PACK / pack["verbs"]["data"]).read_text(encoding="utf-8"))["verbs"]
for v in verbs:
    add(v["inf"], "verbe")
    for t in main_tenses:
        row = v["t"].get(t)
        if not row:
            continue
        for i, form in enumerate(row):
            if not form:
                continue
            first = form.split("|")[0]
            for x in form.split("|") if FR else [first]:
                add(x, "forme")
            if t != "imperativo":
                who = speech[order[i]]
                add(f"j'{first}" if FR and who == "je" and re.match(r"[aeiouyéèêàâîïôûœh]", first) and not re.match(r"ha[iï]", first) else f"{who} {first}", "tableau")

# ---- Leçons : tous les passages en espagnol (*…*) ----
for md in sorted((PACK / "lessons").rglob("*.md")):
    body = md.read_text(encoding="utf-8")
    if FR:
        body = body.replace("**", "")  # negrita dentro de la cursiva
    body = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", body)
    for m in re.finditer(r"\*\*\*([^*]+)\*\*\*|(?<!\*)\*([^*]+)\*(?!\*)", body):
        add(m.group(1) or m.group(2), md.name)

# ---- Grammaire : phrases complètes des exercices ----
gpath = PACK / "grammar" / "grammar.json"
if gpath.exists():
    g = json.loads(gpath.read_text(encoding="utf-8"))
    for items in g["ex"].values():
        for it in items:
            if it.get("full"):
                add(it["full"], "grammaire")
            if it["t"] == "O":
                add(it["a"][0], "grammaire")

# ---- Vocabulaire : chaque mot, avec son article pour les noms ----
vpath = PACK / "vocab.json"
if vpath.exists():
    for wd in json.loads(vpath.read_text(encoding="utf-8"))["words"]:
        add(f"{wd['art']} {wd['es']}" if wd["art"] else wd["es"], "vocabulaire")

# ---- Expressions : chaque forme et chaque phrase d'exemple ----
epath = PACK / "expressions.json"
if epath.exists():
    for e in json.loads(epath.read_text(encoding="utf-8"))["items"]:
        add(e["main"], "expression")
        for v in e["esAll"]:
            add(v, "expression")
        add(e["ex"], "expression")

# ---- Prononciation : chaque mot de la banque (sans article), les paires, les phrases ----
ppath = PACK / "pron.json"
if ppath.exists():
    pr = json.loads(ppath.read_text(encoding="utf-8"))
    for w in pr["words"]:
        add(w["w"], "prononciation")
    for s in pr["sentences"]:
        add(s["s"], "prononciation")
    for les in pr["lessons"]:
        for g in les["pairs"] + les["same"]:
            for x in g:
                add(x, "prononciation")

# ---- Práctica : phrases à traduire, textes de lecture, répliques des dialogues ([b] = seconde voix) ----
xpath = PACK / "practica.json"
if xpath.exists():
    px = json.loads(xpath.read_text(encoding="utf-8"))
    for f in px["frases"]:
        add(f["es"][0], "práctica")
    for t in px["lecturas"]:
        for ln in t["lines"]:
            add(ln["es"], "práctica")
    for t in px["escuchas"]:
        for ln in t["lines"]:
            add(("[b] " if ln["sp"] == "B" else "") + ln["es"], "práctica")

# ---- Petites cartes de leçon ----
cpath = PACK / "cards.json"
if cpath.exists():
    for group in json.loads(cpath.read_text(encoding="utf-8")).values():
        for cards in group.values():
            for card in cards:
                add(card["say"], "carte")

# ---- Phrases fixes de l'interface ----
for phrase in pack.get("speechExtras", []):
    add(phrase, "interface")

out = PACK / "audio" / "texts.json"
out.parent.mkdir(parents=True, exist_ok=True)
items = [texts[k] for k in sorted(texts)]
out.write_text(json.dumps(items, ensure_ascii=False, indent=0), encoding="utf-8")
print(f"{len(items)} textes -> {out.relative_to(ROOT)}")
