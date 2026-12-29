"""Compile les petites cartes de leçon : packs/es-419/cards_src/*.txt -> cards.json.

Une ligne = une carte : clé | titre | exemple avec [mots mis en valeur] | traduction | note courte.
La clé est l'identifiant du point de grammaire, du temps ou de la leçon de prononciation.
Usage : python3 tools/build_cards.py
"""
import json, os, pathlib, re, sys

PACK = pathlib.Path(__file__).resolve().parent.parent / os.environ.get("PACK_DIR", "packs/es-419")
CONF = json.loads((PACK / "pack.json").read_text(encoding="utf-8"))["verbs"]
known = {
    "grammar": {p["id"] for p in json.loads((PACK / "grammar/grammar.json").read_text(encoding="utf-8"))["points"]},
    "verbs": {"personas", *(t["id"] for t in CONF["tenses"] + CONF["auxTenses"])},
    "pron": {l["id"] for l in json.loads((PACK / "pron.json").read_text(encoding="utf-8"))["lessons"]},
}
out, errors = {}, []
for name, keys in known.items():
    out[name] = {}
    for n, line in enumerate((PACK / "cards_src" / f"{name}.txt").read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.startswith("#"):
            continue
        parts = [x.strip() for x in line.split(" | ")]
        if len(parts) != 5:
            errors.append(f"{name}:{n} : {len(parts)} colonnes")
            continue
        key, h, ex, fr, note = parts
        if key not in keys:
            errors.append(f"{name}:{n} : clé inconnue {key}")
        if ex.count("[") != ex.count("]") or len(note) > 110:
            errors.append(f"{name}:{n} : crochets ou note trop longue ({len(note)})")
        out[name].setdefault(key, []).append({"h": h, "ex": ex, "fr": fr, "n": note, "say": re.sub(r"[\[\]]", "", ex)})
    errors += [f"{name} : aucune carte pour {k}" for k in keys if len(out[name].get(k, [])) < 2]
if errors:
    sys.exit("\n".join(errors))
(PACK / "cards.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print({k: sum(map(len, v.values())) for k, v in out.items()}, "cartes")
