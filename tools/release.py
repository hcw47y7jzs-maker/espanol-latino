"""Prépare une nouvelle version : met à jour version.js et la liste des fichiers mis en cache (precache.js).

Usage : python3 tools/release.py
Après un push sur GitHub, l'app propose « Mettre à jour » au prochain lancement.
"""
import datetime, json, pathlib, sys

# « python3 tools/release.py frances » prépare l'app de français (dossier frances/), sans toucher à l'autre.
REPO = pathlib.Path(__file__).resolve().parent.parent
ROOT = REPO / sys.argv[1] if len(sys.argv) > 1 else REPO
SKIP_DIRS = {".git", ".github", "tools", "tests", "source", "src", "vocab_src", "expr_src", "practica_src", "cards_src", "pron_src", "tr_src", "node_modules", "i18n", "frances"}
SKIP_FILES = {"package.json", "README.md", ".gitignore", "sw.js", ".nojekyll"}

files = ["./"]
if ROOT != REPO:  # les polices sont partagées avec l'app d'espagnol
    files += ["../assets/fonts/" + f.name for f in sorted((REPO / "assets/fonts").glob("*.woff2"))]
for p in sorted(ROOT.rglob("*")):
    rel = p.relative_to(ROOT)
    if p.is_dir() or any(part in SKIP_DIRS for part in rel.parts) or rel.name in SKIP_FILES or rel.name.startswith("."):
        continue
    if "audio" in rel.parts:  # les audios se mettent en cache à la première écoute
        continue
    files.append("./" + rel.as_posix())

(ROOT / "precache.js").write_text("self.PRECACHE = " + json.dumps(files, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")

vfile = ROOT / "version.js"
today = datetime.date.today().isoformat()
n = 1
if vfile.exists():
    old = vfile.read_text().split('"')[1]
    if old.startswith(today):
        n = int(old.split("-")[-1]) + 1 if old.count("-") == 3 else 2
vfile.write_text(f'self.APP_VERSION = "{today}-{n}";\n', encoding="utf-8")
print("version", f"{today}-{n}", "—", len(files), "fichiers en cache")
