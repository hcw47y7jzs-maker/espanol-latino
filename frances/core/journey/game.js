// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Points, niveau, série de jours et avancée du voyage. Calculs purs, testés sans écran (tests/game.test.mjs).

export const POINTS = { first: 10, retry: 5, perfect: 20, writing: 30 };
export const REST_PER_WEEK = 2;

export const dayKey = (d = new Date()) => new Date(d).toLocaleDateString("sv-SE");
const shift = (key, n) => {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
};
/** Lundi de la semaine d'un jour. */
export const weekStart = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return shift(key, -((new Date(y, m - 1, d, 12).getDay() + 6) % 7));
};

/**
 * Série de jours : on remonte depuis aujourd'hui. Deux jours sans pratique par semaine
 * (du lundi au dimanche) sont des jours de repos et ne cassent pas la série.
 * Le jour en cours ne compte jamais comme manqué.
 */
export function streak(days, today = dayKey()) {
  const first = Object.keys(days).filter((k) => days[k] > 0).sort()[0];
  if (!first) return 0;
  let n = 0;
  const missed = {};
  for (let k = today; k >= first; k = shift(k, -1)) {
    if (days[k] > 0) n++;
    else if (k !== today) {
      const w = weekStart(k);
      missed[w] = (missed[w] || 0) + 1;
      if (missed[w] > REST_PER_WEEK) break;
    }
  }
  return n;
}

/** Les sept jours de la semaine en cours : done, rest (repos), miss (manqué), todo (aujourd'hui, à faire), future. */
export function week(days, today = dayKey()) {
  const start = weekStart(today);
  const first = Object.keys(days).filter((k) => days[k] > 0).sort()[0] || today;
  let rest = 0;
  return Array.from({ length: 7 }, (_, i) => {
    const key = shift(start, i);
    const pts = days[key] || 0;
    let state = "future";
    if (pts > 0) state = "done";
    else if (key === today) state = "todo";
    else if (key < today) state = key < first ? "none" : ++rest <= REST_PER_WEEK ? "rest" : "miss";
    return { key, pts, state };
  });
}

/** Niveau de voyageur : chaque niveau demande 100 points de plus que le précédent. */
export function level(pts) {
  let n = 1, from = 0, need = 300;
  while (pts >= from + need) { from += need; need += 100; n++; }
  return { n, have: pts - from, need };
}

/** Longueur de la k-ième route (0 = première), en points : courte au début, plus longue ensuite. */
export const legLength = (k) => 1200 + 380 * k;

/** Position dans le voyage de `stops` villes. */
export function trip(pts, stops) {
  let at = 0, left = pts;
  while (at < stops - 1 && left >= legLength(at)) left -= legLength(at++);
  if (at >= stops - 1) return { at: stops - 1, next: null, frac: 1, left: 0 };
  return { at, next: at + 1, frac: left / legLength(at), left: legLength(at) - left };
}

// ---------- Données enregistrées ----------

export function createGame(C) {
  const key = C.key("game");
  const empty = { v: 1, pts: 0, days: {}, done: {} };
  const get = () => C.store.get(key, empty);
  return {
    get,
    isNew: () => !C.store.get(key, null),
    seed(done, pts) {
      C.store.set(key, { ...empty, pts, done });
    },
    isDone: (mod, id) => !!get().done[mod]?.[id],
    doneSet: (mod) => new Set(Object.keys(get().done[mod] || {})),
    /** Termine une étape : points du jour, étape validée. Renvoie l'avant et l'après pour l'animation. */
    finish(mod, ids, pts, acc) {
      const before = get();
      const after = C.store.update(key, empty, (g) => {
        const d = dayKey();
        g.pts += pts;
        g.days[d] = (g.days[d] || 0) + pts;
        g.done[mod] ||= {};
        for (const id of ids) g.done[mod][id] = { ts: Date.now(), acc, n: (g.done[mod][id]?.n || 0) + 1 };
        return g;
      });
      return { before, after };
    },
  };
}
