"""Traductions françaises montrées après chaque réponse : packs/es-419/translations.json.

Sources : packs/es-419/tr_src/*.txt (écrites à la main) et, pour les formes verbales, la base Lefff
(paquet npm french-verbs-lefff), dont le fichier conjugations.json est indiqué dans CONJ.
À relancer après toute modification de la grammaire, de la prononciation, des verbes ou des textes.
"""
import json, os, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PACK = ROOT / "packs/es-419"
SRC = PACK / "tr_src"
CONJ = json.load(open(os.environ.get("CONJ", "/home/claude/fr/conj.json")))
load = lambda p: json.loads((PACK / p).read_text(encoding="utf-8"))
lines = lambda n: [l for l in (SRC / n).read_text(encoding="utf-8").splitlines() if l.strip()]
errors = []

# ---------- Verbes : ce qu'il faut pour conjuguer la traduction ----------
ETRE = set("aller venir devenir revenir arriver partir repartir rester tomber naître mourir entrer rentrer sortir monter descendre retourner parvenir intervenir survenir provenir apparaître".split())
verbs = load("verbs.json")["verbs"]
first = lambda f: re.sub(r'\([^)]*\)|"[^"]*"', "", f).split(";")[0].split(",")[0].strip(" :")
conj, vmap = {}, {}
for v in verbs:
    f = {"yacer": "reposer"}.get(v["inf"]) or first(v["fr"])
    vmap[v["inf"]] = f
    if f in conj: continue
    m = re.match(r"^(se |s')?(\S+)(.*)$", f)
    t = CONJ.get(m[2])
    if not t: errors.append(f"verbe {f}"); continue
    n = lambda k, size=6: [None if x in ("NA", None) else x for x in t.get(k, [None] * size)]
    kk = [x for x in n("K", 4)]
    conj[f] = {"P": n("P"), "I": n("I"), "F": n("F"), "C": n("C"), "S": n("S"), "Y": [n("Y")[1], n("Y")[3], n("Y")[4]], "K": kk}
    if m[1]: conj[f]["r"] = 1
    if m[1] or m[2] in ETRE: conj[f]["e"] = 1
    if m[3].strip(): conj[f]["x"] = m[3].strip()

VOW = re.compile(r"^[aeiouyéèêàâîïôûœh]", re.I)
ASP = {"haïr"}
def j(form, inf=""): return ("j'" if VOW.match(form) and inf not in ASP else "je ") + form
def present(f, i):
    c = conj[f]; x = c["P"][i]
    if not x: return None
    cl = [("me", "m'"), ("te", "t'"), ("se", "s'")][i] if c.get("r") else None
    s = (cl[1] if VOW.match(x) else cl[0] + " ") + x if cl else x
    s += (" " + c["x"] if c.get("x") else "")
    s = j(s, f) if i == 0 else ("tu " if i == 1 else "il ") + s
    return s + ("…" if re.search(r" (de|à)$", s) else "")
def imper(f):
    c = conj[f]; x = c["Y"][0]
    if not x: return None
    s = x + ("-toi" if c.get("r") else "") + (" " + c["x"] if c.get("x") else "")
    return s + ("…" if re.search(r" (de|à)$", s) else "") + " !"

# ---------- Mots de la prononciation ----------
hand = dict(l.split("=", 1) for l in lines("mots.txt"))
vocab = {}
for w in load("vocab.json")["words"]: vocab.setdefault(w["es"].lower(), w["fr"])
clean = lambda f: re.sub(r"\s*\([^)]*\)|\"[^\"]*\"", "", f.split(";")[0]).strip(" :")
inf_fr = {v["inf"]: clean(v["fr"]) for v in verbs}
vos = {}
for v in verbs:
    f = vmap[v["inf"]]
    if f not in conj: continue
    for form in (v["t"]["presente"][2] or "").split("|"): vos.setdefault(form, present(f, 1))
    if v["t"].get("imperativo"):
        for form in (v["t"]["imperativo"][2] or "").split("|"): vos.setdefault(form, imper(f))
pron = load("pron.json")
words = {}
for w in pron["words"]:
    k = w["w"]
    x = hand.get(k) or (vos.get(k) if w["src"] == "vos" else None) or vocab.get(k) or inf_fr.get(k) or vos.get(k)
    if x: words[k] = x
    else: errors.append(f"mot {k}")

# ---------- Phrases ----------
sent = {}
for l in lines("grammaire.txt"):
    a, b = l.split(" == ") if " == " in l else l.split(" = ", 1)
    sent[a] = b
g = load("grammar/grammar.json")
for l in lines("vrai-faux.txt"):
    a, b = l.split(" | ", 1)
    sent[a] = b
for xs in g["ex"].values():
    for x in xs:
        if x["t"] != "O" and (x["id"] if x["t"] == "V" else x.get("full") or x["q"]) not in sent: errors.append(f"grammaire {x['id']}")
for l in lines("phrases-prononciation.txt"):
    a, b = l.split(" = ", 1)
    sent[a] = b
for s in pron["sentences"]:
    if not s.get("fr") and s["s"] not in sent: errors.append(f"phrase {s['s']}")

# ---------- Questions des textes, de B1 à C2 ----------
d = load("practica.json")
blocks = {}
for path in (SRC / "questions.txt", ROOT / "frances/packs/fr-FR/practica_src/viejas.txt"):
    for b in re.split(r"^## ", path.read_text(encoding="utf-8"), flags=re.M)[1:]:
        i, *qs = b.strip().splitlines()
        blocks.setdefault(i.strip(), [q for q in qs if q.startswith("?")])
quest = {}
for t in d["lecturas"] + d["escuchas"]:
    if t["lvl"] in ("A1", "A2"): continue
    qs = blocks.get(t["id"], [])
    if len(qs) != len(t["q"]): errors.append(f"questions {t['id']} : {len(qs)}/{len(t['q'])}"); continue
    out = []
    for q, l in zip(t["q"], qs):
        parts = [x.strip() for x in re.sub(r"^\?v? ", "", l).split(" | ")]
        if bool(q.get("vf")) != l.startswith("?v"): errors.append(f"ordre {t['id']} {l}")
        if q.get("vf"): out.append([parts[0]])
        else:
            if len(parts) != 1 + len(q["o"]): errors.append(f"options {t['id']} {l}")
            out.append(parts)
    quest[t["id"]] = out

# Début des phrases à compléter du module Verbes ; le deuxième élément change le temps français si besoin.
frames = {
    "Todos los días,": "Tous les jours,", "Normalmente,": "Normalement,", "Ahora": "Maintenant,", "Siempre": "Toujours,", "Los domingos,": "Le dimanche,", "En general,": "En général,",
    "Ayer": "Hier,", "Anoche": "Hier soir,", "El año pasado": "L'année dernière,", "La semana pasada": "La semaine dernière,", "En 2019": "En 2019,", "Hace dos años": "Il y a deux ans,", "El otro día": "L'autre jour,",
    "Antes": "Avant,", "En aquella época": "À cette époque-là,", "Todos los veranos, antes,": "Tous les étés, avant,", "Mientras llovía,": "Pendant qu'il pleuvait,", "En esos años": "Ces années-là,", "De vez en cuando, en aquel tiempo,": "De temps en temps, à cette époque,",
    "Mañana": "Demain,", "El año que viene": "L'année prochaine,", "Dentro de diez años": "Dans dix ans,", "Algún día": "Un jour,", "La próxima semana": "La semaine prochaine,", "Seguramente": "Sûrement,",
    "Con más tiempo,": "Avec plus de temps,", "En ese caso,": "Dans ce cas,", "Con más plata,": "Avec plus d'argent,", "En otra vida,": "Dans une autre vie,", "Sin este trabajo,": "Sans ce travail,", "En tu lugar,": "À ta place,",
    "Quiero que": "Je veux que", "Ojalá que": "Pourvu que", "Es mejor que": "Il vaut mieux que", "Espero que": ["J'espère que", "futuro"],
    "Quería que": "Je voulais que", "Era mejor que": "Il valait mieux que", "Esperaba que": ["J'espérais que", "condicional"],
}
pk = load("pack.json")
for t in pk["verbs"]["tenses"] + pk["verbs"]["auxTenses"]:
    for m in t.get("markers", []) + pk["journey"]["verbs"]["auxFrames"].get(t["id"], []):
        if m not in frames: errors.append(f"début de phrase {m}")
if errors: sys.exit("\n".join(errors))
out = {"sent": sent, "words": words, "q": quest, "conj": conj, "verbs": vmap, "frames": frames}
(PACK / "translations.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(sent), "phrases", len(words), "mots", sum(map(len, quest.values())), "questions", len(conj), "verbes", (PACK / "translations.json").stat().st_size // 1024, "Ko")
