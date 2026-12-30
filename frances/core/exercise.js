// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Exercices génériques, utilisables par tous les modules et toutes les langues :
//  T : phrase à trou (réponse tapée)      { t:"T", q:"Mi hermana ___ médica.", a:["es"], why, full }
//  Q : choix multiple                      { t:"Q", q:"Busco ___ mi hermano.", o:["a","de","en"], c:0, why, full }
//  O : remettre les mots dans l'ordre     { t:"O", a:["No lo sé."], fr:"Je ne le sais pas.", why }
//  V : vrai ou faux                        { t:"V", q:"…", v:true, why }
//  W : écrire une traduction               { t:"W", prompt:"voiture", lang:"es", a:["auto"], art:"el", why }
//      lang = langue de la réponse ; en français, accents et fautes de frappe légères sont tolérés,
//      en espagnol l'orthographe et le genre (article) sont exigés.
//  S : traduction libre, auto-évaluée     { t:"S", prompt:"phrase", lang:"fr", ref:"traduction proposée", why }
//      la personne compare sa traduction à celle proposée et dit si elle était juste.
//  tr : traduction montrée après la réponse (texte ou liste) ; oTr : traduction de chaque choix d'un Q.

import { h, es, icon, accentBar, answerInput, fill, trLine } from "./ui.js";
import { compare, diffHtml, normalize, shuffle, stripAccents } from "./check.js";

// Articles acceptés devant un nom : langue maternelle (tolérante) et langue étudiée (genre exigé).
// Un pack peut les remplacer (pack.articles) ; gender : genre de chaque article, « any » pour les formes élidées.
let FR_ARTICLES = ["le", "la", "les", "l'", "un", "une", "des", "se", "s'"];
let ES_ARTICLES = ["el", "la", "los", "las", "un", "una"];
let GENDER = null;
export function setArticles({ target, native, gender }) {
  ES_ARTICLES = target;
  FR_ARTICLES = native;
  GENDER = gender || null;
}
const sameArticle = (a, b) => a === b || (GENDER && (GENDER[a] === "any" || GENDER[a] === GENDER[b]));

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
    {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1); // inversion de deux lettres
    }
  return d[a.length][b.length];
}

/** Retire un article en tête (« le », « l'avion », « el auto »). Renvoie [article, reste]. */
function splitArticle(s, list) {
  for (const a of list) {
    if (a.endsWith("'") && s.startsWith(a)) return [a, s.slice(a.length).trim()];
    if (s.startsWith(a + " ")) return [a, s.slice(a.length + 1).trim()];
  }
  return [null, s];
}

function checkWord(item, answer) {
  const why = wrapWhy(item.why);
  const u0 = normalize(answer).replace(/[.!?¡¿]/g, "").trim();
  const correct = item.lang === "es" && item.art ? `${item.art} ${item.a[0]}` : item.a[0];
  if (!u0) return { ok: false, correct, html: why };
  if (item.lang === "fr") {
    const [, u] = splitArticle(u0, FR_ARTICLES);
    for (const a of item.a) {
      const [, t] = splitArticle(normalize(a), FR_ARTICLES);
      if (u === t || stripAccents(u) === stripAccents(t)) return { ok: true, correct, html: item.a.length > 1 ? `<p>Sentidos posibles: ${item.a.join(", ")}.</p>` : "" };
    }
    for (const a of item.a) {
      const [, t] = splitArticle(normalize(a), FR_ARTICLES);
      const tol = t.length >= 12 ? 2 : t.length >= 5 ? 1 : 0;
      if (tol && lev(stripAccents(u), stripAccents(t)) <= tol)
        return { ok: true, correct, html: `<p>Aceptado, pero se escribe «${a}».</p>` };
    }
    return { ok: false, correct, html: `<p>Sentido: ${item.a.join(", ")}.</p>${why}` };
  }
  // Réponse en espagnol
  const [art, u] = splitArticle(u0, ES_ARTICLES);
  const others = item.a.length > 1 ? `<p>Formas aceptadas: ${item.a.map((x) => `<i lang="fr">${x}</i>`).join(", ")}.</p>` : "";
  for (const a of item.a) {
    const t = normalize(a);
    const [, bare] = splitArticle(t, ES_ARTICLES);
    if (u0 === t || (!item.art && u === bare)) return { ok: true, correct, html: others };
    if (u === t) {
      if (art && item.art && !sameArticle(art, item.art))
        return { ok: false, accentOnly: true, correct, html: `<p>Casi: la palabra está bien, pero el artículo es <b lang="fr">${item.art}</b>${item.g === "f" ? " (femenino)" : item.g === "m" ? " (masculino)" : ""}.</p>${why}` };
      return { ok: true, correct, html: "" };
    }
  }
  for (const a of item.a) {
    const t = stripAccents(normalize(a));
    if (stripAccents(u0) === t || stripAccents(u) === t)
      return { ok: false, accentOnly: true, correct, html: `<p>Casi: solo falta o sobra un acento escrito.</p>${why}` };
  }
  return { ok: false, correct, html: `<p>Se esperaba: <b lang="fr">${diffHtml(u, normalize(item.a[0]))}</b></p>${why}` };
}

const wrapWhy = (w) => (!w ? "" : w.startsWith("<") ? w : `<p>${w}</p>`);
const plain = (s) => normalize(s).replace(/[.,;:!?¡¿«»"()]/g, "").replace(/\s+/g, " ").trim();

/** Corrige une réponse. Renvoie { ok, accentOnly, correct, html }. */
export function check(item, answer, { lessonLink = "" } = {}) {
  const why = wrapWhy(item.why);
  const link = lessonLink ? `<p>${lessonLink}</p>` : "";
  if (item.t === "T") {
    const cmp = compare(answer, item.a.join("|"));
    const correct = item.a[0];
    if (cmp.ok) return { ok: true, correct, html: item.a.length > 1 ? `<p>Otras respuestas posibles: ${item.a.slice(1).map((x) => `<i lang="fr">${x}</i>`).join(", ")}.</p>` : "" };
    if (cmp.accentOnly) return { ok: false, accentOnly: true, correct, html: `<p>Casi: solo están mal los acentos.</p>${why}${link}` };
    const shown = cmp.user ? `<p>Se esperaba: <b lang="fr">${diffHtml(cmp.user, cmp.matched)}</b></p>` : "";
    return { ok: false, correct, html: shown + why + link };
  }
  if (item.t === "Q") {
    const ok = Number(answer) === item.c;
    return { ok, correct: item.o[item.c], html: ok ? "" : why + link };
  }
  if (item.t === "O") {
    const u = plain(answer);
    const ok = item.a.some((s) => plain(s) === u);
    return { ok, correct: item.a[0], html: ok ? (item.a.length > 1 ? `<p>También se puede: <i lang="fr">${item.a.slice(1).join(" / ")}</i></p>` : "") : why + link };
  }
  if (item.t === "W") {
    const r = checkWord(item, answer);
    if (!r.ok && lessonLink) r.html += `<p>${lessonLink}</p>`;
    return r;
  }
  if (item.t === "V") {
    const ok = (answer === "true") === item.v;
    return { ok, correct: item.v ? "Verdadero" : "Falso", html: (ok ? "" : "") + why + (ok ? "" : link) };
  }
  return { ok: false, correct: "", html: "" };
}

/** Phrase à afficher dans le titre de l'exercice, avec le trou remplacé par un champ. */
function withBlank(q, field) {
  const [before, after = ""] = q.split("___");
  return [before, field, after];
}

/**
 * Affiche un exercice.
 * @param opts.onAnswer(answer, res) appelé une fois la réponse donnée
 * @param opts.test si vrai, pas de correction immédiate
 */
export function render(item, opts) {
  const { accentKeys = [], speak, speakSeq, test = false, lessonLink = "", onAnswer } = opts;
  // Question à écouter (item.listen = texte, ou liste de textes lus à la suite).
  const listenBlock = () => {
    if (!item.listen) return null;
    const play = () => (Array.isArray(item.listen) ? speakSeq?.(item.listen, 650) : speak?.(item.listen));
    play();
    return h("div", { class: "listen-wrap" }, h("button", { class: "listen-btn", type: "button", onclick: play, "aria-label": "Escuchar de nuevo" }, icon("speaker"), h("span", {}, Array.isArray(item.listen) ? "Escuchar las dos palabras" : "Escuchar de nuevo")));
  };
  const wrap = h("div", { class: "exercise" });
  const add = (...kids) => wrap.append(...kids.flat().filter((k) => k != null && k !== false));
  const out = h("div");
  let answered = false;

  const finish = (answer) => {
    if (answered) return;
    answered = true;
    const res = check(item, answer, { lessonLink });
    onAnswer(answer, res, out);
  };

  if (item.t === "T") {
    const input = answerInput();
    input.classList.add("inline");
    const submit = h("button", { class: "btn", type: "button" }, test ? "Listo" : "Verificar");
    const go = () => {
      if (answered) return;
      input.readOnly = true;
      const res = check(item, input.value, { lessonLink });
      input.classList.add(res.ok ? "is-ok" : "is-ko");
      submit.remove();
      answered = true;
      onAnswer(input.value, res, out);
    };
    submit.addEventListener("click", go);
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    add(
      item.fr ? h("p", { class: "item-context" }, item.fr) : null,
      h("p", { class: "phrase", lang: "es" }, withBlank(item.q, input)),
      accentBar(input, accentKeys),
      h("div", { class: "actions" }, submit),
      out
    );
    setTimeout(() => input.focus({ preventScroll: true }), 30);
    return wrap;
  }

  if (item.t === "W") {
    const input = answerInput(item.lang === "es" ? "En francés" : "En español");
    input.setAttribute("lang", item.lang);
    const submit = h("button", { class: "btn", type: "button" }, test ? "Listo" : "Verificar");
    const go = () => {
      if (answered) return;
      input.readOnly = true;
      const res = check(item, input.value, { lessonLink });
      input.classList.add(res.ok ? "is-ok" : "is-ko");
      submit.remove();
      answered = true;
      onAnswer(input.value, res, out);
    };
    submit.addEventListener("click", go);
    input.addEventListener("keydown", (e) => e.key === "Enter" && go());
    add(
      h("p", { class: "item-context" }, item.context || (item.lang === "es" ? "Escribí en francés (con el artículo si es un sustantivo):" : "Escribí en español:")),
      item.listen ? listenBlock() : h("p", { class: "item-verb" }, h("span", { class: item.lang === "es" ? "big" : "big es", lang: item.lang === "es" ? "fr" : "es" }, item.prompt), item.lang === "fr" && speak ? h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar", onclick: () => speak(item.prompt) }, icon("speaker")) : null),
      item.hint ? h("p", { class: "small muted" }, item.hint) : null,
      input,
      item.lang === "es" ? accentBar(input, accentKeys) : null,
      h("div", { class: "actions" }, submit),
      out
    );
    setTimeout(() => input.focus({ preventScroll: true }), 30);
    return wrap;
  }

  if (item.t === "S") {
    const area = h("textarea", { class: "answer area", rows: 3, lang: item.lang, autocomplete: "off", autocapitalize: "sentences", spellcheck: "true", placeholder: item.lang === "fr" ? "Tu traducción al español" : "Ta traduction" });
    const reveal = h("button", { class: "btn", type: "button" }, "Ver la traducción propuesta");
    const zone = h("div");
    reveal.addEventListener("click", () => {
      if (answered) return;
      area.readOnly = true;
      reveal.remove();
      const grade = (ok) => {
        if (answered) return;
        answered = true;
        fill(zone, h("p", { class: "self-ref" }, h("span", { class: "small muted" }, "Traducción propuesta"), h("span", { class: "self-text", lang: item.lang }, item.ref)));
        onAnswer(area.value, { ok, self: true, correct: item.ref, html: "" }, out);
      };
      fill(
        zone,
        h("p", { class: "self-ref" }, h("span", { class: "small muted" }, "Traducción propuesta"), h("span", { class: "self-text", lang: item.lang }, item.ref)),
        h("p", { class: "small muted" }, "¿Dice lo mismo que tu traducción? Las palabras pueden ser otras."),
        h("div", { class: "actions" }, h("button", { class: "btn secondary", type: "button", onclick: () => grade(false) }, "A repasar"), h("button", { class: "btn", type: "button", onclick: () => grade(true) }, "Estaba bien"))
      );
    });
    add(
      h("p", { class: "item-context" }, item.context || "Traducí la frase al español:"),
      h("p", { class: "phrase", lang: "es" }, item.prompt, speak ? h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar", onclick: () => speak(item.prompt) }, icon("speaker")) : null),
      area,
      h("div", { class: "actions" }, reveal),
      zone,
      out
    );
    setTimeout(() => area.focus({ preventScroll: true }), 30);
    return wrap;
  }

  if (item.t === "Q") {
    const qLang = item.qLang || "es";
    const sentence = (item.q || "").includes("___") ? withBlank(item.q, h("span", { class: "blank" }, "…")) : [item.q];
    const opts2 = h(
      "div",
      { class: "options" },
      item.o.map((o, k) =>
        h(
          "button",
          {
            class: `option${(item.oLang || "es") === "es" ? " es-option" : ""}`,
            type: "button",
            lang: item.oLang || "es",
            onclick: (e) => {
              if (answered) return;
              opts2.querySelectorAll(".option").forEach((b, j) => {
                if (!test && j === item.c) b.classList.add("is-ok");
              });
              if (test) e.currentTarget.classList.add("picked");
              else if (k !== item.c) e.currentTarget.classList.add("is-ko");
              finish(String(k));
            },
          },
          o
        )
      )
    );
    add(
      item.fr ? h("p", { class: "item-context" }, item.fr) : null,
      listenBlock(),
      item.q ? h("p", { class: qLang === "es" ? "phrase" : "phrase fr-prompt", lang: qLang }, sentence, qLang === "es" && speak && item.say ? h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar", onclick: () => speak(item.say) }, icon("speaker")) : null) : null,
      opts2,
      out
    );
    return wrap;
  }

  if (item.t === "O") {
    // Étiquettes sans ponctuation ; minuscule en début de phrase (les noms propres gardent leur majuscule).
    let start = true;
    const tokens = item.a[0].split(" ").map((raw) => {
      const w = raw.replace(/[¿¡?!.,;:«»"]/g, "");
      const shown = start ? w.charAt(0).toLowerCase() + w.slice(1) : w;
      start = /[.?!]$/.test(raw);
      return shown;
    }).filter(Boolean);
    const tiles = shuffle(tokens.map((w, i) => ({ w, i })));
    if (tiles.every((t, k) => t.i === k) && tiles.length > 1) tiles.reverse();
    const line = h("div", { class: "order-line", "aria-label": "Tu frase" });
    const bank = h("div", { class: "order-bank" });
    const picked = [];
    const draw = () => {
      line.replaceChildren(...picked.map((t, k) => h("button", { class: "tile on", type: "button", lang: "es", onclick: () => { if (answered) return; picked.splice(k, 1); draw(); } }, t.w)));
      if (!picked.length) line.append(h("span", { class: "order-hint" }, "Tocá las palabras en orden."));
      bank.replaceChildren(
        ...tiles.map((t) =>
          h("button", { class: "tile", type: "button", lang: "es", disabled: picked.includes(t), onclick: () => { if (answered) return; picked.push(t); draw(); } }, t.w)
        )
      );
    };
    draw();
    const submit = h("button", { class: "btn", type: "button" }, test ? "Listo" : "Verificar");
    submit.addEventListener("click", () => {
      if (answered || !picked.length) return;
      const ans = picked.map((t) => t.w).join(" ");
      const res = check(item, ans, { lessonLink });
      line.classList.add(res.ok ? "is-ok" : "is-ko");
      submit.remove();
      answered = true;
      onAnswer(ans, res, out);
    });
    add(h("p", { class: "item-context" }, "Ordená las palabras:"), item.fr ? h("p", { class: "lead" }, `«${item.fr}»`) : null, line, bank, h("div", { class: "actions" }, submit), out);
    return wrap;
  }

  if (item.t === "V") {
    const b = (val, label) =>
      h(
        "button",
        {
          class: "option", type: "button",
          onclick: (e) => {
            if (answered) return;
            if (!test) e.currentTarget.classList.add(String(item.v) === val ? "is-ok" : "is-ko");
            else e.currentTarget.classList.add("picked");
            finish(val);
          },
        },
        label
      );
    add(h("p", { class: "item-context" }, "¿Verdadero o falso?"), h("p", { class: "statement", html: item.q }), h("div", { class: "options two" }, b("true", "Verdadero"), b("false", "Falso")), out);
    return wrap;
  }
  return wrap;
}

/** Bloc de correction affiché après la réponse (hors test). */
export function feedback(item, res, speak, answer) {
  const full = item.full || (item.t === "O" ? item.a[0] : null);
  return h(
    "div",
    { class: `feedback ${res.ok ? "ok" : "ko"}`, role: "status" },
    h("p", { class: "feedback-title" }, res.self ? (res.ok ? "Bien visto" : "A repasar") : res.ok ? "Correcto" : res.accentOnly ? "Casi" : "No del todo"),
    full
      ? h("p", { class: "feedback-answer" }, es(full, "sentence"), speak ? h("button", { class: "icon-btn small", type: "button", "aria-label": "Escuchar la frase", onclick: () => speak(full) }, icon("speaker")) : null)
      : h("p", { class: "feedback-answer" }, h("b", {}, res.correct)),
    item.t === "S" ? null : trLine(item.tr, chosenTr(item, res, answer)),
    res.html ? h("div", { class: "feedback-text", html: res.html }) : null
  );
}

/** Traduction du mauvais choix, pour voir ce qu'on a confondu. */
export const chosenTr = (item, res, answer) => (!res.ok && item.t === "Q" && item.oTr ? item.oTr[Number(answer)] : null);
