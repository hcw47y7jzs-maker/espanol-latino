"""Vocabulaire français -> espagnol d'Argentine (frances/packs/fr-FR/vocab.json).

- Ordre : fréquence des mots dans les sous-titres de films (Lexique 3.83), donc le français parlé.
- Sens : le dictionnaire de l'application espagnole, lu à l'envers, corrigé et complété à la main
  (vocab_src/correcciones.txt). C1 : faux amis. C2 : français familier.
Usage : python3 tools/fr/build_vocab.py
"""
import collections, json, pathlib, re, sys, unicodedata

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import lexique as L

ROOT = pathlib.Path(__file__).resolve().parents[2]
PACK = ROOT / "frances/packs/fr-FR"
SRC = json.loads((ROOT / "packs/es-419/vocab.json").read_text(encoding="utf-8"))["words"]
SIZE = 3000
SKIP = set("""oh hé ok ah pol nègre nana gars viol violer putain pute merde foutre chier con cul salope connard baiser enculer niquer
sexe drogue tir char duc comte comme-ci or car dit an soi un-peu autres mes tes ses nos vos ma ta sa mon ton son notre votre mien tien sien arabe juif indien
suicider suicide cocaïne héroïne race esclave mule peso caporal colonel sergent baron soviétique communiste nazi vampire majesté blâmer
petit-déjeuner âgé accusé armé payé blessé interdit caché compris fermé fatigué fâché aimé obligé condamné surpris mort assis connu cassé perdu occupé intéressé endormi chargé uni glacé élevé associé invité-e""".split())
PM = {"NOM": "nom", "VER": "verbe", "AUX": "verbe", "ADJ": "adjectif", "ADV": "adverbe"}
PLURAL = {"vacances", "lunettes", "toilettes", "bagages", "frites", "soldes", "yeux", "petits-enfants", "baskets", "fringues", "gens", "funérailles"}
MASC_FORCE = {"après-midi": "m", "élève": "m", "enfant": "m", "collègue": "m", "artiste": "m", "touriste": "m", "gosse": "m", "pote": "m", "ordre": "m", "livre": "m", "tour": "m", "poste": "m", "mode": "f", "voile": "f", "manche": "f", "garde": "m", "vase": "m", "page": "f", "poêle": "f", "mémoire": "f", "merci": "m", "prof": "m", "aide": "f", "critique": "f", "physique": "m", "flic": "m", "pub": "f", "couple": "m", "mort": "f", "somme": "f", "guide": "m", "locataire": "m", "propriétaire": "m", "malade": "m", "moule": "f", "meuf": "f", "keuf": "m", "relou": "m", "taf": "m", "clope": "f", "galère": "f", "t-shirt": "m", "trottinette": "f", "colocation": "f", "piña": "m", "steak": "m", "lave-linge": "m", "lave-vaisselle": "m", "sac à dos": "m", "rond-point": "m", "rez-de-chaussée": "m", "petit déjeuner": "m", "petit-déjeuner": "m", "feu rouge": "m", "mal de tête": "m", "beau-frère": "m", "beau-père": "m", "week-end": "m"}

# Genres : base Lefff (paquet french-words-gender-lefff, licence LGPL-LR), sauf les mots à deux genres, tranchés ici.
LEFFF = json.loads((ROOT / "tools/fr/generos.json").read_text(encoding="utf-8"))
FEM = set("fois part fin gauche radio politique mémoire poche ombre vidéo œuvre page rencontre somme mode vague souris croix période pub barbe cave critique crème orange voile plume manche chèvre marine foudre noix flèche ordonnance paille paix voix aide clope galère carte sécurité meuf bière trottinette cuillère fourchette nouvelle copine justice".split())
unsure = []
inv = collections.defaultdict(list)
for i, w in enumerate(SRC):
    for j, a in enumerate(w["frAll"]):
        a = re.sub(r"\s*\(.*?\)", "", re.sub(r"^(le |la |les |l'|un |une |se |s')", "", a.strip().lower()))
        inv[L.oe(a)].append((j * 2000 + i, w))


def from_inverse(fr):
    cand = [(k, w) for k, w in sorted(inv[fr], key=lambda t: t[0]) if w.get("kind") != "ext"]
    cats = [(v[0], c) for (l, c), v in L.lemma.items() if l == fr] if fr in L.total else []
    pos = PM.get(max(cats)[1]) if cats else None
    same = [w for _, w in cand if pos and w["pos"].startswith(pos)]
    out = []
    for w in same + [w for _, w in cand]:
        t = f"{w['art']} {w['es']}" if w["art"] else w["es"]
        if t not in out:
            out.append(t)
    return out[:3]


fixes, notes, order = {}, {}, []
for ln in (PACK / "vocab_src/correcciones.txt").read_text(encoding="utf-8").splitlines():
    if not ln.strip() or ln.startswith("#"):
        continue
    p = [x.strip() for x in ln.split("|")]
    fixes[p[0]] = [a.strip() for a in p[1].split("/")]
    if len(p) > 2:
        notes[p[0]] = p[2]
    order.append(p[0])

STRIP = r"^(el/la|el|la|los|las) "
RANK = collections.defaultdict(float, L.total)
RANK.update({k: v for k, v in L.freq.items() if k not in L.total and k in fixes})


def slug(w):
    return re.sub(r"[^a-z0-9]+", "-", unicodedata.normalize("NFD", w.replace("œ", "oe")).encode("ascii", "ignore").decode().lower()).strip("-")


def make(fr, senses, note, lvl=None, kind=None):
    noun = bool(re.match(STRIP, senses[0])) and fr not in {"le", "la", "les", "celui", "celle", "pas", "du", "au", "aux", "personne", "demain", "la plupart"}
    cats = {c: v for (l, c), v in L.lemma.items() if l == fr} if fr in L.total else {}
    g = art = None
    if noun:
        head = fr.split(" ")[0].split("-")[0] if fr not in L.total else fr
        key = fr.replace("œ", "oe")
        gen = MASC_FORCE.get(fr) or ("f" if fr in FEM else "") or {"M": "m", "F": "f"}.get(LEFFF.get(key), "")
        if not gen:
            g0 = L.gender.get(fr) or L.gender.get(head)
            gen = MASC_FORCE.get(head) or ("f" if head in FEM else "") or {"M": "m", "F": "f"}.get(LEFFF.get(head), "") or (g0.most_common(1)[0][0] if g0 else "")
            unsure.append(fr)
        gen = gen or "m"
        if fr in PLURAL:
            art, g = "les", "p"
        else:
            g = gen if gen in ("m", "f") else "m"
            vowel = re.match(r"[aeiouyàâéèêëîïôœh]", fr) and not re.match(r"(haine|hall|haricot|hasard|haut|hauteur|héros|homard|honte|hors|housse|huit|hanche|harpe|hache|hibou|onze|yaourt|yacht|hockey|hamac|hurlement|hamster)", fr)
            art = ("un" if g == "m" else "une") if vowel else ("le" if g == "m" else "la")
    elif re.search(r"(er|ir|re|oir)$", fr) and ("VER" in cats or "AUX" in cats) and re.search(r"(ar|er|ir|ír|se|r)\b", senses[0]):
        noun = False
    pos = "nom" if noun else "verbo" if ("VER" in cats or "AUX" in cats) and re.search(r"(ar|er|ir|ír|rse|arlo)\b", senses[0]) else "adjetivo" if "ADJ" in cats and max(cats, key=lambda c: cats[c][0]) in ("ADJ", "NOM", "ADV") else "adverbio" if "ADV" in cats else "mot"
    plain = list(dict.fromkeys(re.sub(STRIP, "", s) if noun else s for s in senses))
    if pos == "adjetivo" and not note:
        f = L.fem.get(fr)
        if f and f not in (fr, fr + "e"):
            note = f"Femenino: *{f}*."
    return {"id": f"{'f' if not kind else kind + '-'}{slug(fr)}", "rank": None, "es": fr, "art": art, "g": g, "fr": plain[0], "frAll": plain, "frFull": ", ".join(plain), "pos": pos, "lvl": lvl, **({"note": note} if note else {}), **({"kind": kind} if kind else {})}


words, seen = [], set()
cands = [w for w in inv if w in L.total and w not in SKIP and (len(w) > 1 or w in "ày") and w not in fixes]
cands += [w for w in order if fixes[w] != ["-"] and not notes.get(w, "").startswith("Familiar")]
# Les expressions de plusieurs mots n'ont pas de fréquence : on les place avec les mots de la vie courante.
cands.sort(key=lambda w: -(RANK[w] or 32))
for fr in cands[: SIZE + 60]:
    s = fixes.get(fr) or from_inverse(fr)
    if not s:
        continue
    w = make(fr, s, notes.get(fr))
    if w["id"] in seen:
        w["id"] += "-2"
    seen.add(w["id"])
    words.append(w)
words = words[:SIZE]
for i, w in enumerate(words):
    w["rank"] = i + 1
    w["lvl"] = ["A1", "A2", "B1", "B2"][i * 4 // SIZE]
for ln in (PACK / "vocab_src/falsos-amigos.txt").read_text(encoding="utf-8").splitlines():
    if ln.strip() and not ln.startswith("#"):
        a, b, c = [x.strip() for x in ln.split("|")]
        base = from_inverse(a) or fixes.get(a) or []
        w = make(a, [x.strip() for x in b.split("/")], c, "C1", "fa")
        ref = next((x for x in words if x["es"] == a), None)
        noun = ref and ref["art"]
        if noun:
            w["art"], w["g"], w["pos"] = ref["art"], ref["g"], "nom"
        elif (a, "NOM") in L.lemma and max((v[0], c2) for (l, c2), v in L.lemma.items() if l == a)[1] == "NOM":
            w2 = make(a, ["el " + b.split("/")[0].strip()], None)
            w["art"], w["g"], w["pos"] = w2["art"], w2["g"], "nom"
        words.append(w)
fam = [w for w in order if notes.get(w, "").startswith(("Familiar", "Grosero"))]
for fr in fam:
    words = [w for w in words if not (w["es"] == fr and not w.get("kind"))]
for fr in fam:
    w = make(fr, fixes[fr], notes[fr], "C2", "ar")
    words.append(w)

lots, count = [], collections.Counter()
for w in words:
    n = count[w["lvl"]] // 50 + 1
    if w["lvl"][0] == "C":
        n = 1 if w["lvl"] == "C1" else min(n, 2)
    count[w["lvl"]] += 1
    w["lot"] = f"{w['lvl']}-{n}"
    if not lots or lots[-1]["id"] != w["lot"]:
        lots.append({"id": w["lot"], "lvl": w["lvl"], "n": 0, "first": w["es"], "title": ""})
    lots[-1]["n"] += 1
total = 0
for l in lots:
    l["title"] = "Falsos amigos" if l["lvl"] == "C1" else "Francés familiar" if l["lvl"] == "C2" else f"Palabras {total + 1} a {total + l['n']}"
    total += l["n"]
dup = [k for k, n in collections.Counter(w["id"] for w in words).items() if n > 1]
assert not dup, dup
(PACK / "vocab.json").write_text(json.dumps({"lots": lots, "words": words}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("género por verificar:", " ".join(u for u in unsure if any(w["es"] == u and w["g"] == "m" for w in words)))
print(len(words), "palabras", dict(collections.Counter(w["lvl"] for w in words)), dict(collections.Counter(w["pos"] for w in words)))
