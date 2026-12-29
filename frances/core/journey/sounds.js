// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Petits sons de réussite et d'erreur, fabriqués sur place (aucun fichier). Réglage : settings/sounds.
import * as store from "../store.js";
let ac;
function tone(...freqs) {
  if (!store.get("settings/sounds", true)) return;
  try {
    ac ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === "suspended") ac.resume();
    freqs.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      o.connect(g).connect(ac.destination);
      o.start(t);
      o.stop(t + 0.28);
    });
  } catch {}
}
export const good = () => tone(660, 880);
export const pair = () => tone(660);
export const bad = () => tone(220, 165);
export const done = () => tone(523, 659, 784, 1046);
