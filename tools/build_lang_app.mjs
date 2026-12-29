// Fabrique une application pour une autre paire de langues à partir du même moteur.
//
//   node tools/build_lang_app.mjs i18n/es.config.json
//
// Copie core/ et modules/ dans <out>/, en traduisant les textes de l'interface (i18n/<langue>.json,
// une entrée par morceau de texte français) et en appliquant les adaptations du fichier de réglages.
// Le contenu de la langue étudiée reste dans <out>/packs/<pack>/. Ne pas modifier <out>/core ni <out>/modules
// à la main : corriger le moteur commun ou la traduction, puis relancer.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const need = createRequire(process.env.ACORN_FROM ? path.resolve(process.env.ACORN_FROM, "x.js") : import.meta.url);
const acorn = need("acorn"), walk = need("acorn-walk");

const ROOT = path.resolve(import.meta.dirname, "..");
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, process.argv[2]), "utf8"));
const T = JSON.parse(fs.readFileSync(path.join(ROOT, `i18n/${cfg.native}.json`), "utf8"));
const OUT = path.join(ROOT, cfg.out);
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const write = (p, s) => { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const list = (d, ext) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(`${d}/${e.name}`, ext) : e.name.endsWith(ext) ? [`${d}/${e.name}`] : []));

const used = new Set(), left = new Set();
const tidy = (s) => s.replace(/« /g, "«").replace(/ »/g, "»").replace(/^ : $/, ": ").replace(/ ; attendu/g, "; se esperaba");
const FRENCH = /[éèàêç]|\b(le|la|les|un|une|des|du|et|est|tu|ton|ta|tes|pas|sur|avec|pour|dans|à|mot|mots)\b/;

function translate(file, src) {
  const ast = acorn.parse(src, { ecmaVersion: "latest", sourceType: "module" });
  const edits = [];
  const one = (raw, start, end, quote) => {
    let out;
    if (raw in T) { out = T[raw]; used.add(raw); }
    else {
      out = tidy(raw);
      const text = raw.replace(/<[^>]*>/g, " ");
      if (/\s/.test(text.trim()) && FRENCH.test(text) && !/[{}#=]|^M\d|^[\w-]+( [\w-]+)*$/.test(text.trim())) left.add(`${file} : ${raw}`);
      else if (/^[A-ZÉÀ]?[a-zé]+( [a-zéè]+)*$/.test(text.trim()) && / /.test(text.trim()) && FRENCH.test(text)) left.add(`${file} : ${raw}`);
    }
    out = out.replace(/lang="es"/g, 'lang="@"').replace(/lang="fr"/g, `lang="${cfg.native}"`).replace(/lang="@"/g, `lang="${cfg.target}"`);
    if (out === raw) return;
    edits.push([start, end, quote ? JSON.stringify(out) : out.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${")]);
  };
  walk.ancestor(ast, {
    Literal(x, _, anc) {
      if (typeof x.value !== "string" || /^Import/.test(anc[anc.length - 2].type)) return;
      one(x.value, x.start, x.end, true);
    },
    TemplateElement(x) { if (!x.value.raw.includes("\\")) one(x.value.raw, x.start, x.end, false); },
  });
  for (const [a, b, t] of edits.sort((x, y) => y[0] - x[0])) src = src.slice(0, a) + t + src.slice(b);
  return src;
}

for (const d of ["core", "modules"]) fs.rmSync(path.join(OUT, d), { recursive: true, force: true });
for (const f of [...list("core", ".js"), ...list("modules", ".js")]) {
  let src = read(cfg.replace[f] || f);
  for (const [a, b] of cfg.patches[f] || []) {
    if (!src.includes(a)) throw new Error(`adaptation introuvable dans ${f} : ${a}`);
    src = src.replaceAll(a, b);
  }
  if (!cfg.replace[f]) src = translate(f, src);
  src = src.replaceAll('"fr-FR", {', `"${cfg.locale}", {`).replaceAll('toLocaleString("fr-FR")', `toLocaleString("${cfg.locale}")`);
  write(f, `// Fichier fabriqué par tools/build_lang_app.mjs : ne pas modifier ici.\n${src}`);
}
for (const f of list("core", ".css")) {
  const s = read(f).replace(/lang="es"/g, 'lang="@"').replace(/lang="fr"/g, `lang="${cfg.native}"`).replace(/lang="@"/g, `lang="${cfg.target}"`);
  write(f, s.replaceAll("../assets/", "../../assets/"));
}
write("index.html", read("index.html").replace('<html lang="fr">', `<html lang="${cfg.native}">`).replace(/<title>.*?<\/title>/, `<title>${cfg.title}</title>`).replace(/name="description" content="[^"]*"/, `name="description" content="${cfg.description}"`).replace(/apple-mobile-web-app-title" content="[^"]*"/, `apple-mobile-web-app-title" content="${cfg.title}"`).replaceAll('"assets/fonts', '"../assets/fonts').replace(/<noscript>.*?<\/noscript>/, "<noscript>Esta aplicación necesita JavaScript.</noscript>"));
const man = JSON.parse(read("manifest.webmanifest"));
write("manifest.webmanifest", JSON.stringify({ ...man, name: cfg.name, short_name: cfg.title, lang: cfg.native }, null, 2));
write("sw.js", read("sw.js").replaceAll('"aprender-', '"apprendre-').replaceAll("Service worker : ", "Fichier fabriqué. Service worker : "));
if (left.size) { console.log(`À traduire (${left.size}) :`); for (const x of left) console.log("  " + x); }
const unused = Object.keys(T).filter((k) => !used.has(k));
if (unused.length) console.log(`Traductions inutilisées : ${unused.length}`, unused.slice(0, 5));
console.log("application fabriquée dans", cfg.out);
