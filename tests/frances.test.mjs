// Pruebas de la aplicación de francés (carpeta frances/, fabricada con tools/build_lang_app.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as lang from "../frances/packs/fr-FR/lang.js";
import { check, setArticles } from "../frances/core/exercise.js";
import { LEVELS } from "../frances/core/journey/util.js";
import { createVerbEngine } from "../frances/modules/verbs/engine.js";
import { createPronEngine } from "../frances/modules/pron/engine.js";
import { checkTranslation } from "../frances/modules/practica/engine.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../frances/packs/fr-FR/${p}`, import.meta.url)));
const pack = read("pack.json");
setArticles(pack.articles);
const mem = new Map();
const store = { get: (k, f) => (mem.has(k) ? mem.get(k) : f), set: (k, v) => mem.set(k, v), update(k, f, fn) { const v = fn(structuredClone(this.get(k, f))); mem.set(k, v); return v; } };
const C = { pack, lang, store, key: (k) => `fr/${k}`, prefs: () => ({ tu: true, vos: true }), loadJSON: async (p) => read(p) };
const FILES = { verbs: "verbs", grammar: "grammar", vocab: "vocab", expressions: "expr", pronunciation: "pron", practice: "practica" };
const paths = {};
for (const [id, dir] of Object.entries(FILES)) paths[id] = await (await import(`../frances/modules/${dir}/path.js`)).createPath(C);

const BAD_ELISION = /\b(je|que|ne|me|te|se|de|le|la|ce) (?=[aeéèêiou])/i;
// Textos de la interfaz que deben estar en español, no en francés.
const FRENCH_UI = /\b(traduis|écoute|choisis|écris|tu entends|quel mot|réponse|leçon|dans le texte|que veut dire)\b/i;

for (const [id, P] of Object.entries(paths))
  test(`francés, ${id}: etapas de A1 a C2 y pantallas válidas`, () => {
    assert.equal(new Set(P.steps.map((s) => s.id)).size, P.steps.length);
    let last = 0;
    const per = {};
    for (const s of P.steps) {
      const l = LEVELS.indexOf(s.lvl);
      assert.ok(l >= last && s.title, s.id);
      last = l;
      per[s.lvl] = (per[s.lvl] || 0) + 1;
    }
    for (const l of LEVELS) assert.ok(per[l], `${id} ${l}`);
    let screens = 0;
    for (const s of P.steps) {
      const items = P.items(s), q = items.filter((x) => x.t);
      assert.ok(q.length >= (q[0]?.t === "EE" ? 1 : 5) && q.length <= 20, `${s.id}: ${q.length} preguntas`);
      screens += items.length;
      for (const it of items) {
        if (it.t && it.t !== "M") assert.ok(it.rec?.[1], `${s.id} ${it.t}`);
        for (const x of [it.fr && it.t && it.t !== "TR" ? it.fr : "", it.context || ""]) if (id !== "practice") assert.ok(!FRENCH_UI.test(x), `${s.id}: ${x}`);
        if (it.k === "card") assert.ok(it.ex && it.fr && it.h, s.id);
        if (it.k === "words") assert.ok(it.rows.length >= 2 && it.rows.every((r) => r.es && r.fr), s.id);
        if (it.t === "Q") {
          assert.ok(it.c >= 0 && it.c < it.o.length, `${s.id} ${JSON.stringify(it)}`);
          assert.equal(new Set(it.o).size, it.o.length, `${s.id} ${it.o}`);
        }
        if (it.t === "T") {
          assert.equal(it.q.split("___").length, 2, `${s.id} ${it.q}`);
          assert.ok((it.grade ? it.grade(it.a[0]) : check(it, it.a[0])).ok, `${s.id} ${it.q} ${it.a}`);
        }
        if (id === "verbs" && it.full) assert.ok(!BAD_ELISION.test(it.full) && !BAD_ELISION.test(it.q || ""), `${it.full} / ${it.q}`);
        if (it.t === "M") assert.ok(it.p.length >= 3 && new Set(it.p.map((p) => p[1].toLowerCase())).size === it.p.length, s.id);
        if (it.t === "O") assert.ok(check(it, it.a[0]).ok, s.id);
        if (it.t === "W") assert.ok(check(it, it.a[0]).ok, `${s.id} ${it.a}`);
      }
    }
    console.log(id, P.steps.length, "etapas", JSON.stringify(per), "pantallas", screens);
  });

test("francés, verbos: elisión, concordancia y explicaciones", () => {
  const E = createVerbEngine({ pack, data: read("verbs.json"), lang });
  const V = E.byInf;
  assert.equal(E.join("je", "", "ai"), "j'");
  assert.equal(E.join("je", "suis", "suis"), "je suis");
  assert.equal(lang.polish("Il faut que il ___"), "Il faut qu'il ___");
  assert.equal(lang.agree("elles", V.aller.t.preterito[5]), "sont allées");
  const it = (v, t, i, who) => ({ verb: V[v], tense: t, i, who });
  assert.ok(E.check(it("avoir", "presente", 0), "j'ai").ok);
  assert.ok(E.check(it("avoir", "presente", 0), "J’ai").ok, "apóstrofo del iPhone");
  assert.ok(E.check(it("aller", "preterito", 0), "suis allée").ok);
  assert.ok(!E.check(it("aller", "preterito", 2, "elle"), "est allé").ok);
  assert.ok(E.check(it("payer", "presente", 0), "paie").ok && E.check(it("payer", "presente", 0), "paye").ok);
  assert.match(E.check(it("aller", "preterito", 0), "ai allé").html, /être/);
  assert.match(E.check(it("prendre", "presente", 0), "prende").html, /./);
  for (const v of E.verbs) for (const [t, f] of Object.entries(v.t)) assert.ok(f.every((x) => x === null || (x && !/NA|undefined/.test(x))), `${v.inf} ${t}`);
  assert.ok(E.verbs.reduce((n, v) => n + Object.values(v.t).flat().filter(Boolean).length, 0) > 10000);
});

test("francés, vocabulario: artículos y palabras", () => {
  const W = read("vocab.json").words;
  assert.ok(W.length >= 3000);
  const of = (es) => W.find((w) => w.es === es);
  for (const [w, a] of [["maison", "la"], ["livre", "le"], ["voiture", "la"], ["lait", "le"], ["homme", "un"]]) assert.equal(of(w)?.art, a, w);
  for (const w of W) assert.ok(w.es && w.fr && LEVELS.includes(w.lvl), JSON.stringify(w));
});

test("francés: más de mil ejercicios por módulo y submódulo", () => {
  const g = read("grammar/grammar.json");
  const n = Object.values(g.ex).flat().length;
  assert.equal(g.points.length, 50);
  assert.ok(n >= 1000, `gramática ${n}`);
  for (const p of g.points) assert.ok(existsSync(new URL(`../frances/packs/fr-FR/${p.lesson}`, import.meta.url)), p.id);
  const e = read("expressions.json").items.length;
  assert.ok(e * 4 >= 1000, `expresiones ${e}`);
  const P = createPronEngine(read("pron.json"));
  const c = P.count({ scope: "lessons", lessonIds: P.lessons.map((l) => l.id) });
  assert.ok(Object.values(c).reduce((a, b) => a + b, 0) >= 1000 && Object.values(c).every((x) => x > 50), JSON.stringify(c));
  const d = read("practica.json");
  const sum = (l, f) => l.reduce((a, t) => a + f(t), 0);
  assert.ok(2 * d.frases.length >= 1000);
  assert.ok(sum([...d.lecturas, ...d.escuchas], (t) => 2 * t.lines.length) >= 1000);
  assert.ok(sum(d.lecturas, (t) => t.q.length + t.vocab.length + t.lines.length + 1) >= 1000);
  assert.ok(sum(d.escuchas, (t) => t.q.length + 3 * t.lines.length) >= 1000);
  assert.ok(sum(d.escritura.prompts, (p) => p.combos * (1 + d.escritura.defis[p.lvl].length)) >= 1000);
});

test("francés: traducción tolera el apóstrofo del iPhone", () => {
  assert.equal(checkTranslation("J’habite à Paris", ["J'habite à Paris."], "es").ok, true);
  assert.equal(checkTranslation("Ma soeur est la", ["Ma sœur est là."], "es").accentOnly, true);
});

test("francés: viaje de 24 ciudades que termina en París", () => {
  const J = read("journey.json"), ids = new Set(read("expressions.json").items.map((x) => x.id));
  assert.equal(J.stops.length, 24);
  assert.equal(J.stops.at(-1).name, "Paris");
  for (const s of J.stops) assert.ok(ids.has(s.expr), s.name);
  for (const l of LEVELS) assert.ok(J.map.land[l], l);
});
