// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Une étape : cartes, mots, dialogues et questions s'enchaînent. Une question ratée revient à la fin.

import { h, fill, trLine } from "../ui.js";
import { check, chosenTr } from "../exercise.js";
import { shuffle } from "../check.js";
import { svg } from "./icons.js";
import { inline, marked, esc } from "./util.js";
import { sheet, lessonSheet } from "./sheet.js";
import { POINTS } from "./game.js";
import * as sfx from "./sounds.js";
import { renderSpeak } from "../../modules/pron/speak.js";
import { renderTranslate, renderWriting } from "../../modules/practica/cards.js";

const BRAVO = ["Très bien !", "C'est ça !", "Super !", "Génial !", "Parfait !", "Chapeau !"];

/**
 * @param o.C        contexte de l'app
 * @param o.M        module (couleurs)
 * @param o.items    écrans de l'étape
 * @param o.test     test de niveau : pas de reprise des erreurs
 * @param o.engine   moteur Práctica (traductions et textes)
 * @param o.onEnd    ({ gain, acc, good, count, minutes })
 * @param o.onQuit   retour sans finir
 */
export function stage({ C, M, items, test = false, engine, onEnd, onQuit, lessonTitle }) {
  const theme = { color: M.color, ink: M.ink, dark: M.dark };
  const queue = items.map((x) => ({ ...x }));
  const run = { i: 0, done: 0, total: queue.length, count: queue.filter((x) => x.t).length, good: 0, combo: 0, gain: 0, t0: Date.now() };
  const bar = h("i"), combo = h("span", { class: "j-combo" });
  const quit = h("button", { class: "j-sq", type: "button", "aria-label": "Salir de la etapa", html: svg("x"), onclick: () => {
    C.audio.stop();
    if (!run.done) return onQuit();
    sheet([h("h2", {}, "¿Salir de esta etapa?"), h("p", {}, "Los puntos de esta etapa no se van a contar.")], { ...theme, button: "Salir", onOk: onQuit, cancel: "Seguir la etapa" });
  } });
  const play = h("div", { class: "j-play" }), foot = h("div", { class: "j-ft", "aria-live": "polite" });
  const root = h("main", { class: "j-stage", style: { "--band": M.color, "--band-ink": M.ink, "--dark": M.dark } },
    h("h1", { class: "visually-hidden" }, M.title),
    h("div", { class: "j-top" }, quit, h("div", { class: "j-pg", role: "progressbar", "aria-label": "Avance" }, bar), combo), play, foot);

  // Un lien vers une leçon l'ouvre par-dessus, sans quitter l'étape.
  root.addEventListener("click", (e) => {
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a) return;
    e.preventDefault();
    lessonSheet(C, a.getAttribute("href"), theme);
  });

  // iPhone : le clavier recouvre le bas de l'écran, l'étape se resserre au-dessus.
  const vv = window.visualViewport;
  const fit = () => { root.style.height = `${vv.height}px`; root.style.top = `${vv.offsetTop}px`; };
  if (vv) {
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    fit();
  }
  const cleanup = () => { vv?.removeEventListener("resize", fit); vv?.removeEventListener("scroll", fit); C.audio.stop(); };
  addEventListener("hashchange", cleanup, { once: true });

  const speak = (t) => C.audio.speak(t);
  const listen = (x) => (Array.isArray(x) ? C.audio.speakSequence(x, 650) : speak(x));
  const sayBtn = (t, cls = "") => h("button", { class: `j-say ${cls}`, type: "button", "aria-label": "Escuchar", html: svg("speaker"), onclick: () => listen(t) });
  const go = (label, fn, disabled = false) => h("button", { class: "j-go", type: "button", disabled, onclick: fn }, label);
  const progress = () => {
    bar.style.width = `${(run.done / run.total) * 100}%`;
    combo.textContent = run.combo > 1 ? `${run.combo} seguidas` : "";
  };
  const footer = (...kids) => fill(foot, h("div", { class: "j-foot" }, ...kids));
  const pass = () => { run.done++; next(); };

  function next() {
    run.i++;
    if (run.i < queue.length) return show();
    if (!test && run.count && run.good === run.count) run.gain += POINTS.perfect;
    cleanup();
    sfx.done();
    onEnd({ gain: run.gain, good: run.good, count: run.count, acc: run.count ? Math.round((run.good / run.count) * 100) : 100, minutes: Math.max(1, Math.round((Date.now() - run.t0) / 6e4)) });
  }

  function record(it, ok) {
    if (!it.rec) return;
    const [key, id] = it.rec;
    C.store.update(key, {}, (s) => {
      const x = (s[id] ||= { ok: 0, ko: 0, last: 0 });
      ok ? x.ok++ : x.ko++;
      x.last = Date.now();
      return s;
    });
  }

  /** Résultat d'une question : points, son, panneau de correction. */
  function judge(it, res, { extra = 0, note = "" } = {}) {
    record(it, res.ok);
    const retry = !res.ok && !test;
    let g = 0;
    if (res.ok) {
      g = it.re || extra ? POINTS.retry : POINTS.first;
      if (!it.re && !extra) run.good++;
      run.gain += g;
      run.combo++;
      run.done++;
      sfx.good();
    } else {
      run.combo = 0;
      if (test) run.done++;
      else queue.push({ ...it, re: true });
      sfx.bad();
    }
    progress();
    const shown = it.full || (it.t === "Q" ? it.o[it.c] : it.t === "V" ? "" : res.correct);
    const sound = it.sayText || it.full || (it.t !== "V" && it.oLang !== "fr" ? res.correct : null);
    if (sound && !(it.listen && !it.full)) setTimeout(() => foot.isConnected && speak(sound), res.ok ? 280 : 450);
    const body = res.ok ? note || res.html || "" : `${res.html || ""}`;
    const b = go("Continuar", next);
    const panel = h("div", { class: `j-fb ${res.ok ? "ok" : "ko"}` },
      h("h2", {}, h("span", { lang: res.ok ? "es" : "fr" }, res.ok ? BRAVO[run.done % BRAVO.length] : res.accentOnly ? "Casi" : "Todavía no"), g ? h("span", {}, `+${g}`) : null),
      h("div", { class: "j-fb-body" },
        shown && (!res.ok || it.t !== "Q" || it.full) ? h("p", { class: "j-right", lang: it.oLang === "fr" && !it.full ? "fr" : it.lang === "fr" && !it.full ? "fr" : "es" }, shown, sound ? sayBtn(sound, "sm") : null) : null,
        trLine(it.tr, res.chosen),
        h("div", { html: body }),
        retry ? h("p", { class: "j-soft" }, "La pregunta vuelve al final.") : null),
      b,
      // Traduction écrite : la personne peut signaler une réponse équivalente.
      !res.ok && it.t === "W" && !it.listen && !res.accentOnly && !test
        ? h("button", { class: "j-tx", type: "button", onclick: () => {
            const k = queue.findIndex((x, n) => n > run.i && x.re && x.rec?.[1] === it.rec?.[1]);
            if (k >= 0) queue.splice(k, 1);
            record(it, true);
            run.done++; run.good += it.re ? 0 : 1; run.gain += it.re ? POINTS.retry : POINTS.first;
            progress();
            next();
          } }, "Mi respuesta también sirve")
        : null);
    fill(foot, panel);
    b.focus({ preventScroll: true });
  }

  const grade = (it, ans) => {
    const res = it.grade ? it.grade(ans) : check(it, ans, { lessonLink: it.lessonLink || "" });
    res.chosen = chosenTr(it, res, ans);
    if (!res.ok && it.explain) res.html = it.explain(Number(ans));
    if (res.ok && it.t !== "T" && it.t !== "W" && it.t !== "O" && it.why && !res.html) res.html = it.t === "Q" && it.full ? "" : it.why.startsWith("<") ? it.why : `<p>${it.why}</p>`;
    return res;
  };

  function show() {
    const it = queue[run.i];
    root.item = it; // utile aux tests d'écran
    progress();
    play.scrollTop = 0;
    play.classList.remove("locked");
    fill(foot);
    const ask = (txt) => h("p", { class: "j-ask" }, it.re ? h("b", {}, "Otra vez. ") : it.again ? h("b", {}, "Repaso. ") : null, txt, it.text ? h("button", { class: "j-link", type: "button", onclick: () => sheet(h("div", { class: "j-text" }, it.text.map((l) => h("p", { lang: "es" }, l.es))), { ...theme, button: "Volver a la pregunta" }) }, "Releer el texto") : null);
    if (it.k) return SCREENS[it.k](it);
    return QUESTIONS[it.t](it, ask);
  }

  // ---------- Écrans à lire ou à écouter ----------
  const SCREENS = {
    card(it) {
      fill(play, h("div", { class: "j-card" }, h("h2", {}, it.h), h("p", { class: "j-ex", lang: "es", html: marked(it.ex) }), h("p", { class: "j-fr" }, it.fr), sayBtn(it.say, "wh"), it.n ? h("p", { class: "j-n", html: inline(it.n) }) : null));
      speak(it.say);
      footer(go("Continuar", pass), it.lesson ? h("button", { class: "j-tx", type: "button", onclick: () => lessonSheet(C, it.lesson, theme) }, "Ver la lección completa") : null);
    },
    words(it) {
      const rows = it.rows.map((r) => h("button", { class: "j-word", type: "button", onclick: () => listen(r.more?.length ? [r.say, ...r.more] : r.say) },
        h("span", { class: "j-word-es", lang: "es" }, r.es, r.ar ? h("em", {}, "Francia") : null), h("span", { class: "j-word-fr" }, r.fr), r.more?.length ? h("span", { class: "j-word-more", lang: "es" }, r.more.join(", ")) : null, h("span", { class: "j-word-ic", html: svg("speaker") })));
      fill(play, h("p", { class: "j-ask" }, it.h), h("p", { class: "j-soft" }, "Tocá una palabra para escucharla y después repetila."), h("div", { class: "j-words" }, rows));
      footer(go("Ya las vi", pass));
    },
    chat(it) {
      const list = h("div", { class: "j-chat" });
      const bubble = (l, open) => {
        const txt = h("span", { lang: "es" }, l.es), tr = h("span", { class: "j-bub-fr" }, l.fr);
        const b = h("button", { class: `j-bub ${l.sp === "B" ? "b" : ""}${open ? " open" : ""}`, type: "button", onclick: () => speak(l.say) }, h("small", {}, it.names?.[l.sp] || ""), h("span", { class: "j-bub-ic", html: svg("speaker") }), txt, tr);
        list.append(b);
        return b;
      };
      if (it.still) {
        it.lines.forEach((l) => bubble(l, true));
        fill(play, h("p", { class: "j-ask" }, it.h), list);
        return footer(go("Continuar", pass));
      }
      let open = false, turn = 0;
      const all = [];
      const listenAll = async () => {
        const me = ++turn;
        for (const [k, l] of it.lines.entries()) {
          if (me !== turn || !list.isConnected) return;
          const b = all[k] || (all[k] = bubble(l, open));
          list.querySelectorAll(".on").forEach((x) => x.classList.remove("on"));
          b.classList.add("on");
          b.scrollIntoView({ block: "nearest", behavior: "smooth" });
          if (!(await C.audio.speakWait(l.say))) return ready();
          await new Promise((r) => setTimeout(r, 350));
        }
        list.querySelectorAll(".on").forEach((x) => x.classList.remove("on"));
        ready();
      };
      const ready = () => { ok.disabled = false; ok.textContent = "Ya escuché"; };
      const ok = go("Escuchá…", () => { turn++; C.audio.stop(); pass(); }, true);
      const toggle = h("button", { class: "j-tx", type: "button", onclick: () => { open = !open; all.forEach((b) => b?.classList.toggle("open", open)); toggle.textContent = open ? "Ocultar el texto" : "Mostrar el texto"; ready(); } }, "Mostrar el texto");
      fill(play, h("p", { class: "j-ask" }, `${it.h}: primero escuchá sin leer`), list);
      footer(ok, h("div", { class: "j-pairbtn" }, toggle, h("button", { class: "j-tx", type: "button", onclick: listenAll }, "Escuchar de nuevo")));
      setTimeout(listenAll, 60); // une fois l'écran affiché
    },
    read(it) {
      let fr = false;
      const box = h("div", { class: "j-text" }, it.lines.map((l) => h("p", { lang: "es", onclick: () => speak(l.es) }, l.es, h("span", { lang: "fr" }, l.fr))));
      const t = h("button", { class: "j-tx", type: "button", onclick: () => { fr = !fr; box.classList.toggle("open", fr); t.textContent = fr ? "Ocultar la traducción" : "Mostrar la traducción"; } }, "Mostrar la traducción");
      fill(play, h("p", { class: "j-ask" }, "Leé el texto. Tocá una frase para escucharla."), h("h2", { class: "j-title", lang: "es" }, it.h), box);
      footer(go("Ya lo leí", pass), t);
    },
  };

  // ---------- Questions ----------
  const gap = (q, field) => { const [a, b = ""] = q.split("___"); return b || q.includes("___") ? [a, field || h("span", { class: "j-gap" }, "\u00a0"), b] : [a]; };

  function choice(it, ask, opts, correct, value) {
    const isEs = it.t !== "V" && (it.oLang || "es") === "es";
    const two = it.t === "V" || (opts.length === 4 && opts.every((o) => o.length < 13)) || (opts.length === 2 && opts.every((o) => o.length < 15));
    const box = h("div", { class: `j-opts${two ? " two" : ""}` }, opts.map((o, k) => h("button", { class: `j-op${isEs ? " es" : ""}`, type: "button", lang: isEs ? "es" : "fr", onclick: (e) => {
      if (box.dataset.done) return;
      box.dataset.done = 1;
      [...box.children].forEach((b, j) => j === correct && b.classList.add("ok"));
      if (k !== correct) e.currentTarget.classList.add("ko");
      judge(it, grade(it, value(k)));
    } }, o)));
    const long = (it.q || "").length > 55;
    const title = it.t === "V" ? "¿Verdadero o falso?" : it.fr || (it.q?.includes("___") ? "Completá la frase" : "Elegí la respuesta correcta");
    fill(play, ask(title), it.listen ? sayBtn(it.listen, "xl") : null,
      it.q ? (it.t === "V" ? h("p", { class: "j-ph fr", html: it.q }) : h("p", { class: `j-ph${it.qLang === "fr" ? " fr" : ""}${long ? " long" : ""}`, lang: it.qLang || "es" }, it.say ? sayBtn(it.say) : null, gap(it.q))) : null, box);
    if (it.listen) listen(it.listen);
  }

  const QUESTIONS = {
    Q: (it, ask) => choice(it, ask, it.o, it.c, (k) => String(k)),
    V: (it, ask) => choice(it, ask, ["Verdadero", "Falso"], it.v ? 0 : 1, (k) => String(k === 0)),
    T: (it, ask) => typed(it, ask, it.fr || "Escribí la palabra que falta", h("p", { class: "j-ph", lang: "es" }, gap(it.q)), "es"),
    W: (it, ask) => typed(it, ask, it.listen ? it.context : it.context || (it.lang === "es" ? "Escribí en francés" : "Escribí en español"),
      it.listen ? sayBtn(it.listen, "xl") : h("p", { class: `j-ph${it.lang === "es" ? " fr" : ""}`, lang: it.lang === "es" ? "fr" : "es" }, it.lang === "fr" ? sayBtn(it.prompt) : null, it.prompt, it.hint ? h("small", {}, ` ${it.hint}`) : null), it.lang),
    O(it, ask) {
      let start = true;
      const words = it.a[0].split(" ").map((raw) => { const w = raw.replace(/[¿¡?!.,;:«»"]/g, ""); const s = start ? w.charAt(0).toLowerCase() + w.slice(1) : w; start = /[.?!]$/.test(raw); return s; }).filter(Boolean);
      const bank = shuffle(words.map((w, i) => ({ w, i })));
      if (bank.every((t, k) => t.i === k)) bank.reverse();
      let pick = [];
      const line = h("div", { class: "j-line", lang: "es", "aria-label": "Tu frase" }), pool = h("div", { class: "j-bank", lang: "es" });
      const btn = go("Verificar", () => { play.classList.add("locked"); judge(it, grade(it, pick.map((t) => t.w).join(" "))); }, true);
      const draw = () => {
        fill(line, pick.map((t, k) => h("button", { class: "j-w", type: "button", onclick: () => { pick.splice(k, 1); draw(); } }, t.w)));
        fill(pool, bank.map((t) => h("button", { class: "j-w", type: "button", disabled: pick.includes(t), onclick: () => { pick.push(t); draw(); } }, t.w)));
        btn.disabled = pick.length < words.length;
      };
      fill(play, ask("Traducí tocando las palabras"), h("p", { class: `j-ph fr${it.fr.length > 55 ? " long" : ""}` }, it.fr), line, pool);
      footer(btn);
      draw();
    },
    M(it, ask) {
      const n = it.p.length, L = shuffle([...Array(n).keys()]), R = shuffle([...Array(n).keys()]);
      let sel = null, left = n, miss = 0;
      const cell = (side, i) => h("button", { class: `j-op${side ? "" : " es"}`, type: "button", "data-s": side, "data-i": i, lang: side ? "fr" : "es", onclick: tap }, it.p[i][side]);
      function tap(e) {
        const b = e.currentTarget;
        if (b.classList.contains("ok")) return;
        if (b.dataset.s === "0") speak(it.p[b.dataset.i][2]);
        if (!sel || sel.dataset.s === b.dataset.s) { sel?.classList.remove("on"); sel = sel === b ? null : b; sel?.classList.add("on"); return; }
        const a = sel;
        sel = null;
        a.classList.remove("on");
        if (a.dataset.i === b.dataset.i) {
          sfx.pair();
          for (const z of [a, b]) { z.classList.add("ok"); setTimeout(() => z.classList.add("gone"), 420); }
          if (!--left) setTimeout(() => judge(it, { ok: true, correct: "" }, { extra: miss, note: `<p>${miss ? `${miss} essai${miss > 1 ? "s" : ""} de más, pero quedó todo unido.` : "Todos los pares están bien."}</p>` }), 500);
        } else {
          miss++;
          sfx.bad();
          for (const z of [a, b]) { z.classList.add("ko"); setTimeout(() => z.classList.remove("ko"), 420); }
        }
      }
      fill(play, ask("Uní los pares"), h("div", { class: "j-opts two" }, L.map((l, k) => [cell(0, l), cell(1, R[k])])));
    },
    R(it) {
      let got = false;
      const skip = h("button", { class: "j-tx", type: "button", onclick: () => {
        // On retire tous les exercices au micro de cette étape.
        for (let k = queue.length - 1; k > run.i; k--) if (queue[k].t === "R") { queue.splice(k, 1); run.total--; run.count--; }
        run.count--;
        pass();
      } }, "Ahora no puedo hablar");
      fill(play, h("div", { class: "j-host" }, renderSpeak(it, { C, lessonTitle, onResult: ({ ok }) => {
        if (got === true) return;
        const firstTry = got === false;
        if (firstTry) { record(it, ok); run.done++; }
        else if (!ok) return;
        if (ok) { if (firstTry) run.good++; run.combo++; run.gain += firstTry ? POINTS.first : POINTS.retry; sfx.good(); } else run.combo = 0;
        got = ok ? true : "ko";
        progress();
        footer(go("Continuar", next));
      } })));
      footer(skip);
      speak(it.target);
    },
    TR(it) {
      fill(play, h("div", { class: "j-host" }, renderTranslate({ ...it }, { C, E: engine, test, onResult: (r) => {
        record(it, r.ok || r.half);
        run.done++;
        if (r.ok) { run.good++; run.combo++; run.gain += POINTS.first; sfx.good(); }
        else { run.combo = 0; if (r.half) run.gain += POINTS.retry; sfx.bad(); }
        progress();
        speak(it.full);
        footer(go("Continuar", next));
      } })));
    },
    EE(it) {
      const t = it.task, key = C.key(`practica/draft/${t.pid}-${t.v}`);
      let sent = false;
      fill(play, h("div", { class: "j-host" }, renderWriting(t, { C, E: engine, draft: C.store.get(key, ""), onDraft: (x) => C.store.set(key, x), onResult: (r, text) => {
        if (sent) return;
        sent = true;
        play.querySelector(".write-card > .actions")?.remove();
        C.store.set(key, "");
        C.store.update(C.key("practica/writings"), [], (l) => (l.push({ ts: Date.now(), pid: t.pid, v: t.v, lvl: t.lvl, prompt: t.prompt, defi: t.defi, text, result: r }), l.slice(-200)));
        record(it, !r || r.note >= 10);
        run.done++; run.good++; run.gain += POINTS.writing;
        progress();
        sfx.good();
        footer(go("Continuar", next));
      } })));
    },
  };

  function typed(it, ask, title, prompt, lang) {
    const input = h("input", { class: "j-in", type: "text", lang, autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", enterkeyhint: "done", "aria-label": "Tu respuesta", placeholder: lang === "fr" ? "En español" : "En francés" });
    const btn = go("Verificar", () => { if (!input.value.trim() || input.readOnly) return; input.readOnly = true; const r = grade(it, input.value); input.classList.add(r.ok ? "ok" : "ko"); judge(it, r); }, true);
    input.addEventListener("input", () => (btn.disabled = !input.value.trim()));
    input.addEventListener("keydown", (e) => e.key === "Enter" && (e.preventDefault(), btn.click()));
    const keys = lang === "es" ? h("div", { class: "j-keys" }, C.pack.accentKeys.map((k) => h("button", { type: "button", lang: "es", onpointerdown: (e) => e.preventDefault(), onmousedown: (e) => e.preventDefault(), onclick: () => { if (input.readOnly) return; input.setRangeText(k, input.selectionStart, input.selectionEnd, "end"); input.focus(); input.dispatchEvent(new Event("input")); } }, k))) : null;
    fill(play, ask(title), prompt, input, keys);
    footer(btn);
    if (it.listen) listen(it.listen);
    input.focus({ preventScroll: true });
  }

  if (queue.length) show();
  return root;
}
