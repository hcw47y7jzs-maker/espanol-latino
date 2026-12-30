// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Prononciation : quatre étapes par son, puis une banque de mots par niveau.

import { createPronEngine } from "./engine.js";
import { translator } from "../../core/translate.js";
import { LEVELS, weave } from "../../core/journey/util.js";

export async function createPath(C) {
  const D = await C.loadJSON(C.pack.pronunciation.data);
  const E = createPronEngine(D, await translator(C));
  const cards = (await C.loadJSON(C.pack.cards.data)).pron;
  const cfg = C.pack.journey.pronunciation;
  const statsKey = C.key("pron/stats");
  const info = {};
  const PARTS = [["", "Descubrir"], [": el oído", "Escuchar"], [": la voz", "Hablar"], [": todo mezclado", "S'exercer"]];
  const steps = LEVELS.flatMap((lvl) => [
    ...cfg[lvl].flatMap((lid) => {
      const l = E.lessonById[lid];
      return PARTS.map(([suffix, sub], part) => {
        const id = `${lid}/${part + 1}`;
        info[id] = { l, part };
        return { id, lvl, title: l.title + suffix, sub, lesson: `/pronunciation/lecon/${lid}` };
      });
    }),
    ...[1, 2, 3, 4].map((n) => {
      const id = `banque/${lvl}/${n}`;
      info[id] = { lvl, part: n % 2 ? 3 : 2 };
      return { id, lvl, title: `Palabras del nivel ${lvl}: ${n % 2 ? "escucha y sonidos" : "al micrófono"}`, sub: "Banco de palabras" };
    }),
  ]);

  const stats = () => C.store.get(statsKey, {});
  const rec = (x) => ({ ...x, rec: [statsKey, x.id] });

  function items(step) {
    const { l, part, lvl } = info[step.id];
    const scope = l ? { lessonIds: [l.id] } : { scope: "level", level: lvl };
    const make = (types, n) => E.build({ ...scope, types, n, stats: stats() }).map(rec);
    const voice = (n) => {
      const all = make(["repetir"], n * 4);
      const words = all.filter((x) => x.kind === "palabra"), phrases = all.filter((x) => x.kind === "phrase");
      return [...words.slice(0, n - Math.min(2, phrases.length)), ...phrases].slice(0, n);
    };
    if (part === 0) return weave((cards[l.id] || []).map((c) => ({ k: "card", ...c, lesson: step.lesson })), [...make(["ecoute", "pareil"], 5), ...make(["syllabe", "tilde"], 3), ...voice(2)]);
    if (part === 1) return [...make(["ecoute", "pareil"], 5), ...make(["tilde", "syllabe"], 4), ...make(["dictee"], 4)];
    if (part === 2) return voice(8);
    return [...make(["ecoute", "pareil", "syllabe", "tilde", "dictee"], 10), ...voice(2)];
  }

  const done = (lid, isDone) => PARTS.every((_, i) => isDone(`${lid}/${i + 1}`));
  return {
    steps,
    items,
    onDone(step, isDone) {
      const { l } = info[step.id];
      if (l && done(l.id, isDone)) C.store.update(C.key("pron/reviewed"), {}, (r) => ((r[l.id] ||= Date.now()), r));
    },
    legacy() {
      const rev = C.store.get(C.key("pron/reviewed"), {});
      return steps.filter((s) => info[s.id].l && rev[info[s.id].l.id]).map((s) => s.id);
    },
  };
}
