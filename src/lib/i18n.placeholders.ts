/** Noms des variables `{nom}` d'un libellé, dans l'ordre du texte. */
export function placeholderNames(text: string): string[] {
  return [...text.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
}

/**
 * Conserve les noms de variables déjà corrects, même si la langue a réordonné
 * la phrase. Les jetons inconnus sont remplacés par les variables françaises
 * encore libres ; celles qui manquent sont ajoutées à la fin. Une variable
 * correcte ne doit jamais être renommée par position : « {title} に対して {x} »
 * ne doit pas devenir « {x} に対して {title} ».
 */
export function normalizePlaceholders(
  source: string,
  translated: string,
): string {
  const expected = placeholderNames(source);
  if (expected.length === 0) return translated;
  const used = new Set<string>();
  // Réserve d'abord les noms corrects déjà présents, même s'ils apparaissent
  // après un jeton inconnu : sinon `{x} puis {a}` consommerait `{a}` pour `{x}`
  // puis ajouterait `{a}` une seconde fois.
  for (const name of placeholderNames(translated)) {
    if (expected.includes(name)) used.add(name);
  }
  const rewritten = translated.replace(
    /\{([^}]+)\}/g,
    (_match, raw: string) => {
      const name = raw.trim();
      if (expected.includes(name)) {
        used.add(name);
        return `{${name}}`;
      }
      const replacement = expected.find((candidate) => !used.has(candidate));
      if (!replacement) return "";
      used.add(replacement);
      return `{${replacement}}`;
    },
  );
  const missing = expected.filter((name) => !used.has(name));
  if (missing.length === 0) return rewritten;
  return `${rewritten.trim()} ${missing
    .map((name) => `{${name}}`)
    .join(" ")}`.trim();
}
