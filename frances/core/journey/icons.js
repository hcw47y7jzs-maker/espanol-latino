// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Icônes du parcours.
const P = {
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z" fill="currentColor"/>',
  star: '<path d="m12 2 3 6.6 7 .8-5.2 4.8 1.4 7L12 17.6 5.8 21.2l1.4-7L2 9.4l7-.8Z" fill="currentColor"/>',
  check: '<path d="m5 13 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="3" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.5"/>',
  play: '<path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5Z" fill="currentColor"/>',
  back: '<path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  x: '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9Z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  moon: '<path d="M19 14.5A8 8 0 0 1 9.5 5a8 8 0 1 0 9.5 9.5Z" fill="currentColor"/>',
  home: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" fill="currentColor"/>',
  pin: '<path d="M12 22s7-7.5 7-13A7 7 0 0 0 5 9c0 5.5 7 13 7 13Z" fill="currentColor"/><circle cx="12" cy="9" r="2.6" fill="#fff"/>',
  bars: '<path d="M4 20v-6h4v6Zm6 0V9h4v11Zm6 0V4h4v16Z" fill="currentColor"/>',
  skip: '<path d="M3 5v14l8-7Zm9 0v14l8-7Z" fill="currentColor"/>',
  book: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4Z" fill="currentColor"/>',
  gear: '<path d="M12 2.5l1.6 2.7 3.1-.6.6 3.1 2.7 1.6-1.4 2.7 1.4 2.7-2.7 1.6-.6 3.1-3.1-.6L12 21.5l-1.6-2.7-3.1.6-.6-3.1L4 14.7 5.4 12 4 9.3l2.7-1.6.6-3.1 3.1.6Z" fill="currentColor"/><circle cx="12" cy="12" r="3.2" fill="#fff"/>',
  verbs: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  grammar: '<rect x="3" y="4" width="8" height="7" rx="2" fill="currentColor"/><rect x="13" y="4" width="8" height="7" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="3" y="14" width="18" height="7" rx="2" fill="currentColor"/>',
  vocab: '<path d="M4 4h6a3 3 0 0 1 2 1 3 3 0 0 1 2-1h6v15h-6a3 3 0 0 0-2 1 3 3 0 0 0-2-1H4Z" fill="currentColor"/>',
  expressions: '<path d="M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" fill="currentColor"/>',
  pronunciation: '<rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  practice: '<path d="m4 20 1-5L16 4l4 4L9 19Z" fill="currentColor"/>',
};
export const svg = (n, cls = "") => `<svg class="j-ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.star}</svg>`;
