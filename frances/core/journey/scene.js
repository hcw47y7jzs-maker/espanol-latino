// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// El paisaje francés: colinas, lavanda, cipreses y la torre Eiffel al fondo. Hecho a partir de core/journey/scene.js.

const ROAD = "M-20 262 C60 262 70 214 140 218 S230 262 300 232 S372 196 420 204";
export const BUS = '<g transform="translate(-25 -31)"><rect y="4" width="50" height="23" rx="6" fill="#23709D"/><path d="M4 9h30v8H4ZM37 9h9l3 8H37Z" fill="#CDEFFC"/><path d="M0 19h50v3H0Z" fill="#fff"/><path d="M8 0h22v4H8Z" fill="#B42833"/><path d="M13 9v8M23 9v8" stroke="#23709D" stroke-width="2"/><circle cx="12" cy="27" r="5.5" fill="#1F2347"/><circle cx="39" cy="27" r="5.5" fill="#1F2347"/><circle cx="12" cy="27" r="2" fill="#fff"/><circle cx="39" cy="27" r="2" fill="#fff"/></g>';
const town = (x, y, f) => `<g transform="translate(${x} ${y})"><path d="M0 0v-15h14V0Zm16 0v-24h13V0Zm15 0v-13h14V0Z" fill="#fff"/><path d="M-2-15 7-22l9 7Zm16-9 8.5-9 8.5 9Zm16 11 8-6 8 6Z" fill="${f}"/><path d="M5-9h4v9H5Zm15-9h5v6h-5Zm15 9h5v9h-5Z" fill="#1F2347"/></g>`;
const tree = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0v-6M0-6c-7-3-7-14 0-34 7 20 7 31 0 34Z" fill="#165A40" stroke="#165A40" stroke-width="3" stroke-linejoin="round"/>`;
const tower = '<path d="M250 192c8-14 11-34 13-62h4c2 28 5 48 13 62h-8c-2-7-5-9-7-9s-5 2-7 9Zm8-22h14M261 152h8M265 130v-10" fill="#1F2347" stroke="#1F2347" stroke-width="3" stroke-linecap="round"/>';

export const scene = () => `<svg class="j-scene" viewBox="0 0 400 372" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="308" cy="160" r="38" fill="#FFD257"/><path d="M0 206c50-34 96-34 150-14s90 16 140-6 80-18 110-8V372H0Z" fill="#8CCBE4"/>${tower}<path d="M0 222c40-26 74-22 104-6s58 4 92-10 66 2 98 6 70-22 106-8v170H0Z" fill="#6A4C9C"/><path d="M0 240c60-16 96-30 150-24s90 24 150 6 70-20 100-20v170H0Z" fill="#E9A820"/><path d="M0 286c70 6 120-26 190-14s130 0 210-18v120H0Z" fill="#237A59"/>${town(22, 238, "#B42833")}${town(334, 196, "#23709D")}<path class="j-road" d="${ROAD}" fill="none" stroke="#1F2347" stroke-width="15"/><path d="${ROAD}" fill="none" stroke="#FFD257" stroke-width="2.5" stroke-dasharray="11 11"/>${tree(212, 292, 0.9)}${tree(232, 296, 0.7)}${tree(98, 292, 0.8)}${tree(310, 298, 0.8)}<g class="j-bus">${BUS}</g></svg>`;

/** Place le bus à la fraction `from` de la route, puis le fait rouler jusqu'à `to`. */
export function drive(root, from, to = from) {
  const road = root.querySelector(".j-road"), bus = root.querySelector(".j-bus");
  if (!road) return;
  const L = road.getTotalLength();
  const put = (f) => {
    const l = L * (0.17 + 0.64 * f), p = road.getPointAtLength(l), q = road.getPointAtLength(l + 3);
    bus.setAttribute("transform", `translate(${p.x} ${p.y - 3}) rotate(${Math.atan2(q.y - p.y, q.x - p.x) * 57.3})`);
  };
  put(from);
  if (from === to) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return put(to);
  const t0 = performance.now();
  const step = (t) => {
    const u = Math.min(1, Math.max(0, (t - t0 - 350) / 1500));
    put(from + (to - from) * (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2));
    if (u < 1 && bus.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
