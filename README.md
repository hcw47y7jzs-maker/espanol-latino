# Aprender — espagnol d'Argentine, comme à Salta

Application personnelle (web app installée sur l'écran d'accueil de l'iPhone) pour apprendre l'espagnol d'Argentine, avec le parler de Salta et du Nord-Ouest comme objectif.

**Adresse de l'app :** https://hcw47y7jzs-maker.github.io/espanol-latino/

## Installer sur l'iPhone

1. Ouvrir l'adresse ci-dessus dans **Safari**.
2. Bouton Partager, puis « Sur l'écran d'accueil ».
3. Ouvrir l'app depuis son icône. Elle fonctionne ensuite hors connexion.

## Organisation du code

```
index.html, manifest.webmanifest, sw.js   page d'entrée, installation, hors connexion
version.js, precache.js                    générés par tools/release.py
core/                                      moteur commun à toutes les langues
  app.js       démarrage, accueil, réglages, mises à jour
  router.js    navigation (#/chemin)
  store.js     données sur le téléphone (IndexedDB) + sauvegarde
  ui.js        petits composants d'interface
  md.js        affichage des leçons (Markdown)
  audio.js     lecture audio (fichiers du pack, sinon voix de l'appareil)
  check.js     comparaison des réponses
  timer.js     temps passé aujourd'hui
  styles.css   apparence
modules/verbs/                             module Verbes (engine.js = logique testée, index.js = écrans)
packs/es-419/                              le « pack de langue » espagnol
  pack.json    modules, personnes, temps, marqueurs de phrases
  lang.js      règles propres à la langue (conjugaison régulière, explications d'accent…)
  verbs.json   390 verbes conjugués (généré par tools/build_verbs.py)
  lessons/     leçons en Markdown
  source/      export du paquet Anki d'origine
tools/                                     scripts de génération
tests/                                     tests automatiques (node --test tests/*.test.mjs)
```

## Le parcours (écran d'accueil)

Le contenu se parcourt par étapes d'environ 5 minutes. Chaque module a son chemin de A1 à C2 ; tous les points font avancer le même voyage, de Buenos Aires à Salta.

```
core/journey/
  index.js   écrans : accueil, chemin d'un module, fin d'étape, voyage, progrès
  stage.js   déroulé d'une étape (cartes, mots, dialogues, questions ; une erreur revient à la fin)
  game.js    points, niveau, série de jours, longueur des routes (réglages en haut du fichier)
  scene.js, icons.js, sounds.js, sheet.js, util.js
core/journey.css             apparence du parcours
modules/<module>/path.js     découpe le contenu du module en étapes et fabrique leurs écrans
packs/es-419/journey.json    les 24 villes, la carte (Natural Earth, domaine public), un mot du coin par ville
packs/es-419/cards_src/*.txt petites cartes de leçon -> python3 tools/build_cards.py
pack.json > journey          ordre des temps, des sons et des groupes d'expressions
```

Les anciens écrans (leçons complètes, entraînements libres, tests) restent accessibles par « Tout voir » dans chaque module.

## Priorité à l'argentin

- `vocab_src/argentina-nouveaux.txt` : mots argentins et du Nord-Ouest ajoutés, avec leur niveau.
- `vocab_src/argentina-ordre.txt` : sens corrigés, mots avancés, mots d'Espagne ou du Mexique renvoyés en C2 « à reconnaître ».
- Le vos est la forme de base ; le tú se réactive dans les Réglages.

Après une modification : `python3 tools/build_vocab.py`, `python3 tools/build_pron.py`, `python3 tools/build_cards.py`, puis `python3 tools/build_audio_texts.py`.

## Ajouter une langue

Créer `packs/<code>/` avec les mêmes fichiers (`pack.json`, `lang.js`, données, leçons), puis changer `PACK_ID` dans `core/app.js`. Le moteur et les modules ne contiennent rien de propre à l'espagnol.

## Publier une nouvelle version

```
node --test tests/*.test.mjs   # vérifier
python3 tools/release.py       # nouvelle version + liste des fichiers hors connexion
git commit -am "..." && git push
```

Au lancement suivant, l'app affiche « Mettre à jour ».

## Module Grammaire

Les sources sont dans `packs/es-419/grammar/src/` : un fichier par point, avec la leçon puis les exercices dans un format compact (voir l'en-tête de `tools/build_grammar.py`) :

```
T | Phrase avec ___ (indice). | réponse / autre réponse | explication
Q | Phrase avec ___. | bonne* / mauvaise | explication
O | Phrase à remettre dans l'ordre. | traduction | explication
V | Affirmation. | V ou F | explication
G | Quiero que {S} ___ ({inf}) temprano. | venir | vos, el, nos | subj_presente | explication
```

Les lignes `G` génèrent un exercice par verbe et par personne à partir de `verbs.json`.
Après une modification : `python3 tools/build_grammar.py` (vérifie tout et génère `grammar/grammar.json` et les leçons), puis `python3 tools/build_audio_texts.py`.

## Audios (voix argentine Daniela)

Les audios sont enregistrés gratuitement par GitHub avec la voix Piper `es_AR-daniela-high` (données OpenSLR 61, licence CC BY-SA 4.0).

1. `python3 tools/build_audio_texts.py` liste tout ce que l'app peut lire (`packs/es-419/audio/texts.json`).
2. Pousser ce fichier sur GitHub lance le workflow **Audios** (onglet Actions) : 8 parties en parallèle, puis fusion, enregistrement dans le dépôt et republication du site. Seuls les textes nouveaux sont enregistrés.
3. L'app lit `audio/index.json` ; un texte absent est lu par la voix de l'iPhone.

## Traduction après chaque réponse

Après chaque réponse, juste ou fausse, l'app affiche la traduction française (`core/translate.js`).

- Vocabulaire, expressions, dialogues, textes et phrases à traduire : la traduction vient de leurs propres données.
- Grammaire, prononciation, questions des textes B1 à C2 : sources dans `packs/es-419/tr_src/*.txt`.
- Verbes : conjugués en français dans l'app, à partir des formes de Lefff.
- Expression écrite : le texte corrigé est traduit par l'IA (clé Groq).

Après un ajout de contenu : `CONJ=conj.json python3 tools/build_translations.py` (signale tout ce qui manque et génère `translations.json`). `tests/translations.test.mjs` refuse un exercice sans traduction.

## Conventions des leçons

- `*texte*` : espagnol (italique, police à empattements, lu à voix haute au toucher)
- `**texte**` : mise en valeur en français
- Encadrés : `> [!argentine]`, `> [!astuce]`, `> [!piege]`
- Chaque leçon se termine par ses sources.

## Licences

Polices Alegreya et Alegreya Sans (Huerta Tipográfica) : SIL Open Font License, voir `assets/fonts/OFL.txt`.

## La deuxième app : le français pour un Argentin (dossier `frances/`)

**Adresse :** https://hcw47y7jzs-maker.github.io/espanol-latino/frances/

Même moteur, progression séparée sur le téléphone, interface en espagnol d'Argentine, voyage de 24 villes de Lille à Paris.

- `frances/core` et `frances/modules` sont **fabriqués** à partir de `core/` et `modules/` : ne jamais les modifier à la main.
- `i18n/es.json` : traductions de l'interface ; `i18n/es.config.json` : adaptations ; `i18n/*.fr.js` : diagnostic de prononciation, consignes de correction et paysage propres au français.
- Traduction en espagnol après chaque réponse : `i18n/translate.fr.js`, sources dans `frances/packs/fr-FR/tr_src`, `python3 tools/fr/build_translations.py` (conjugaisons : `tools/fr/conjugar.py`). `tests/frances-traducciones.test.mjs` refuse un exercice sans traduction.
- `frances/packs/fr-FR` : le contenu. Dans ses données, `es` désigne la langue apprise (le français) et `fr` la langue de l'élève (l'espagnol).
- Tout reconstruire : `sh tools/fr/build_all.sh` (il faut `acorn`, voir `ACORN_FROM` dans `tools/build_lang_app.mjs`, et les données Lexique et Lefff indiquées en haut de `tools/fr/*.py`).
- Nouvelle version : `python3 tools/release.py frances`.
- Voix : workflow « Audios français » (Piper, voix Siwis, CC BY 4.0).
- Sources : Lexique 3.83 (CC BY-SA 4.0) pour les fréquences et la prononciation, Lefff pour les conjugaisons, Natural Earth pour la carte.

Pour une autre langue : écrire un pack, une traduction d'interface dans `i18n/`, puis lancer `node tools/build_lang_app.mjs i18n/<langue>.config.json`.
