// Tests des chemins : chaque étape de chaque module produit des écrans valables, avec une bonne réponse acceptée.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as lang from "../packs/es-419/lang.js";
import { check } from "../core/exercise.js";
import { LEVELS } from "../core/journey/util.js";

const read = (p) => JSON.parse(readFileSync(new URL(`../packs/es-419/${p}`, import.meta.url)));
const pack = read("pack.json");
function context() {
  const mem = new Map();
  const store = { get: (k, f) => (mem.has(k) ? mem.get(k) : f), set: (k, v) => mem.set(k, v), update(k, f, fn) { const v = fn(structuredClone(this.get(k, f))); mem.set(k, v); return v; } };
  return { pack, lang, store, key: (k) => `es/${k}`, prefs: () => ({ tu: false, vos: true }), loadJSON: async (p) => read(p) };
}
const FILES = { verbs: "verbs", grammar: "grammar", vocab: "vocab", expressions: "expr", pronunciation: "pron", practice: "practica" };
const C = context();
const paths = {};
for (const [id, dir] of Object.entries(FILES)) paths[id] = await (await import(`../modules/${dir}/path.js`)).createPath(C);

const PLAIN = /\b(tú|tienes|quieres|puedes|eres|vosotros|vuestro)\b/i;

for (const [id, P] of Object.entries(paths)) {
  test(`${id} : étapes de A1 à C2, identifiants uniques, écrans valables`, () => {
    assert.equal(new Set(P.steps.map((s) => s.id)).size, P.steps.length);
    let last = 0;
    for (const s of P.steps) {
      const l = LEVELS.indexOf(s.lvl);
      assert.ok(l >= last, `${s.id} : niveaux dans l'ordre`);
      last = l;
      assert.ok(s.title, s.id);
    }
    const per = Object.fromEntries(LEVELS.map((l) => [l, P.steps.filter((s) => s.lvl === l).length]));
    for (const l of LEVELS) assert.ok(per[l] >= 1, `${id} ${l}`);
    let screens = 0, tests = 0;
    for (const s of P.steps) {
      const items = P.items(s);
      const q = items.filter((x) => x.t);
      assert.ok(q.length >= (q[0]?.t === "EE" ? 1 : 5) && q.length <= 20, `${s.id} : ${q.length} questions`);
      screens += items.length;
      tests += q.length;
      for (const it of items) {
        if (it.t && it.t !== "M") assert.ok(it.rec?.[1], `${s.id} ${it.t} sans identifiant`);
        if (it.k === "card") { assert.ok(it.ex && it.fr && it.h, s.id); if (it.again) assert.fail(); }
        if (it.k === "words") assert.ok(it.rows.length >= 2 && it.rows.every((r) => r.es && r.fr), s.id);
        if (it.t === "Q") {
          assert.ok(it.c >= 0 && it.c < it.o.length, `${s.id} ${JSON.stringify(it)}`);
          assert.equal(new Set(it.o).size, it.o.length, `${s.id} ${it.o}`);
        }
        if (it.t === "T") {
          assert.equal(it.q.split("___").length, 2, `${s.id} ${it.q}`);
          assert.ok((it.grade ? it.grade(it.a[0]) : check(it, it.a[0])).ok, `${s.id} ${it.q} ${it.a}`);
        }
        if (it.t === "M") assert.ok(it.p.length >= 3 && new Set(it.p.map((p) => p[1].toLowerCase())).size === it.p.length, s.id);
        if (it.t === "O") assert.ok(check(it, it.a[0]).ok, s.id);
        // Rien à produire en « tú » ou « vosotros » dans les verbes.
        if (id === "verbs") assert.ok(!PLAIN.test(JSON.stringify([it.rows, it.full, it.q, /\bvos\b/.test(`${it.q} ${it.full}`) ? "" : it.o])), `${s.id} ${JSON.stringify(it).slice(0, 200)}`);
        if (id === "verbs" && it.t === "T") assert.ok(!PLAIN.test(it.a.join(" ")), `${s.id} ${it.a}`);
      }
    }
    console.log(id, P.steps.length, "étapes", JSON.stringify(per), "écrans", screens, "questions", tests);
  });
}

test("vocabulaire : l'argentin d'abord", () => {
  const W = read("vocab.json").words;
  const lvl = (es) => LEVELS.indexOf(W.find((w) => w.es === es).lvl);
  for (const [ar, ext] of [["auto", "coche"], ["vos", "tú"], ["agarrar", "coger"], ["valija", "maleta"], ["celular", "móvil"], ["colectivo", "autobús"], ["anteojos", "gafas"], ["mozo", "camarero"]])
    assert.ok(lvl(ar) < lvl(ext), `${ar} avant ${ext}`);
  assert.equal(W.filter((w) => /^w\d+$/.test(w.id)).length, 3000);
});

test("progression d'avant conservée : ce qui était révisé est déjà validé", async () => {
  const C2 = context();
  C2.store.set("es/vocab/reviewedLots", { "A1-1": 1 });
  C2.store.set("es/grammar/reviewed", { "a1-hay": 1 });
  const v = await (await import("../modules/vocab/path.js")).createPath(C2);
  const g = await (await import("../modules/grammar/path.js")).createPath(C2);
  assert.equal(v.legacy().length, 5);
  assert.deepEqual(g.legacy(), ["a1-hay/1", "a1-hay/2"]);
});
