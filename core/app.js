// Point d'entrée : charge le pack de langue, le stockage, puis les modules.

import * as store from "./store.js";
import * as audio from "./audio.js";
import * as timer from "./timer.js";
import * as journey from "./journey/index.js";
import * as ai from "./ai.js";
import { route, start } from "./router.js";
import { setArticles } from "./exercise.js";
import { h, topbar, toast, segmented } from "./ui.js";

const PACK_ID = "es-419";
const base = `./packs/${PACK_ID}/`;

const cache = {};
async function loadJSON(path) {
  if (!cache[path]) cache[path] = fetch(base + path).then((r) => {
    if (!r.ok) throw new Error(`${path} : ${r.status}`);
    return r.json();
  });
  return cache[path];
}
async function loadText(path) {
  if (!cache[path]) cache[path] = fetch(base + path).then((r) => r.text());
  return cache[path];
}

// La bibliothèque : tous les contenus en accès libre, module par module. Le parcours guidé est dans core/journey/.
const MODULES = {
  verbs: () => import("../modules/verbs/index.js"),
  grammar: () => import("../modules/grammar/index.js"),
  vocab: () => import("../modules/vocab/index.js"),
  expressions: () => import("../modules/expr/index.js"),
  pronunciation: () => import("../modules/pron/index.js"),
  practice: () => import("../modules/practica/index.js"),
};

async function main() {
  await store.init();
  const pack = await (await fetch(base + "pack.json")).json();
  const lang = await import(`../packs/${PACK_ID}/lang.js`);
  if (pack.articles) setArticles(pack.articles);
  await audio.init(base, pack.speechLangs);
  ai.init(store);
  timer.start();

  const ctx = {
    pack, lang, store, audio, ai, loadJSON, loadText,
    key: (k) => `${pack.id}/${k}`,
    prefs: () => ({ tu: store.get("settings/tu", false), vos: store.get("settings/vos", true) }),
  };

  for (const imp of Object.values(MODULES)) (await imp()).register({ ctx, route });
  await journey.init({ ctx, route });
  route("/reglages", () => settings(ctx));

  await start(document.getElementById("app"));
  document.body.classList.add("ready");
  registerSW();
}

// ---------- Réglages ----------

function settings(ctx) {
  const { store: s } = ctx;
  const hasVos = ctx.pack.persons.order.includes("vos");
  const toggle = (key, label, hint) => {
    const input = h("input", { type: "checkbox", checked: s.get(key, key !== "settings/tu") });
    input.addEventListener("change", () => {
      const other = { "settings/tu": "settings/vos", "settings/vos": "settings/tu" }[key] || "none";
      if (!input.checked && other !== "none" && !s.get(other, other !== "settings/tu")) {
        input.checked = true;
        toast("Garde au moins tú ou vos.");
        return;
      }
      s.set(key, input.checked);
    });
    return h("label", { class: "row toggle" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, label), h("span", { class: "row-sub" }, hint)), input);
  };

  const voiceList = audio.voices();
  const voiceSel = h(
    "select",
    { class: "select", "aria-label": "Voix" },
    voiceList.length ? voiceList.map((v) => h("option", { value: v.voiceURI, selected: v.voiceURI === s.get("settings/voice") }, `${v.name} (${v.lang})`)) : h("option", {}, "Voix par défaut de l'appareil")
  );
  voiceSel.addEventListener("change", () => {
    s.set("settings/voice", voiceSel.value);
    audio.speak("Hola, ¿cómo andás?");
  });

  const speeds = [{ id: 1, label: "Normale" }, { id: 0.9, label: "Un peu lente" }, { id: 0.75, label: "Lente" }];
  const speedWrap = h("div");
  const drawSpeed = () =>
    speedWrap.replaceChildren(
      segmented(speeds, s.get("settings/playbackRate", 0.9), (id) => {
        s.set("settings/playbackRate", id);
        drawSpeed();
        audio.speak("Hola, ¿cómo andás?");
      }, { label: "Vitesse de lecture" })
    );
  drawSpeed();

  const fileInput = h("input", { type: "file", accept: "application/json", class: "visually-hidden", id: "import-file" });
  fileInput.addEventListener("change", async () => {
    const f = fileInput.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.app || data.app !== "aprender") throw new Error();
      s.restore(data.data);
      toast("Sauvegarde restaurée.");
      setTimeout(() => location.reload(), 600);
    } catch {
      toast("Ce fichier n'est pas une sauvegarde de l'app.");
    }
  });

  const persisted = h("span", { class: "row-sub" }, "Vérification…");
  s.isPersisted().then((p) => (persisted.textContent = p ? "Protégées : l'appareil ne les effacera pas." : "Pense à exporter une sauvegarde de temps en temps."));

  return h(
    "main",
    { class: "screen", style: { "--band": "#1F2347" } },
    topbar({ title: "Réglages", color: "#1F2347", lang: "fr" }),
    h(
      "section",
      { class: "sheet" },
      hasVos ? h("h2", { class: "section-title" }, "Tutoiement") : null,
      !hasVos ? null : h("div", { class: "rows" },
        toggle("settings/vos", "Travailler le vos", "La forme de Salta et de toute l'Argentine : vos tenés, vos sos."),
        toggle("settings/tu", "Travailler aussi le tú", "La forme du Mexique, du Pérou, de la Colombie : tú tienes. Coupée au départ.")
      ),
      h("h2", { class: "section-title" }, "Voix et sons"),
      h("div", { class: "rows" },
        toggle("settings/sounds", "Sons de réussite et d'erreur", "Les petites notes pendant les étapes."),
        audio.recordedCount()
          ? h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, `${ctx.pack.voice.name}, voix ${ctx.pack.voice.origin === "Argentine" ? "argentine" : ctx.pack.voice.origin}`), h("span", { class: "row-sub" }, `${audio.recordedCount().toLocaleString("fr-FR")} enregistrements. Ils se téléchargent quand tu les écoutes, puis restent disponibles hors connexion.`)))
          : h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Enregistrements en préparation"), h("span", { class: "row-sub" }, "En attendant, l'app lit avec une voix de ton iPhone."))),
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Vitesse"), h("span", { class: "row-sub" }, "Ralentit les enregistrements sans changer la hauteur de la voix."))),
        h("div", { class: "row" }, speedWrap),
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Voix de secours"), h("span", { class: "row-sub" }, "Utilisée pour les rares textes non enregistrés."))),
        h("div", { class: "row" }, voiceSel)
      ),
      h("h2", { class: "section-title" }, "Correction par l'IA"),
      aiSettings(),
      h("h2", { class: "section-title" }, "Mes données"),
      h("div", { class: "rows" },
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Stockées sur ce téléphone"), persisted)),
        h("button", {
          class: "row row-btn", type: "button",
          onclick: () => {
            const data = Object.fromEntries(Object.entries(s.dump()).filter(([k]) => !k.startsWith("secret/")));
            const blob = new Blob([JSON.stringify({ app: "aprender", date: new Date().toISOString(), data })], { type: "application/json" });
            const a = h("a", { href: URL.createObjectURL(blob), download: `aprender-sauvegarde-${new Date().toLocaleDateString("sv-SE")}.json` });
            document.body.append(a); a.click(); a.remove();
          },
        }, "Exporter une sauvegarde"),
        h("label", { class: "row row-btn", for: "import-file" }, "Restaurer une sauvegarde"),
        fileInput
      ),
      h("p", { class: "fineprint" }, `Version ${window.APP_VERSION || "dev"}. Polices Alegreya et Alegreya Sans (Huerta Tipográfica, Argentine), licence SIL OFL. ${ctx.pack.voice?.credit || ""}.`)
    )
  );
}

// Clé Groq : saisie, vérification. Elle reste sur le téléphone et n'entre pas dans les sauvegardes.
function aiSettings() {
  const input = h("input", { class: "answer key-input", type: "password", placeholder: "gsk_…", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", value: ai.getKey(), "aria-label": "Clé Groq" });
  const status = h("span", { class: "row-sub" }, ai.hasKey() ? "Une clé est enregistrée sur ce téléphone." : "Aucune clé pour l'instant : le micro fonctionne, mais sans correction automatique.");
  const save = async () => {
    const k = input.value.trim();
    if (!k) { ai.setKey(""); status.textContent = "Clé retirée."; return; }
    status.textContent = "Vérification de la clé…";
    try {
      const r = await ai.checkKey(k);
      ai.setKey(k);
      status.textContent = r.whisper ? `Clé valide : reconnaissance vocale (${r.whisper})${r.chat ? " et explications" : ""} activées.` : "Clé valide, mais aucun modèle Whisper n'est disponible sur ce compte.";
      toast("Clé enregistrée.");
    } catch (e) {
      status.textContent = e.message;
    }
  };
  return h(
    "div",
    { class: "rows" },
    h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Clé Groq (gratuite)"), h("span", { class: "row-sub" }, "Pour corriger ta prononciation au micro et expliquer tes erreurs. Crée-la sur console.groq.com, sans carte bancaire. Elle reste sur ce téléphone et n'est jamais incluse dans les sauvegardes."))),
    h("div", { class: "row key-row" }, input),
    h("div", { class: "row" }, status),
    h("div", { class: "row key-actions" }, h("button", { class: "btn", type: "button", onclick: save }, "Enregistrer et vérifier"), h("a", { class: "btn ghost", href: "https://console.groq.com/keys", target: "_blank", rel: "noopener" }, "Créer une clé"))
  );
}

// ---------- Mises à jour (service worker) ----------

function registerSW() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    const offer = (w) => {
      const bar = h(
        "div",
        { class: "update-bar", role: "status" },
        h("span", {}, "Une nouvelle version de l'app est prête."),
        h("button", { class: "btn small", type: "button", onclick: () => w.postMessage("skipWaiting") }, "Mettre à jour")
      );
      document.body.append(bar);
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      w?.addEventListener("statechange", () => {
        if (w.state === "installed" && navigator.serviceWorker.controller) offer(w);
      });
    });
    setInterval(() => reg.update(), 60 * 60 * 1000);
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
}

main().catch((e) => {
  console.error(e);
  document.getElementById("app").innerHTML = `<main class="screen"><section class="sheet"><p class="lead">L'app n'a pas pu démarrer : ${e.message}. Recharge la page ; si le problème continue, note ce message.</p></section></main>`;
});
