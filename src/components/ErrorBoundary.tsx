import { Component, type ErrorInfo, type ReactNode } from "react";
import { MascotSprite } from "@/components/three/MascotSprite";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════
   ErrorBoundary — jamais d'écran blanc, jamais d'erreur technique.
   Attrape toute erreur de rendu et affiche un message lisible sur fond
   brun profond (#2C1810) avec accents or terre (#D4A574). Les détails réels (message,
   stack) restent en console — jamais affichés (règle R4).
   ═══════════════════════════════════════════════════════════════════ */

type Props = { children: ReactNode };

type State = { hasError: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary] Crash attrapé :", error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-dvh bg-noir p-6 text-ink-2">
        <div role="alert" className="mx-auto max-w-xl pt-[12vh]">
          {/* Jabari cherche pourquoi ça coince (sprite 2D : zéro WebGL
              dans un écran d'erreur, c'est le moment le moins adapté. */}
          <MascotSprite state="think" className="mb-6 size-16" />
          <p className="font-display text-2xl font-semibold text-gold">
            {" "}{tx("Une erreur est survenue")}{" "}</p>
          <p className="mt-3 break-words text-sm text-ink">
            {" "}{tx("Cet écran n'a pas pu se charger. Tes données (profil, session, progression) sont conservées. Réessaie, ou reviens à l'accueil.")}{" "}</p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-gradient-to-r from-gold to-gold-soft px-6 py-2.5 text-sm font-semibold text-black transition-transform active:scale-[0.97]"
            >
              {" "}{tx("Réessayer")}{" "}</button>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="rounded-full border border-white/15 px-6 py-2.5 text-sm text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
            >
              {" "}{tx("Retour à l'accueil")}{" "}</button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
