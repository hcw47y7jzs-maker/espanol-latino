// Después de cada respuesta, la traducción al español: ningún ejercicio de la app de francés puede quedar sin ella.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as lang from "../frances/packs/fr-FR/lang.js";
import { createTranslator } from "../frances/core/translate.js";
import { check, chosenTr, setArticles } from "../frances/core/exercise.js";
import { createVerbEngine } from "../frances/modules/verbs/engine.js";
import { createVocabEngine } from "../frances/modules/vocab/engine.js";
import { createExprEngine, TYPES as EXPR } from "../frances/modules/expr/engine.js";
import { createPronEngine, TYPES as PRON } from "../frances/modules/pron/engine.js";
import { createPracticaEngine } from "../frances/modules/practica/engine.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../frances/packs/fr-FR/${p}`, import.meta.url)));
const pack = read("pack.json");
setArticles(pack.articles);
const T = createTranslator(read(pack.translations));
const good = (tr, where) => {
  const lines = [].concat(tr || []);
  assert.ok(lines.length && lines.every((x) => typeof x === "string" && x.trim()), `${where}: sin traducción`);
  for (const x of lines) assert.ok(!/\b(undefined|null|NaN)\b| {2}/.test(x), `${where}: ${x}`);
};

test("francés, recorrido: cada pregunta de cada etapa tiene su traducción", async () => {
  const mem = new Map();
  const store = { get: (k, f) => (mem.has(k) ? mem.get(k) : f), set: (k, v) => mem.set(k, v), update() {} };
  const C = { pack, lang, store, key: (k) => k, prefs: () => ({ tu: true, vos: true }), loadJSON: async (p) => read(p) };
  let n = 0;
  for (const dir of ["verbs", "grammar", "vocab", "expr", "pron", "practica"]) {
    const P = await (await import(`../frances/modules/${dir}/path.js`)).createPath(C);
    for (const s of P.steps) for (const it of P.items(s)) {
      if (!it.t || it.t === "EE") continue; // el texto libre lo traduce la IA, una vez corregido
      if (it.t === "TR") good(it.from === "fr" ? it.source : it.refs[0], s.id);
      else good(it.tr, `${dir} ${s.id} ${it.t} ${it.q || it.full}`);
      if (it.oTr) assert.ok(it.oTr.length === it.o.length && it.oTr.every(Boolean), `${s.id} ${it.oTr}`);
      n++;
    }
  }
  console.log(n, "preguntas traducidas");
});

test("francés, biblioteca: todos los contenidos tienen su traducción", () => {
  const E = createVerbEngine({ pack, data: read("verbs.json"), lang, tr: T });
  for (const v of E.verbs) for (const t of [...E.tenses, ...pack.verbs.auxTenses]) for (const slot of E.slots(v, t.id, { tu: true, vos: true })) {
    const where = `${v.inf} ${t.id} ${slot.key}`;
    good(T.verbForm(v.inf, t.id, slot.key), where);
    if (t.id === "imperativo") good(T.verb(v.inf, t.id, slot.key), where);
    else for (const m of pack.journey.verbs.auxFrames[t.id] || t.markers) for (const who of pack.persons.subjects[slot.key]) good(T.verb(v.inf, t.id, slot.key, who, m), where);
    if (t.markers?.length || t.id === "imperativo") for (const type of ["form", "phrase", "qcm"]) good(E.makeItem(type, v, t.id, slot).tr, `${where} ${type}`);
  }
  for (const xs of Object.values(read("grammar/grammar.json").ex)) for (const x of xs) good(T.grammar(x), x.id);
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

test("francés, verbos: vos, ustedes, on y los pronombres", () => {
  const f = (...a) => T.verb(...a);
  assert.equal(f("parler", "presente", "je", "je", "Tous les jours,"), "Todos los días hablo.");
  assert.equal(f("vouloir", "presente", "tu", "tu", "Ici,"), "Acá querés.");
  assert.equal(f("parler", "imperfecto", "je", "je", "Avant,"), "Antes yo hablaba.");
  assert.equal(f("aller", "preterito", "il", "on", "Hier,"), "Ayer fuimos.");
  assert.equal(f("rester", "preterito", "ils", "elles", "Hier soir,"), "Anoche ellas se quedaron.");
  assert.equal(f("venir", "subj_presente", "vous", "vous", "Il faut que"), "Hace falta que ustedes vengan.");
  assert.equal(f("prendre", "passe_simple", "il", "il", "Ce jour-là,"), "Ese día él tomó.");
  assert.equal(f("épouser", "presente", "je", "je", "Un jour,"), "Algún día me caso con…");
  assert.equal(f("parler", "imperativo", "tu"), "¡Hablá ya mismo!");
  assert.equal(f("partir", "imperativo", "tu"), "¡Andate ya mismo!");
  assert.equal(T.verbForm("rester", "imperativo", "vous"), "quédese (usted), quédense (ustedes)");
  assert.equal(T.verbForm("interdire", "presente", "vous"), "usted prohíbe, ustedes prohíben");
  assert.equal(T.verbForm("tirer", "subj_presente", "tu"), "que tires");
});

test("francés, preguntas de un texto: también se traduce la mala elección", () => {
  const D = read("practica.json"), E = createPracticaEngine(D, T);
  const it = E.questions(D.lecturas.find((t) => t.id === "b1-l3"))[0];
  assert.deepEqual(it.tr, ["¿Cuántos trenes van a andar?", "Respuesta: Uno de cada tres"]);
  const k = it.o.indexOf("Aucun");
  assert.equal(chosenTr(it, check(it, String(k)), String(k)), "Ninguno");
});
