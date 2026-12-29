// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Compare ce que la personne devait dire en français avec ce que la reconnaissance vocale a entendu.
// Version française de modules/pron/diagnose.js : la clé phonétique vient du dictionnaire (Lexique 3.83),
// avec des règles de lecture pour les mots absents. Codes : y = u, u = ou, @ = an, § = on, 5 = in, 2 = eu,
// S = ch, Z = j, N = gn, R = r. Deux orthographes de même son (mer, mère) ne sont pas une faute.

const NUM = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf", "vingt"];
let DICT = {};

export function words(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFC")
    .replace(/œ/g, "oe")
    .replace(/\d+/g, (d) => (Number(d) <= 20 ? ` ${NUM[Number(d)]} ` : d))
    .replace(/[^a-zàâäçéèêëîïôöùûüÿ\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Sons distingués pour la correction : é et è, o ouvert et fermé, un et in comptent pareil. */
const simple = (p) => p.replace(/E/g, "e").replace(/O/g, "o").replace(/9/g, "2").replace(/1/g, "5").replace(/°/g, "").replace(/x/g, "R").replace(/G/g, "g").replace(/(.)\1/g, "$1");

/** Lecture par règles d'un mot absent du dictionnaire. */
function guess(w) {
  let s = w.replace(/oe(?=u|i)/g, "e").replace(/ph/g, "f").replace(/[âà]/g, "a").replace(/[îï]/g, "i").replace(/ô/g, "o").replace(/[ûùü]/g, "u");
  s = s.replace(/(er|ez)$/, "é").replace(/([^aeiouéè])es?$/, "$1").replace(/([iué])e?s?$/, "$1").replace(/ent$/, "ant").replace(/(?<=.)[tdspxz]+$/, "");
  s = s.replace(/eaux?|aux?/g, "o").replace(/ch/g, "S").replace(/gn/g, "N").replace(/qu/g, "k").replace(/gu(?=[eiéè])/g, "g").replace(/g(?=[eiéèy])/g, "Z").replace(/j/g, "Z").replace(/ç/g, "s").replace(/c(?=[eiéèy])/g, "s").replace(/c/g, "k");
  s = s.replace(/(ain|ein|aim|in|im|un|um)(?![aeiouyéèhnm])/g, "5").replace(/(an|am|en|em)(?![aeiouyéèhnm])/g, "@").replace(/(on|om)(?![aeiouyéèhnm])/g, "§");
  s = s.replace(/oi/g, "wa").replace(/ou/g, "U").replace(/eu/g, "2").replace(/ai|ei|[éèêë]/g, "e").replace(/u/g, "y").replace(/U/g, "u").replace(/([aeiouy25@§])s(?=[aeiouy25@§])/g, "$1z").replace(/ill/g, "ij").replace(/h/g, "").replace(/r/g, "R");
  return s;
}

export function key(w) {
  const x = w.toLowerCase().replace(/œ/g, "oe");
  return simple(DICT[x] || guess(x));
}
key.init = (data) => {
  DICT = {};
  for (const w of data.words) if (w.p) DICT[w.w.replace(/œ/g, "oe")] ||= w.p;
  for (const [w, p] of Object.entries(data.forms || {})) DICT[w] ||= p;
};

function lev(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d;
}

/** Opérations d'édition entre deux clés : [{op:"sub"|"del"|"ins", t, h}] */
function ops(a, b) {
  const d = lev(a, b);
  const out = [];
  let i = a.length, j = b.length;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) { i--; j--; continue; }
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + 1) { out.push({ op: "sub", t: a[i - 1], h: b[j - 1], at: i - 1 }); i--; j--; continue; }
    if (i > 0 && d[i][j] === d[i - 1][j] + 1) { out.push({ op: "del", t: a[i - 1], h: "", at: i - 1 }); i--; continue; }
    out.push({ op: "ins", t: "", h: b[j - 1], at: i }); j--;
  }
  return out.reverse();
}


// Sonidos -> lección y consejo.
export const TIPS = {
  u: { lesson: "u-ou", label: "la u francesa", tip: "Para *u* decí una « i » y, sin mover la lengua, redondeá los labios. *ou* es la « u » de Salta: *rue* no es *roue*." },
  eu: { lesson: "eu", label: "el sonido eu", tip: "Poné la boca como para una « o » y decí « e »: *deux*, *peu*, *heure*. No es ni « o » ni « e »." },
  nasal: { lesson: "nasales", label: "las vocales nasales", tip: "El aire sale por la nariz y la « n » no se pronuncia: *vin*, *vent* y *vont* son tres sonidos distintos." },
  r: { lesson: "r", label: "la r francesa", tip: "Se hace atrás, en la garganta, como una jota suave y con voz. La punta de la lengua queda quieta abajo." },
  z: { lesson: "s-z", label: "s o z", tip: "Entre dos vocales, la *s* vibra como una abeja: *poison* (veneno) no es *poisson* (pescado). Poné la mano en la garganta: tiene que vibrar." },
  j: { lesson: "j-ch", label: "j y ch", tip: "*j* es la « y » de *yo* a la salteña, con voz. *ch* es la « sh » porteña, sin voz: *joue* no es *chou*." },
  v: { lesson: "v-b", label: "v o b", tip: "Para *v*, los dientes de arriba tocan el labio de abajo y vibra: *vin* no es *bain*." },
  e: { lesson: "e-muda", label: "é, è y e", tip: "*é* es cerrada y *è* más abierta. La *e* sin acento casi no suena, o se cae: *samedi* se dice « samdi »." },
  final: { lesson: "finales", label: "las letras finales", tip: "Casi todas las consonantes finales son mudas: *petit*, *trop*, *grand*. Si después viene una *e*, sí se escuchan: *petite*." },
  mot: { lesson: null, label: "la palabra", tip: "Se escuchó otra palabra: volvé a escuchar el modelo y articulá cada sílaba." },
};

const NASAL = "@§5";
const VOWEL = "aeiouy2@§5";
function category({ op, t, h }) {
  const two = t + h;
  if (NASAL.includes(t) && t || NASAL.includes(h) && h) return "nasal";
  if (two.includes("y")) return "u";
  if (two.includes("2")) return "eu";
  if (two.includes("R")) return "r";
  if (/^(sz|zs)$/.test(two)) return "z";
  if (/[SZ]/.test(two)) return "j";
  if (/^(vb|bv|vf|fv)$/.test(two)) return "v";
  if (op === "ins" && !VOWEL.includes(h)) return "final";
  if (two.includes("e")) return "e";
  return "mot";
}

/** Aligne les mots de la cible et ceux entendus (programmation dynamique sur les clés). */
function alignWords(T, H) {
  const tk = T.map(key), hk = H.map(key);
  const cost = (i, j) => {
    const a = tk[i], b = hk[j];
    const d = lev(a, b)[a.length][b.length];
    return d / Math.max(a.length, b.length, 1);
  };
  const n = T.length, m = H.length;
  const D = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) D[i][0] = i;
  for (let j = 1; j <= m; j++) D[0][j] = j * 0.8;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 0.8, D[i - 1][j - 1] + cost(i - 1, j - 1) * 1.6);
  const pairs = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + cost(i - 1, j - 1) * 1.6)) < 1e-9) { pairs.push([i - 1, j - 1]); i--; j--; }
    else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + 1)) < 1e-9) { pairs.push([i - 1, null]); i--; }
    else { pairs.push([null, j - 1]); j--; }
  }
  return pairs.reverse();
}

/**
 * @returns {{ok:boolean, score:number, heard:string, words:[{t,h,ok,cats:[]}], cats:{[cat]:n}}}
 */
export function diagnose(target, heardText) {
  const T = words(target), H = words(heardText);
  const out = [];
  const cats = {};
  if (!H.length) return { ok: false, empty: true, score: 0, heard: "", words: T.map((t) => ({ t, h: null, ok: false, cats: [] })), cats };
  for (const [i, j] of alignWords(T, H)) {
    if (i === null) continue; // mot en trop entendu : ignoré
    const t = T[i];
    const h = j === null ? null : H[j];
    if (h === null) { out.push({ t, h, ok: false, cats: ["mot"] }); cats.mot = (cats.mot || 0) + 1; continue; }
    const kt = key(t), kh = key(h);
    if (kt === kh) {
      out.push({ t, h, ok: true, cats: [] });
      continue;
    }
    const cs = [...new Set(ops(kt, kh).map(category))];
    const tooFar = lev(kt, kh)[kt.length][kh.length] > Math.max(2, kt.length / 2);
    const list = tooFar ? ["mot"] : cs;
    list.forEach((c) => (cats[c] = (cats[c] || 0) + 1));
    out.push({ t, h, ok: false, cats: list });
  }
  const good = out.filter((w) => w.ok).length;
  return { ok: good === out.length, score: out.length ? good / out.length : 0, heard: H.join(" "), words: out, cats };
}
