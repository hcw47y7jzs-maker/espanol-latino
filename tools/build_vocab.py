"""Construit packs/es-419/vocab.json : les 3 000 mots du paquet Anki + les listes C1/C2 (vocab_src/).

- Niveaux A1–B2 par rang de fréquence (repères : tailles de vocabulaire par niveau de Milton & Alexiou).
- C1 : faux amis ; C2 : révision des mots d'Argentine, et mots d'ailleurs à reconnaître.
- Les mots argentins passent avant ceux d'Espagne ou du Mexique (vocab_src/argentina-*.txt).
- Pour chaque mot : traduction courte (affichée dans les QCM) et réponses françaises acceptées.
Usage : python3 tools/build_vocab.py
"""
import json, pathlib, re, sys, unicodedata
from collections import Counter

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACK = ROOT / "packs" / "es-419"
seed = json.loads((PACK / "source" / "anki_seed.json").read_text(encoding="utf-8"))

LOT = 50
BANDS = [("A1", 750), ("A2", 1500), ("B1", 2250), ("B2", 3000)]


def level_for(rank):
    for lvl, top in BANDS:
        if rank <= top:
            return lvl
    return "B2"


def clean_fr(fr: str):
    """« voiture (Mexique, Esp.) ; ailleurs en AL : auto, carro » -> court « voiture », acceptées [voiture]."""
    segs = [s.strip() for s in fr.split(";")]
    accepted, short = [], None
    for k, seg in enumerate(segs):
        if any(c in seg for c in ':="«»') or re.search(r"\b(AL|Esp|Mex|Arg)\b", seg):
            continue
        seg = re.sub(r"\([^)]*\)", "", seg).strip(" ,.")
        if not seg:
            continue
        parts = [p.strip(" .") for p in re.split(r",|/", seg) if p.strip(" .")]
        if short is None:
            short = ", ".join(parts[:2])
        accepted += parts
    if not short:  # tout était entre parenthèses ou annoté : on garde le premier segment brut
        short = re.sub(r"\([^)]*\)", "", segs[0]).strip(" ,.") or segs[0]
        accepted = [short]
    # « m. ressemblance » (sens du nom) -> « ressemblance »
    abbr = r"^(m|f|adv|adj|v|n|fam|pl)\.\s+"
    accepted = [re.sub(abbr, "", a) for a in accepted]
    short = re.sub(abbr, "", short)
    seen, out = set(), []
    for a in accepted:
        if a and a.lower() not in seen:
            seen.add(a.lower())
            out.append(a)
    return short, out


words = []
for v in seed["vocabulary"]:
    short, acc = clean_fr(v["fr"])
    g = {"m.": "m", "f.": "f", "m./f.": "mf"}.get(v["gender"])
    words.append({
        "id": f"w{v['rank']}", "rank": v["rank"], "es": v["es"], "art": v["article"], "g": g,
        "fr": short, "frAll": acc, "frFull": v["fr"], "pos": v["pos"], "lvl": level_for(v["rank"]),
    })


def read_extra(name, lvl, kind):
    out = []
    for ln, line in enumerate((PACK / "vocab_src" / name).read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        es, fr, note = [x.strip() for x in line.split(" | ")]
        m = re.match(r"^(el|la|los|las|un) (.+)$", es)
        art, word = (m.group(1), m.group(2)) if m and m.group(1) != "un" else (None, es)
        g = {"el": "m", "la": "f", "los": "m", "las": "f"}.get(art)
        acc = [a.strip() for a in fr.split("/")]
        slug = unicodedata.normalize("NFD", word).encode("ascii", "ignore").decode().replace(" ", "-")
        out.append({
            "id": f"{kind}-{slug}", "rank": None, "es": word, "art": art, "g": g, "fr": acc[0] if len(acc[0]) < 28 else acc[0][:28],
            "frAll": acc, "frFull": fr.replace(" / ", ", "), "pos": "nom" if art else "mot", "lvl": lvl, "note": note, "kind": kind,
        })
    return out


words += read_extra("c1-faux-amis.txt", "C1", "fa")
words += read_extra("c2-argentina.txt", "C2", "ar")

# ---- Priorité à l'argentin (vocab_src/argentina-*.txt) ----
def slug_of(word):
    return unicodedata.normalize("NFD", word).encode("ascii", "ignore").decode().replace(" ", "-")


by_id = {w["id"]: w for w in words}
taken = {(w["es"], w["art"]) for w in words}
fresh = []
for line in (PACK / "vocab_src" / "argentina-nouveaux.txt").read_text(encoding="utf-8").splitlines():
    if not line.strip() or line.startswith("#"):
        continue
    lvl, es, fr, note = [x.strip() for x in line.split(" | ")]
    m = re.match(r"^(el|la|los|las) (.+)$", es)
    art, word = (m.group(1), m.group(2)) if m else (None, es)
    if (word, art) in taken:
        sys.exit(f"argentina-nouveaux : « {es} » existe déjà")
    acc = [a.strip() for a in fr.split("/")]
    w = {"id": f"no-{slug_of(word)}", "rank": None, "es": word, "art": art, "g": {"el": "m", "la": "f", "los": "m", "las": "f"}.get(art),
         "fr": acc[0], "frAll": acc, "frFull": ", ".join(acc), "pos": "nom" if art else "mot", "lvl": lvl, "note": note, "kind": "ar"}
    fresh.append(w)
    by_id[w["id"]] = w

rules = [[x.strip() for x in line.split(" | ")] for line in (PACK / "vocab_src" / "argentina-ordre.txt").read_text(encoding="utf-8").splitlines() if line.strip() and not line.startswith("#")]
for op, wid, arg in rules:
    if wid not in by_id:
        sys.exit(f"argentina-ordre : {wid} inconnu")
    w = by_id[wid]
    if op == "sens":
        acc = [a.strip() for a in arg.split("/")]
        w["fr"], w["frAll"] = acc[0], acc + [a for a in w["frAll"] if a not in acc and not re.search(r"[(⚠]", a)]
        w["frFull"] = ", ".join(w["frAll"])
    elif op == "note":
        w["note"] = arg

# Chaque niveau est une liste de places. Un mot « d'ailleurs » libère la sienne pour un mot argentin.
order = {lvl: [w for w in words if w["lvl"] == lvl] for lvl in ["A1", "A2", "B1", "B2", "C1", "C2"]}


def locate(wid):
    for lvl, lst in order.items():
        for i, w in enumerate(lst):
            if w and w["id"] == wid:
                return lvl, i
    return None


abroad, waiting = [], {lvl: [] for lvl in order}
for op, wid, arg in rules:
    if op == "ailleurs":
        lvl, i = locate(wid)
        w = order[lvl][i]
        order[lvl][i] = None
        w["kind"] = "ext"
        w["note"] = f"En Argentine, on dit {' ou '.join(f'*{x.strip()}*' for x in arg.split(','))}."
        w["slot"] = (lvl, i)
        abroad.append(w)
slots = {w["id"]: w.pop("slot") for w in abroad}
for op, wid, arg in rules:
    if op == "avant":
        lvl, i = locate(wid)
        w = order[lvl][i]
        if lvl == "C2":
            order[lvl].pop(i)
        else:
            order[lvl][i] = None
        if arg in slots:
            l2, j = slots[arg]
            assert order[l2][j] is None, f"place de {arg} déjà prise"
            order[l2][j] = w
        else:
            waiting[arg].append(w)
    elif op == "echange":
        (l1, i), (l2, j) = locate(wid), locate(arg)
        order[l1][i], order[l2][j] = order[l2][j], order[l1][i]
for w in fresh:
    waiting[w["lvl"]].append(w)
for lvl, lst in order.items():
    queue = waiting[lvl]
    # les nouveaux mots remplissent les places libres, puis s'ajoutent à intervalles réguliers
    lst = [w if w else (queue.pop(0) if queue else None) for w in lst]
    lst = [w for w in lst if w]
    if queue:
        step = max(1, len(lst) // (len(queue) + 1))
        for k, w in enumerate(queue):
            lst.insert((k + 1) * step + k, w)
    order[lvl] = lst
    for w in lst:
        w["lvl"] = lvl
for w in abroad:
    w["lvl"] = "C2"
order["C2"] += abroad
words = [w for lvl in order for w in order[lvl]]

# Lots de 50 mots par niveau (un reste de moins de 15 mots rejoint le lot précédent)
size = Counter(w["lvl"] for w in words)
lots, counters, total = [], Counter(), 0
for w in words:
    lvl = w["lvl"]
    ext = w.get("kind") == "ext"
    if lvl == "C2":
        lot_id = "C2-2" if ext else "C2-1"
    else:
        full = max(1, (size[lvl] + LOT - 15) // LOT)
        lot_id = f"{lvl}-{min(counters[lvl] // LOT, full - 1) + 1}"
        counters[lvl] += 1
    w["lot"] = lot_id
    if not lots or lots[-1]["id"] != lot_id:
        lots.append({"id": lot_id, "lvl": lvl, "n": 0, "first": w["es"], "title": None, "from": total + 1})
    lots[-1]["n"] += 1
    total += 1
for lot in lots:
    a = lot.pop("from")
    lot["title"] = {"C1": "Faux amis", "C2": "Mots d'Argentine : révision"}.get(lot["lvl"]) or f"Mots {a} à {a + lot['n'] - 1}"
    if lot["id"] == "C2-2":
        lot["title"] = "Mots d'ailleurs, à reconnaître"

errors = []
ids = Counter(w["id"] for w in words)
errors += [f"identifiant en double : {k}" for k, n in ids.items() if n > 1]
for w in words:
    if not w["fr"] or not w["frAll"]:
        errors.append(f"traduction vide : {w['es']}")

(PACK / "vocab.json").write_text(json.dumps({"lots": lots, "words": words}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(words), "mots,", len(lots), "lots", dict(Counter(w["lvl"] for w in words)))
if errors:
    print("\n".join(errors))
    sys.exit(1)
