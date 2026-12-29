// Reglas propias del francés, usadas por el motor general para explicar los errores.
// Orden de las personas: je, tu, il/elle/on, nous, vous, ils/elles.
const P = ["je", "tu", "il", "nous", "vous", "ils"];
const H_ASPIRE = /^(ha[iï]|hurl|heurt|harc|hauss|hiss|hach)/;
const vowel = (s) => /^[aeiouyàâäéèêëîïôöùûüœh]/i.test(s) && !H_ASPIRE.test(s);

/** Une el pronombre y el verbo: « j'ai », « je suis ». shown: lo que se muestra; form: la forma real. */
export function join(who, shown, form = shown) {
  if (who === "je" && vowel(form)) return `j'${shown}`;
  return `${who} ${shown}`;
}
/** Con « être », el participio concuerda con el sujeto que se ve: « elle est allée », « ils sont allés ». */
export function agree(who, form) {
  const all = form.split("|");
  if (all.length < 2 || !/^(est|sont) /.test(all[0])) return form;
  if (who === "il" || who === "ils") return all[0];
  if (who === "elle" || who === "elles") return all[1];
  if (who === "on") return [all[0], `${all[0]}s`, all[1], `${all[1]}s`].join("|").replace(/ss\b/g, "s");
  return form;
}
/** « que il » se escribe « qu'il ». */
export const polish = (s) => s.replace(/\b([Qq])ue (?=(il|ils|elle|elles|on)\b)/g, "$1u'").replace(/\b([Ss])i (?=ils?\b)/g, "$1'");

const ER = {
  presente: ["e", "es", "e", "ons", "ez", "ent"],
  imperativo: [null, "e", null, "ons", "ez", null],
  subj_presente: ["e", "es", "e", "ions", "iez", "ent"],
  passe_simple: ["ai", "as", "a", "âmes", "âtes", "èrent"],
};
const IMPF = ["ais", "ais", "ait", "ions", "iez", "aient"];
const FUT = ["ai", "as", "a", "ons", "ez", "ont"];

/** Forma que tendría el verbo si fuera un verbo en -er regular (el error más común). */
export function regularForm(inf, tense, p) {
  const i = typeof p === "number" ? p : P.indexOf(p);
  const stem = inf.replace(/(er|ir|oir|re)$/, "");
  if (tense === "futuro") return inf.replace(/e$/, "") + FUT[i];
  if (tense === "condicional") return inf.replace(/e$/, "") + IMPF[i];
  if (tense === "imperfecto") return stem + IMPF[i];
  const end = ER[tense]?.[i];
  return end ? stem + end : null;
}

const it = (s) => `<i lang="fr">${s}</i>`;
/** Explicación corta cuando solo están mal los acentos. */
export function accentHint(tense, p, correct) {
  if (/ç/.test(correct)) return `La ${it("ç")} hace falta delante de a, o, u para que suene «s»: ${it("nous commençons")}.`;
  if (tense === "preterito" && /é/.test(correct)) return `El participio de los verbos en ${it("-er")} termina en ${it("-é")}: ${it("j'ai parlé")}. Sin acento, ${it("parle")} es presente.`;
  if (/è/.test(correct)) return `La ${it("e")} se abre y lleva acento grave cuando la sílaba siguiente es muda: ${it("j'achète, je me lève")}.`;
  if (/[âîûêô]/.test(correct)) return `El acento circunflejo no cambia el sonido, pero distingue palabras: ${it("il connaît, vous êtes")}.`;
  if (/é/.test(correct)) return `${it("é")} se pronuncia cerrada y siempre se escribe con acento agudo.`;
  return "Fijate en los acentos: en francés cambian el sonido o el sentido.";
}

/** Errores típicos de un hispanohablante. */
export function stemHint(tense, p, correct, user) {
  const i = typeof p === "number" ? p : P.indexOf(p);
  if (tense === "preterito") {
    const [aux, ...rest] = correct.split(" "), [u, ...urest] = (user || "").split(" ");
    if (["suis", "es", "est", "sommes", "êtes", "sont"].includes(aux) && ["ai", "as", "a", "avons", "avez", "ont"].includes(u))
      return `Este verbo va con ${it("être")}, no con ${it("avoir")}: es un verbo de movimiento o de cambio de estado, como ${it("aller, venir, partir, naître")}.`;
    if (["ai", "as", "a", "avons", "avez", "ont"].includes(aux) && ["suis", "es", "est", "sommes", "êtes", "sont"].includes(u))
      return `Este verbo va con ${it("avoir")}. Con ${it("être")} van solo unos quince verbos de movimiento o de cambio de estado.`;
    if (!urest.length && rest.length) return `El ${it("passé composé")} tiene dos partes: ${it("avoir")} o ${it("être")} en presente, más el participio.`;
  }
  if (tense === "presente" && i === 1 && correct === `${user}s`) return `Con ${it("tu")}, el verbo casi siempre termina en ${it("-s")}, aunque no se pronuncie.`;
  if ((tense === "presente" || tense === "subj_presente") && i === 5 && /ent$/.test(correct) && /[eo]n$|e$/.test(user || "")) return `Con ${it("ils")} y ${it("elles")}, la terminación escrita es ${it("-ent")}, y es muda.`;
  return null;
}
