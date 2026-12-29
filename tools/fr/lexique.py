"""Lecture de Lexique 3.83 (New et Pallier, licence CC BY-SA 4.0, http://www.lexique.org).

Le fichier n'est pas dans le dépôt (25 Mo) : indiquer son chemin dans la variable LEXIQUE.
Il est fourni, par exemple, dans le paquet Python « pylexique ».
"""
import collections, csv, os

PATH = os.environ.get("LEXIQUE", "/home/claude/geo/lex/pylexique/Lexique383/Lexique383.txt")
num = lambda x: float(x.replace(",", ".") or 0)
rows = list(csv.DictReader(open(PATH, encoding="latin-1"), delimiter="\t"))
lemma = {}      # (lemme, catégorie) -> (fréquence films, genre, nombre)
fem = {}        # adjectif -> féminin singulier
phon = {}       # forme -> prononciation la plus fréquente
gender = collections.defaultdict(collections.Counter)  # nom -> genre pondéré par la fréquence, toutes formes confondues
syll = {}       # forme -> (syllabes phonétiques, syllabes écrites)
best = {}
def oe(w):
    for a, b in (("coeur", "cœur"), ("soeur", "sœur"), ("oeuf", "œuf"), ("oeil", "œil"), ("oeuvre", "œuvre"), ("voeu", "vœu"), ("boeuf", "bœuf"), ("noeud", "nœud"), ("moeurs", "mœurs")):
        w = w.replace(a, b)
    return w
for r in rows:
    w, l, c = oe(r["1_ortho"]), oe(r["3_lemme"]), r["4_cgram"].split(":")[0]
    f = num(r["9_freqfilms2"])
    if f + 0.001 > best.get(w, -1):
        best[w] = f + 0.001
        phon[w], syll[w] = r["2_phon"], (r["23_syll"], oe(r["28_orthosyll"] or w))
    if c == "NOM" and r["5_genre"]:
        gender[l][r["5_genre"]] += f + 0.01
    if r["14_islem"] == "1":
        k = (l, c)
        v = num(r["7_freqlemfilms2"])
        if v >= lemma.get(k, (-1,))[0]:
            lemma[k] = (v, r["5_genre"], r["6_nombre"])
    if c == "ADJ" and r["5_genre"] == "f" and r["6_nombre"] != "p":
        fem.setdefault(l, w)
total = collections.defaultdict(float)
for (l, c), v in lemma.items():
    total[l] += v[0]
freq = best
