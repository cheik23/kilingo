/* ═══════════════════════════════════════════════════════════════════════
   ALÉA DÉTERMINISTE — décor uniquement (particules, confettis, squelettes).

   Des `Math.random()` pendant le rendu rendent le rendu non idempotent :
   deux rendus du même état produisent un DOM différent, un remontage
   réinitialise le décor et React Compiler ne peut pas mémoriser le
   composant. Ces générateurs produisent la MÊME suite pour une graine
   donnée : le rendu redevient pur, le décor reste stable.

   Ce n'est pas un générateur cryptographique et il ne doit jamais servir à
   un tirage de jeu, un identifiant ou un secret.
   ═══════════════════════════════════════════════════════════════════════ */

/** Hachage FNV-1a 32 bits d'une chaîne — graine stable et lisible. */
export function hashSeed(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 : suite pseudo-aléatoire déterministe, 32 bits, très rapide. */
export function stableRandom(seed: string | number): () => number {
  let state = typeof seed === "number" ? seed >>> 0 : hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Mélange de Fisher-Yates déterministe — ne modifie pas le tableau reçu. */
export function stableShuffle<T>(items: readonly T[], seed: string | number): T[] {
  const out = [...items];
  const random = stableRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
