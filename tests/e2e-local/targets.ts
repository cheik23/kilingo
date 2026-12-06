/**
 * Cible backend commune aux parcours E2E locaux.
 *
 * Le build local pointe sur Development ; les variables d'environnement
 * restent prioritaires pour rejouer la suite contre un autre backend
 * autorisé. Les routes HTTP Convex (`/lemonsqueezy/...`) vivent sur
 * `.convex.site`, pas sur `.convex.cloud`.
 */
export const E2E_CONVEX_URL = (
  process.env.PREVIEW_CONVEX_URL ??
  process.env.VITE_CONVEX_URL ??
  "https://whimsical-kookabura-560.eu-west-1.convex.cloud"
).trim();

export const E2E_CONVEX_SITE_URL = E2E_CONVEX_URL.replace(
  /\.convex\.cloud$/,
  ".convex.site",
);
