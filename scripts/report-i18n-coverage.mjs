#!/usr/bin/env node
/**
 * MATRICE DE COUVERTURE DES LANGUES D'INTERFACE — inventaire reproductible.
 *
 * Ce script ne traduit rien et ne modifie rien. Il répond à deux questions
 * vérifiables :
 *   1. quelles langues sont déclarées `full` / `partial` dans le registre ?
 *   2. combien de libellés français restent codés en dur dans les écrans ?
 *
 * La seconde mesure est un INVENTAIRE HEURISTIQUE : elle cherche des mots
 * français dans des chaînes littérales d'UNE SEULE LIGNE de `src/components`,
 * `src/pages` et `src/main.tsx`. Elle peut compter un `aria-label` ou un texte
 * technique ; elle ne prouve donc pas qu'une langue est complète, elle prouve
 * le contraire quand le compteur n'est pas nul.
 *
 * Usage : node scripts/report-i18n-coverage.mjs
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    const stat = statSync(path);
    if (stat.isDirectory()) walk(path, out);
    else if (/\.(tsx|ts)$/.test(entry)) out.push(path);
  }
  return out;
}

const registry = readFileSync(
  join(ROOT, "src/lib/interfaceLanguages.ts"),
  "utf8",
);
const languages = [...registry.matchAll(
  /^\s{2}([a-z]{2}): \{[^}]*coverage: "(full|partial)"/gm,
)].map(([, code, coverage]) => ({ code, coverage }));

// Une chaîne littérale sur UNE ligne : la classe exclut le saut de ligne,
// sinon un bloc JSX entier serait compté entre deux guillemets distants.
const FRENCH =
  /"[^"\n]*(Réessayer|Chargement|Aucun|Aucune|Enregistrer|Supprimer|Rechercher|Veuillez|Fermer|Annuler|Suivant|Précédent|Impossible|indisponible|Déconnexion|Connexion|Paramètres|Boutique|Profil)[^"\n]*"/g;

const files = [
  ...walk(join(ROOT, "src/components")),
  ...walk(join(ROOT, "src/pages")),
  join(ROOT, "src/main.tsx"),
];

const perFile = [];
let total = 0;
for (const file of files) {
  const text = readFileSync(file, "utf8");
  const matches = text.match(FRENCH) ?? [];
  if (matches.length === 0) continue;
  total += matches.length;
  perFile.push({
    file: relative(ROOT, file),
    count: matches.length,
  });
}
perFile.sort((a, b) => b.count - a.count || a.file.localeCompare(b.file));

const full = languages.filter((l) => l.coverage === "full").map((l) => l.code);
const partial = languages.filter((l) => l.coverage === "partial").map((l) => l.code);

console.log("# Matrice des langues d'interface — inventaire\n");
console.log(`Langues déclarées : ${languages.length}`);
console.log(`· full    (${full.length}) : ${full.join(", ") || "aucune"}`);
console.log(`· partial (${partial.length}) : ${partial.join(", ") || "aucune"}`);
console.log(`\nChaînes françaises littérales dans les écrans : ${total}`);
console.log(`Fichiers concernés : ${perFile.length}`);
console.log("\n| Fichier | Occurrences |");
console.log("|---|---:|");
for (const { file, count } of perFile) {
  console.log(`| \`${file}\` | ${count} |`);
}
console.log(
  "\nRappel : un compteur nul ne suffit pas à déclarer une langue « full » ; " +
    "il faut aussi que les dictionnaires et overlays couvrent les écrans rendus.",
);
