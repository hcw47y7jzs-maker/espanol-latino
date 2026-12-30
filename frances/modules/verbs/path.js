// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Chemin du module Verbes : huit verbes par étape, un temps à la fois, avec le vos comme forme de base.

import { createVerbEngine } from "./engine.js";
import { shuffle, pick, answers } from "../../core/check.js";
import { translator } from "../../core/translate.js";
import { LEVELS, chunk, match, weakIds } from "../../core/journey/util.js";

export async function createPath(C) {
  const data = await C.loadJSON(C.pack.verbs.data);
  const T = await translator(C);
  const E = createVerbEngine({ pack: C.pack, data, lang: C.lang, tr: T });
  const cards = (await C.loadJSON(C.pack.cards.data)).verbs;
  const cfg = C.pack.journey.verbs;
  const statsKey = C.key("verbs/stats");
  const mainTenses = new Set(E.tenses.map((t) => t.id));
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const shortFr = (v) => v.fr.replace(/\([^)]*\)/g, "").split(/[;,]/)[0].trim();
  const subject = C.pack.persons.subjects;
  const info = {};

  const steps = LEVELS.flatMap((lvl) => {
    // Les temps d'un même niveau alternent, pour varier.
    const queues = cfg.plan[lvl].map(([tense, lvls]) =>
      chunk(E.verbs.filter((v) => lvls.includes(v.lvl) && !cfg.skip.includes(v.inf) && v.t[tense]), 8, 5).map((vs, i) => ({ tense, vs, i, group: lvls.join("") }))
    );
    const out = [];
    for (let i = 0; queues.some((q) => q[i]); i++) for (const q of queues) if (q[i]) out.push(q[i]);
    return out.map((s) => {
      const t = E.tenseById[s.tense];
      const id = `${s.tense}/${s.group}/${s.i + 1}`;
      info[id] = s;
      return { id, lvl, title: `${t.fr}: ${s.vs.slice(0, 3).map((v) => v.inf).join(", ")}`, sub: t.es, lesson: t.lesson ? `/verbs/lecon/${s.tense}` : null };
    });
  });
  info.personas = { tense: "presente", vs: (cfg.intro || ["ser", "estar", "tener", "hablar", "ir", "querer"]).map((i) => E.byInf[i]), i: 0, intro: true };
  steps.unshift({ id: "personas", lvl: "A1", title: C.pack.verbs.introLesson.fr, sub: C.pack.verbs.introLesson.es, lesson: "/verbs/lecon/personas" });

  // Les cartes d'un temps se répartissent sur ses premières étapes (deux par étape).
  const seen = {};
  for (const s of steps) {
    const x = info[s.id];
    if (x.intro) { x.cards = cards.personas; continue; }
    const n = (seen[x.tense] = (seen[x.tense] || 0) + 1);
    x.cards = (cards[x.tense] || []).slice((n - 1) * 2, n * 2);
  }

  const slotsOf = (v, t) => E.slots(v, t, C.prefs());
  const withPerson = (slot) => slot.none ? "" : (slot.label.includes("/") && slot.key !== "vos" ? pick(subject[slot.key]) : slot.label.split(" / ")[0]);
  const gap = (who, slot) => !who ? "___" : E.join(who, "___", form(slot.form));
  /** Phrase à compléter pour un verbe, un temps, une personne. */
  const polish = C.lang.polish || ((s) => s); // élisions entre mots (« qu'il »)
  function frame(v, tense, slot) {
    const f = rawFrame(v, tense, slot);
    return { ...f, slot: { ...slot, who: f.who, form: E.agree(f.who, slot.form) }, q: polish(f.q) };
  }
  function rawFrame(v, tense, slot) {
    const who = withPerson(slot);
    if (tense === "imperativo") return { q: `___ (${v.inf}) tout de suite !`, ctx: `Le hablás ${C.pack.persons.imperativeAddressees[slot.key]}.` };
    const marker = pick(cfg.auxFrames[tense] || E.tenseById[tense].markers);
    if (cfg.auxFrames[tense]) return { who, marker, q: `${marker} ${gap(who, slot)} (${v.inf}).`, ctx: E.tenseById[tense].fr };
    return { who, marker, q: `${cap(marker)} ${gap(who, slot)} (${v.inf}).`, ctx: E.tenseById[tense].fr };
  }
  const form = (f) => f.split("|")[0];
  const say = (tense, slot) => (tense === "imperativo" || slot.none ? form(slot.form) : E.join(slot.label === "vos" ? C.pack.persons.speech.vos : (C.lang.agree && slot.who) || C.pack.persons.speech[slot.key], form(slot.form), form(slot.form)));
  const common = (v, tense, slot) => ({ rec: [statsKey, `${v.inf}|${tense}`], full: say(tense, slot), sayText: form(slot.form) });

  function typed(v, tense, slot) {
    const f = frame(v, tense, slot);
    slot = f.slot;
    const it = { verb: v, tense, i: slot.i, who: f.who };
    return { t: "T", q: f.q, fr: f.ctx, a: answers(slot.form), grade: (ans) => E.check(it, ans), tr: T.verb(v.inf, tense, slot.key, f.who, f.marker), ...common(v, tense, slot) };
  }
  function choose(v, tense, slot) {
    const f = frame(v, tense, slot);
    slot = f.slot;
    const good = answers(slot.form);
    const pool = [];
    const add = (x) => { const y = x && form(x); if (y && !good.includes(y) && !pool.includes(y)) pool.push(y); };
    // La forme du tú ne sert de piège que face au vos (« quieres » ou « querés »).
    E.forms(v, tense).forEach((x, j) => (!E.twoYou || j !== 1 || slot.key === "vos" || C.prefs().tu) && add(x));
    const same = shuffle(pool).slice(0, 2);
    pool.length = 0;
    for (const t of shuffle(E.tenses)) if (t.id !== tense) add(E.forms(v, t.id)?.[slot.i]);
    const o = shuffle([form(slot.form), ...new Set([...same, ...pool])].slice(0, 4));
    if (o.length < 3) return typed(v, tense, slot);
    const c = o.indexOf(form(slot.form));
    return { t: "Q", q: f.q, fr: f.ctx, o, oLang: "es", c, why: "", explain: (ans) => E.check({ verb: v, tense, i: slot.i, who: f.who }, o[ans]).html, tr: T.verb(v.inf, tense, slot.key, f.who, f.marker), ...common(v, tense, slot) };
  }
  /** « Qui parle ? » : reconnaître la personne à la terminaison. */
  function who(v, tense, slot) {
    const f = E.forms(v, tense);
    const others = f.map((x, j) => ({ x, j })).filter(({ x, j }) => x && j !== slot.i && (!E.twoYou || j !== 1) && !answers(x).some((a) => answers(slot.form).includes(a)));
    const label = (j) => (tense === "imperativo" ? C.pack.persons.imperativeLabels : C.pack.persons.labels)[C.pack.persons.order[j]];
    const o = shuffle([label(slot.i), ...shuffle(others).slice(0, 3).map((y) => label(y.j))]);
    if (o.length < 3) return null;
    return { t: "Q", q: form(slot.form), say: form(slot.form), fr: tense === "imperativo" ? "¿A quién se le da esta orden?" : "¿Quién hace la acción?", o, oLang: "es", c: o.indexOf(label(slot.i)), why: `<p><i lang="fr">${form(slot.form)}</i> : ${shortFr(v)}, forma de <i lang="fr">${label(slot.i)}</i>.</p>`, tr: T.verbForm(v.inf, tense, slot.key), ...common(v, tense, slot) };
  }

  function items(step) {
    const { tense, vs, cards: cs, intro } = info[step.id];
    const cardScreens = cs.map((c) => ({ k: "card", ...c, lesson: step.lesson }));
    // Le vos revient plus souvent que les autres personnes.
    const slotFor = (v) => { const s = slotsOf(v, tense); const vos = s.find((x) => x.key === "vos" || x.label === "vos"); return vos && Math.random() < 0.45 ? vos : pick(s); };
    const row = (v) => {
      const s = slotsOf(v, tense);
      const [a1, a2] = cfg.show || ["yo", "vos"];
      const vos = s.find((x) => x.label === a2 || x.key === a2) || s[0];
      const yo = s.find((x) => x.key === a1);
      return { es: v.inf, fr: shortFr(v), say: v.inf, more: [yo && say(tense, yo), vos && say(tense, vos)].filter(Boolean) };
    };
    const [a, b] = [vs.slice(0, Math.ceil(vs.length / 2)), vs.slice(Math.ceil(vs.length / 2))];
    const pairs = (l) => match(l.map((v) => [v.inf, shortFr(v)]), 5);
    const mix = shuffle(vs), at = (i) => mix[i % mix.length];
    const Q = (i, fn) => { const v = at(i); return fn(v, tense, slotFor(v)); };
    const review = weakIds(C.store.get(statsKey, {}), 2).map((k) => k.split("|")).filter(([i, t]) => E.byInf[i] && t && slotsOf(E.byInf[i], t).length && !vs.includes(E.byInf[i])).map(([i, t]) => ({ ...choose(E.byInf[i], t, pick(slotsOf(E.byInf[i], t))), again: true }));
    if (intro) return [cardScreens[0], who(vs[0], tense, slotsOf(vs[0], tense).find((s) => s.label === "vos") || slotsOf(vs[0], tense)[1]), cardScreens[1], Q(1, who), cardScreens[2], ...[0, 2, 3, 4, 5].map((i) => Q(i, who)), Q(3, choose), Q(4, choose)].filter(Boolean);
    return [
      cardScreens[0],
      { k: "words", h: `${E.tenseById[tense].fr}: ${a.length} verbos`, rows: a.map(row) },
      pairs(a),
      Q(0, who), Q(1, choose),
      cardScreens[1],
      { k: "words", h: "Y algunos más", rows: b.map(row) },
      pairs(b),
      Q(2, choose), Q(3, choose), Q(4, typed), Q(5, typed), Q(6, choose), Q(7, typed), Q(8, typed),
      ...review,
    ].filter(Boolean);
  }

  const pairsOf = (s) => info[s.id].vs.map((v) => `${v.inf}|${info[s.id].tense}`);
  return {
    steps,
    items,
    onDone(step) {
      const { tense, intro } = info[step.id];
      C.store.update(C.key("verbs/lessonsRead"), {}, (r) => ((r[intro ? "personas" : tense] ||= Date.now()), r));
      if (!intro && mainTenses.has(tense)) C.store.update(C.key("verbs/reviewed"), {}, (r) => { for (const k of pairsOf(step)) r[k] ||= Date.now(); return r; });
    },
    legacy() {
      const rev = C.store.get(C.key("verbs/reviewed"), {});
      const ids = steps.filter((s) => !info[s.id].intro && pairsOf(s).every((k) => rev[k])).map((s) => s.id);
      return C.store.get(C.key("verbs/lessonsRead"), {}).personas || ids.length ? ["personas", ...ids] : ids;
    },
  };
}
