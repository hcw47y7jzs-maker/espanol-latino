// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Carte « Répéter au micro » : écouter le modèle, parler, recevoir la correction.
// Avec une clé Groq : Whisper transcrit, diagnose() repère les sons à retravailler, puis un modèle
// de langage explique l'erreur en français. Sans clé : on se réécoute et on s'évalue soi-même.

import { h, icon, fill, es, trLine } from "../../core/ui.js";
import * as REC from "../../core/recorder.js";
import { diagnose, TIPS } from "./diagnose.js";

const md = (s) => s.replace(/\*([^*]+)\*/g, "<i lang=\"fr\">$1</i>");

/**
 * @param item  { target, kind:"mot"|"phrase", syl?, st?, fr? }
 * @param o     { C, lessonTitle(id), onResult({ok, score, self}), compact }
 */
export function renderSpeak(item, { C, lessonTitle = () => "", onResult = () => {} }) {
  const wrap = h("div", { class: "speak" });
  const aiOn = C.ai.hasKey();
  let lastRec = null, lastUrl = null, busy = false, controller = null, attempts = 0;

  const targetView =
    item.kind === "palabra" && item.syl
      ? h("p", { class: "speak-target", lang: "es" }, item.syl.map((s, i) => h("span", { class: i === item.st ? "syl stress" : "syl" }, s)).reduce((a, x, i) => (i ? [...a, h("span", { class: "syl-dot" }, "·"), x] : [x]), []))
      : h("p", { class: "speak-target phrase-target", lang: "es" }, item.target);

  const listen = (rate) => C.audio.speak(item.target, rate ? { rate } : {});

  const meter = h("span", { class: "mic-meter" });
  const micLabel = h("span", { class: "mic-label" }, "Tocá y hablá");
  const mic = h("button", { class: "mic-btn", type: "button", "aria-label": "Hablar al micrófono" }, icon("mic"), meter);
  const result = h("div", { class: "speak-result", "aria-live": "polite" });

  mic.addEventListener("click", async () => {
    if (busy && controller) { controller.stop(); return; }
    if (busy) return;
    if (!REC.supported()) return fill(result, h("p", { class: "speak-msg" }, "Este navegador no permite grabar con el micrófono."));
    busy = true;
    C.audio.stop();
    mic.classList.add("on");
    micLabel.textContent = "Te escucho… (tocá para parar)";
    fill(result);
    try {
      controller = REC.record({
        maxMs: item.kind === "palabra" ? 4000 : 12000,
        silenceMs: item.kind === "palabra" ? 800 : 1200,
        onLevel: (l) => meter.style.setProperty("--lvl", l.toFixed(2)),
      });
      const rec = await controller.done;
      controller = null;
      mic.classList.remove("on");
      meter.style.setProperty("--lvl", 0);
      if (lastUrl) URL.revokeObjectURL(lastUrl);
      lastRec = rec;
      lastUrl = URL.createObjectURL(rec.blob);
      if (!rec.speech) {
        micLabel.textContent = "Tocá y hablá";
        fill(result, h("p", { class: "speak-msg" }, "No escuché nada. Hablá un poco más fuerte, cerca del celular."));
        busy = false;
        return;
      }
      attempts++;
      if (aiOn) await evaluate(rec);
      else selfCheck();
    } catch (e) {
      mic.classList.remove("on");
      const denied = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      fill(result, h("p", { class: "speak-msg" }, denied ? "El acceso al micrófono está bloqueado. Autorizalo cuando el celular lo pida (o en los ajustes del navegador) y probá de nuevo." : `El micrófono no pudo arrancar (${e?.message || e}).`));
    }
    micLabel.textContent = "Tocá para probar de nuevo";
    busy = false;
  });

  // Une fois la réponse donnée, la traduction rejoint la correction.
  const before = item.fr ? h("p", { class: "small muted" }, item.fr) : null;
  const meaning = () => { before?.remove(); return trLine(item.tr || item.fr); };

  const playMine = () => {
    if (!lastUrl) return;
    C.audio.stop();
    new Audio(lastUrl).play().catch(() => {});
  };
  const compareBtns = () =>
    h("div", { class: "speak-compare" },
      h("button", { class: "btn secondary", type: "button", onclick: playMine }, icon("play"), " Mi voz"),
      h("button", { class: "btn secondary", type: "button", onclick: () => listen() }, icon("speaker"), " El modelo")
    );

  function selfCheck() {
    fill(
      result,
      h("p", { class: "speak-msg" }, "Escuchate y después escuchá el modelo. ¿Tu pronunciación se parece?"),
      compareBtns(),
      h("div", { class: "actions" },
        h("button", { class: "btn secondary", type: "button", onclick: () => grade(false) }, "A mejorar"),
        h("button", { class: "btn", type: "button", onclick: () => grade(true) }, "Bien pronunciado")
      ),
      h("p", { class: "small muted" }, "Para una corrección automática, agregá tu clave gratis de Groq en Ajustes.")
    );
    const grade = (ok) => {
      fill(result, h("p", { class: `speak-verdict ${ok ? "ok" : "ko"}` }, ok ? "Anotado: bien pronunciado." : "Anotado: a mejorar."), meaning(), compareBtns());
      onResult({ ok, score: ok ? 1 : 0, self: true });
    };
  }

  async function evaluate(rec) {
    fill(result, h("p", { class: "speak-msg" }, h("span", { class: "spinner" }), " Analizando tu pronunciación…"));
    let tr;
    try {
      tr = await C.ai.transcribe(rec, { prompt: item.kind === "palabra" ? "Un mot en français." : "" });
    } catch (e) {
      fill(result, h("p", { class: "speak-msg" }, e.message), compareBtns());
      return;
    }
    if (!tr.text || tr.noSpeech > 0.7) {
      fill(result, h("p", { class: "speak-msg" }, "No entendí ninguna palabra. Probá de nuevo articulando, sin ruido alrededor."), compareBtns());
      return;
    }
    const d = diagnose(item.target, tr.text);
    const verdict = d.ok ? "¡Bien pronunciado!" : d.score >= 0.75 ? "¡Casi!" : "A mejorar";
    const cls = d.ok ? "ok" : d.score >= 0.75 ? "almost" : "ko";
    const cats = Object.keys(d.cats);
    const explain = h("div", { class: "speak-ai" });
    fill(
      result,
      h("p", { class: `speak-verdict ${cls}` }, verdict),
      h("p", { class: "speak-heard" }, h("span", { class: "small muted" }, "Escuché: "), h("span", { lang: "es", class: "es" }, `«${tr.text}»`)),
      item.kind === "phrase" ? h("p", { class: "speak-words", lang: "es" }, d.words.map((w) => h("span", { class: `sw ${w.ok ? "ok" : "ko"}`, title: w.h ? `se escuchó: ${w.h}` : "no se escuchó" }, w.t))) : null,
      meaning(),
      cats.length
        ? h("div", { class: "speak-tips" }, cats.map((c) => {
            const t = TIPS[c];
            return h("div", { class: "speak-tip" }, h("p", { html: `<b>${t.label[0].toUpperCase() + t.label.slice(1)}</b> : ${md(t.tip)}` }), t.lesson ? h("a", { class: "small", href: `#/pronunciation/lecon/${t.lesson}` }, `Repasar la lección: ${lessonTitle(t.lesson)}`) : null);
          }))
        : null,
      explain,
      compareBtns()
    );
    onResult({ ok: d.ok, score: d.score, attempts });
    if (!d.ok) explainWithAI(d, tr.text, explain);
  }

  async function explainWithAI(d, heard, box) {
    fill(box, h("p", { class: "small muted" }, h("span", { class: "spinner" }), " El profe IA mira tu error…"));
    const labels = Object.keys(d.cats).map((c) => TIPS[c].label).join(", ");
    const wrong = d.words.filter((w) => !w.ok).map((w) => `«${w.t}» se escuchó «${w.h ?? "nada"}»`).join(" ; ");
    try {
      const text = await C.ai.chat([
        { role: "system", content: "Sos un profesor de fonética francesa que ayuda a un argentino de Salta a pronunciar el francés estándar de Francia. Respondé en español rioplatense, con vos, en 2 o 3 frases cortas, sin título ni lista, sin markdown. Explicá qué error de pronunciación hizo probablemente y dale un consejo articulatorio concreto (posición de la lengua, de los labios, del aire por la nariz). Pensá en las dificultades de un hispanohablante: u/ou, e/é/è, eu, vocales nasales, r, z/s, j/ch, v/b, consonantes finales mudas, liaison. Si la diferencia viene seguramente del reconocimiento de voz y no de la pronunciación, decilo simplemente. No corrijas nunca la ortografía." },
        { role: "user", content: `Para decir: «${item.target}». El reconocimiento de voz escuchó: «${heard}». Palabras distintas: ${wrong}. Sonidos en juego según el análisis: ${labels}.` },
      ]);
      fill(box, h("div", { class: "speak-ai-box" }, h("p", { class: "note-title" }, "El profe IA"), h("p", {}, text.replace(/\*\*/g, ""))));
    } catch (e) {
      fill(box, e.code === "rate" ? h("p", { class: "small muted" }, e.message) : null);
    }
  }

  fill(
    wrap,
    h("p", { class: "item-context" }, item.kind === "palabra" ? "Escuchá y repetí la palabra:" : "Escuchá y repetí la frase:"),
    targetView,
    before,
    h("div", { class: "speak-listen" },
      h("button", { class: "btn secondary", type: "button", onclick: () => listen() }, icon("speaker"), " Escuchar"),
      h("button", { class: "btn ghost", type: "button", onclick: () => listen(0.75) }, "Más lento")
    ),
    h("div", { class: "mic-zone" }, mic, micLabel),
    !aiOn ? h("p", { class: "small muted center" }, "Sin clave de Groq, te evaluás vos comparando tu voz con el modelo.") : null,
    result
  );
  return wrap;
}
