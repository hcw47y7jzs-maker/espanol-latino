// Traduction française montrée après chaque réponse.
// Les phrases viennent de translations.json (voir tools/build_translations.py) ; celles du module Verbes
// sont conjuguées ici. Un pack sans ce fichier donne des traductions vides : rien ne s'affiche.

const VOWEL = /^[aeiouyéèêàâîïôûœh]/i;
const elide = (w) => VOWEL.test(w) && !/^haï/i.test(w);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Sujet espagnol → [pronom français, personne, féminin, pluriel].
const SUBJECTS = {
  yo: ["je", 0], tú: ["tu", 1], vos: ["tu", 1], él: ["il", 2], ella: ["elle", 2, 1], usted: ["vous", 4],
  nosotros: ["nous", 3, 0, 1], nosotras: ["nous", 3, 1, 1], ustedes: ["vous", 4, 0, 1], ellos: ["ils", 5, 0, 1], ellas: ["elles", 5, 1, 1],
};
const KEYS = { yo: "yo", tu: "tú", vos: "vos", el: "él", nos: "nosotros", uds: "ustedes" };
const CLITICS = ["me", "te", "se", "nous", "vous", "se"];
const TENSES = { presente: "P", imperfecto: "I", futuro: "F", condicional: "C", subj_presente: "S" };

export function createTranslator(T) {
  if (!T) return { on: false, sentence: () => null, word: () => null, grammar: () => null, question: () => null, verb: () => null, verbForm: () => null };

  const entry = (inf) => T.conj[T.verbs[inf]];
  const open = (s) => (/ (de|à)$/.test(s) ? `${s}…` : s); // « je me souviens de… »

  /** Groupe verbal sans sujet : « me souviens de », « suis allée ». */
  function group(c, tense, [, i, fem, plur]) {
    const cl = c.r ? CLITICS[i] : null;
    let verb;
    if (tense === "preterito") {
      const aux = T.conj[c.e ? "être" : "avoir"].P[i];
      verb = `${aux} ${c.K[c.e ? (fem ? 2 : 0) + (plur ? 1 : 0) : 0]}`;
    } else verb = c[TENSES[tense]][i];
    if (!verb) return null;
    if (cl) verb = (elide(verb) && cl.endsWith("e") ? `${cl[0]}'` : `${cl} `) + verb;
    return c.x ? `${verb} ${c.x}` : verb;
  }
  function clause(c, tense, subj) {
    const g = group(c, tense, subj);
    return g && (subj[0] === "je" && elide(g) ? `j'${g}` : `${subj[0]} ${g}`);
  }
  function imperative(c, key) {
    const k = key === "nos" ? 1 : key === "el" || key === "uds" ? 2 : 0;
    const verb = c.Y[k];
    if (!verb) return `il faut que ${clause(c, "subj_presente", [["tu", 1], ["nous", 3], ["vous", 4]][k])}`;
    return open(`${verb}${c.r ? ["-toi", "-nous", "-vous"][k] : ""}${c.x ? ` ${c.x}` : ""}`);
  }
  const que = (start, cl) => (/que$/.test(start) && VOWEL.test(cl) ? `${start.slice(0, -1)}'${cl}` : `${start} ${cl}`);

  return {
    on: true,
    sentence: (s) => T.sent[s] || null,
    word: (w) => T.words[w] || null,
    grammar: (x) => (x.t === "O" ? x.fr : T.sent[x.t === "V" ? x.id : x.full || x.q]) || null,
    /** Question d'un texte : la question, puis les réponses dans l'ordre du fichier. */
    question: (id, k) => T.q[id]?.[k] || null,

    /** Phrase à compléter : le début de la phrase, le sujet et le verbe. */
    verb(inf, tense, key, who, marker) {
      const c = entry(inf);
      if (!c) return null;
      if (tense === "imperativo") return `${cap(imperative(c, key))}, s'il ${key === "tu" || key === "vos" ? "te" : "vous"} plaît !`;
      if (!marker) return this.verbForm(inf, tense, key, who);
      const subj = SUBJECTS[who || KEYS[key]];
      let [start, as] = [].concat(T.frames[marker] || marker);
      if (tense === "subj_imperfecto" && marker.startsWith("Ojalá")) [start, as] = ["Si seulement", "imperfecto"];
      const cl = clause(c, as || (tense.startsWith("subj") ? "subj_presente" : tense), subj);
      return cl && open(que(start, cl)) + (/ (de|à)$/.test(cl) ? "" : ".");
    },
    /** Forme seule : « je parle », « (que) je parle ». */
    verbForm(inf, tense, key, who) {
      const c = entry(inf);
      if (!c) return null;
      if (tense === "imperativo") return `${imperative(c, key)} !`;
      // Sans sujet précis, la forme vaut pour « il » et « vous » (él, usted), ou « vous » et « ils » (ustedes, ellos).
      const whos = who ? [who] : key === "el" ? ["él", "usted"] : key === "uds" ? ["ustedes", "ellos"] : [KEYS[key]];
      return whos.map((w) => clause(c, tense === "subj_imperfecto" ? "imperfecto" : tense, SUBJECTS[w])).filter(Boolean)
        .map((cl) => open(tense === "subj_presente" ? que("que", cl) : tense === "subj_imperfecto" ? (/^ils?\b/.test(cl) ? `s'${cl}` : `si ${cl}`) : cl)).join(", ") || null;
    },
  };
}

export const translator = async (C) => createTranslator(C.pack.translations ? await C.loadJSON(C.pack.translations) : null);
