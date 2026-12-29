// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Le parcours : accueil, chemin de chaque module, étapes, voyage et progrès.

import { h, es, fill } from "../ui.js";
import { go, refresh } from "../router.js";
import { shuffle } from "../check.js";
import * as timer from "../timer.js";
import { svg } from "./icons.js";
import { scene, drive, BUS } from "./scene.js";
import { sheet, lessonSheet } from "./sheet.js";
import { stage } from "./stage.js";
import { createGame, streak, week, level, trip, legLength, dayKey, POINTS } from "./game.js";
import { LEVELS } from "./util.js";

const LOADERS = {
  verbs: () => import("../../modules/verbs/path.js"),
  grammar: () => import("../../modules/grammar/path.js"),
  vocab: () => import("../../modules/vocab/path.js"),
  expressions: () => import("../../modules/expr/path.js"),
  pronunciation: () => import("../../modules/pron/path.js"),
  practice: () => import("../../modules/practica/path.js"),
};
const STATS = ["verbs/stats", "grammar/stats", "vocab/stats", "expr/stats", "pron/stats", "practica/stats"];
const TEST_SIZE = 20, TEST_PASS = 16;

let C, J, G;
const paths = {};
let last = null; // résultat de la dernière étape, pour l'écran de fin

const mod = (id) => C.pack.modules.find((m) => m.id === id);
const nf = (n) => n.toLocaleString("es-AR");
const css = (m) => ({ "--band": m.color, "--band-ink": m.ink, "--dark": m.dark });
const theme = (m) => ({ color: m.color, ink: m.ink, dark: m.dark });
const town = (k) => J.stops[k].short || J.stops[k].name;
const ic = (n, cls) => h("span", { class: "j-i", html: svg(n, cls) });

export async function init({ ctx, route }) {
  C = ctx;
  J = await C.loadJSON(C.pack.journey.data);
  G = createGame(C);
  await Promise.all(Object.entries(LOADERS).map(async ([id, load]) => (paths[id] = await (await load()).createPath(C))));
  if (G.isNew()) {
    // Première ouverture de cette version : ce qui était déjà révisé est validé, les bonnes réponses passées comptent.
    const done = {};
    for (const [id, p] of Object.entries(paths)) done[id] = Object.fromEntries(p.legacy().map((s) => [s, { ts: Date.now(), acc: 100, n: 1 }]));
    const ok = STATS.reduce((a, k) => a + Object.values(C.store.get(C.key(k), {})).reduce((x, s) => x + (s.ok || 0), 0), 0);
    G.seed(done, ok * POINTS.first);
    // Objectif Argentine : on s'entraîne au vos. Le tú reste disponible dans les Réglages.
    if (C.pack.persons.order.includes("vos")) {
      C.store.set("settings/tu", false);
      C.store.set("settings/vos", true);
    }
  }
  route("/", home);
  route("/chemin/:mod", ({ mod: id, q }) => (paths[id] ? pathView(id, q.n) : home()));
  route("/etape/:mod/:n", ({ mod: id, n }) => (paths[id]?.steps[n] ? stepView(id, Number(n)) : home()));
  route("/test/:mod/:lvl", ({ mod: id, lvl }) => (paths[id] && LEVELS.includes(lvl) ? testView(id, lvl) : home()));
  route("/fin", () => (last ? endView() : home()));
  route("/voyage", tripView);
  route("/progres", progressView);
}

// ---------- Avancement ----------

function status(id) {
  const steps = paths[id].steps, done = G.doneSet(id);
  let cur = steps.findIndex((s) => !done.has(s.id));
  const finished = cur < 0;
  if (finished) cur = steps.length - 1;
  const lvl = steps[cur].lvl;
  const inLvl = steps.filter((s) => s.lvl === lvl);
  const n = inLvl.filter((s) => done.has(s.id)).length;
  return { steps, done, cur, lvl, n, of: inLvl.length, finished };
}

/** Étape conseillée : on alterne les modules, en commençant par le moins travaillé aujourd'hui. */
function advice(except) {
  const today = dayKey();
  const all = G.get().done;
  const list = C.pack.modules.filter((m) => m.id !== except).map((m, k) => {
    const st = status(m.id);
    const n = Object.values(all[m.id] || {}).filter((d) => dayKey(d.ts) === today && !st.finished).length;
    return { m, st, k, n };
  }).filter((x) => !x.st.finished);
  if (!list.length) return null;
  return list.sort((a, b) => a.n - b.n || LEVELS.indexOf(a.st.lvl) - LEVELS.indexOf(b.st.lvl) || a.st.n / a.st.of - b.st.n / b.st.of || a.k - b.k)[0];
}

// ---------- Morceaux d'écran ----------

const nav = (here) => h("nav", { class: "j-nav", "aria-label": "Navegación" }, [["/", "home", "Inicio"], ["/voyage", "pin", "Viaje"], ["/progres", "bars", "Progreso"]].map(([to, i, label]) => h("a", { href: `#${to}`, "aria-current": here === to ? "page" : null }, ic(i), label)));
const meter = (f) => h("span", { class: "j-bar" }, h("i", { style: { width: `${Math.max(f > 0 ? 4 : 0, f * 100)}%` } }));

function dayDots() {
  const names = ["L", "M", "M", "J", "V", "S", "D"];
  return h("div", { class: "j-days" }, week(G.get().days).map((d, i) => h("span", { "aria-label": `${names[i]}: ${{ done: "practicado", rest: "repos", miss: "perdido", todo: "por hacer", future: "próximo", none: "" }[d.state]}` }, h("span", { class: `j-day ${d.state}`, html: svg(d.state === "rest" ? "moon" : "flame") }), names[i])));
}

const hero = (title, text, ...kids) => h("section", { class: "j-hero" }, h("div", { html: scene() }), ...kids.filter((k) => k?.front), h("div", { class: `j-cap${title.length > 21 ? " long" : ""}` }, h("h1", {}, title), h("p", {}, text)), ...kids.filter((k) => k && !k.front));
const front = (el) => Object.assign(el, { front: true });

// ---------- Accueil ----------

function home() {
  const g = G.get(), t = trip(g.pts, J.stops.length), a = advice(), s = streak(g.days);
  const view = h("main", { class: "j-home" },
    hero(
      t.next == null ? "Te voilà à Paris !" : `Rumbo a ${town(t.next)}`,
      t.next == null ? "El viaje terminó, seguí por placer" : `Faltan ${nf(t.left)} puntos de ruta`,
      front(h("div", { class: "j-stats" },
        h("a", { class: "j-stat red", href: "#/progres", "aria-label": `Racha de ${s} jour${s > 1 ? "s" : ""}` }, ic("flame"), s),
        h("a", { class: "j-stat", href: "#/progres", "aria-label": `${g.pts} puntos` }, ic("star"), nf(g.pts)),
        h("a", { class: "j-stat end", href: "#/reglages", "aria-label": "Ajustes" }, ic("gear")))),
      a ? h("a", { class: "j-go sun j-next", href: `#/etape/${a.m.id}/${a.st.cur}` }, h("span", {}, h("small", {}, es(a.m.title), ", environ 5 minutes"), h("b", {}, a.st.steps[a.st.cur].title)), ic("play")) : null
    ),
    h("section", { "aria-label": "Tus módulos" }, C.pack.modules.map((m, k) => {
      const st = status(m.id);
      const W = ["M0 14V8c60-12 110 8 170 0s90-10 130-4v10Z", "M0 14V4c50 8 120 10 180 2s80 2 120 4v4Z", "M0 14V9c70-10 130-8 190-2s80-2 110-5v12Z"];
      return h("a", { class: "j-row", style: css(m), href: `#/chemin/${m.id}` },
        h("span", { class: "j-wave", html: `<svg viewBox="0 0 300 14" preserveAspectRatio="none"><path d="${W[k % 3]}" fill="${m.color}"/></svg>` }),
        ic(m.id, "big"), h("span", {}, es(m.title, "j-row-t"), h("small", {}, m.subtitle), meter(st.n / st.of)), h("span", { class: "j-lvl" }, st.lvl));
    })),
    nav("/")
  );
  requestAnimationFrame(() => drive(view, t.frac));
  return view;
}

// ---------- Chemin d'un module ----------

const X = [30, 62, 72, 44, 26, 40, 68, 58];

function pathView(id, wanted) {
  const m = mod(id), st = status(id);
  const lvl = LEVELS.includes(wanted) ? wanted : st.lvl;
  const first = st.steps.findIndex((s) => s.lvl === lvl);
  const list = st.steps.filter((s) => s.lvl === lvl);
  const all = list.every((s) => st.done.has(s.id));
  const nextLvl = LEVELS[LEVELS.indexOf(lvl) + 1];
  const nodes = [...list.map((s, i) => ({ s, i: first + i })), ...(all ? [] : [{ test: true }])];
  const H = 116, x = (i) => X[i % 8], y = (i) => 66 + i * H, height = nodes.length * H + 60;
  let d = `M${x(0) * 4} ${y(0)}`;
  nodes.forEach((_, i) => i && (d += `C${x(i - 1) * 4} ${y(i - 1) + 60} ${x(i) * 4} ${y(i) - 60} ${x(i) * 4} ${y(i)}`));
  let hills = "";
  for (let k = 0; k * 420 + 150 < height; k++) { const t = 150 + k * 420; hills += `<path d="M0 ${t}l70-60 60 34 80-74 70 58 60-36 60 50V${t + 190}q-200 ${k % 2 ? 50 : -40}-400 0Z" fill="${m.dark}" opacity=".45"/>`; }

  const tap = (n) => {
    if (n.test) return sheet([h("h2", {}, nextLvl ? `Pasar al nivel ${nextLvl}` : `Validar el nivel ${lvl}`), h("p", {}, `Una prueba de ${TEST_SIZE} preguntas sobre todo el nivel ${lvl}. Con ${TEST_PASS} respuestas correctas, se validan todas sus etapas${nextLvl ? ` y empezás el nivel ${nextLvl}` : ""}.`)], { ...theme(m), button: "Empezar la prueba", onOk: () => go(`/test/${id}/${lvl}`), cancel: "Ahora no" });
    if (n.i <= st.cur || st.done.has(n.s.id)) return go(`/etape/${id}/${n.i}`);
    sheet([h("h2", {}, n.s.title), h("p", {}, `Esta etapa se abre después de «${st.steps[st.cur].title}». La prueba al final de cada nivel también te deja avanzar más rápido.`)], theme(m));
  };
  const cur = h("span");
  const way = h("div", { class: "j-way", style: { height: `${height}px` } },
    h("div", { html: `<svg viewBox="0 0 400 ${height}" preserveAspectRatio="none" aria-hidden="true">${hills}<path d="${d}" fill="none" stroke="${m.dark}" stroke-width="26" vector-effect="non-scaling-stroke"/><path d="${d}" fill="none" stroke="${m.ink}" stroke-width="3" stroke-dasharray="10 12" vector-effect="non-scaling-stroke"/></svg>` }),
    nodes.map((n, k) => {
      const ok = !n.test && st.done.has(n.s.id), now = !n.test && n.i === st.cur && !ok;
      const right = x(k) > 50, gap = now ? 17 : 14;
      const title = n.test ? (nextLvl ? `Atajo: pasar al ${nextLvl}` : `Validar el ${lvl} con una prueba`) : n.s.title;
      const btn = h("button", { class: `j-node${ok ? " ok" : now ? " now" : ""}`, type: "button", style: { left: `${x(k)}%`, top: `${y(k)}px` }, "aria-label": `${title}${n.test ? "" : ok ? ", lograda" : now ? ", por hacer" : ", bloqueada"}`, html: svg(n.test ? "skip" : ok ? "check" : now ? "play" : "lock"), onclick: () => tap(n) });
      const lab = h("span", { class: `j-lab${right ? " r" : ""}${ok || now || n.test ? "" : " off"}`, style: { top: `${y(k)}px`, [right ? "left" : "right"]: "14px", [right ? "right" : "left"]: `${(right ? 100 - x(k) : x(k)) + gap}%` }, "aria-hidden": "true" }, now ? h("small", {}, "Te toca") : null, title, n.test ? null : h("small", {}, n.s.sub));
      if (now) Object.assign(cur, { target: btn });
      return [btn, lab];
    }));
  const view = h("main", { class: "j-path", style: css(m) },
    h("header", { class: "j-mh" },
      h("div", { class: "j-mh-row" }, h("a", { class: "j-sq", href: "#/", "aria-label": "Volver", html: svg("back") }),
        h("div", {}, h("h1", { lang: "es" }, m.title), h("p", {}, `${list.filter((s) => st.done.has(s.id)).length} etapas de ${list.length} en el nivel ${lvl}`)),
        h("a", { class: "j-lib", href: `#/${id}` }, ic("book"), "Ver todo")),
      h("div", { class: "j-lvls", role: "group", "aria-label": "Niveles" }, LEVELS.map((l) => h("a", { href: `#/chemin/${id}?n=${l}`, "aria-current": l === lvl ? "true" : null }, l)))),
    way);
  if (cur.target) requestAnimationFrame(() => setTimeout(() => window.scrollTo(0, Math.max(0, cur.target.offsetTop - innerHeight / 2 + 150)), 0));
  return view;
}

// ---------- Étapes et tests ----------

const lessonTitle = (id) => paths.pronunciation.steps.find((s) => s.id === `${id}/1`)?.title || "";

function stepView(id, n) {
  const m = mod(id), P = paths[id], step = P.steps[n];
  return stage({
    C, M: m, items: P.items(step), engine: paths.practice.engine, lessonTitle,
    onQuit: () => go(`/chemin/${id}`),
    onEnd: (r) => {
      const { before, after } = G.finish(id, [step.id], r.gain, r.acc);
      P.onDone(step, (sid) => G.isDone(id, sid));
      last = { ...r, id, title: step.title, before, after };
      go("/fin");
    },
  });
}

function testView(id, lvl) {
  const m = mod(id), P = paths[id], steps = P.steps.filter((s) => s.lvl === lvl);
  const pool = shuffle(steps).slice(0, 14).flatMap((s) => shuffle(P.items(s).filter((x) => "QVTWO".includes(x.t) && x.t && !x.again)).slice(0, 4));
  return stage({
    C, M: m, items: shuffle(pool).slice(0, TEST_SIZE), test: true, engine: paths.practice.engine, lessonTitle,
    onQuit: () => go(`/chemin/${id}`),
    onEnd: (r) => {
      const ok = r.good >= Math.ceil((TEST_PASS / TEST_SIZE) * r.count);
      const { before, after } = G.finish(id, ok ? steps.map((s) => s.id) : [], r.gain, r.acc);
      if (ok) for (const s of steps) P.onDone(s, (sid) => G.isDone(id, sid));
      last = { ...r, id, title: `Prueba ${lvl}`, before, after, test: lvl, ok };
      go("/fin");
    },
  });
}

function endView() {
  const r = last, m = mod(r.id), st = status(r.id), N = J.stops.length;
  const a = trip(r.before.pts, N), b = trip(r.after.pts, N), arrived = b.at > a.at;
  const up = level(r.after.pts).n > level(r.before.pts).n ? level(r.after.pts).n : null;
  const nx = advice(r.id) || advice();
  const head = r.test ? (r.ok ? `Nivel ${r.test} validado` : "Esta vez todavía no") : r.acc === 100 ? "Sin ningún error" : "Etapa lograda";
  const view = h("main", { class: "j-end" },
    hero(arrived ? `Te voilà à ${town(b.at)}!` : b.next == null ? "Paris !" : `Vas camino a ${town(b.next)}`, arrived ? "Una ciudad nueva en tu mapa" : b.next == null ? "Llegaste" : `Faltan ${nf(b.left)} puntos de ruta`),
    h("section", { class: "j-end-in" },
      h("h2", {}, head),
      r.test && !r.ok ? h("p", {}, `${r.good} respuestas correctas de ${r.count}. Hacen falta ${Math.ceil((TEST_PASS / TEST_SIZE) * r.count)}. Los puntos quedan, y podés repetir la prueba cuando quieras.`) : null,
      h("div", { class: "j-fig" }, h("p", {}, h("b", {}, `+${r.gain}`), h("span", {}, "puntos")), h("p", {}, h("b", {}, `${r.acc} %`), h("span", {}, "a la primera")), h("p", {}, h("b", {}, `${r.minutes} min`), h("span", {}, "de práctica"))),
      up ? h("p", { class: "j-up" }, ic("star"), `Pasás a viajero nivel ${up}`) : null,
      arrived ? localWord(b.at) : null,
      dayDots(),
      h("div", { style: { "--band-ink": m.color, "--track": "#E9ECF4" } }, h("b", {}, `${m.title}, nivel ${st.lvl}: ${st.n} etapas de ${st.of}`), meter(st.n / st.of)),
      h("div", { class: "j-end-go" },
        nx ? h("a", { class: "j-go sun", href: `#/etape/${nx.m.id}/${nx.st.cur}` }, `Etapa siguiente: ${nx.m.title}`) : null,
        h("div", { class: "j-pairbtn" }, st.finished ? null : h("a", { class: "j-tx", href: `#/etape/${r.id}/${st.cur}` }, `Faltan ${m.title}`), h("a", { class: "j-tx", href: "#/" }, "Inicio")))));
  requestAnimationFrame(() => drive(view, a.frac, arrived ? 1 : b.frac));
  return view;
}

// ---------- Voyage ----------

let exprs = null;
function localWord(k) {
  const box = h("div", { class: "j-local" });
  const draw = () => {
    const e = exprs[J.stops[k].expr];
    if (e) fill(box, h("button", { type: "button", onclick: () => C.audio.speak(e.ex) }, h("small", {}, `La frase del lugar, ${town(k)}`), es(e.main), h("span", {}, e.fr), h("span", { class: "j-soft" }, es(e.ex), h("br"), e.exFr)));
  };
  if (exprs) draw();
  else C.loadJSON(C.pack.expressions.data).then((d) => { exprs = Object.fromEntries(d.items.map((x) => [x.id, x])); draw(); });
  return box;
}

function tripView() {
  const g = G.get(), t = trip(g.pts, J.stops.length), pt = J.stops.map((s) => s.xy.join(" ")), { map } = J;
  const end = J.stops.length - 1, [bx, by] = J.stops[t.at].xy, S = J.stops[end].xy;
  const reached = t.at;
  const mapSvg = `<svg viewBox="0 0 ${map.w} ${map.h}" role="img" aria-label="Mapa del recorrido por Francia, hasta París"><path d="${map.land.x}" fill="#A9DBEE" stroke="#4FB3DB"/><path d="${map.land.ar}" fill="#D6EFF8" stroke="#8CCBE4"/>${J.legs.map((l) => `<path d="${map.land[l.lvl]}" fill="${l.color}" stroke="#fff" stroke-width=".8"/>`).join("")}<path d="M${pt.join("L")}" fill="none" stroke="#fff" stroke-width="2.5" stroke-dasharray="1 5" stroke-linecap="round"/><path d="M${pt.slice(0, reached + 1).join("L")}" fill="none" stroke="#1F2347" stroke-width="3.5" stroke-linejoin="round"/>${J.stops.map((s, i) => `<circle cx="${s.xy[0]}" cy="${s.xy[1]}" r="${i <= reached ? 4 : 2.6}" fill="${i <= reached ? "#FFD257" : "#fff"}" stroke="#1F2347" stroke-width="1.5"/>`).join("")}<g transform="translate(${bx} ${by - 5}) scale(.8)">${BUS}</g><text x="${S[0] - 10}" y="${S[1] + 5}" text-anchor="end" class="j-map-t">Paris</text></svg>`;
  return h("main", { class: "j-trip" },
    h("section", { class: "j-map" }, h("div", { html: mapSvg }), h("div", { class: "j-map-cap" }, h("h1", {}, "Una vuelta a Francia hasta París"), h("p", {}, t.next == null ? "Llegaste a París." : `24 ciudades, cuatro por nivel. Estás en ${J.stops[t.at].name}.`))),
    J.legs.map((l, k) => h("section", { class: "j-leg", style: { "--band": l.color, "--band-ink": l.lvl === "B1" ? "#1F2347" : "#fff" } },
      h("h2", {}, l.title, h("span", {}, l.lvl)),
      h("ol", {}, J.stops.slice(k * 4, k * 4 + 4).map((s, j) => {
        const i = k * 4 + j;
        return h("li", { class: i > reached ? "no" : "" }, ic(i < reached ? "check" : i === reached ? "pin" : "lock"), i <= reached ? h("button", { type: "button", onclick: () => sheet([h("h2", {}, s.name), localWord(i)], { color: l.color, ink: l.lvl === "B1" ? "#1F2347" : "#fff", dark: "rgba(0,0,0,.4)" }) }, s.name) : h("span", {}, s.name, i === t.next ? h("small", {}, `, encore ${nf(t.left)} puntos`) : null));
      })))),
    nav("/voyage"));
}

// ---------- Progrès ----------

function progressView() {
  const g = G.get(), L = level(g.pts), s = streak(g.days), wk = week(g.days), mx = Math.max(200, ...wk.map((d) => d.pts));
  const names = ["L", "M", "M", "J", "V", "S", "D"], today = dayKey(), min = timer.minutesToday();
  return h("main", { class: "j-pro" },
    h("section", { class: "j-lv" }, h("h1", {}, `Viajero nivel ${L.n}`), meter(L.have / L.need), h("p", {}, `Faltan ${nf(L.need - L.have)} puntos para el nivel ${L.n + 1}`)),
    h("section", {}, h("h2", {}, s ? `Tu racha: ${s} jour${s > 1 ? "s" : ""}` : "Tu racha empieza hoy"), dayDots(), h("p", { class: "j-soft" }, "Dos días de descanso por semana no cortan la racha.")),
    h("section", {}, h("h2", {}, "Puntos de la semana"), h("div", { class: "j-wk" }, wk.map((d, i) => h("div", { class: d.key === today ? "t" : "" }, d.pts ? nf(d.pts) : "", h("i", { style: { height: `${(d.pts / mx) * 100}px` } }), names[i]))), h("p", { class: "j-soft" }, min >= 30 ? `${min} minutos hoy: ya hiciste tus 30 minutos.` : `${min} minute${min > 1 ? "s" : ""} hoy, de los 30 de tu objetivo.`)),
    h("section", {}, h("h2", {}, "Cómo venís"), C.pack.modules.map((m) => { const st = status(m.id); return h("a", { class: "j-md", href: `#/chemin/${m.id}`, style: { "--band-ink": m.color } }, h("span", {}, es(m.title)), meter(st.n / st.of), h("span", {}, `${st.lvl}, ${Math.round((st.n / st.of) * 100)} %`)); })),
    h("a", { class: "j-tx", href: "#/reglages" }, "Ajustes y copia de seguridad"),
    nav("/progres"));
}
