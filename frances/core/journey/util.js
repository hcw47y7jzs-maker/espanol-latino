// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Aides communes aux chemins des modules (fabrication des écrans d'une étape).

import { shuffle } from "../check.js";

export const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

/** Découpe une liste en paquets de n ; un reste trop petit rejoint le paquet précédent. */
export function chunk(list, n, min = Math.ceil(n / 2)) {
  const out = [];
  for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n));
  if (out.length > 1 && out[out.length - 1].length < min) out[out.length - 2].push(...out.pop());
  return out;
}

/** Exercice « associer les paires » : garde des paires sans ambiguïté des deux côtés. */
export function match(pairs, max = 5) {
  const L = new Set(), R = new Set(), p = [];
  for (const [a, b, say] of pairs) {
    const x = a.toLowerCase(), y = b.toLowerCase();
    if (L.has(x) || R.has(y) || p.length >= max) continue;
    L.add(x);
    R.add(y);
    p.push([a, b, say || a]);
  }
  return p.length >= 3 ? { t: "M", p, tr: p.map(([a, b]) => `${a}: ${b}`) } : null;
}

/** Phrase à remettre dans l'ordre, si elle s'y prête (4 à 10 mots, une seule phrase, pas de dialogue). */
export function order(es, fr, extra = {}) {
  const n = es.split(" ").length;
  if (n < 3 || n > 10 || /[—«»]|[.?!…] \S/.test(es)) return null;
  return { t: "O", a: [es], fr, tr: fr, full: es, ...extra };
}

/** Répartit les exercices entre les cartes : une carte, une ou deux questions, une carte… */
export function weave(cards, items, per = 1) {
  const out = [], q = items.filter(Boolean).slice();
  for (const c of cards) out.push(c, ...q.splice(0, per));
  return [...out, ...q];
}

/** Exercices ratés par le passé et pas encore rattrapés, les plus ratés d'abord. */
export const weakIds = (stats, n = 2) =>
  shuffle(Object.entries(stats).filter(([, s]) => s.ko > s.ok))
    .sort((a, b) => b[1].ko - b[1].ok - (a[1].ko - a[1].ok))
    .slice(0, n)
    .map(([id]) => id);

const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
/** *mot* -> italique dans la langue étudiée. */
export const inline = (s) => esc(s || "").replace(/\*([^*]+)\*/g, "<i lang=\"fr\">$1</i>");
/** [mot] -> mot surligné. */
export const marked = (s) => esc(s || "").replace(/\[([^\]]+)\]/g, "<mark>$1</mark>");
export { esc };

/** Marque un mot ou un groupe dans une phrase (sans tenir compte de la casse). */
export function highlight(sentence, span) {
  const i = sentence.toLowerCase().indexOf((span || "").toLowerCase());
  return !span || i < 0 ? sentence : `${sentence.slice(0, i)}[${sentence.slice(i, i + span.length)}]${sentence.slice(i + span.length)}`;
}
