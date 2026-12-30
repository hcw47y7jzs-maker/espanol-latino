"""Verbes français conjugués (frances/packs/fr-FR/verbs.json).

Conjugaisons : base Lefff (paquet npm french-verbs-lefff, licence Apache-2.0 / LGPL-LR). Fichier à indiquer dans CONJ.
Les verbes sont ceux du vocabulaire, par fréquence dans le français parlé.
"""
import collections, json, os, pathlib, re, sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import lexique as L

PACK = pathlib.Path(__file__).resolve().parents[2] / "frances/packs/fr-FR"
CONJ = json.load(open(os.environ.get("CONJ", "/home/claude/fr/conj.json")))
vocab = json.loads((PACK / "vocab.json").read_text(encoding="utf-8"))["words"]
ETRE = set("aller venir devenir revenir arriver partir repartir rester tomber naître mourir entrer rentrer sortir monter remonter descendre retourner parvenir apparaître".split())
SKIP = {"enfuir", "moquer", "dépêcher", "importer", "pleuvoir", "falloir", "foutre", "chier"}
ES = {"plaindre": "compadecer","être": "ser, estar", "avoir": "tener, haber", "rendre": "devolver", "tenir": "sostener, tener agarrado", "servir": "servir", "sentir": "sentir, oler", "mettre": "poner", "valoir": "valer", "suffire": "alcanzar, bastar", "plaire": "gustar"}
AV = {"ms": 0, "mp": 1, "fs": 2, "fp": 3}


def irr(inf, t):
    p, f = t["P"], t["F"]
    stem = inf[:-2]
    if inf.endswith("er") and inf != "aller":
        if inf.endswith("cer"): return "En -cer: *nous " + p[3] + "* lleva ç para que suene «s»"
        if inf.endswith("ger"): return "En -ger: *nous " + p[3] + "* guarda la e"
        if inf.endswith(("oyer", "uyer")): return "La y pasa a i: *" + ("j'" if p[0][0] in "aeé" else "je ") + p[0] + "*, pero *nous " + p[3] + "*" + (". Futuro: *j'enverrai*" if inf == "envoyer" else "")
        if inf.endswith("ayer"): return "Dos formas posibles: *je paie* o *je paye*"
        if p[0] != stem + "e":
            return f"Cambia la vocal o dobla la consonante: *je {p[0]}*, pero *nous {p[3]}*" if inf[0] not in "aeéèiouh" else f"Cambia la vocal o dobla la consonante: *j'{p[0]}*, pero *nous {p[3]}*"
        return None
    if p[3] == stem + "issons": return "Segundo grupo, como *finir*: *nous " + p[3] + "*"
    if inf.endswith("dre") and p[3] == inf[:-2] + "ons" and p[2] == inf[:-2]: return "Como *vendre*: *il " + p[2] + "*, sin t"
    return "Irregular"


out = []
seen = set()
for w in vocab:
    inf = w["es"]
    if w["pos"] != "verbo" or inf in seen or inf in SKIP or inf.replace("œ", "oe") not in CONJ or w.get("kind"):
        continue
    t = CONJ[inf]
    if any(len(t.get(k, [])) < 6 or "NA" in t[k] for k in "PFCI") or "K" not in t:
        continue
    seen.add(inf)
    ms, mp, fs, fp = (t["K"] + t["K"])[:4]
    # « je paie » et « je paye » : les deux formes sont admises, la première est la plus courante.
    two = lambda x: re.sub(r"ay(e|es|ent|er\w+)$", r"ai\1", x) + "|" + x if inf.endswith("ayer") and re.search(r"ay(e|es|ent|er\w+)$", x) else x
    P = lambda k: [two(x) for x in t[k]]
    if inf in ETRE:
        av = CONJ["être"]["P"]
        pc = [f"{av[0]} {ms}|{av[0]} {fs}", f"{av[1]} {ms}|{av[1]} {fs}", f"{av[2]} {ms}|{av[2]} {fs}", f"{av[3]} {mp}|{av[3]} {fp}", f"{av[4]} {mp}|{av[4]} {fp}|{av[4]} {ms}|{av[4]} {fs}", f"{av[5]} {mp}|{av[5]} {fp}"]
    else:
        pc = [f"{a} {ms}" for a in CONJ["avoir"]["P"]]
    imp = [None, two(t["Y"][1]), None, t["Y"][3], t["Y"][4], None] if len(t.get("Y", [])) == 6 and "NA" not in (t["Y"][1], t["Y"][3], t["Y"][4]) else None
    tenses = {"presente": P("P"), "preterito": pc, "imperfecto": P("I"), "futuro": P("F"), "condicional": P("C")}
    if imp and inf not in ("pouvoir", "devoir", "valoir"):
        tenses["imperativo"] = imp
    tenses["subj_presente"] = P("S")
    if "NA" not in t.get("J", ["NA"]):
        tenses["passe_simple"] = P("J")
    r = irr(inf, t)
    out.append({"inf": inf, "fr": ES.get(inf) or ", ".join(x for x in w["frAll"][:2] if not re.match(r"(el|la) ", x)), "irr": r, "reg": r is None, "rank": w["rank"], "lvl": "", "ger": t["G"][0], "part": ms, "aux": "être" if inf in ETRE else "avoir", "t": tenses})
    if len(out) == 390:
        break
for i, v in enumerate(out):
    v["lvl"] = "A1" if i < 110 else "A2" if i < 220 else "B1" if i < 300 else "B2" if i < 350 else "C2"
assert all("NA" not in str(v["t"]) for v in out)
(PACK / "verbs.json").write_text(json.dumps({"persons": ["je", "tu", "il", "nous", "vous", "ils"], "verbs": out}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(out), "verbos", dict(collections.Counter(v["lvl"] for v in out)), sum(1 for v in out for t in v["t"].values() for f in t if f), "formas")
