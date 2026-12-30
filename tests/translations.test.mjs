// Après chaque réponse, une traduction française : aucun exercice, d'aucun module, ne doit en manquer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as lang from "../packs/es-419/lang.js";
import { createTranslator } from "../core/translate.js";
import { createVerbEngine } from "../modules/verbs/engine.js";
import { createVocabEngine } from "../modules/vocab/engine.js";
import { createExprEngine, TYPES as EXPR } from "../modules/expr/engine.js";
import { createPronEngine, TYPES as PRON } from "../modules/pron/engine.js";
import { createPracticaEngine } from "../modules/practica/engine.js";
import { check, chosenTr } from "../core/exercise.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../packs/es-419/${p}`, import.meta.url)));
const pack = read("pack.json");
const T = createTranslator(read(pack.translations));
const bad = /\b(undefined|null|NaN)\b|\s{2}| ,|je [aeéiouy]|que il|que elle|\b(me|te|se) [aeéiouyêàh](?!aï)/;
const good = (tr, where) => {
  const lines = [].concat(tr || []);
  assert.ok(lines.length && lines.every((x) => typeof x === "string" && x.trim()), `${where} : sans traduction`);
  for (const x of lines) assert.ok(!/\b(undefined|null|NaN)\b/.test(x), `${where} : ${x}`);
};

test("chemins : chaque question de chaque étape a sa traduction", async () => {
  const mem = new Map();
  const store = { get: (k, f) => (mem.has(k) ? mem.get(k) : f), set: (k, v) => mem.set(k, v), update() {} };
  const C = { pack, lang, store, key: (k) => k, prefs: () => ({ tu: false, vos: true }), loadJSON: async (p) => read(p) };
  let n = 0;
  for (const dir of ["verbs", "grammar", "vocab", "expr", "pron", "practica"]) {
    const P = await (await import(`../modules/${dir}/path.js`)).createPath(C);
    for (const s of P.steps) for (const it of P.items(s)) {
      if (!it.t || it.t === "EE") continue; // le texte libre est traduit par l'IA, une fois corrigé
      if (it.t === "TR") good(it.from === "fr" ? it.source : it.refs[0], s.id);
      else good(it.tr, `${dir} ${s.id} ${it.t} ${it.q || it.full}`);
      if (it.oTr) assert.ok(it.oTr.length === it.o.length && it.oTr.every(Boolean), `${s.id} ${it.oTr}`);
      n++;
    }
  }
  console.log(n, "questions traduites");
});

test("bibliothèque : tous les contenus ont leur traduction", () => {
  const E = createVerbEngine({ pack, data: read("verbs.json"), lang, tr: T });
  for (const v of E.verbs) for (const t of [...E.tenses, ...pack.verbs.auxTenses]) for (const slot of E.slots(v, t.id, { tu: true, vos: true })) {
    const frames = pack.journey.verbs.auxFrames[t.id] || t.markers;
    const all = [T.verbForm(v.inf, t.id, slot.key), ...(t.id === "imperativo" ? [T.verb(v.inf, t.id, slot.key)] : frames.flatMap((m) => (slot.none ? [""] : pack.persons.subjects[slot.key]).map((who) => T.verb(v.inf, t.id, slot.key, who, m))))];
    for (const x of all) { good(x, `${v.inf} ${t.id} ${slot.key}`); assert.ok(!bad.test(x), x); }
    if (t.markers?.length || t.id === "imperativo") for (const type of ["form", "phrase", "qcm"]) good(E.makeItem(type, v, t.id, slot).tr, `${v.inf} ${type}`);
  }
  const g = read("grammar/grammar.json");
  for (const xs of Object.values(g.ex)) for (const x of xs) good(T.grammar(x), x.id);
  const V = createVocabEngine(read("vocab.json"));
  for (const w of V.words) good(V.item(w, "qfr").tr, w.id);
  const X = createExprEngine(read("expressions.json"));
  for (const e of X.items) for (const t of EXPR) good(X.item(e, t).tr, `${e.id} ${t}`);
  const P = createPronEngine(read("pron.json"), T);
  const c = P.candidates({ scope: "lessons", lessonIds: P.lessons.map((l) => l.id) });
  for (const level of pack.levels) { const d = P.candidates({ scope: "level", level }); for (const t of PRON) c[t].push(...d[t]); }
  for (const t of PRON) for (const x of c[t]) good(x.make(Math.random).tr, x.id);
  const D = read("practica.json"), Q = createPracticaEngine(D, T);
  for (const t of [...D.lecturas, ...D.escuchas]) for (const it of [...Q.questions(t), ...(t.vocab ? Q.lecturaItems(t) : Q.escuchaItems(t))]) good(it.tr, it.id);
});

test("verbes : le français suit le sujet, le temps et les élisions", () => {
  const f = (...a) => T.verb(...a);
  assert.equal(f("hablar", "presente", "yo", "yo", "Todos los días,"), "Tous les jours, je parle.");
  assert.equal(f("ir", "preterito", "el", "ella", "Ayer"), "Hier, elle est allée.");
  assert.equal(f("ir", "preterito", "uds", "ellas", "Ayer"), "Hier, elles sont allées.");
  assert.equal(f("callar", "preterito", "vos", "vos", "Anoche"), "Hier soir, tu t'es tu.");
  assert.equal(f("tener", "subj_presente", "el", "él", "Quiero que"), "Je veux qu'il ait.");
  assert.equal(f("ser", "subj_presente", "yo", "yo", "Espero que"), "J'espère que je serai.");
  assert.equal(f("venir", "subj_imperfecto", "el", "él", "Ojalá que"), "Si seulement il venait.");
  assert.equal(f("escribir", "imperfecto", "yo", "yo", "Antes"), "Avant, j'écrivais.");
  assert.equal(f("recordar", "presente", "yo", "yo", "Siempre"), "Toujours, je me souviens de…");
  assert.equal(f("venir", "imperativo", "vos"), "Viens, s'il te plaît !");
  assert.equal(f("pelear", "imperativo", "uds"), "Battez-vous, s'il vous plaît !");
  assert.equal(f("llover", "futuro", "el", "", "Mañana"), "Demain, il pleuvra.");
  assert.equal(T.verbForm("hablar", "subj_imperfecto", "el"), "s'il parlait, si vous parliez");
  assert.equal(T.verbForm("llover", "presente", "el"), "il pleut");
});

test("question de texte : le mauvais choix est traduit aussi", () => {
  const D = read("practica.json"), E = createPracticaEngine(D, T);
  const it = E.questions(D.lecturas.find((t) => t.id === "b1-l1"))[0];
  assert.deepEqual(it.tr, ["Qu'a fait Güemes pendant la guerre ?", "Réponse : Il a organisé les gauchos pour défendre la frontière"]);
  const k = it.o.indexOf(D.lecturas.find((t) => t.id === "b1-l1").q[0].o[1]);
  assert.equal(chosenTr(it, check(it, String(k)), String(k)), "Il a fondé la ville de Salta");
  assert.equal(chosenTr(it, check(it, String(it.c)), String(it.c)), null);
});

test("une langue sans fichier de traductions fonctionne quand même", () => {
  const N = createTranslator(null);
  assert.equal(N.verb("hablar", "presente", "yo"), null);
  const P = createPronEngine(read("pron.json"));
  assert.equal(P.build({ scope: "level", level: "A1", types: ["dictee"], n: 1 })[0].tr, null);
});
