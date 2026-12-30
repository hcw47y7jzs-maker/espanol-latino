// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Grammaire : deux étapes par point (découvrir avec des cartes, puis s'exercer).

import { shuffle } from "../../core/check.js";
import { translator } from "../../core/translate.js";
import { match, weakIds } from "../../core/journey/util.js";

const EASY = { Q: 0, V: 1, O: 2, T: 3 };

export async function createPath(C) {
  const D = await C.loadJSON(C.pack.grammar.data);
  const cards = (await C.loadJSON(C.pack.cards.data)).grammar;
  const T = await translator(C);
  const statsKey = C.key("grammar/stats");
  const all = Object.fromEntries(D.points.flatMap((p) => D.ex[p.id].map((x) => [x.id, { x, p }])));
  const link = (p) => `<a href="#/grammar/lecon/${p.id}">Ver la lección: ${p.fr}</a>`;
  const rec = (x, p) => ({ ...x, tr: T.grammar(x), rec: [statsKey, x.id], lessonLink: link(p) });
  const parts = {};
  const steps = D.points.flatMap((p) => {
    const xs = [...D.ex[p.id]].sort((a, b) => EASY[a.t] - EASY[b.t]);
    const n = Math.min(9, Math.ceil(xs.length / 2));
    // Première étape : les questions à choix, avec une phrase à trou et une à remettre en ordre.
    const first = [...xs.slice(0, n - 2), ...["O", "T"].map((t) => xs.slice(n - 2).find((x) => x.t === t)).filter(Boolean)];
    const rest = xs.filter((x) => !first.includes(x));
    parts[`${p.id}/1`] = { p, xs: first, cards: cards[p.id] };
    parts[`${p.id}/2`] = { p, xs: rest, cards: [] };
    return [
      { id: `${p.id}/1`, lvl: p.level, title: p.fr, sub: p.es, lesson: `/grammar/lecon/${p.id}` },
      { id: `${p.id}/2`, lvl: p.level, title: `${p.fr}: te toca`, sub: `${rest.length} ejercicios`, lesson: `/grammar/lecon/${p.id}` },
    ];
  });

  function items(step) {
    const { p, xs, cards: cs } = parts[step.id];
    const review = weakIds(C.store.get(statsKey, {}), 2).filter((id) => all[id] && all[id].p !== p).map((id) => ({ ...rec(all[id].x, all[id].p), again: true }));
    if (!cs.length) return [...shuffle(xs).slice(0, 13).map((x) => rec(x, p)), ...review];
    const choice = xs.filter((x) => x.t === "Q" || x.t === "V");
    const other = xs.filter((x) => x.t !== "Q" && x.t !== "V");
    const out = [];
    cs.forEach((c) => out.push({ k: "card", ...c, lesson: step.lesson }, choice.length ? rec(choice.shift(), p) : null));
    return [...out, match(cs.map((c) => [c.say, c.fr]).filter(([a, b]) => a.length < 34 && b.length < 40), 4), ...[...choice, ...other].map((x) => rec(x, p)), ...review].filter(Boolean);
  }

  return {
    steps,
    items,
    onDone(step, isDone) {
      const { p } = parts[step.id];
      C.store.update(C.key("grammar/lessonsRead"), {}, (r) => ((r[p.id] ||= Date.now()), r));
      if (isDone(`${p.id}/1`) && isDone(`${p.id}/2`)) C.store.update(C.key("grammar/reviewed"), {}, (r) => ((r[p.id] ||= Date.now()), r));
    },
    legacy() {
      const rev = C.store.get(C.key("grammar/reviewed"), {});
      return steps.filter((s) => rev[parts[s.id].p.id]).map((s) => s.id);
    },
  };
}
