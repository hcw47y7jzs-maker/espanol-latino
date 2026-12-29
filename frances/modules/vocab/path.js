// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Vocabulaire : dix mots par étape, les mots argentins en premier.

import { createVocabEngine } from "./engine.js";
import { shuffle } from "../../core/check.js";
import { chunk, match, weakIds } from "../../core/journey/util.js";

export async function createPath(C) {
  const D = await C.loadJSON(C.pack.vocab.data);
  const V = createVocabEngine(D);
  const statsKey = C.key("vocab/stats");
  const groups = {};
  const steps = D.lots.flatMap((lot) =>
    chunk(D.words.filter((w) => w.lot === lot.id), 10, 4).map((ws, i, all) => {
      const id = `${lot.id}/${i + 1}`;
      groups[id] = { ws, lot, last: i === all.length - 1 };
      const abroad = ws[0].kind === "ext";
      return { id, lvl: lot.lvl, title: ws.slice(0, 3).map(V.display).join(", "), sub: abroad ? "Francés familiar" : `${ws.length} palabras` };
    })
  );
  const rec = (it) => (it ? { ...it, rec: [statsKey, it.id] } : null);
  const listen = (w) => {
    const q = V.item(w, "qes");
    return rec({ ...q, listen: V.display(w), q: "", fr: "¿Qué quiere decir lo que escuchás?", heard: true });
  };
  const row = (w) => ({ es: V.display(w), fr: w.fr, say: V.display(w), ar: w.kind === "ar" });

  function items(step) {
    const { ws } = groups[step.id];
    const ext = ws[0].kind === "ext";
    const [a, b] = [ws.slice(0, Math.ceil(ws.length / 2)), ws.slice(Math.ceil(ws.length / 2))];
    const pairs = (l) => match(l.map((w) => [V.display(w), w.fr]), 6);
    const noted = shuffle(ws.filter((w) => w.note && !ext)).slice(0, 2);
    const cards = noted.map((w) => ({ k: "card", h: w.kind === "ar" ? "Una palabra familiar" : "Para acordarse", ex: `[${V.display(w)}]`, fr: w.fr, n: w.note, say: V.display(w) }));
    const mix = shuffle(ws);
    const types = ext ? ["qes", "vf", "wfr", "qes", "wfr"] : ["qfr", "wes", "vf", "qfr", "wes", "wfr"];
    const last = types.map((t, i) => (mix[i + 3] ? rec(V.item(mix[i + 3], t)) : null));
    const review = weakIds(C.store.get(statsKey, {}), 2).map((id) => id.split(":")).filter(([w, t]) => V.byId[w] && !ws.includes(V.byId[w]) && t).map(([w, t]) => ({ ...rec(V.item(V.byId[w], t)), again: true }));
    return [
      { k: "words", h: ext ? "Francés familiar" : "Palabras nuevas", rows: a.map(row) },
      pairs(a),
      cards[0],
      rec(V.item(mix[0], "qes")),
      { k: "words", h: "Algunas más", rows: b.map(row) },
      pairs(b),
      cards[1],
      listen(mix[1]),
      listen(mix[2]),
      ...last,
      ...review,
    ].filter(Boolean);
  }

  return {
    steps,
    items,
    onDone(step) {
      const g = groups[step.id];
      if (g.last) C.store.update(C.key("vocab/reviewedLots"), {}, (r) => ((r[g.lot.id] ||= Date.now()), r));
    },
    legacy() {
      const rev = C.store.get(C.key("vocab/reviewedLots"), {});
      return steps.filter((s) => rev[groups[s.id].lot.id]).map((s) => s.id);
    },
  };
}
