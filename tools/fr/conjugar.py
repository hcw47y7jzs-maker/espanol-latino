"""Conjuga en español de Argentina (yo, vos, él, nosotros, ustedes) para traducir los verbos franceses.

Las formas salen de packs/es-419/verbs.json; los verbos que no están ahí se conjugan con las reglas de abajo.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
TENSES = ["presente", "preterito", "imperfecto", "futuro", "condicional", "subj_presente", "imperativo"]
PACK = {v["inf"]: v["t"] for v in json.loads((ROOT / "packs/es-419/verbs.json").read_text(encoding="utf-8"))["verbs"]}

# Verbos que cambian la vocal o llevan tilde: (forma fuerte, forma débil del pretérito y del subjuntivo).
STRONG = {
    "impedir": "impid", "reencontrar": "reencuentr",
    "acertar": "aciert", "apostar": "apuest", "apretar": "apriet", "arrepentir": "arrepient", "atraer": "atra", "criar": "crí", "confiar": "confí", "enterrar": "entierr", "encerrar": "encierr",
    "forzar": "fuerz", "plegar": "plieg", "prohibir": "prohíb", "renovar": "renuev", "reventar": "revient", "rogar": "rueg", "vestir": "vist", "tender": "tiend", "actuar": "actú", "enviar": "enví",
    "reunir": "reún", "colgar": "cuelg", "entrenar": "entren", "soltar": "suelt", "calentar": "calient", "reforzar": "refuerz", "mover": "muev", "morder": "muerd", "defender": "defiend", "regar": "rieg", "negar": "nieg",
}
WEAK = {"impedir": "impid", "vestir": "vist", "arrepentir": "arrepint"}


def spell(stem, end, inf):
    """Ortografía: saqué, llegué, empecé, dirija, averigüe."""
    k, front = inf[-2], end[0] in "eéií"
    if k == "a" and front:
        for a, b in (("gu", "gü"), ("c", "qu"), ("g", "gu"), ("z", "c")):
            if stem.endswith(a) and not (a == "g" and stem.endswith("gu")): return stem[: -len(a)] + b + end
    if k in "ei" and not front:
        if stem.endswith("gu"): return stem[:-1] + end
        if stem.endswith("g"): return stem[:-1] + "j" + end
        if stem.endswith("c"): return stem[:-1] + ("zc" if stem[-2] in "aeiou" else "z") + end
    return stem + end


def regular(inf):
    k, stem = inf[-2], inf[:-2]
    st, wk = STRONG.get(inf, stem), WEAK.get(inf, stem)
    f = lambda s, e: spell(s, e, inf)
    ar = k == "a"
    pre = ["o", "ás", "a", "amos", "an"] if ar else ["o", "és", "e", "emos", "en"] if k == "e" else ["o", "ís", "e", "imos", "en"]
    pret = ["é", "aste", "ó", "amos", "aron"] if ar else ["í", "iste", "ió", "imos", "ieron"]
    imp = ["aba", "abas", "aba", "ábamos", "aban"] if ar else ["ía", "ías", "ía", "íamos", "ían"]
    sub = ["e", "es", "e", "emos", "en"] if ar else ["a", "as", "a", "amos", "an"]
    mix = lambda ends, weak=stem: [f(weak if i in (1, 3) else st, e) for i, e in enumerate(ends)]
    subj = [f(wk if i == 3 else st, e) for i, e in enumerate(sub)]
    pres = mix(pre)
    return {
        "presente": pres,
        "preterito": [f(wk if i in (2, 4) else stem, e) for i, e in enumerate(pret)],
        "imperfecto": [stem + e for e in imp],
        "futuro": [inf + e for e in ["é", "ás", "á", "emos", "án"]],
        "condicional": [inf + e for e in ["ía", "ías", "ía", "íamos", "ían"]],
        "subj_presente": subj,
        "imperativo": [None, stem + {"a": "á", "e": "é", "i": "í"}[k], subj[2], subj[3], subj[4]],
    }


def conjugate(inf):
    if inf in PACK:
        t = PACK[inf]
        return {k: [t[k][i] and t[k][i].split("|")[0] for i in (0, 2, 3, 4, 5)] for k in TENSES if t.get(k)}
    return regular(inf)
