// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Module Grammaire : leçons par niveau, points révisés, entraînement et tests.

import { h, es, icon, topbar, segmented, toast, fmtDate, fill, trSub } from "../../core/ui.js";
import { translator } from "../../core/translate.js";
import { render as md } from "../../core/md.js";
import { go, refresh, current } from "../../core/router.js";
import { shuffle } from "../../core/check.js";
import * as EX from "../../core/exercise.js";

let C, M, D, T; // contexte, description du module, données (points + exercices)
let session = null;
const SESSION = "/grammar/serie/en-cours";

const K = {
  reviewed: () => C.key("grammar/reviewed"),
  stats: () => C.key("grammar/stats"),
  read: () => C.key("grammar/lessonsRead"),
  tests: () => C.key("grammar/tests"),
  tab: () => C.key("grammar/tab"),
  setup: () => C.key("grammar/setup"),
};
const reviewed = () => C.store.get(K.reviewed(), {});
const byId = () => Object.fromEntries(D.points.map((p) => [p.id, p]));

async function data() {
  T ||= await translator(C);
  if (!D) D = await C.loadJSON(C.pack.grammar.data);
  return D;
}

export function register({ ctx, route }) {
  C = ctx;
  M = ctx.pack.modules.find((m) => m.id === "grammar");
  route("/grammar", async () => { await data(); return tabs(C.store.get(K.tab(), "lecons")); });
  route("/grammar/:tab", async ({ tab, q }) => { await data(); return tabs(tab, q); });
  route("/grammar/lecon/:id", async ({ id }) => { await data(); return lesson(id); });
  route(SESSION, async () => { await data(); return sessionView(); });
}

export function summary() {
  const n = Object.keys(reviewed()).length;
  return n ? `${n} punto${n > 1 ? "s" : ""} repasado${n > 1 ? "s" : ""}` : "Empezar";
}

const remember = (label) => C.store.set("nav/last", { path: current(), label });
const levelChip = (lvl) => h("span", { class: `chip lvl-${lvl.toLowerCase()}` }, lvl);
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const lessonLink = (pid) => `<a href="#/grammar/lecon/${pid}">Repasar la lección: ${lc(byId()[pid].fr)}</a>`;

const TABS = [
  { id: "lecons", label: "Lecciones" },
  { id: "entrainement", label: "Practicar" },
  { id: "test", label: "Prueba" },
];

function tabs(tab, q = {}) {
  if (!TABS.some((t) => t.id === tab)) tab = "lecons";
  C.store.set(K.tab(), tab);
  remember(`Grammaire, ${TABS.find((t) => t.id === tab).label.toLowerCase()}`);
  const hd = topbar({ title: M.title, back: "#/chemin/grammar", subtitle: M.subtitle, color: M.color, ink: M.ink });
  hd.append(segmented(TABS, tab, (id) => go(`/grammar/${id}`), { label: "Secciones del módulo Gramática" }));
  const body = { lecons: lessonsTab, entrainement: practiceTab, test: testTab }[tab](q);
  return h("main", { class: "screen", style: { "--band": M.color } }, hd, h("section", { class: "sheet" }, body));
}

// ---------- Leçons, regroupées par niveau ----------

function lessonsTab() {
  const read = C.store.get(K.read(), {});
  const rev = reviewed();
  const out = [h("p", { class: "lead" }, "Las reglas que cuentan para ser bilingüe, del nivel A1 al C2. Marcá un punto cuando lo repasaste: va a entrar en tus pruebas.")];
  for (const lvl of C.pack.levels) {
    const pts = D.points.filter((p) => p.level === lvl);
    if (!pts.length) continue;
    const done = pts.filter((p) => rev[p.id]).length;
    out.push(h("h2", { class: "section-title level-title" }, levelChip(lvl), h("span", {}, ` ${done ? `${done} de ${pts.length} repasados` : `${pts.length} punto${pts.length > 1 ? "s" : ""}`}`)));
    out.push(
      h(
        "div",
        { class: "rows" },
        pts.map((p) => {
          const on = !!rev[p.id];
          const box = h(
            "button",
            { class: `check${on ? " on" : ""}`, type: "button", "aria-pressed": String(on), "aria-label": `${p.fr}: repasado`, onclick: () => { toggle(p.id); refresh(); } },
            icon("check")
          );
          return h(
            "div",
            { class: "row split" },
            h("a", { class: "row-main", href: `#/grammar/lecon/${p.id}` }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, p.fr), h("span", { class: "row-sub" }, es(p.es), read[p.id] ? ", lección leída" : "")), h("span", { class: "row-end muted small" }, `${p.n} ex.`)),
            box
          );
        })
      )
    );
  }
  return out;
}

function toggle(pid) {
  let on;
  C.store.update(K.reviewed(), {}, (r) => {
    on = !r[pid];
    on ? (r[pid] = Date.now()) : delete r[pid];
    return r;
  });
  return on;
}

async function lesson(id) {
  const p = byId()[id];
  if (!p) return tabs("lecons");
  const text = await C.loadText(p.lesson);
  remember(`lección ${lc(p.fr)}`);
  C.store.update(K.read(), {}, (r) => ((r[id] = r[id] || Date.now()), r));
  const prose = h("article", { class: "prose", html: md(text, "fr") });
  prose.querySelectorAll("i[lang=fr]").forEach((el) => {
    el.classList.add("say");
    el.setAttribute("role", "button");
    el.setAttribute("tabindex", "0");
    el.addEventListener("click", () => C.audio.speak(el.textContent));
  });
  const rev = reviewed();
  const btn = h(
    "button",
    {
      class: `btn ${rev[id] ? "secondary" : ""}`,
      type: "button",
      onclick: () => {
        const on = toggle(id);
        btn.textContent = on ? "Repasado hoy, quitar" : "Marcar como repasado";
        btn.classList.toggle("secondary", on);
        toast(on ? "Este punto va a entrar en tus pruebas." : "Marca quitada.");
      },
    },
    rev[id] ? `Repasado el ${fmtDate(rev[id])}, quitar` : "Marcar como repasado"
  );
  const idx = D.points.findIndex((x) => x.id === id);
  const next = D.points[idx + 1];
  return h(
    "main",
    { class: "screen", style: { "--band": M.color } },
    topbar({ title: p.es, subtitle: `${p.fr}, nivel ${p.level}`, color: M.color, ink: M.ink, back: "#/grammar/lecons" }),
    h(
      "section",
      { class: "sheet" },
      h("p", { class: "hint" }, "Tocá un ejemplo en francés para escucharlo."),
      prose,
      h(
        "div",
        { class: "actions" },
        h("button", { class: "btn", type: "button", onclick: () => startPractice({ scope: "point", point: id, count: 12 }) }, `Practicar (${p.n} ejercicios)`),
        btn
      ),
      next ? h("a", { class: "next-link", href: `#/grammar/lecon/${next.id}` }, `Lección siguiente: ${next.fr}`) : null
    )
  );
}

// ---------- Entraînement ----------

function poolFor({ scope, point, level }) {
  const rev = reviewed();
  let pids;
  if (scope === "point") pids = [point];
  else if (scope === "level") pids = D.points.filter((p) => p.level === level).map((p) => p.id);
  else pids = Object.keys(rev).filter((k) => D.ex[k]);
  return pids.flatMap((pid) => D.ex[pid].map((it) => ({ ...it, tr: T.grammar(it), pid })));
}

function practiceTab() {
  const rev = reviewed();
  const has = Object.keys(rev).length > 0;
  const saved = C.store.get(K.setup(), {});
  const st = { scope: saved.scope && saved.scope !== "point" ? saved.scope : has ? "reviewed" : "level", level: saved.level || "A1", count: saved.count || 15 };
  const wrap = h("div");
  const draw = () => {
    const pool = poolFor(st);
    fill(
      wrap,
      h("p", { class: "field-label" }, "Qué practicar"),
      segmented([{ id: "reviewed", label: "Mis puntos repasados" }, { id: "level", label: "Un nivel" }], st.scope, (id) => { st.scope = id; draw(); }),
      st.scope === "level" ? [h("p", { class: "field-label" }, "Nivel"), segmented(C.pack.levels.map((l) => ({ id: l, label: l })), st.level, (id) => { st.level = id; draw(); }, { scroll: true })] : null,
      h("p", { class: "small muted" }, st.scope === "reviewed" && !has ? "Todavía no marcaste ningún punto. Abrí una lección y marcala como repasada, o elegí un nivel." : `${pool.length} ejercicios disponibles. Para practicar un solo punto, abrí su lección.`),
      h("p", { class: "field-label" }, "Cantidad de preguntas"),
      segmented([10, 15, 25].map((n) => ({ id: n, label: String(n) })), st.count, (id) => { st.count = id; draw(); }),
      h("div", { class: "actions" }, h("button", { class: "btn", type: "button", disabled: !pool.length, onclick: () => { C.store.set(K.setup(), st); startPractice(st); } }, "Empezar"))
    );
  };
  draw();
  return [h("p", { class: "lead" }, "Frases para completar, opciones, frases para ordenar, verdadero o falso: los tipos se mezclan."), wrap];
}

function pickItems(pool, n, stats) {
  const w = (it) => {
    const s = stats[it.id] || { ok: 0, ko: 0, last: 0 };
    const days = s.last ? (Date.now() - s.last) / 864e5 : 30;
    return Math.max(0.2, 1 + 2 * s.ko - 0.6 * s.ok) * (1 + Math.min(days, 30) / 10);
  };
  const chosen = [];
  const left = pool.slice();
  // Varier les points : pas deux exercices identiques, et alternance des points quand c'est possible.
  while (chosen.length < n && left.length) {
    const total = left.reduce((a, it) => a + w(it), 0);
    let r = Math.random() * total;
    let k = 0;
    for (; k < left.length - 1; k++) if ((r -= w(left[k])) <= 0) break;
    const [it] = left.splice(k, 1);
    if (chosen.length && chosen[chosen.length - 1].pid === it.pid && left.some((x) => x.pid !== it.pid) && Math.random() < 0.6) {
      left.push(it);
      continue;
    }
    chosen.push(it);
  }
  return chosen;
}

const openSession = () => (current() === SESSION ? refresh() : go(SESSION));

function startPractice(opts) {
  const items = pickItems(poolFor(opts), opts.count, C.store.get(K.stats(), {}));
  if (!items.length) return toast("No hay ejercicios con estas opciones.");
  session = { mode: "practice", items, index: 0, results: [], opts, back: opts.scope === "point" ? `#/grammar/lecon/${opts.point}` : "#/grammar/entrainement" };
  openSession();
}

// ---------- Test ----------

function testTab() {
  const rev = reviewed();
  const n = Object.keys(rev).length;
  const history = C.store.get(K.tests(), []);
  return [
    h("p", { class: "lead" }, "Una prueba son 10 preguntas de los puntos que marcaste. La corrección llega al final, con una explicación para cada error."),
    n ? h("p", { class: "small muted" }, `${n} punto${n > 1 ? "s" : ""} repasado${n > 1 ? "s" : ""}. Las preguntas erradas vuelven más seguido.`) : h("p", { class: "empty" }, "Primero marcá puntos repasados en la pestaña Lecciones."),
    h("div", { class: "actions" }, n ? h("button", { class: "btn", type: "button", onclick: startTest }, "Empezar una prueba") : h("a", { class: "btn", href: "#/grammar/lecons" }, "Ver las lecciones")),
    history.length ? h("h2", { class: "section-title" }, "Pruebas hechas") : null,
    history.length
      ? h("div", { class: "rows" }, history.slice(-15).reverse().map((t) => h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, fmtDate(t.ts)), h("span", { class: "row-sub" }, t.points.join(", "))), h("span", { class: "row-end" }, `${t.score} / ${t.total}`))))
      : null,
  ];
}

function startTest() {
  const items = pickItems(poolFor({ scope: "reviewed" }), 10, C.store.get(K.stats(), {}));
  if (!items.length) return toast("Primero marcá puntos repasados.");
  session = { mode: "test", items, index: 0, results: [], back: "#/grammar/test" };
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

  function next() {
    if (S.index >= S.items.length) return finish();
    const item = S.items[S.index];
    const p = byId()[item.pid];
    progress.textContent = `Pregunta ${S.index + 1} de ${S.items.length}`;
    const el = EX.render(item, {
      accentKeys: C.pack.accentKeys,
      test,
      lessonLink: lessonLink(item.pid),
      onAnswer: (answer, res, out) => {
        S.results.push({ item, answer, res });
        record(item, res.ok);
        if (test) { S.index++; return setTimeout(next, 150); }
        const last = S.index + 1 >= S.items.length;
        const btn = h("button", { class: "btn", type: "button", onclick: () => { S.index++; next(); } }, last ? "Ver el resultado" : "Pregunta siguiente");
        fill(out, EX.feedback(item, res, (t) => C.audio.speak(t), answer), h("div", { class: "actions" }, btn));
        setTimeout(() => btn.focus({ preventScroll: true }), 60);
      },
    });
    fill(stage, h("p", { class: "item-tense" }, p.fr), el);
    window.scrollTo(0, 0);
  }

  function finish() {
    const ok = S.results.filter((r) => r.res.ok).length;
    const total = S.results.length;
    progress.textContent = "Terminado";
    if (test && !S.saved) {
      S.saved = true;
      C.store.update(K.tests(), [], (l) => (l.push({ ts: Date.now(), score: ok, total, points: [...new Set(S.items.map((i) => byId()[i.pid].fr))] }), l.slice(-100)));
    }
    const wrong = S.results.filter((r) => !r.res.ok);
    const shown = test ? S.results : wrong;
    const answerText = (r) => (r.item.t === "Q" ? r.item.o[Number(r.answer)] : r.item.t === "V" ? (r.answer === "true" ? "Verdadero" : "Falso") : r.answer) || "(vide)";
    fill(
      stage,
      h("p", { class: "result-line" }, `${ok} buena${ok > 1 ? "s" : ""} respuesta${ok > 1 ? "s" : ""} de ${total}`),
      h("p", { class: "small muted" }, wrong.length ? (test ? "Esta es la corrección completa." : "Para repasar:") : "Ningún error en esta serie."),
      h(
        "div",
        { class: "rows recap" },
        shown.map((r) =>
          h(
            "div",
            { class: `row recap-row ${r.res.ok ? "ok" : "ko"}` },
            h(
              "div",
              { class: "row-text" },
              h("span", { class: "row-title" }, r.item.t === "V" ? h("span", { html: r.item.q }) : es(r.item.full || r.item.a?.[0] || r.item.q)),
              h("span", { class: "row-sub" }, r.res.ok ? "Correcta: " : "Tu respuesta: ", es(answerText(r)), r.res.ok ? null : ["; se esperaba : ", es(r.res.correct)]),
              trSub(r.item.tr),
              !r.res.ok && r.res.html ? h("div", { class: "feedback-text small", html: r.res.html }) : null
            )
          )
        )
      ),
      h(
        "div",
        { class: "actions" },
        wrong.length ? h("button", { class: "btn", type: "button", onclick: () => { session = { ...S, mode: "practice", items: shuffle(wrong.map((r) => r.item)), index: 0, results: [], saved: false }; refresh(); } }, "Rehacer los errores") : null,
        test ? h("button", { class: "btn secondary", type: "button", onclick: startTest }, "Prueba nueva") : h("button", { class: "btn secondary", type: "button", onclick: () => (S.opts ? startPractice(S.opts) : go("/grammar/entrainement")) }, "Serie nueva"),
        h("a", { class: "btn ghost", href: S.back }, "Terminar")
      )
    );
  }

  next();
  return h("main", { class: "screen session", style: { "--band": M.color } }, bar, stage);
}
