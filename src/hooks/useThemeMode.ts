import { useCallback, useEffect, useState } from "react";

export type ThemeMode = "auto" | "light" | "dark";
export type EffectiveTheme = "light" | "dark";

const STORAGE_KEY = "kilingo.theme";

function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "auto" || stored === "light" || stored === "dark") return stored;
  } catch { /* private mode */ }
  // Terre Sacrée s'ouvre en nuit (brun profond + or terre) : c'est le
  // thème par défaut demandé. "auto" reste disponible dans les réglages
  // pour qui préfère suivre l'heure (6h-18h = clair).
  return "dark";
}

export function resolveTheme(mode: ThemeMode, date = new Date()): EffectiveTheme {
  if (mode === "light" || mode === "dark") return mode;
  const hour = date.getHours();
  return hour >= 6 && hour < 18 ? "light" : "dark";
}

/* Mutation DOM assumée : c'est l'effet externe attendu d'un thème, elle ne
   touche aucun état React et peut donc vivre dans un effet de commit. */
function applyThemeToDocument(mode: ThemeMode, effective: EffectiveTheme): void {
  const root = document.documentElement;
  root.classList.remove("theme-light", "theme-dark");
  root.classList.add(`theme-${effective}`);
  /* La classe `dark` est celle que lisent les composants shadcn (variantes
     `dark:`, tokens neutres du bloc `.dark`). On la synchronise pour que
     le thème clair éteigne réellement ces variantes — sans quoi l'app
     resterait à moitié sombre sur les surfaces shadcn. */
  root.classList.toggle("dark", effective === "dark");
  root.dataset.theme = effective;
  root.dataset.themeMode = mode;
  root.style.colorScheme = effective;
}

export function useThemeMode() {
  const [mode, setModeState] = useState<ThemeMode>(readMode);
  /* L'heure n'est lue qu'à l'initialisation puis dans le callback du minuteur,
     jamais pendant un rendu : `theme` reste dérivé de `mode` et du tick. */
  const [autoTheme, setAutoTheme] = useState<EffectiveTheme>(() => resolveTheme("auto"));
  const theme: EffectiveTheme = mode === "auto" ? autoTheme : mode;

  useEffect(() => {
    applyThemeToDocument(mode, theme);
  }, [mode, theme]);

  useEffect(() => {
    if (mode !== "auto") return;
    const interval = window.setInterval(() => {
      setAutoTheme(resolveTheme("auto"));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [mode]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    try { localStorage.setItem(STORAGE_KEY, nextMode); } catch { /* ignore */ }
    /* Application immédiate : le clic ne doit pas attendre le commit pour
       changer le thème visiblement. */
    const effective = nextMode === "auto" ? resolveTheme("auto") : nextMode;
    if (nextMode === "auto") setAutoTheme(effective);
    applyThemeToDocument(nextMode, effective);
  }, []);

  return { mode, theme, setMode };
}
