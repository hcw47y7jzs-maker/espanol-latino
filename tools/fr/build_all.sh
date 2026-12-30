#!/bin/sh
# Rehace todos los datos del francés y la aplicación. Uso: sh tools/fr/build_all.sh
set -e
cd "$(dirname "$0")/../.."
export PACK_DIR=frances/packs/fr-FR
python3 tools/fr/build_vocab.py
python3 tools/fr/build_verbs.py
python3 tools/build_grammar.py
python3 tools/build_expr.py
python3 tools/fr/build_pron.py
python3 tools/build_practica.py
python3 tools/fr/build_translations.py
python3 tools/build_cards.py
python3 tools/build_audio_texts.py frances/packs/fr-FR
node tools/build_lang_app.mjs i18n/es.config.json | grep -v "accent\|[íú]"
