// Panneau qui monte du bas : leçon complète, texte à relire, confirmation.
import { h } from "../ui.js";
import { render as md } from "../md.js";

export function sheet(content, { button = "Fermer", onOk = null, color, ink, dark, cancel = null } = {}) {
  const prev = document.activeElement;
  const close = (ok) => { box.remove(); prev?.focus?.({ preventScroll: true }); if (ok) onOk?.(); };
  const go = h("button", { class: "j-go", type: "button", onclick: () => close(true) }, button);
  const box = h(
    "div",
    { class: "j-sheet", style: { "--band": color || "#1F2347", "--band-ink": ink || "#fff", "--dark": dark || "#0F1230" }, onclick: (e) => e.target === box && close(false), onkeydown: (e) => e.key === "Escape" && close(false) },
    h("div", { role: "dialog", "aria-modal": "true" }, content, h("div", { class: "j-sheet-foot" }, go, cancel ? h("button", { class: "j-tx", type: "button", onclick: () => close(false) }, cancel) : null))
  );
  document.body.append(box);
  addEventListener("hashchange", () => box.remove(), { once: true });
  go.focus({ preventScroll: true });
  return box;
}

const DIR = { grammar: "grammar", verbs: "verbs", pronunciation: "pron" };

/** Ouvre une leçon complète (« /grammar/lecon/a1-hay ») par-dessus l'écran en cours. */
export async function lessonSheet(C, route, theme = {}) {
  const m = route.replace(/^#/, "").match(/^\/(\w+)\/lecon\/([\w-]+)$/);
  if (!m || !DIR[m[1]]) return false;
  const text = await C.loadText(`lessons/${DIR[m[1]]}/${m[2]}.md`);
  const prose = h("article", { class: "prose", html: md(text, "es") });
  prose.querySelectorAll("i[lang=es]").forEach((el) => {
    el.classList.add("say");
    el.addEventListener("click", () => C.audio.speak(el.textContent));
  });
  sheet([h("p", { class: "hint" }, "Touche un exemple en espagnol pour l'écouter."), prose], { button: "Revenir à l'étape", ...theme });
  return true;
}
