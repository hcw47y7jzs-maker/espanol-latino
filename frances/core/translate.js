// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.
// Traducción al español de Salta que se muestra después de cada respuesta (reemplaza core/translate.js).
// Las frases vienen de translations.json (ver tools/fr/build_translations.py); las del módulo Verbos se arman acá.

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// Sujeto francés → [sujeto español, persona]. « On » se traduce por nosotros, sin decir el sujeto.
const SUBJECTS = { je: ["yo", 0], tu: ["vos", 1], il: ["él", 2], elle: ["ella", 2], on: ["", 3], nous: ["nosotros", 3], vous: ["ustedes", 4], usted: ["usted", 2], ils: ["ellos", 4], elles: ["ellas", 4] };
const CLITICS = ["me", "te", "se", "nos", "se"];
const TENSES = { presente: "P", preterito: "R", passe_simple: "R", imperfecto: "I", futuro: "F", condicional: "C", subj_presente: "S" };

export function createTranslator(T) {
  if (!T) return { on: false, sentence: () => null, word: () => null, grammar: () => null, question: () => null, verb: () => null, verbForm: () => null };

  const entry = (inf) => T.conj[T.verbs[inf]];
  const open = (s) => (/ (de|con|a)$/.test(s) ? `${s}…` : s); // «me caso con…»
  function clause(c, tense, who) {
    const [name, i] = SUBJECTS[who];
    const row = c[TENSES[tense]];
    // El sujeto se dice solo si la forma no alcanza («yo hablaba», «él hablaba»).
    const subj = name === "yo" ? (row[0] === row[2] ? "yo" : "") : name === "vos" ? "" : name;
    return [subj, c.r && CLITICS[i], row[i], c.x].filter(Boolean).join(" ");
  }
  const order = (c, i) => [c.Y[i], c.x].filter(Boolean).join(" ");
  const person = (key) => ({ tu: 1, nous: 3, vous: 4 })[key];

  return {
    on: true,
    sentence: (s) => T.sent[s] || null,
    word: (w) => T.words[w] || null,
    grammar: (x) => (x.t === "O" ? x.fr : T.sent[x.t === "V" ? x.id : x.full || x.q]) || null,
    /** Pregunta de un texto: la pregunta y después las respuestas, en el orden del archivo. */
    question: (id, k) => T.q[id]?.[k] || null,

    /** Frase para completar: comienzo, sujeto y verbo. */
    verb(inf, tense, key, who, marker) {
      const c = entry(inf);
      if (!c) return null;
      if (tense === "imperativo") return `¡${cap(open(order(c, person(key))))} ya mismo!`.replace("… ya", " … ya");
      if (!marker) return this.verbForm(inf, tense, key, who);
      const s = `${T.frames[marker] || marker} ${clause(c, tense, who || key)}`;
      return open(s) === s ? `${s}.` : open(s);
    },
    /** Forma sola: «hablo», «que hable». Sin sujeto preciso, « vous » vale por usted y por ustedes. */
    verbForm(inf, tense, key, who) {
      const c = entry(inf);
      if (!c) return null;
      if (tense === "imperativo") return key === "vous" ? `${open(order(c, 2))} (usted), ${open(order(c, 4))} (ustedes)` : open(order(c, person(key)));
      const whos = who ? [who] : key === "vous" ? ["usted", "vous"] : [key];
      return whos.map((w) => open(`${tense === "subj_presente" ? "que " : ""}${clause(c, tense, w)}`)).join(", ");
    },
  };
}

export const translator = async (C) => createTranslator(C.pack.translations ? await C.loadJSON(C.pack.translations) : null);
