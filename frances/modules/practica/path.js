// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Práctica : phrases, écoute, lecture, textes et écriture alternent dans chaque niveau.

import { createPracticaEngine, promptVariant } from "./engine.js";
import { shuffle } from "../../core/check.js";
import { translator } from "../../core/translate.js";
import { LEVELS, chunk, order } from "../../core/journey/util.js";

export async function createPath(C) {
  const D = await C.loadJSON(C.pack.practica.data);
  const E = createPracticaEngine(D, await translator(C));
  const statsKey = C.key("practica/stats");
  const info = {};
  const rec = (x) => ({ ...x, rec: [statsKey, x.id] });

  const steps = LEVELS.flatMap((lvl) => {
    const of = (l) => l.filter((x) => x.lvl === lvl);
    // Les phrases de grammaire et celles des expressions se mélangent d'une étape à l'autre.
    const fr = of(D.frases), g = fr.filter((f) => f.point), x = fr.filter((f) => !f.point), mixed = [];
    while (g.length || x.length) mixed.push(...g.splice(0, 4), ...x.splice(0, g.length ? 4 : 8));
    const add = (id, title, sub, kind, data) => ((info[id] = { kind, ...data }), { id, lvl, title, sub, kind });
    const F = chunk(mixed, 8, 5).map((l, i) => add(`${lvl}/frases/${i + 1}`, `Frases para traducir ${i + 1}`, "Frases", "frases", { l }));
    const A = of(D.escuchas).map((t) => add(`escucha/${t.id}`, t.es, `Escucha: ${t.fr}`, "escucha", { t }));
    const L = of(D.lecturas).map((t) => add(`lectura/${t.id}`, t.es, `Lectura: ${t.fr}`, "lectura", { t }));
    const T = of(D.lecturas).map((t) => add(`textos/${t.id}`, `Traducir: ${t.es}`, "Texto para traducir", "textos", { t }));
    const W = of(D.escritura.prompts).map((p, i) => add(`escritura/${p.id}`, `Escribir un texto ${i + 1}`, `Expresión escrita: ${p.genre}`, "escritura", { p, i }));
    const out = [];
    for (let i = 0; i < Math.max(F.length, W.length, A.length); i++) out.push(F[i], A[i], L[i], W[i], T[i]);
    return out.filter(Boolean);
  });

  const tr = (id, from, source, refs, lvl, full, point) => rec({ id, type: from === "es" ? "version" : "theme", t: "TR", from, to: from === "es" ? "fr" : "es", source, refs, lvl, full, point });

  function items(step) {
    const x = info[step.id];
    const lvl = step.lvl;
    if (x.kind === "frases") {
      const l = shuffle(x.l), tiles = LEVELS.indexOf(lvl) < 2 ? 5 : 3, out = [];
      for (const f of l) {
        const o = out.filter((y) => y.t === "O").length < tiles && order(f.es[0], f.fr, { rec: [statsKey, `${f.id}:fr-es`], why: "" });
        out.push(o || rec(E.frase(f, out.length % 2 ? "es-fr" : "fr-es")));
      }
      return out.sort((a, b) => (a.t === "O" ? 0 : 1) - (b.t === "O" ? 0 : 1));
    }
    if (x.kind === "escucha") {
      const t = x.t, all = E.escuchaItems(t).map(rec), of = (k, n) => shuffle(all.filter((y) => y.type === k)).slice(0, n);
      const lines = t.lines.map((ln) => ({ sp: ln.sp, es: ln.es, fr: ln.fr, say: E.voiced(t, ln) }));
      const short = shuffle(all.filter((y) => y.type === "dictee" && y.full.length < 60)).slice(0, 2);
      return [{ k: "chat", h: t.fr, lines, names: t.speakers, hide: true }, ...E.questions(t).map(rec), ...of("sens", 2), ...of("suite", 1), ...short, { k: "chat", h: `${t.es}: releé el diálogo`, lines, names: t.speakers, still: true }];
    }
    if (x.kind === "lectura") {
      const t = x.t, all = E.lecturaItems(t).map(rec), of = (k, n) => shuffle(all.filter((y) => y.type === k)).slice(0, n);
      const text = t.lines.map((ln) => ({ es: ln.es, fr: ln.fr }));
      const back = (q) => ({ ...q, text });
      return [{ k: "read", h: t.es, lines: text }, ...E.questions(t).map(rec).map(back), ...of("vocab", 4).map(back), ...of("sens", 2)];
    }
    if (x.kind === "textos") {
      const t = x.t;
      return [{ k: "read", h: t.es, lines: t.lines.map((ln) => ({ es: ln.es, fr: ln.fr })) }, ...t.lines.slice(0, 6).map((ln, k) => (k % 2 ? tr(`${t.id}:t${k}:fr-es`, "fr", ln.fr, [ln.es], lvl, ln.es) : tr(`${t.id}:t${k}:es-fr`, "es", ln.es, [ln.fr], lvl, ln.es)))];
    }
    const p = x.p, v = Math.floor(Math.random() * Math.max(1, p.combos)), defis = D.escritura.defis[p.lvl] || [];
    return [{ t: "EE", task: { lvl: p.lvl, prompt: promptVariant(p.text, v), defi: x.i % 2 && defis.length ? defis[x.i % defis.length] : null, min: p.min, max: p.max, points: p.points, pid: p.id, v }, rec: [statsKey, `ee:${p.id}:${v}:-1`] }];
  }

  return {
    steps,
    items,
    engine: E,
    onDone(step) {
      const x = info[step.id];
      if (x.t) C.store.update(C.key("practica/done"), {}, (d) => ((d[`${x.kind}:${x.t.id}`] = { ts: Date.now() }), d));
    },
    legacy() {
      const d = C.store.get(C.key("practica/done"), {});
      const w = new Set(C.store.get(C.key("practica/writings"), []).map((y) => y.pid));
      return steps.filter((s) => { const x = info[s.id]; return x.t ? d[`${x.kind}:${x.t.id}`] : x.p ? w.has(x.p.id) : false; }).map((s) => s.id);
    },
  };
}
