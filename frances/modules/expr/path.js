// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Expressions : l'Argentine et Salta d'abord, l'Amérique latine ensuite.

import { createExprEngine } from "./engine.js";
import { shuffle } from "../../core/check.js";
import { LEVELS, chunk, match, order, highlight, weakIds } from "../../core/journey/util.js";

export async function createPath(C) {
  const D = await C.loadJSON(C.pack.expressions.data);
  const E = createExprEngine(D);
  const cfg = C.pack.journey.expressions;
  const statsKey = C.key("expr/stats");
  const groups = {};
  const rank = (g) => (cfg.last.includes(g.id) ? 2 : g.half === cfg.first ? 0 : 1);
  const ordered = [...D.groups].sort((a, b) => rank(a) - rank(b));
  const steps = LEVELS.flatMap((lvl) => {
    // Les expressions des autres pays sont à reconnaître : elles arrivent en dernier, au niveau C2.
    let parts = ordered.map((g) => ({ g, away: cfg.last.includes(g.id), list: g.ids.map((id) => E.byId[id]).filter((e) => (cfg.last.includes(g.id) ? "C2" : e.lvl) === lvl) }));
    // Un groupe trop petit rejoint son voisin (seulement si le pack le demande).
    if (cfg.merge) {
      parts = parts.filter((p) => p.list.length);
      for (let k = 0; k < parts.length; ) {
        const near = parts[k + 1] && !parts[k + 1].away ? parts[k + 1] : parts[k - 1];
        if (parts[k].list.length < 3 && near) { near.list.push(...parts[k].list); parts.splice(k, 1); } else k++;
      }
    }
    return parts.flatMap(({ g, list }) => {
      return chunk(list, 5, 3).map((es, i, all) => {
        const id = `${lvl}/${g.id}/${i + 1}`;
        groups[id] = { es, g };
        return { id, lvl, title: es.slice(0, 2).map((e) => e.main).join(" · "), sub: all.length > 1 ? `${g.title}, ${i + 1}` : g.title };
      });
    });
  });
  const rec = (it) => ({ ...it, rec: [statsKey, it.id] });
  const card = (e) => ({ k: "card", h: `Para decir «${e.fr}»${e.reg === "noa" ? ", en el francés familiar" : ""}`, ex: highlight(e.ex, e.span), fr: e.exFr, n: e.note || (e.reg === "ar" ? "Se escucha todos los días en Francia." : ""), say: e.ex });

  function items(step) {
    const { es } = groups[step.id];
    const pairs = match(es.map((e) => [e.main, e.fr]), 5);
    const mix = shuffle(es);
    const orders = mix.map((e) => { const o = order(e.ex, e.exFr, { why: "", rec: [statsKey, `${e.id}:tph`] }); return o; }).filter(Boolean).slice(0, 2);
    const writable = mix.filter((e) => !e.noWrite && e.main.length < 26);
    const review = weakIds(C.store.get(statsKey, {}), 1).map((id) => id.split(":")).filter(([x, t]) => E.byId[x] && t !== "tph" && !es.includes(E.byId[x])).map(([x, t]) => ({ ...rec(E.item(E.byId[x], t)), again: true }));
    const out = [];
    es.forEach((e, i) => {
      out.push(card(e));
      if (i % 2) out.push(rec(E.item(es[i - 1], "trou")), rec(E.item(e, "qes")));
    });
    if (es.length % 2) out.push(rec(E.item(es[es.length - 1], "trou")));
    out.push(pairs, rec(E.item(mix[0], "qfr")), orders[0], writable[0] ? rec(E.item(writable[0], "wes")) : null, orders[1], rec(E.item(mix[1], "vf")), rec(E.item(mix[mix.length - 1], "wfr")), ...review);
    return out.filter(Boolean);
  }

  const complete = (gid) => steps.filter((s) => groups[s.id].g.id === gid);
  return {
    steps,
    items,
    onDone(step, isDone) {
      const g = groups[step.id].g;
      if (complete(g.id).every((s) => isDone(s.id))) C.store.update(C.key("expr/reviewed"), {}, (r) => ((r[g.id] ||= { ts: Date.now(), n: g.n }), r));
    },
    legacy() {
      const rev = C.store.get(C.key("expr/reviewed"), {});
      return steps.filter((s) => rev[groups[s.id].g.id]).map((s) => s.id);
    },
  };
}
