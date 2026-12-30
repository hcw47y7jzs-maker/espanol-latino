// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Module Prononciation : leçons sur les sons, exercices d'écoute et d'accent, dictées,
// et répétition au micro corrigée par l'IA (Groq Whisper).

import { h, es, icon, topbar, segmented, toast, fmtDate, fill, trSub } from "../../core/ui.js";
import { translator } from "../../core/translate.js";
import { go, refresh, current } from "../../core/router.js";
import { normalize, shuffle, stripAccents } from "../../core/check.js";
import { render as renderMd } from "../../core/md.js";
import * as EX from "../../core/exercise.js";
import { createPronEngine, TYPES, QUIZ_TYPES } from "./engine.js";
import { renderSpeak } from "./speak.js";

let C, M, D, E;
let session = null;
const SESSION = "/pronunciation/serie/en-cours";
const LV = ["A1", "A2", "B1", "B2", "C1", "C2"];

const K = {
  reviewed: () => C.key("pron/reviewed"),
  stats: () => C.key("pron/stats"),
  tests: () => C.key("pron/tests"),
  tab: () => C.key("pron/tab"),
  setup: () => C.key("pron/setup"),
  speakSound: () => C.key("pron/speakSound"),
};
const reviewed = () => C.store.get(K.reviewed(), {});
const TYPE_LABELS = {
  ecoute: "¿Qué palabra escuchás?",
  pareil: "¿Igual o distinto?",
  syllabe: "¿Qué sonido es?",
  tilde: "¿Cómo se escribe?",
  dictee: "Dictado",
  repetir: "Repetir con el micrófono",
};
const TYPE_HINTS = {
  ecoute: "Distinguir palabras casi iguales (rue / roue).",
  pareil: "Reconocer palabras que suenan igual (mer / mère).",
  syllabe: "Reconocer el sonido que se esconde en una palabra.",
  tilde: "Escuchar una palabra y elegir cómo se escribe.",
  dictee: "Escribir la palabra que escuchás, con sus acentos.",
  repetir: "Hablar y recibir corrección (clave de Groq en Ajustes).",
};

async function data() {
  if (!D) {
    const T = await translator(C);
    D = await C.loadJSON(C.pack.pronunciation.data);
    E = createPronEngine(D, T);
  }
}

export function register({ ctx, route }) {
  C = ctx;
  M = ctx.pack.modules.find((m) => m.id === "pronunciation");
  route("/pronunciation", async () => { await data(); return tabs(C.store.get(K.tab(), "lecons")); });
  route("/pronunciation/:tab", async ({ tab, q }) => { await data(); return tabs(tab, q); });
  route("/pronunciation/lecon/:id", async ({ id }) => { await data(); return lessonPage(id); });
  route("/pronunciation/dire/:w", async ({ w }) => { await data(); return sayPage(decodeURIComponent(w)); });
  route(SESSION, async () => { await data(); return sessionView(); });
}

export function summary() {
  const n = Object.keys(reviewed()).length;
  return n ? `${n} clase${n > 1 ? "s" : ""} de 15` : "Empezar";
}

const remember = (label) => C.store.set("nav/last", { path: current(), label });
const levelChip = (lvl) => h("span", { class: `chip lvl-${lvl.toLowerCase()}` }, lvl);
const say = (text) => h("button", { class: "icon-btn small", type: "button", "aria-label": `Escuchar: ${text}`, onclick: () => C.audio.speak(text) }, icon("speaker"));
const screen = (...kids) => h("main", { class: "screen pron-screen", style: { "--band": M.color } }, ...kids);
const bar = (opts) => topbar({ color: M.color, ink: M.ink, ...opts });
const lessonTitle = (id) => E.lessonById[id]?.title || "";

const TABS = [
  { id: "lecons", label: "Lecciones" },
  { id: "entrainement", label: "Practicar" },
  { id: "parler", label: "Hablar" },
  { id: "test", label: "Prueba" },
];

function tabs(tab, q = {}) {
  if (!TABS.some((t) => t.id === tab)) tab = "lecons";
  C.store.set(K.tab(), tab);
  remember(`Prononciation, ${TABS.find((t) => t.id === tab).label.toLowerCase()}`);
  const hd = bar({ title: M.title, back: "#/chemin/pronunciation", subtitle: M.subtitle });
  hd.append(segmented(TABS, tab, (id) => go(`/pronunciation/${id}`), { label: "Secciones del módulo Pronunciación" }));
  const body = { lecons: lessonsTab, entrainement: practiceTab, parler: speakTab, test: testTab }[tab](q);
  return screen(hd, h("section", { class: "sheet" }, body));
}

// ---------- Leçons ----------

function lessonsTab() {
  const rev = reviewed();
  return [
    h("p", { class: "lead" }, "Quince lecciones, de las vocales a los trabalenguas, con una voz francesa. Cada lección compara con el español de Salta."),
    LV.map((lvl) => {
      const ls = E.lessons.filter((l) => l.level === lvl);
      if (!ls.length) return null;
      return [
        h("h2", { class: "section-title level-title" }, levelChip(lvl)),
        h("div", { class: "rows" }, ls.map((l) =>
          h("a", { class: "row link", href: `#/pronunciation/lecon/${l.id}` },
            h("span", { class: "row-text" }, h("span", { class: "row-title" }, l.title), h("span", { class: "row-sub es" }, l.es)),
            h("span", { class: "row-end" }, rev[l.id] ? h("span", { class: "done-mark" }, icon("check")) : null)
          )
        )),
      ];
    }),
  ];
}

function pairRows(groups, same) {
  return h("div", { class: "rows pair-rows" }, groups.map((g) =>
    h("div", { class: "row pair-row" },
      h("span", { class: "row-text pair-words" }, g.map((w, i) => [i ? h("span", { class: "muted" }, same ? " = " : " / ") : null, h("button", { class: "word-chip", type: "button", lang: "es", onclick: () => C.audio.speak(w) }, w)])),
      h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar la serie", onclick: () => C.audio.speakSequence(g, 500) }, icon("play"))
    )
  ));
}

async function lessonPage(id) {
  const l = E.lessonById[id];
  if (!l) return tabs("lecons");
  const rev = reviewed();
  remember(`${l.title}, prononciation`);
  const prose = h("div", { class: "prose", html: renderMd(await C.loadText(l.md)) });
  prose.querySelectorAll("i[lang=fr]").forEach((el) => {
    el.classList.add("say");
    el.setAttribute("role", "button");
    el.tabIndex = 0;
    el.addEventListener("click", () => C.audio.speak(el.textContent));
  });
  const sample = E.wordsFor(l).filter((w) => w.src !== "vos" || l.tag === "vos").slice(0, 16);
  const label = (r) => (r ? `Lección vista el ${fmtDate(r)}, quitar` : "Marcar la lección como vista");
  const btn = h("button", {
    class: `btn ${rev[id] ? "secondary" : ""}`, type: "button",
    onclick: () => {
      let now;
      C.store.update(K.reviewed(), {}, (r) => ((now = r[id] ? null : Date.now()), now ? (r[id] = now) : delete r[id], r));
      btn.textContent = label(now);
      btn.classList.toggle("secondary", !!now);
      toast(now ? "Sus ejercicios van a entrar en tus series y tus pruebas." : "Marca quitada.");
    },
  }, label(rev[id]));
  const idx = E.lessons.findIndex((x) => x.id === id);
  const next = E.lessons[idx + 1];
  return screen(
    bar({ title: l.title, subtitle: `${l.es}, nivel ${l.level}`, back: "#/pronunciation/lecons", lang: "fr" }),
    h("section", { class: "sheet" },
      prose,
      l.pairs.length ? [h("h2", { class: "section-title" }, "Pares para distinguir"), h("p", { class: "small muted" }, "Tocá una palabra para escucharla, o el botón para escuchar la serie."), pairRows(l.pairs, false)] : null,
      l.same.length ? [h("h2", { class: "section-title" }, "Estas palabras suenan igual"), pairRows(l.same, true)] : null,
      l.sentences.length ? [h("h2", { class: "section-title" }, "Frases para repetir"), h("div", { class: "rows" }, l.sentences.map((s) => h("div", { class: "row" }, h("span", { class: "row-text" }, es(s, "sentence")), h("span", { class: "row-end" }, say(s), h("a", { class: "icon-btn small", href: `#/pronunciation/dire/${encodeURIComponent(s)}`, "aria-label": "Repetir con el micrófono" }, icon("mic"))))))] : null,
      sample.length && !["trabalenguas", "entonacion", "argentina", "enlace"].includes(l.id) ? [h("h2", { class: "section-title" }, "Palabras para practicar"), h("div", { class: "word-cloud" }, sample.map((w) => h("a", { class: "word-chip", lang: "es", href: `#/pronunciation/dire/${encodeURIComponent(w.w)}` }, w.w)))] : null,
      h("div", { class: "actions" },
        h("button", { class: "btn", type: "button", onclick: () => startPractice({ scope: "lessons", lessonIds: [id], types: QUIZ_TYPES, count: 15, back: `#/pronunciation/lecon/${id}` }) }, "Practicar este sonido"),
        h("button", { class: "btn secondary", type: "button", onclick: () => startPractice({ scope: "lessons", lessonIds: [id], types: ["repetir"], count: 10, back: `#/pronunciation/lecon/${id}` }) }, icon("mic"), " Repetir con el micrófono")
      ),
      h("div", { class: "actions" }, btn),
      next ? h("a", { class: "next-link", href: `#/pronunciation/lecon/${next.id}` }, `Lección siguiente: ${next.title}`) : null
    )
  );
}

// ---------- Entraînement ----------

function practiceTab() {
  const rev = Object.keys(reviewed());
  const saved = C.store.get(K.setup(), {});
  const st = { scope: saved.scope && saved.scope !== "one" ? saved.scope : rev.length ? "reviewed" : "level", level: saved.level || "A1", types: saved.types || [...QUIZ_TYPES], count: saved.count || 15 };
  const wrap = h("div");
  const draw = () => {
    const opts = st.scope === "reviewed" ? { scope: "lessons", lessonIds: rev } : { scope: "level", level: st.level };
    const n = rev.length || st.scope === "level" ? E.count(opts) : {};
    const avail = st.types.reduce((a, t) => a + (n[t] || 0), 0);
    fill(
      wrap,
      h("p", { class: "field-label" }, "Qué sonidos"),
      segmented([{ id: "reviewed", label: "Mis lecciones vistas" }, { id: "level", label: "Un nivel" }], st.scope, (id) => { st.scope = id; draw(); }),
      st.scope === "level" ? [h("p", { class: "field-label" }, "Nivel"), segmented(LV.map((l) => ({ id: l, label: l })), st.level, (id) => { st.level = id; draw(); }, { scroll: true })] : null,
      h("p", { class: "small muted" }, st.scope === "reviewed" && !rev.length ? "Primero marcá una lección como vista, o elegí un nivel." : `${avail.toLocaleString("es-AR")} ejercicios posibles con estas opciones.`),
      h("p", { class: "field-label" }, "Tipos de ejercicios"),
      h("div", { class: "rows" }, TYPES.map((t) => {
        const on = st.types.includes(t);
        return h("button", { class: `row radio${on ? " on" : ""}`, type: "button", role: "checkbox", "aria-checked": String(on), onclick: () => { st.types = on ? st.types.filter((x) => x !== t) : [...st.types, t]; if (!st.types.length) st.types = [t]; draw(); } },
          h("span", { class: "check-dot" }),
          h("span", { class: "row-text" }, h("span", { class: "row-title" }, TYPE_LABELS[t]), h("span", { class: "row-sub" }, TYPE_HINTS[t])));
      })),
      h("p", { class: "field-label" }, "Cantidad de preguntas"),
      segmented([10, 15, 25].map((x) => ({ id: x, label: String(x) })), st.count, (id) => { st.count = id; draw(); }),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", disabled: !avail, onclick: () => { C.store.set(K.setup(), st); startPractice({ ...opts, types: st.types, count: st.count, back: "#/pronunciation/entrainement" }); } }, "Empezar"))
    );
  };
  draw();
  return [wrap];
}

const openSession = () => (current() === SESSION ? refresh() : go(SESSION));

function startPractice(opts) {
  const items = E.build({ scope: opts.scope, lessonIds: opts.lessonIds, level: opts.level, types: opts.types, n: opts.count, stats: C.store.get(K.stats(), {}) });
  if (!items.length) return toast("No hay ejercicios con estas opciones.");
  session = { mode: "practice", items, index: 0, results: [], opts, back: opts.back || "#/pronunciation/entrainement" };
  openSession();
}

// ---------- Parler ----------

function speakTab() {
  const aiOn = C.ai.hasKey();
  const sound = C.store.get(K.speakSound(), "r-rr");
  const results = h("div", { class: "rows" });
  const search = h("input", { class: "search", type: "search", placeholder: "Una palabra para pronunciar", autocomplete: "off", autocorrect: "off", autocapitalize: "off" });
  const norm = (s) => stripAccents(normalize(s));
  search.addEventListener("input", () => {
    const s = norm(search.value.trim());
    if (!s) return fill(results);
    const found = E.words.filter((w) => norm(w.w).startsWith(s)).slice(0, 12);
    fill(results, found.length ? found.map((w) => h("a", { class: "row link", href: `#/pronunciation/dire/${encodeURIComponent(w.w)}` }, h("span", { class: "row-text" }, es(w.w, "word")), h("span", { class: "row-end" }, icon("mic")))) : h("p", { class: "empty" }, "Esa palabra no está en el banco, pero podés probarla: ", h("a", { href: `#/pronunciation/dire/${encodeURIComponent(search.value.trim())}` }, "decirla")));
  });
  const soundLessons = E.lessons.filter((l) => !["alfabeto"].includes(l.id));
  const st = { lesson: sound };
  const pick = h("div");
  const drawPick = () => fill(pick, h("div", { class: "chip-pick" }, soundLessons.map((l) => h("button", { class: `pick${st.lesson === l.id ? " on" : ""}`, type: "button", onclick: () => { st.lesson = l.id; C.store.set(K.speakSound(), l.id); drawPick(); } }, l.title))));
  drawPick();
  return [
    aiOn
      ? h("p", { class: "lead" }, "Hablá, y la IA te dice qué escuchó, qué sonido repasar y cómo.")
      : h("div", { class: "note note-astuce" }, h("p", { class: "note-title" }, "Activá la corrección automática"), h("p", {}, "Creá una clave gratis en console.groq.com (sin tarjeta) y pegala en Ajustes. Mientras tanto, podés grabarte y comparar tu voz con el modelo."), h("p", {}, h("a", { href: "#/reglages" }, "Abrir Ajustes"))),
    h("p", { class: "field-label" }, "Una serie de 10 para repetir"),
    pick,
    h("div", { class: "actions" }, h("button", { class: "btn", type: "button", onclick: () => startPractice({ scope: "lessons", lessonIds: [st.lesson], types: ["repetir"], count: 10, back: "#/pronunciation/parler" }) }, icon("mic"), " Empezar la serie")),
    h("p", { class: "field-label" }, "O una palabra en particular"),
    h("label", { class: "search-wrap" }, icon("search"), search),
    results,
  ];
}

function sayPage(target) {
  const w = E.byW[target.toLowerCase()];
  const item = w ? { target: w.w, kind: "palabra", syl: w.syl, st: w.st, full: w.w } : { target, kind: /\s/.test(target) ? "phrase" : "palabra", full: target };
  item.tr = E.meaning(item.target);
  const other = () => {
    const pool = E.words.filter((x) => (w ? x.tags.some((t) => w.tags.includes(t)) : true) && x.w !== target);
    const n = pool[Math.floor(Math.random() * pool.length)];
    if (n) go(`/pronunciation/dire/${encodeURIComponent(n.w)}`);
  };
  return screen(
    bar({ title: "Hablar", subtitle: item.kind === "palabra" ? "Una palabra al micrófono" : "Una frase al micrófono", back: "#/pronunciation/parler", lang: "fr" }),
    h("section", { class: "sheet" },
      renderSpeak(item, { C, lessonTitle, onResult: (r) => record(`re:${item.target}`, r.ok) }),
      h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: other }, "Otra palabra con el mismo sonido"))
    )
  );
}

// ---------- Test ----------

function testTab() {
  const rev = Object.keys(reviewed());
  const history = C.store.get(K.tests(), []);
  return [
    h("p", { class: "lead" }, "Una prueba son 15 preguntas de las lecciones que viste: escucha, sonidos, dictado" + (C.ai.hasKey() ? ", y tres palabras para decir al micrófono." : ".") + " La corrección llega al final."),
    rev.length ? null : h("p", { class: "empty" }, "Primero marcá lecciones como vistas en la pestaña Lecciones."),
    h("div", { class: "actions" }, rev.length ? h("button", { class: "btn", type: "button", onclick: startTest }, "Empezar una prueba") : h("a", { class: "btn", href: "#/pronunciation/lecons" }, "Ver las lecciones")),
    history.length ? h("h2", { class: "section-title" }, "Pruebas hechas") : null,
    history.length ? h("div", { class: "rows" }, history.slice(-15).reverse().map((t) => h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, fmtDate(t.ts)), h("span", { class: "row-sub" }, `${t.lessons} clase${t.lessons > 1 ? "s" : ""} vista${t.lessons > 1 ? "s" : ""}`)), h("span", { class: "row-end" }, `${t.score} / ${t.total}`)))) : null,
  ];
}

function startTest() {
  const rev = Object.keys(reviewed());
  const stats = C.store.get(K.stats(), {});
  const mic = C.ai.hasKey() ? 3 : 0;
  const a = E.build({ scope: "lessons", lessonIds: rev, types: QUIZ_TYPES, n: 15 - mic, stats });
  const b = mic ? E.build({ scope: "lessons", lessonIds: rev, types: ["repetir"], n: mic, stats }) : [];
  const items = [...a, ...b];
  if (!items.length) return toast("Primero marcá lecciones como vistas.");
  session = { mode: "test", items, index: 0, results: [], back: "#/pronunciation/test", lessons: rev.length };
  openSession();
}

// ---------- Déroulé d'une série ----------

function record(id, ok) {
  C.store.update(K.stats(), {}, (s) => {
    const x = (s[id] ||= { ok: 0, ko: 0, last: 0 });
    ok ? x.ok++ : x.ko++;
    x.last = Date.now();
    return s;
  });
}

function sessionView() {
  if (!session) return tabs("entrainement");
  const S = session;
  const test = S.mode === "test";
  const top = bar({ title: test ? "Prueba" : "Práctica", back: S.back, lang: "fr" });
  const progress = h("p", { class: "topbar-sub" });
  top.append(progress);
  const stage = h("section", { class: "sheet" });
  const speak = (t) => C.audio.speak(t);
  const speakSeq = (list, pause) => C.audio.speakSequence(list, pause);

  function next() {
    if (S.index >= S.items.length) return finish();
    const item = S.items[S.index];
    progress.textContent = `Pregunta ${S.index + 1} de ${S.items.length}`;
    const last = S.index + 1 >= S.items.length;
    const go2 = () => { S.index++; next(); };
    if (item.t === "R") {
      let res = null;
      const nav = h("div", { class: "actions" }, h("button", { class: "btn ghost", type: "button", onclick: () => { if (!res) S.results.push({ item, res: { ok: false, skipped: true } }); go2(); } }, "Pasar"));
      const card = renderSpeak(item, {
        C, lessonTitle,
        onResult: (r) => {
          const first = !res;
          res = r;
          if (first) {
            S.results.push({ item, res: r });
            fill(nav, h("button", { class: "btn", type: "button", onclick: go2 }, last ? "Ver el resultado" : "Pregunta siguiente"));
          } else S.results[S.results.length - 1].res = r.ok ? r : S.results[S.results.length - 1].res; // garde la meilleure tentative
          record(item.id, r.ok);
        },
      });
      fill(stage, h("p", { class: "item-tense" }, TYPE_LABELS.repetir), card, nav);
      window.scrollTo(0, 0);
      return;
    }
    const el = EX.render(item, {
      accentKeys: C.pack.accentKeys, test, speak, speakSeq,
      onAnswer: (answer, res, out) => {
        S.results.push({ item, answer, res });
        record(item.id, res.ok);
        if (test) { S.index++; return setTimeout(next, 150); }
        if (res.ok && item.type !== "pareil") speak(item.full);
        const btn = h("button", { class: "btn", type: "button", onclick: go2 }, last ? "Ver el resultado" : "Pregunta siguiente");
        const html = res.ok ? `${res.html || ""}${item.why}` : `${res.html}${(res.html || "").includes(item.why) ? "" : item.why}`;
        fill(out, EX.feedback({ ...item, full: item.type === "pareil" ? null : item.full }, { ...res, html }, speak, answer), h("div", { class: "actions" }, btn));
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
      C.store.update(K.tests(), [], (l) => (l.push({ ts: Date.now(), score: ok, total, lessons: S.lessons }), l.slice(-100)));
    }
    const wrong = S.results.filter((r) => !r.res.ok);
    const shown = test ? S.results : wrong;
    const answerText = (r) => (r.res.skipped ? "pasado" : r.item.t === "R" ? (r.res.self ? "autoevaluación" : `${Math.round((r.res.score || 0) * 100)} % de las palabras reconocidas`) : r.item.t === "Q" ? r.item.o[Number(r.answer)] : r.answer) || "(vide)";
    fill(
      stage,
      h("p", { class: "result-line" }, `${ok} buena${ok > 1 ? "s" : ""} respuesta${ok > 1 ? "s" : ""} de ${total}`),
      h("p", { class: "small muted" }, wrong.length ? (test ? "Esta es la corrección completa." : "Para repasar:") : "Ningún error en esta serie."),
      h("div", { class: "rows recap" }, shown.map((r) =>
        h("div", { class: `row recap-row ${r.res.ok ? "ok" : "ko"}` },
          h("div", { class: "row-text" },
            h("span", { class: "row-title" }, es(r.item.full)),
            h("span", { class: "row-sub" }, `${TYPE_LABELS[r.item.type]}. `, r.res.ok ? "Correcta." : ["Tu respuesta: ", h("span", { lang: "es" }, answerText(r))]),
            trSub(r.item.tr)
          ),
          h("span", { class: "row-end" }, r.item.type === "pareil" ? h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar", onclick: () => speakSeq(r.item.listen, 600) }, icon("speaker")) : say(r.item.full))
        )
      )),
      h("div", { class: "actions" },
        wrong.length ? h("button", { class: "btn", type: "button", onclick: () => { session = { ...S, mode: "practice", items: shuffle(wrong.map((r) => r.item)), index: 0, results: [], saved: false }; refresh(); } }, "Rehacer los errores") : null,
        test ? h("button", { class: "btn secondary", type: "button", onclick: startTest }, "Prueba nueva") : h("button", { class: "btn secondary", type: "button", onclick: () => (S.opts ? startPractice(S.opts) : go("/pronunciation/entrainement")) }, "Serie nueva"),
        h("a", { class: "btn ghost", href: S.back }, "Terminar")
      )
    );
  }

  next();
  return screen(top, stage);
}
