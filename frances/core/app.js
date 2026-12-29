// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Point d'entrée : charge le pack de langue, le stockage, puis les modules.

import * as store from "./store.js";
import * as audio from "./audio.js";
import * as timer from "./timer.js";
import * as journey from "./journey/index.js";
import * as ai from "./ai.js";
import { route, start } from "./router.js";
import { setArticles } from "./exercise.js";
import { h, topbar, toast, segmented } from "./ui.js";

const PACK_ID = "fr-FR";
const base = `./packs/${PACK_ID}/`;

const cache = {};
async function loadJSON(path) {
  if (!cache[path]) cache[path] = fetch(base + path).then((r) => {
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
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
        toast("Dejá activada al menos una opción.");
        return;
      }
      s.set(key, input.checked);
    });
    return h("label", { class: "row toggle" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, label), h("span", { class: "row-sub" }, hint)), input);
  };

  const voiceList = audio.voices();
  const voiceSel = h(
    "select",
    { class: "select", "aria-label": "Voz" },
    voiceList.length ? voiceList.map((v) => h("option", { value: v.voiceURI, selected: v.voiceURI === s.get("settings/voice") }, `${v.name} (${v.lang})`)) : h("option", {}, "Voz predeterminada del celular")
  );
  voiceSel.addEventListener("change", () => {
    s.set("settings/voice", voiceSel.value);
    audio.speak("Bonjour, comment ça va ?");
  });

  const speeds = [{ id: 1, label: "Normal" }, { id: 0.9, label: "Un poco lenta" }, { id: 0.75, label: "Lenta" }];
  const speedWrap = h("div");
  const drawSpeed = () =>
    speedWrap.replaceChildren(
      segmented(speeds, s.get("settings/playbackRate", 0.9), (id) => {
        s.set("settings/playbackRate", id);
        drawSpeed();
        audio.speak("Bonjour, comment ça va ?");
      }, { label: "Velocidad de lectura" })
    );
  drawSpeed();

  const fileInput = h("input", { type: "file", accept: "application/json", class: "visually-hidden", id: "import-file" });
  fileInput.addEventListener("change", async () => {
    const f = fileInput.files[0];
    if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data.app || data.app !== "apprendre") throw new Error();
      s.restore(data.data);
      toast("Copia restaurada.");
      setTimeout(() => location.reload(), 600);
    } catch {
      toast("Este archivo no es una copia de la app.");
    }
  });

  const persisted = h("span", { class: "row-sub" }, "Verificando…");
  s.isPersisted().then((p) => (persisted.textContent = p ? "Protegidos: el celular no los va a borrar." : "Acordate de exportar una copia cada tanto."));

  return h(
    "main",
    { class: "screen", style: { "--band": "#1F2347" } },
    topbar({ title: "Ajustes", color: "#1F2347", lang: "fr" }),
    h(
      "section",
      { class: "sheet" },
      hasVos ? h("h2", { class: "section-title" }, "Tratamiento") : null,
      !hasVos ? null : h("div", { class: "rows" },
        toggle("settings/vos", "Practicar el tu", "La forma para amigos, familia y chicos."),
        toggle("settings/tu", "Practicar el vous", "La forma de respeto y del plural.")
      ),
      h("h2", { class: "section-title" }, "Voz y sonidos"),
      h("div", { class: "rows" },
        toggle("settings/sounds", "Sonidos de acierto y error", "Las notitas durante las etapas."),
        audio.recordedCount()
          ? h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, `${ctx.pack.voice.name}, voz ${ctx.pack.voice.origin}`), h("span", { class: "row-sub" }, `${audio.recordedCount().toLocaleString("es-AR")} grabaciones. Se descargan cuando las escuchás y después quedan disponibles sin conexión.`)))
          : h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Grabaciones en preparación"), h("span", { class: "row-sub" }, "Mientras tanto, la app lee con una voz de tu celular."))),
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Velocidad"), h("span", { class: "row-sub" }, "Hace más lentas las grabaciones sin cambiar el tono de la voz."))),
        h("div", { class: "row" }, speedWrap),
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Voz de repuesto"), h("span", { class: "row-sub" }, "Se usa para los pocos textos sin grabación."))),
        h("div", { class: "row" }, voiceSel)
      ),
      h("h2", { class: "section-title" }, "Corrección con IA"),
      aiSettings(),
      h("h2", { class: "section-title" }, "Mis datos"),
      h("div", { class: "rows" },
        h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Guardados en este celular"), persisted)),
        h("button", {
          class: "row row-btn", type: "button",
          onclick: () => {
            const data = Object.fromEntries(Object.entries(s.dump()).filter(([k]) => !k.startsWith("secret/")));
            const blob = new Blob([JSON.stringify({ app: "apprendre", date: new Date().toISOString(), data })], { type: "application/json" });
            const a = h("a", { href: URL.createObjectURL(blob), download: `apprendre-copia-${new Date().toLocaleDateString("sv-SE")}.json` });
            document.body.append(a); a.click(); a.remove();
          },
        }, "Exportar una copia"),
        h("label", { class: "row row-btn", for: "import-file" }, "Restaurar una copia"),
        fileInput
      ),
      h("p", { class: "fineprint" }, `Versión ${window.APP_VERSION || "dev"}. Tipografías Alegreya y Alegreya Sans (Huerta Tipográfica, Argentina), licencia SIL OFL. ${ctx.pack.voice?.credit || ""}.`)
    )
  );
}

// Clé Groq : saisie, vérification. Elle reste sur le téléphone et n'entre pas dans les sauvegardes.
function aiSettings() {
  const input = h("input", { class: "answer key-input", type: "password", placeholder: "gsk_…", autocomplete: "off", autocapitalize: "off", autocorrect: "off", spellcheck: "false", value: ai.getKey(), "aria-label": "Clave de Groq" });
  const status = h("span", { class: "row-sub" }, ai.hasKey() ? "Hay una clave guardada en este celular." : "Todavía no hay clave: el micrófono funciona, pero sin corrección automática.");
  const save = async () => {
    const k = input.value.trim();
    if (!k) { ai.setKey(""); status.textContent = "Clave borrada."; return; }
    status.textContent = "Verificando la clave…";
    try {
      const r = await ai.checkKey(k);
      ai.setKey(k);
      status.textContent = r.whisper ? `Clave válida: reconocimiento de voz (${r.whisper})${r.chat ? " y explicaciones" : ""} activados.` : "Clave válida, pero esta cuenta no tiene ningún modelo Whisper disponible.";
      toast("Clave guardada.");
    } catch (e) {
      status.textContent = e.message;
    }
  };
  return h(
    "div",
    { class: "rows" },
    h("div", { class: "row" }, h("span", { class: "row-text" }, h("span", { class: "row-title" }, "Clave de Groq (gratis)"), h("span", { class: "row-sub" }, "Para corregir tu pronunciación con el micrófono y explicarte los errores. Creala en console.groq.com, sin tarjeta. Queda en este celular y nunca va en las copias."))),
    h("div", { class: "row key-row" }, input),
    h("div", { class: "row" }, status),
    h("div", { class: "row key-actions" }, h("button", { class: "btn", type: "button", onclick: save }, "Guardar y verificar"), h("a", { class: "btn ghost", href: "https://console.groq.com/keys", target: "_blank", rel: "noopener" }, "Crear una clave"))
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
        h("span", {}, "Hay una versión nueva de la app."),
        h("button", { class: "btn small", type: "button", onclick: () => w.postMessage("skipWaiting") }, "Actualizar")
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
  document.getElementById("app").innerHTML = `<main class="screen"><section class="sheet"><p class="lead">La app no pudo arrancar: ${e.message}. Recargá la página; si sigue igual, anotá este mensaje.</p></section></main>`;
});
