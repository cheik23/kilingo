import { useEffect, useRef, useState } from "react";
import { Home, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { MascotSprite } from "@/components/three/MascotSprite";
import { useI18n } from "@/lib/i18n";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════════
   ÉCRAN DE DÉMARRAGE — jamais un fond turquoise avec une mascotte seule

   Bug constaté (capture 6) : un écran `#17484a` (le `--bg` de la palette
   Lagune) avec Jabari, sans contenu ni issue. Deux chemins y menaient :

     1. le fallback `<Suspense>` de React (`RouteLoading`) n'avait AUCUN
        délai maximal : un chunk de route qui ne se charge pas (réseau
        coupé, service worker qui sert un ancien hash après déploiement,
        requête qui reste pendante) laissait la mascotte indéfiniment ;
     2. `RequireAuth` ne gérait que le WebSocket DÉCONNECTÉ. Un backend
        joint mais dont `users.currentUser` ne répond jamais (erreur
        serveur, requête bloquée) affichait le même spinner éternel.

   Ce composant remplace ces impasses par un vrai état de démarrage :
     · 0-12 s  : chargement nommé (mascotte + libellé + explication) ;
     · > 12 s  : erreur RÉCUPÉRABLE — cause lisible, bouton « Réessayer »,
                 « Vider le cache » (service worker + Cache Storage, jamais
                 les données utilisateur) et « Retour à l'accueil » ;
     · l'erreur est journalisée en console sans jeton ni donnée personnelle.

   Aucun splash n'est simplement supprimé : il devient un état borné.
   ═══════════════════════════════════════════════════════════════════════ */

const DEFAULT_TIMEOUT_MS = 12_000;

/** Nettoie UNIQUEMENT les caches techniques (SW + Cache Storage).
 *  localStorage — profil, session, progression — n'est jamais touché. */
async function clearTechnicalCaches(): Promise<void> {
  try {
    const registrations = await navigator.serviceWorker?.getRegistrations?.();
    await Promise.all((registrations ?? []).map((r) => r.unregister()));
  } catch {
    /* API absente ou navigation privée : sans effet */
  }
  try {
    if (typeof caches !== "undefined") {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
  } catch {
    /* stockage indisponible : sans effet */
  }
}

export function BootScreen({
  label = "Chargement de Kɪ́LINGO…",
  detail = "Connexion au serveur et restauration de ta session.",
  timeoutMs = DEFAULT_TIMEOUT_MS,
  onRetry,
  compact = false,
}: {
  label?: string;
  detail?: string;
  timeoutMs?: number;
  /** Réessai personnalisé ; par défaut recharge la page. */
  onRetry?: () => void;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const [slow, setSlow] = useState(false);
  const [busy, setBusy] = useState(false);
  const loggedRef = useRef(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setSlow(true);
      if (!loggedRef.current) {
        loggedRef.current = true;
        // Diagnostic sans secret : ni jeton, ni e-mail, ni URL signée.
        console.warn(
          `[boot] écran de démarrage toujours actif après ${timeoutMs} ms — "${label}"`,
        );
      }
    }, timeoutMs);
    return () => window.clearTimeout(id);
  }, [timeoutMs, label]);

  const retry = () => {
    setBusy(true);
    if (onRetry) {
      onRetry();
      window.setTimeout(() => {
        setBusy(false);
        setSlow(false);
      }, 400);
      return;
    }
    window.location.reload();
  };

  const hardRetry = () => {
    setBusy(true);
    void clearTechnicalCaches().finally(() => window.location.reload());
  };

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center bg-noir px-6 py-10 text-ink"
      data-testid="boot-screen"
      data-phase={slow ? "error" : "loading"}
    >
      <div className={compact ? "w-full max-w-sm text-center" : "w-full max-w-md text-center"}>
        <MascotSprite state={slow ? "think" : "dance"} className="mx-auto size-24" />
        <p className="mt-4 font-mono text-[0.625rem] tracking-[0.3em] text-gold uppercase">
          Kɪ́LINGO
        </p>

        {!slow ? (
          <div role="status" aria-live="polite">
            <p className="mt-2 flex items-center justify-center gap-2 font-display text-lg font-semibold">
              <Loader2 className="size-4 animate-spin text-gold" aria-hidden />
              {label}
            </p>
            <p className="mt-2 text-sm text-ink-2">{detail}</p>
            <p className="mt-4 text-xs text-ink-3">{t("boot.slowHint", { s: Math.round(timeoutMs / 1000) })}</p>
          </div>
        ) : (
          <div role="alert" aria-live="assertive">
            <p className="mt-2 font-display text-lg font-semibold text-gold">
              {" "}{tx("Le démarrage prend plus de temps que prévu")}{" "}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              {" "}{tx("Kɪ́LINGO n'a pas pu terminer son initialisation. Tes données (profil, session, progression) sont conservées : rien n'a été supprimé.")}{" "}</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-3">
              {" "}{tx("Causes fréquentes : connexion instable, service worker qui sert une ancienne version, ou serveur momentanément indisponible.")}{" "}</p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={retry}
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-gold to-gold-soft py-3 text-sm font-semibold text-noir transition-transform active:scale-[0.99] disabled:opacity-60"
              >
                <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} />
                {" "}{tx("Réessayer")}{" "}</button>
              <button
                type="button"
                onClick={hardRetry}
                disabled={busy}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/15 py-3 text-sm text-ink-2 transition-colors hover:border-gold/40 hover:text-gold disabled:opacity-60"
              >
                <Trash2 className="size-4" />
                {" "}{tx("Vider le cache et réessayer")}{" "}</button>
              <a
                href="/"
                className="flex items-center justify-center gap-2 rounded-xl border border-transparent py-2.5 text-sm text-ink-3 transition-colors hover:text-ink"
              >
                <Home className="size-4" />
                {" "}{tx("Retour à l'accueil")}{" "}</a>
            </div>

            <p className="mt-4 font-mono text-[0.5625rem] leading-relaxed text-ink-3">
              {" "}{tx("Détail technique disponible dans la console du navigateur (aucun secret n'y est écrit).")}{" "}</p>
          </div>
        )}
      </div>
    </div>
  );
}
