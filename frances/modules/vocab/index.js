// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Module Vocabulaire : lots de mots par niveau, cartes d'étude, entraînement et tests.

import { h, es, icon, topbar, segmented, toast, fmtDate, fill } from "../../core/ui.js";
import { go, refresh, current } from "../../core/router.js";
import { normalize, shuffle, stripAccents } from "../../core/check.js";
import * as EX from "../../core/exercise.js";
import { createVocabEngine, TYPES } from "./engine.js";

let C, M, D, V;
let session = null;
const SESSION = "/vocab/serie/en-cours";

const K = {
  reviewed: () => C.key("vocab/reviewedLots"),
  stats: () => C.key("vocab/stats"),
  tests: () => C.key("vocab/tests"),
  tab: () => C.key("vocab/tab"),
  setup: () => C.key("vocab/setup"),
};
const reviewed = () => C.store.get(K.reviewed(), {});
const TYPE_LABELS = { qes: "Opciones: francés → español", qfr: "Opciones: español → francés", vf: "Verdadero o falso", wes: "Escribir en francés", wfr: "Escribir en español" };
const LEVEL_TEXT = {
  A1: "El corazón del idioma.",
  A2: "La vida de todos los días.",
  B1: "Hablar de todo, con sencillez.",
  B2: "La precisión.",
  C1: "Los falsos amigos: palabras que engañan a un hispanohablante.",
  C2: "El francés familiar: lo que se escucha en la calle y en las series.",
};

async function data() {
  if (!D) {
    D = await C.loadJSON(C.pack.vocab.data);
    V = createVocabEngine(D);
  }
}

export function register({ ctx, route }) {
  C = ctx;
  M = ctx.pack.modules.find((m) => m.id === "vocab");
  route("/vocab", async () => { await data(); return tabs(C.store.get(K.tab(), "palabras")); });
  route("/vocab/:tab", async ({ tab, q }) => { await data(); return tabs(tab, q); });
  route("/vocab/lot/:id", async ({ id }) => { await data(); return lotPage(id); });
  route("/vocab/cartes/:id", async ({ id }) => { await data(); return cards(id); });
  route(SESSION, async () => { await data(); return sessionView(); });
}

export function summary() {
  const rev = reviewed();
  if (!Object.keys(rev).length) return "Empezar";
  // Compte approximatif sans charger les données : 50 mots par lot, sauf C1/C2.
  const n = Object.keys(rev).reduce((a, id) => a + (id.startsWith("C") ? 48 : 50), 0);
  return `${n.toLocaleString("es-AR")} palabras repasadas`;
}

const remember = (label) => C.store.set("nav/last", { path: current(), label });
const levelChip = (lvl) => h("span", { class: `chip lvl-${lvl.toLowerCase()}` }, lvl);
const lotWords = (id) => V.words.filter((w) => w.lot === id);
const say = (text) => h("button", { class: "icon-btn small", type: "button", "aria-label": `Escuchar ${text}`, onclick: () => C.audio.speak(text) }, icon("speaker"));

const TABS = [
  { id: "palabras", label: "Palabras" },
  { id: "entrainement", label: "Practicar" },
  { id: "test", label: "Prueba" },
];

function tabs(tab, q = {}) {
  if (!TABS.some((t) => t.id === tab)) tab = "palabras";
  C.store.set(K.tab(), tab);
  remember(`Vocabulaire, ${TABS.find((t) => t.id === tab).label.toLowerCase()}`);
  const hd = topbar({ title: M.title, back: "#/chemin/vocab", subtitle: M.subtitle, color: M.color, ink: M.ink });
  hd.append(segmented(TABS, tab, (id) => go(`/vocab/${id}`), { label: "Secciones del módulo Vocabulario" }));
  const body = { mots: wordsTab, entrainement: practiceTab, test: testTab }[tab](q);
  return h("main", { class: "screen", style: { "--band": M.color } }, hd, h("section", { class: "sheet" }, body));
}

// ---------- Mots : lots par niveau + recherche ----------

function wordsTab() {
  const rev = reviewed();
  const results = h("div", { class: "rows" });
  const lotsWrap = h("div");
  const search = h("input", { class: "search", type: "search", placeholder: "Buscar una palabra (francés o español)", autocomplete: "off", autocorrect: "off", autocapitalize: "off" });
  const norm = (s) => stripAccents(normalize(s));

  search.addEventListener("input", () => {
    const s = norm(search.value.trim());
    lotsWrap.hidden = !!s;
    if (!s) return fill(results);
    const found = V.words.filter((w) => norm(w.es).startsWith(s) || w.frAll.some((f) => norm(f).startsWith(s))).slice(0, 40);
    fill(results, found.length ? found.map(wordRow) : h("p", { class: "empty" }, "No se encontró ninguna palabra."));
  });

  const levels = C.pack.levels.map((lvl) => {
    const lots = D.lots.filter((l) => l.lvl === lvl);
    const done = lots.filter((l) => rev[l.id]).length;
    return [
      h("h2", { class: "section-title level-title" }, levelChip(lvl), h("span", {}, done ? ` ${done} lot${done > 1 ? "s" : ""} de ${lots.length} repasado${done > 1 ? "s" : ""}` : ` ${lots.length} lot${lots.length > 1 ? "s" : ""}`)),
      h("p", { class: "small muted level-text" }, LEVEL_TEXT[lvl]),
      h(
        "div",
        { class: "lot-grid" },
        lots.map((l) =>
          h("a", { class: `lot${rev[l.id] ? " on" : ""}`, href: `#/vocab/lot/${l.id}` }, h("span", { class: "lot-title" }, l.title), h("span", { class: "lot-first es" }, lotWords(l.id).slice(0, 3).map((w) => w.es).join(", ")), rev[l.id] ? h("span", { class: "lot-done" }, "Repasado") : null)
        )
      ),
    ];
  });
  fill(lotsWrap, levels);
  return [
    h("p", { class: "lead" }, "Las palabras más usadas del francés hablado, en lotes de 50. Abrí un lote para estudiarlo y marcalo como repasado: sus palabras van a entrar en tus pruebas."),
    h("label", { class: "search-wrap" }, icon("search"), search),
    results,
    lotsWrap,
  ];
}

function wordRow(w) {
  return h(
    "div",
    { class: "row word-row" },
    h(
      "span",
      { class: "row-text" },
      h("span", { class: "row-title" }, w.art ? h("span", { class: `art g-${w.g || "x"}`, lang: "es" }, `${w.art} `) : null, es(w.es, "word")),
      h("span", { class: "row-sub" }, w.frFull),
      w.note ? h("span", { class: "row-note small", html: w.note.replace(/\*([^*]+)\*/g, "<i lang=\"fr\">$1</i>") }) : null
    ),
    h("span", { class: "row-end" }, say(V.display(w)))
  );
}

function lotPage(id) {
  const lot = D.lots.find((l) => l.id === id);
  if (!lot) return tabs("palabras");
  const words = lotWords(id);
  const rev = reviewed();
  remember(`${lot.title}, nivel ${lot.lvl}`);
  const btn = h(
    "button",
    {
      class: `btn ${rev[id] ? "secondary" : ""}`,
      type: "button",
      onclick: () => {
        let on;
        C.store.update(K.reviewed(), {}, (r) => ((on = !r[id]), on ? (r[id] = Date.now()) : delete r[id], r));
        btn.textContent = on ? "Repasado hoy, quitar" : "Marcar el lote como repasado";
        btn.classList.toggle("secondary", on);
        toast(on ? "Estas palabras van a entrar en tus pruebas." : "Marca quitada.");
      },
    },
    rev[id] ? `Repasado el ${fmtDate(rev[id])}, retirer` : "Marcar el lote como repasado"
  );
  const idx = D.lots.findIndex((l) => l.id === id);
  const next = D.lots[idx + 1];
  return h(
    "main",
    { class: "screen", style: { "--band": M.color } },
    topbar({ title: lot.title, subtitle: `Nivel ${lot.lvl}, ${words.length} palabras`, color: M.color, ink: M.ink, back: "#/vocab/mots", lang: "fr" }),
    h(
      "section",
      { class: "sheet" },
      h(
        "div",
        { class: "actions top" },
        h("a", { class: "btn", href: `#/vocab/cartes/${id}` }, "Estudiar con tarjetas"),
        h("button", { class: "btn secondary", type: "button", onclick: () => startPractice({ scope: "lot", lot: id, types: TYPES, count: 20 }) }, "Practicar este lote")
      ),
      h("p", { class: "small muted" }, "Artículos en color: azul para el masculino, rosa para el femenino. Tocá el parlante para escuchar."),
      h("div", { class: "rows" }, words.map(wordRow)),
      h("div", { class: "actions" }, btn),
      next ? h("a", { class: "next-link", href: `#/vocab/lot/${next.id}` }, `Lote siguiente: ${next.title}`) : null
    )
  );
}

// ---------- Cartes d'étude ----------

function cards(id) {
  const lot = D.lots.find((l) => l.id === id);
  const words = shuffle(lotWords(id));
  let k = 0;
  let dir = C.store.get(C.key("vocab/cardDir"), "es");
  let known = 0;
  const stage = h("div", { class: "card-stage" });

  function draw() {
    if (k >= words.length) {
      fill(
        stage,
        h("p", { class: "result-line" }, "Lote recorrido"),
        h("p", { class: "small muted" }, `Ya sabías ${known} palabra${known > 1 ? "s" : ""} de ${words.length}. Las otras van a volver más seguido en la práctica.`),
        h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => startPractice({ scope: "lot", lot: id, types: TYPES, count: 20 }) }, "Practicar este lote"), h("a", { class: "btn ghost", href: `#/vocab/lot/${id}` }, "Volver al lote"))
      );
      return;
    }
    const w = words[k];
    const front = dir === "es" ? h("p", { class: "card-word es" }, V.display(w)) : h("p", { class: "card-word" }, w.fr);
    const back = h(
      "div",
      { class: "card-back", hidden: true },
      dir === "es" ? h("p", { class: "card-answer" }, w.frFull) : h("p", { class: "card-answer es" }, V.display(w)),
      w.note ? h("p", { class: "small", html: w.note.replace(/\*([^*]+)\*/g, "<i lang=\"fr\">$1</i>") }) : null,
      h(
        "div",
        { class: "actions" },
        h("button", { class: "btn secondary", type: "button", onclick: () => mark(false) }, "A repasar"),
        h("button", { class: "btn", type: "button", onclick: () => mark(true) }, "Lo sabía")
      )
    );
    const reveal = h("button", { class: "btn", type: "button", onclick: () => { back.hidden = false; reveal.remove(); if (dir === "fr") C.audio.speak(V.display(w)); } }, "Ver la respuesta");
    fill(
      stage,
      h("p", { class: "small muted" }, `Tarjeta ${k + 1} de ${words.length}`),
      h("div", { class: "card" }, front, dir === "es" ? say(V.display(w)) : null),
      reveal,
      back
    );
    if (dir === "es") C.audio.speak(V.display(w));
  }
  function mark(ok) {
    const w = words[k];
    if (ok) known++;
    C.store.update(K.stats(), {}, (s) => {
      for (const t of ok ? [] : ["qes", "wes"]) {
        const x = (s[`${w.id}:${t}`] ||= { ok: 0, ko: 0, last: 0 });
        x.ko++;
        x.last = Date.now();
      }
      return s;
    });
    k++;
    draw();
  }
  const dirSeg = h("div");
  const drawDir = () =>
    fill(dirSeg, segmented([{ id: "es", label: "Francés → español" }, { id: "fr", label: "Español → francés" }], dir, (d) => { dir = d; C.store.set(C.key("vocab/cardDir"), d); k = 0; known = 0; drawDir(); draw(); }));
  drawDir();
  draw();
  return h(
    "main",
    { class: "screen", style: { "--band": M.color } },
    topbar({ title: "Tarjetas", subtitle: `${lot.title}, nivel ${lot.lvl}`, color: M.color, ink: M.ink, back: `#/vocab/lot/${id}`, lang: "fr" }),
    h("section", { class: "sheet" }, dirSeg, stage)
  );
}

// ---------- Entraînement ----------

function wordIdsFor({ scope, lot, level }) {
  const rev = reviewed();
  if (scope === "lot") return lotWords(lot).map((w) => w.id);
  if (scope === "level") return V.words.filter((w) => w.lvl === level).map((w) => w.id);
  return V.words.filter((w) => rev[w.lot]).map((w) => w.id);
}

function practiceTab() {
  const has = Object.keys(reviewed()).length > 0;
  const saved = C.store.get(K.setup(), {});
  const st = { scope: saved.scope && saved.scope !== "lot" ? saved.scope : has ? "reviewed" : "level", level: saved.level || "A1", types: saved.types || [...TYPES], count: saved.count || 20 };
  const wrap = h("div");
  const draw = () => {
    const n = wordIdsFor(st).length;
    fill(
      wrap,
      h("p", { class: "field-label" }, "Qué palabras"),
      segmented([{ id: "reviewed", label: "Mis lotes repasados" }, { id: "level", label: "Un nivel" }], st.scope, (id) => { st.scope = id; draw(); }),
      st.scope === "level" ? [h("p", { class: "field-label" }, "Nivel"), segmented(C.pack.levels.map((l) => ({ id: l, label: l })), st.level, (id) => { st.level = id; draw(); }, { scroll: true })] : null,
      h("p", { class: "small muted" }, st.scope === "reviewed" && !has ? "Todavía no marcaste ningún lote como repasado. Abrí un lote en la pestaña Palabras o elegí un nivel." : `${n} palabras. Para un solo lote, abrilo en la pestaña Palabras.`),
      h("p", { class: "field-label" }, "Tipos de ejercicios"),
      h(
        "div",
        { class: "rows" },
        TYPES.map((t) => {
          const on = st.types.includes(t);
          return h(
            "button",
            { class: `row radio${on ? " on" : ""}`, type: "button", role: "checkbox", "aria-checked": String(on), onclick: () => { st.types = on ? st.types.filter((x) => x !== t) : [...st.types, t]; if (!st.types.length) st.types = [t]; draw(); } },
            h("span", { class: "check-dot" }),
            h("span", { class: "row-text" }, h("span", { class: "row-title" }, TYPE_LABELS[t]))
          );
        })
      ),
      h("p", { class: "field-label" }, "Cantidad de preguntas"),
      segmented([10, 20, 30].map((x) => ({ id: x, label: String(x) })), st.count, (id) => { st.count = id; draw(); }),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", disabled: !n, onclick: () => { C.store.set(K.setup(), st); startPractice(st); } }, "Empezar"))
    );
  };
  draw();
  return [wrap];
}

const openSession = () => (current() === SESSION ? refresh() : go(SESSION));

function startPractice(opts) {
  const items = V.build({ wordIds: wordIdsFor(opts), types: opts.types, n: opts.count, stats: C.store.get(K.stats(), {}) });
  if (!items.length) return toast("No hay palabras con estas opciones.");
  session = { mode: "practice", items, index: 0, results: [], opts, back: opts.scope === "lot" ? `#/vocab/lot/${opts.lot}` : "#/vocab/entrainement" };
  openSession();
}

// ---------- Test ----------

function testTab() {
  const ids = wordIdsFor({ scope: "reviewed" });
  const history = C.store.get(K.tests(), []);
  return [
    h("p", { class: "lead" }, "Una prueba son 20 preguntas sobre las palabras de tus lotes repasados: opciones, verdadero o falso y palabras para escribir en los dos sentidos. La corrección llega al final."),
    ids.length ? h("p", { class: "small muted" }, `${ids.length} palabras repasadas. Las que errás vuelven más seguido.`) : h("p", { class: "empty" }, "Primero marcá lotes como repasados en la pestaña Palabras."),
    h("div", { class: "actions" }, ids.length ? h("button", { class: "btn", type: "button", onclick: startTest }, "Empezar una prueba") : h("a", { class: "btn", href: "#/vocab/mots" }, "Ver los lotes")),
    history.length ? h("h2", { class: "section-title" }, "Pruebas hechas") : null,
    history.length ? h("div", { class: "rows" }, history.slice(-15).reverse().map((t) => h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, fmtDate(t.ts)), h("span", { class: "row-sub" }, `${t.words} palabras repasadas en ese momento`)), h("span", { class: "row-end" }, `${t.score} / ${t.total}`)))) : null,
  ];
}

function startTest() {
  const ids = wordIdsFor({ scope: "reviewed" });
  const items = V.build({ wordIds: ids, n: 20, stats: C.store.get(K.stats(), {}) });
  if (!items.length) return toast("Primero marcá lotes como repasados.");
  session = { mode: "test", items, index: 0, results: [], back: "#/vocab/test", words: ids.length };
  openSession();
}

// ---------- Déroulé d'une série ----------

function record(item, ok) {
  C.store.update(K.stats(), {}, (s) => {
    const x = (s[item.id] ||= { ok: 0, ko: 0, last: 0 });
    ok ? x.ok++ : x.ko++;
    x.last = Date.now();
    return s;
  });
}

function sessionView() {
  if (!session) return tabs("entrainement");
  const S = session;
  const test = S.mode === "test";
  const bar = topbar({ title: test ? "Prueba" : "Práctica", color: M.color, ink: M.ink, back: S.back, lang: "fr" });
  const progress = h("p", { class: "topbar-sub" });
  bar.append(progress);
  const stage = h("section", { class: "sheet" });
  const speak = (t) => C.audio.speak(t);

  function next() {
    if (S.index >= S.items.length) return finish();
    const item = S.items[S.index];
    progress.textContent = `Pregunta ${S.index + 1} de ${S.items.length}`;
    const el = EX.render(item, {
      accentKeys: C.pack.accentKeys,
      test,
      speak,
      onAnswer: (answer, res, out) => {
        S.results.push({ item, answer, res });
        record(item, res.ok);
        if (test) { S.index++; return setTimeout(next, 150); }
        if (res.ok) speak(item.full);
        const last = S.index + 1 >= S.items.length;
        const btn = h("button", { class: "btn", type: "button", onclick: () => { S.index++; next(); } }, last ? "Ver el resultado" : "Pregunta siguiente");
        fill(out, EX.feedback({ ...item, full: item.full }, { ...res, html: res.ok ? res.html : `${res.html}${res.html.includes(item.why) ? "" : `<p>${item.why}</p>`}` }, speak), h("div", { class: "actions" }, btn));
        setTimeout(() => btn.focus({ preventScroll: true }), 60);
      },
    });
    fill(stage, h("p", { class: "item-tense" }, TYPE_LABELS[item.type]), el);
    window.scrollTo(0, 0);
  }

  function finish() {
    const ok = S.results.filter((r) => r.res.ok).length;
    const total = S.results.length;
    progress.textContent = "Terminado";
    if (test && !S.saved) {
      S.saved = true;
      C.store.update(K.tests(), [], (l) => (l.push({ ts: Date.now(), score: ok, total, words: S.words }), l.slice(-100)));
    }
    const wrong = S.results.filter((r) => !r.res.ok);
    const shown = test ? S.results : wrong;
    const answerText = (r) => (r.item.t === "Q" ? r.item.o[Number(r.answer)] : r.item.t === "V" ? (r.answer === "true" ? "Verdadero" : "Falso") : r.answer) || "(vide)";
    fill(
      stage,
      h("p", { class: "result-line" }, `${ok} bonne${ok > 1 ? "s" : ""} respuesta${ok > 1 ? "s" : ""} de ${total}`),
      h("p", { class: "small muted" }, wrong.length ? (test ? "Esta es la corrección completa." : "Las palabras para repasar:") : "Ningún error en esta serie."),
      h(
        "div",
        { class: "rows recap" },
        shown.map((r) => {
          const w = V.byId[r.item.wid];
          return h(
            "div",
            { class: `row recap-row ${r.res.ok ? "ok" : "ko"}` },
            h(
              "div",
              { class: "row-text" },
              h("span", { class: "row-title" }, es(V.display(w)), h("span", { class: "muted" }, `: ${w.frFull}`)),
              h("span", { class: "row-sub" }, `${TYPE_LABELS[r.item.type]}. `, r.res.ok ? "Correcta." : ["Tu respuesta: ", h("span", { lang: r.item.t === "W" ? r.item.lang : "fr" }, answerText(r))])
            ),
            h("span", { class: "row-end" }, say(V.display(w)))
          );
        })
      ),
      h(
        "div",
        { class: "actions" },
        wrong.length ? h("button", { class: "btn", type: "button", onclick: () => { session = { ...S, mode: "practice", items: shuffle(wrong.map((r) => V.item(V.byId[r.item.wid], r.item.type))), index: 0, results: [], saved: false }; refresh(); } }, "Rehacer los errores") : null,
        test ? h("button", { class: "btn secondary", type: "button", onclick: startTest }, "Prueba nueva") : h("button", { class: "btn secondary", type: "button", onclick: () => (S.opts ? startPractice(S.opts) : go("/vocab/entrainement")) }, "Serie nueva"),
        h("a", { class: "btn ghost", href: S.back }, "Terminar")
      )
    );
  }

  next();
  return h("main", { class: "screen session", style: { "--band": M.color } }, bar, stage);
}
