import { Toaster } from "@/components/ui/sonner";
import { BackendDown } from "@/components/BackendDown";
import { RequireAuth } from "@/components/RequireAuth";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { LenisProvider } from "@/components/LenisProvider";
import { AppShell } from "@/components/learner/AppShell";
import { DiscoverView } from "@/components/learner/DiscoverView";
import { MemoryView } from "@/components/learner/MemoryView";
import { ReviewView } from "@/components/learner/ReviewView";
import { ShadowView } from "@/components/learner/ShadowView";
import { SleepView } from "@/components/learner/SleepView";
import {
  ContentRoute,
  MediaHubRoute,
  MySpaceRoute,
  OvAdminRoute,
  OvExploreRoute,
  OvLibraryRoute,
  OvSettingsRoute,
  TodayRoute,
} from "@/pages/AppRoutes";
import { InstrumentationProvider } from "./instrumentation";
import { LanguageProvider } from "@/lib/i18n";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { BootScreen } from "@/components/BootScreen";
import { StartupGuard } from "@/components/StartupGuard";
import { InterfaceLanguageGate, InterfaceLanguageSync } from "@/components/learner/InterfaceLanguageGate";
import { useAuth } from "@/hooks/use-auth";
import { useThemeMode } from "@/hooks/useThemeMode";
import { rememberReferral } from "@/lib/shareEngine";
import { migrerPreferences } from "@/lib/brandMigration";
import { PwaRuntime } from "@/components/PwaRuntime";
import { VlyToolbar } from "../vly-toolbar-readonly.tsx";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import React, { StrictMode, useEffect, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useSearchParams } from "react-router";
import "./index.css";

// Lazy load route components for better code splitting
const AnalyticsDashboard = lazyWithRetry(
  () => import("@/components/learner/AnalyticsDashboard").then((m) => ({ default: m.AnalyticsDashboard })),
);
const StatsDashboard = lazyWithRetry(
  () => import("@/components/learner/StatsDashboard").then((m) => ({ default: m.StatsDashboard })),
);
const QuizRoom = lazyWithRetry(
  () => import("@/components/learner/QuizRoom").then((m) => ({ default: m.QuizRoom })),
);
const AIConversationRoom = lazyWithRetry(
  () => import("@/components/learner/AIConversationRoom").then((m) => ({ default: m.AIConversationRoom })),
);
const Atlas = lazyWithRetry(
  () => import("@/components/learner/Atlas").then((m) => ({ default: m.Atlas })),
);
const CultureView = lazyWithRetry(
  () => import("@/components/learner/CultureView").then((m) => ({ default: m.CultureView })),
);
const ConceptDetailView = lazyWithRetry(
  () => import("@/components/learner/ConceptDetailView").then((m) => ({ default: m.ConceptDetailView })),
);
const StoreView = lazyWithRetry(
  () => import("@/components/learner/StoreView").then((m) => ({ default: m.StoreView })),
);
const RankingDashboard = lazyWithRetry(
  () => import("@/components/learner/RankingDashboard").then((m) => ({ default: m.RankingDashboard })),
);
const AchievementsView = lazyWithRetry(
  () => import("@/components/learner/AchievementsView").then((m) => ({ default: m.AchievementsView })),
);
const InviteView = lazyWithRetry(
  () => import("@/components/learner/InviteView").then((m) => ({ default: m.InviteView })),
);
const SignLanguageView = lazyWithRetry(
  () => import("@/components/learner/SignLanguageView").then((m) => ({ default: m.SignLanguageView })),
);
const SignCreditsView = lazyWithRetry(
  () => import("@/components/learner/SignCreditsView").then((m) => ({ default: m.SignCreditsView })),
);
const Landing = lazyWithRetry(() => import("./pages/Landing.tsx").then((m: any) => ({ default: m.default })));
const AuthPage = lazyWithRetry(() => import("./pages/Auth.tsx"));
const Dashboard = lazyWithRetry(() => import("./pages/Dashboard.tsx"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound.tsx"));

// Fallback de route BORNÉ : au-delà de 12 s, l'écran de démarrage propose
// un réessai, un nettoyage des caches techniques et un retour à l'accueil.
// C'est la correction du « fond turquoise avec la mascotte seule » : le
// fallback Suspense n'était auparavant relié à aucune issue.
function RouteLoading() {
  return (
    <BootScreen
      label="Chargement de l'écran…"
      detail={`Préparation de « ${window.location.pathname} » et de tes données.`}
      timeoutMs={12_000}
    />
  );
}

/** Silent error boundary — if VlyToolbar crashes it renders nothing instead of
 *  crashing the whole app (e.g. hook errors in WebContainer environment). */
class ToolbarErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error) {
    console.warn("[VlyToolbar] Caught error, toolbar disabled:", err.message);
  }
  render() {
    return this.state.hasError ? null : this.props.children;
  }
}

/** Hard guard so runtime errors never leave the preview as a blank page. */
class RootErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string; stack: string }
> {
  state = { hasError: false, message: "", stack: "" };
  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error.message || "Unknown runtime error",
      stack: error.stack || "",
    };
  }
  componentDidCatch(err: Error) {
    console.error("[WebContainer preview] Root crash:", err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-noir px-6 py-10 text-ink">
          <div className="w-full max-w-md text-center">
            <p className="font-mono text-[0.625rem] tracking-[0.3em] text-gold uppercase">
              Kɪ́LINGO
            </p>
            <h1 className="mt-2 font-display text-xl font-semibold">
              Cet écran n'a pas pu démarrer.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">
              Tes données (profil, session, progression) sont conservées.
              Réessaie : si le problème vient d'un ancien fichier chargé par le
              navigateur, un rechargement suffit.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-gradient-to-r from-gold-strong to-gold px-5 py-2.5 text-sm font-semibold text-noir"
              >
                Réessayer
              </button>
              <button
                type="button"
                onClick={() => window.location.assign("/")}
                className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
              >
                Retour à l'accueil
              </button>
            </div>
            {this.state.message && (
              <details className="mt-5 text-left">
                <summary className="cursor-pointer text-xs text-ink-3">
                  Détails techniques
                </summary>
                <p className="mt-2 text-xs break-words text-ink-3">
                  {this.state.message}
                </p>
                {this.state.stack && (
                  <pre className="mt-2 max-h-40 overflow-auto rounded border border-white/10 p-2 text-[0.625rem] leading-4 text-ink-3">
                    {this.state.stack}
                  </pre>
                )}
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Avant tout montage : les préférences vivent désormais sous le préfixe
// « kilingo. » (elles étaient sous un ancien préfixe à deux lettres, voir
// brandMigration.ts). Doit passer avant le premier rendu, sinon la première
// composant lit une clé encore vide.
migrerPreferences();

/* ── CLIENT CONVEX, ET SON ABSENCE ─────────────────────────────────────
   `new ConvexReactClient(undefined)` lève (« No address provided ») AVANT
   `createRoot(...).render(...)` : aucune frontière d'erreur n'est montée à
   cet instant, React n'attrape donc rien — la page reste blanche, l'erreur
   n'existant que dans la console. On décide ici, et on le dit à l'écran. */
const CONVEX_URL = (import.meta.env.VITE_CONVEX_URL as string | undefined)?.trim();

function buildConvexClient(): { client: ConvexReactClient | null; error: string | null } {
  if (!CONVEX_URL) {
    return {
      client: null,
      error:
        "VITE_CONVEX_URL n'est pas défini dans ce projet. Copie `.env.example` en `.env.local`, puis lance `npx convex dev` : l'URL y est écrite automatiquement.",
    };
  }
  try {
    return { client: new ConvexReactClient(CONVEX_URL), error: null };
  } catch (err) {
    return {
      client: null,
      error: `VITE_CONVEX_URL (${CONVEX_URL}) est refusée par Convex : ${
        err instanceof Error ? err.message : String(err)
      }`,
    };
  }
}

const convexResult = buildConvexClient();



function RouteSyncer() {
  const location = useLocation();
  useEffect(() => {
    window.parent.postMessage(
      { type: "iframe-route-change", path: location.pathname },
      "*",
    );
  }, [location.pathname]);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (event.data?.type === "navigate") {
        if (event.data.direction === "back") window.history.back();
        if (event.data.direction === "forward") window.history.forward();
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  return null;
}


/** Redirection Atlas : les anciens chemins conservent leur ?q= (bookmarks). */
function RedirectToAtlas() {
  const [params] = useSearchParams();
  const qs = params.toString();
  return <Navigate to={qs ? `/app/atlas?${qs}` : "/app/atlas"} replace />;
}

function ThemeRuntime() {
  useThemeMode();
  return null;
}

/** Public viral entry point: keeps the referral code while crossing auth. */
function InviteEntry() {
  const { isLoading, isAuthenticated } = useAuth();
  const [params] = useSearchParams();
  const ref = params.get("ref");
  // Mémorise le code AVANT la redirection : le query string ne survit pas
  // toujours au aller-retour OAuth, le localStorage si. En effet, pas
  // pendant le rendu (le rendu doit rester sans effet de bord).
  useEffect(() => { rememberReferral(ref); }, [ref]);
  if (isLoading) return <RouteLoading />;
  if (isAuthenticated) return <Navigate to="/app/invite" replace />;
  const query = ref ? `&ref=${encodeURIComponent(ref)}` : "";
  return <Navigate to={`/auth?returnTo=${encodeURIComponent("/app/invite")}${query}`} replace />;
}

const rootEl = document.getElementById("root");
if (!rootEl) throw new Error("Élément #root introuvable — vérifie index.html.");

createRoot(rootEl).render(
  <StrictMode>
    {convexResult.client ? (
    <RootErrorBoundary>
      {/* Capture TOUTE erreur runtime (rendu, promesse, événement global) :
          dialogue avec le message + la stack exacte — la cause racine devient
          visible au lieu d'être avalée. */}
      <InstrumentationProvider>
      <ErrorBoundary>
      <ToolbarErrorBoundary>
        <VlyToolbar />
      </ToolbarErrorBoundary>
      <ConvexAuthProvider client={convexResult.client}>
        <LanguageProvider>
          {/* Restauration de la langue de l'interface depuis le profil —
              ne touche jamais aux langues d'apprentissage. */}
          <InterfaceLanguageSync />
          {/* Première ouverture : demande la langue de l'interface. */}
          <InterfaceLanguageGate />
          {/* Un démarrage d'auth qui ne se règle jamais devient un écran
              récupérable après 15 s, pas une mascotte éternelle. */}
          <StartupGuard>
          <ThemeRuntime />
          <PwaRuntime />
          <BrowserRouter>
            <LenisProvider>
            <RouteSyncer />
            <Suspense fallback={<RouteLoading />}>
              <Routes>
                <Route path="/" element={<Landing />} />
                <Route path="/invite" element={<InviteEntry />} />
                <Route
                  path="/auth"
                  element={<AuthPage redirectAfterAuth="/app" />}
                />

                {/* Coquille KILINGO : toutes les vues vivent ici. */}
                <Route
                  path="/app"
                  element={
                    <RequireAuth
                      redirectImmediately
                      title="Entre dans le mouvement"
                      description="Ta progression, ta mémoire et tes contenus t'attendent."
                    >
                      <AppShell />
                    </RequireAuth>
                  }
                >
                  <Route index element={<TodayRoute />} />

                  {/* MON ESPACE — profil, langues, progression, mémoire,
                      contenus sauvegardés : une seule section (§6). */}
                  <Route path="space" element={<MySpaceRoute />} />
                  {/* ANALYTICS — « Ta progression » : stats, insights, objectifs. */}
                  <Route
                    path="analytics"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <AnalyticsDashboard />
                      </Suspense>
                    }
                  />
                  {/* TABLEAU DE BORD — socle de KPIs et de graphiques
                      (Recharts), données de démonstration en attendant le
                      branchement sur le backend. */}
                  <Route
                    path="dashboard"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <StatsDashboard />
                      </Suspense>
                    }
                  />
                  {/* QUIZ — « Défis » : QCM, fill-in-the-blank, reverse. */}
                  <Route
                    path="quiz"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <QuizRoom />
                      </Suspense>
                    }
                  />
                  {/* ATLAS — recherche + ponts culturels (fusion des deux). */}
                  <Route
                    path="atlas"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <Atlas />
                      </Suspense>
                    }
                  />
                  {/* MODE CULTURE (PHASE 10-A) — socle des ponts culturels :
                      20 concepts universels × 30 langues (crossSeed). */}
                  <Route
                    path="culture"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <CultureView />
                      </Suspense>
                    }
                  />
                  {/* MODE CULTURE — détail d'un concept (PHASE 10-B) :
                      toutes les langues et expressions d'un concept. */}
                  <Route
                    path="culture/:slug"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <ConceptDetailView />
                      </Suspense>
                    }
                  />
                  {/* Anciens chemins : Recherche et Ponts sont maintenant
                      fusionnés dans l'Atlas — redirection automatique. */}
                  <Route path="search" element={<RedirectToAtlas />} />
                  <Route path="bridges" element={<RedirectToAtlas />} />
                  {/* CONVERSATION — « Chat IA » : personnages + scénarios. */}
                  <Route
                    path="conversation"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <AIConversationRoom />
                      </Suspense>
                    }
                  />

                  {/* BOUTIQUE (MOD 2) — gems, loot boxes, bonus. */}
                  <Route
                    path="store"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <StoreView />
                      </Suspense>
                    }
                  />

                  {/* MOD 4 — CLASSEMENT : global ou entre filleuls, sur trois
                      fenêtres (semaine, mois, tout) + podium et courbes. */}
                  <Route
                    path="ranking"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <RankingDashboard />
                      </Suspense>
                    }
                  />
                  {/* Ancien chemin `/app/leaderboard` : conservé pour ne
                      casser aucun lien ni favori. */}
                  <Route path="leaderboard" element={<Navigate to="/app/ranking" replace />} />

                  <Route
                    path="achievements"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <AchievementsView />
                      </Suspense>
                    }
                  />
                  {/* LANGUE DES SIGNES (LSF) — clips Wikimedia Commons avec
                      leur licence et leur crédit ; le gloss reste marqué
                      « à valider » et chaque fiche offre un signalement. */}
                  <Route
                    path="signs"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <SignLanguageView />
                      </Suspense>
                    }
                  />
                  <Route
                    path="signs/credits"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <SignCreditsView />
                      </Suspense>
                    }
                  />

                  <Route
                    path="invite"
                    element={
                      <Suspense fallback={<RouteLoading />}>
                        <InviteView />
                      </Suspense>
                    }
                  />

                  {/* Anciens chemins, conservés pour les liens existants. */}
                  <Route path="performance" element={<Navigate to="/app/space" replace />} />
                  {/* `/app/profile` reste un chemin valide : il ouvre
                      directement l'onglet Profil de Mon espace. */}
                  <Route path="profile" element={<Navigate to="/app/space?tab=profile" replace />} />

                  <Route path="discover" element={<DiscoverView />} />
                  {/* MEMORY — vue dédiée (parcourt la mémoire + lance la révision) */}
                  <Route path="memory" element={<MemoryView />} />
                  <Route path="shadow" element={<ShadowView />} />
                  <Route path="sleep" element={<SleepView />} />

                  {/* Media Hub — un module par route. */}
                  <Route path="screen" element={<MediaHubRoute tab="screen" />} />
                  <Route path="music" element={<MediaHubRoute tab="music" />} />
                  <Route path="books" element={<MediaHubRoute tab="books" />} />
                  <Route path="talk" element={<MediaHubRoute tab="talk" />} />
                  <Route path="hub" element={<MediaHubRoute tab="music" />} />
                  {/* Fiche adressable : partage, rechargement, retour. */}
                  <Route path="content/:key" element={<ContentRoute />} />

                  {/* Moteur de contenus (module interne). */}
                  <Route path="explore" element={<OvExploreRoute />} />
                  <Route
                    path="library"
                    element={<OvLibraryRoute tab="library" />}
                  />
                  <Route
                    path="history"
                    element={<OvLibraryRoute tab="history" />}
                  />
                  <Route
                    path="favorites"
                    element={<OvLibraryRoute tab="favorites" />}
                  />
                  <Route path="settings" element={<OvSettingsRoute />} />
                  {/* Administration : route conservée, gardée par le rôle. */}
                  <Route path="admin" element={<OvAdminRoute />} />
                </Route>

                {/* Ancien chemin, conservé pour les liens existants. */}
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
            </LenisProvider>
          </BrowserRouter>
          </StartupGuard>
        </LanguageProvider>
        <Toaster />
      </ConvexAuthProvider>
      </ErrorBoundary>
      </InstrumentationProvider>
    </RootErrorBoundary>
    ) : (
      <BackendDown
        heading="Backend injoignable"
        message={convexResult.error ?? "Backend Convex injoignable."}
        url={CONVEX_URL}
      />
    )}
  </StrictMode>,
);
