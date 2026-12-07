import { useEffect, useMemo, useState } from "react";
import { normWord } from "./dictionary";

/* ═══════════════════════════════════════════════════════════════════════
   TRADUCTION CLIENT COURTE — un seul helper partagé (recherche, livres).

   MyMemory keyless, cache localStorage 24 h, dédupe par effet.
   Échec ⇒ texte original (affiché tel quel, jamais de crash).
   Le rendu décide du fallback (« traduction indisponible ») en comparant
   value au texte source.

   Rendu PUR : le cache est lu à la clé (mémoïsé) et « en vol » se déduit de
   la clé de la dernière réponse — l'effet n'écrit que le résultat asynchrone.
   Aucun setState synchrone dans un effet, et jamais la traduction d'un texte
   précédent affichée sous un nouveau texte.
   ═══════════════════════════════════════════════════════════════════════ */

const TTL_MS = 24 * 3_600_000;

/** zh → zh-CN pour MyMemory ; les autres codes passent tels quels. */
export function mmLang(code: string): string {
  return code === "zh" ? "zh-CN" : code;
}

function cacheKeyOf(source: string, target: string, text: string): string {
  return `mmtr:${source}>${target}:${normWord(text).slice(0, 100)}`;
}

/** Cache lu au rendu : undefined = jamais tenté, null = échec mémorisé. */
function readCachedTranslation(key: string): string | null | undefined {
  if (!key) return undefined;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { t: number; v: string | null };
    if (typeof parsed?.t !== "number") return undefined;
    if (Date.now() - parsed.t >= TTL_MS) return undefined;
    return parsed.v;
  } catch {
    return undefined;
  }
}

function writeCachedTranslation(key: string, value: string | null): void {
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: value }));
  } catch {
    /* cache best-effort */
  }
}

type LocalizedState = { key: string; value: string; loading: boolean };

export function useLocalizedText(
  text: string | undefined,
  source: string,
  target: string,
): { value: string | undefined; loading: boolean } {
  const sameLanguage = !text || source === target;
  const key = sameLanguage ? "" : cacheKeyOf(source, target, text);
  const cached = useMemo(() => readCachedTranslation(key), [key]);
  const [settled, setSettled] = useState<LocalizedState>({
    key: "",
    value: "",
    loading: false,
  });

  useEffect(() => {
    // Rien à traduire, cache déjà là, ou réponse déjà obtenue pour cette clé.
    if (!key || !text || cached !== undefined) return;
    if (settled.key === key) return;

    let cancelled = false;
    void (async () => {
      let value: string | null = null;
      try {
        const res = await fetch(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${mmLang(source)}|${mmLang(target)}`,
          { signal: AbortSignal.timeout(6000) },
        );
        if (res.ok) {
          const data = (await res.json()) as {
            responseData?: { translatedText?: string };
          };
          const out = data.responseData?.translatedText;
          if (out && normWord(out) !== normWord(text)) value = out.trim();
        }
      } catch {
        /* échec silencieux : texte original conservé */
      }
      writeCachedTranslation(key, value);
      if (!cancelled) {
        setSettled({ key, value: value ?? text, loading: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, text, source, target, cached, settled.key]);

  if (sameLanguage) return { value: text, loading: false };
  if (cached !== undefined) return { value: cached ?? text, loading: false };
  if (settled.key === key) return { value: settled.value, loading: false };
  // Réponse pas encore arrivée pour CE texte : original affiché, indicateur
  // de chargement — jamais une traduction appartenant à un autre texte.
  return { value: text, loading: true };
}
