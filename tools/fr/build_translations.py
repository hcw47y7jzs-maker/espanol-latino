"""Traducciones al español de Salta que se muestran después de cada respuesta: frances/packs/fr-FR/translations.json.

Fuentes: frances/packs/fr-FR/tr_src/*.txt (escritas a mano), las preguntas originales en español de packs/es-419
y las conjugaciones de tools/fr/conjugar.py. Avisa de todo lo que falta. Uso: python3 tools/fr/build_translations.py
"""
import json, pathlib, re, sys
from conjugar import conjugate, ROOT

PACK, SRC = ROOT / "frances/packs/fr-FR", ROOT / "frances/packs/fr-FR/tr_src"
load = lambda p: json.loads((PACK / p).read_text(encoding="utf-8"))
lines = lambda n: [l for l in (SRC / n).read_text(encoding="utf-8").splitlines() if l.strip()]
errors = []

# ---------- Verbos ----------
CHOICE = {
    "essayer": "intentar", "battre": "batir", "retenir": "retener", "confier": "confiar", "attacher": "atar", "ranger": "ordenar", "débarrasser": "levantar la mesa",
    "oser": "atreverse", "repartir": "irse de nuevo", "plaindre": "compadecer", "vérifier": "revisar", "allonger": "alargar", "manquer": "faltar",
}
# Imperativos con pronombre: vos, usted, nosotros, ustedes.
REFL = {
    "irse": ("andate", "váyase", "vámonos", "váyanse"), "quedarse": ("quedate", "quédese", "quedémonos", "quédense"), "volverse": ("volvete", "vuélvase", "volvámonos", "vuélvanse"),
    "parecerse": ("parecete", "parézcase", "parezcámonos", "parézcanse"), "casarse": ("casate", "cásese", "casémonos", "cásense"), "encontrarse": ("encontrate", "encuéntrese", "encontrémonos", "encuéntrense"),
    "atreverse": ("atrevete", "atrévase", "atrevámonos", "atrévanse"), "llevarse": ("llevate", "llévese", "llevémonos", "llévense"), "hundirse": ("hundite", "húndase", "hundámonos", "húndanse"),
}
KEYS = {"presente": "P", "preterito": "R", "imperfecto": "I", "futuro": "F", "condicional": "C", "subj_presente": "S", "imperativo": "Y"}
first = lambda f: re.sub(r"\([^)]*\)", "", f).split(";")[0].split(",")[0].strip()
verbs = load("verbs.json")["verbs"]
conj, vmap = {}, {}
for v in verbs:
    f = CHOICE.get(v["inf"]) or first(v["fr"])
    vmap[v["inf"]] = f
    if f in conj: continue
    head, _, rest = f.partition(" ")
    base = re.sub("se$", "", head)
    if not re.search("[aeií]r$", base): errors.append(f"verbo {f}"); continue
    conj[f] = {KEYS[k]: x for k, x in conjugate(base).items()}
    if head != base:
        conj[f]["r"] = 1
        a, b, c, d = REFL[head]
        conj[f]["Y"] = [None, a, b, c, d]
    if rest: conj[f]["x"] = rest

# ---------- Palabras de la pronunciación ----------
hand = dict(l.split("=", 1) for l in lines("palabras.txt"))
vocab = {}
for w in load("vocab.json")["words"]: vocab.setdefault(w["es"].lower(), []).append(w["frFull"])
WHO = ["", "", "él ", "", "ustedes ", "ellos "]
def form(w):
    for v in verbs:
        c = conj[vmap[v["inf"]]]
        for t in KEYS:
            for i, x in enumerate(v["t"].get(t, [])):
                if x != w or t == "imperativo": continue
                j = [0, 1, 2, 3, 4, 4][i]
                y = c[KEYS[t]][j]
                cl = ["me ", "te ", "se ", "nos ", "se "][j] if c.get("r") else ""
                s = f"{WHO[i]}{cl}{y}" + (f" {c['x']}" if c.get("x") else "")
                return s + ("…" if re.search(r" (de|con|a)$", s) else "")
pron = load("pron.json")
words = {}
for w in pron["words"]:
    k = w["w"]
    x = hand.get(k) or (form(k) if w["src"] == "forma" else None) or "; ".join(dict.fromkeys(vocab.get(k.lower(), []))) or form(k)
    if x: words[k] = x
    else: errors.append(f"palabra {k}")
for k, x in hand.items(): words.setdefault(k, x)  # pares de sonidos: « ils sont » / « ils ont »

# ---------- Frases ----------
sent = {}
for name in ("gramatica.txt", "frases-pronunciacion.txt"):
    for l in lines(name):
        a, b = l.split(" = ", 1)
        sent[a] = b
for l in lines("verdadero-falso.txt"):
    a, b = l.split(" | ", 1)
    sent[a] = b
for xs in load("grammar/grammar.json")["ex"].values():
    for x in xs:
        if x["t"] != "O" and (x["id"] if x["t"] == "V" else x.get("full") or x["q"]) not in sent: errors.append(f"gramática {x['id']}")
for s in pron["sentences"]:
    if not s.get("fr") and s["s"] not in sent: errors.append(f"frase {s['s']}")

# ---------- Preguntas de los textos, de B1 a C2 ----------
orig = json.loads((ROOT / "packs/es-419/practica.json").read_text(encoding="utf-8"))
orig = {t["id"]: t for t in orig["lecturas"] + orig["escuchas"]}
blocks = {}
for b in re.split(r"^## ", (SRC / "preguntas.txt").read_text(encoding="utf-8"), flags=re.M)[1:]:
    i, *qs = b.strip().splitlines()
    blocks[i.strip()] = [[x.strip() for x in re.sub(r"^\?v? ", "", q).split(" | ")] for q in qs]
d = load("practica.json")
quest = {}
for t in d["lecturas"] + d["escuchas"]:
    if t["lvl"] in ("A1", "A2"): continue
    m = re.match(r"(..)-([st])(\d)$", t["id"])  # texto retomado de la aplicación de español
    if m: out = [[q["ctx"] if q.get("vf") and q.get("ctx") else q["q"]] + ([] if q.get("vf") else q["o"]) for q in orig[f"{m[1]}-{'l' if m[2] == 's' else 'e'}{m[3]}"]["q"]]
    else: out = blocks.get(t["id"], [])
    if len(out) != len(t["q"]): errors.append(f"preguntas {t['id']}"); continue
    for q, o in zip(t["q"], out):
        if len(o) != (1 if q.get("vf") else 1 + len(q["o"])): errors.append(f"opciones {t['id']} {o}")
    quest[t["id"]] = out

# ---------- Comienzos de las frases del módulo Verbos ----------
frames = {
    "Tous les jours,": "Todos los días", "Normalement,": "Normalmente", "En ce moment,": "En este momento", "Le dimanche,": "Los domingos", "En général,": "En general", "Ici,": "Acá",
    "Hier,": "Ayer", "Hier soir,": "Anoche", "L'année dernière,": "El año pasado", "La semaine dernière,": "La semana pasada", "En 2019,": "En 2019", "Il y a deux ans,": "Hace dos años", "L'autre jour,": "El otro día",
    "Avant,": "Antes", "À cette époque,": "En esa época", "Chaque été, avant,": "Antes, todos los veranos,", "Pendant ces années-là,": "En esos años", "De temps en temps, à l'époque,": "De vez en cuando, en esa época,",
    "Demain,": "Mañana", "L'année prochaine,": "El año que viene", "Dans dix ans,": "Dentro de diez años", "Un jour,": "Algún día", "La semaine prochaine,": "La semana que viene",
    "Avec plus de temps,": "Con más tiempo", "Dans ce cas,": "En ese caso", "Avec plus d'argent,": "Con más plata", "Dans une autre vie,": "En otra vida", "Sans ce travail,": "Sin este trabajo",
    "Il faut que": "Hace falta que", "Je veux que": "Quiero que", "C'est mieux que": "Es mejor que", "Je suis content que": "Me alegra que",
    "Ce jour-là,": "Ese día", "Cette nuit-là,": "Esa noche", "Alors,": "Entonces", "Au village,": "En el pueblo",
}
pk = load("pack.json")
used = [m for t in pk["verbs"]["tenses"] for m in t["markers"]] + [m for xs in pk["journey"]["verbs"]["auxFrames"].values() for m in xs]
errors += [f"comienzo {m}" for m in used if m not in frames]
if errors: sys.exit("\n".join(errors))
out = PACK / "translations.json"
out.write_text(json.dumps({"sent": sent, "words": words, "q": quest, "conj": conj, "verbs": vmap, "frames": frames}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(sent), "frases", len(words), "palabras", sum(map(len, quest.values())), "preguntas", len(conj), "verbos", out.stat().st_size // 1024, "KB")
