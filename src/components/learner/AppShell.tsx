import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery } from "convex/react";
import { Link, NavLink, useLocation, useOutlet } from "react-router";
import {
  BarChart3,
  Award,
  BookOpen,
  BrainCircuit,
  Clapperboard,
  MessageCircle,
  Compass,
  Flame,
  Gem,
  Globe2,
  Hand,
  Headphones,
  Heart,
  History,
  Home,
  Languages,
  LayoutDashboard,
  Library,
  Menu as MenuIcon,
  Map as MapIcon,
  Mic,
  Moon,
  Music2,
  Settings2,
  ShieldCheck,
  Sparkles,
  Store,
  Trophy,
  User,
  UserPlus,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { LANGUAGES } from "@/convex/languages";
import { LogoDropdown } from "@/components/LogoDropdown";
import { BrandLink, BrandLockup } from "@/components/brand/Logo";
import { NoirAmbience } from "@/components/fx/NoirAmbience";
import { NetworkBackdrop } from "@/components/fx/NetworkBackdrop";
import { MascotProvider } from "@/components/three/MascotProvider";
import { startFpsWatchdog, supportsReducedMotion, usePerfMode } from "@/lib/perf";
import { needsFocusOnboarding } from "@/lib/onboardingGate";
import { CountUp } from "@/components/fx/rewards";
import { FocusDialog } from "./FocusDialog";
import { Onboarding } from "./Onboarding";
import { LastChanceModal } from "./LastChanceModal";
import { StreakBanner } from "./StreakBanner";
import { NotificationsBell } from "./NotificationsBell";
import { useUnopenedLootCount } from "./LootBoxModal";
import { FirstTimeNicknameModal } from "./FirstTimeNicknameModal";
import { useGuestActivityPing } from "@/hooks/useGuestActivityPing";
import { Button } from "@/components/ui/button";
import { FlagIcon } from "@/components/ui/FlagIcon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  SUPPORTED_UI_LANGS,
  uiLangMeta,
  useI18n,
  type UiLang,
} from "@/lib/i18n";
import { tx } from "@/lib/i18n.screen";
import { useInterfaceLanguageChoice } from "./useInterfaceLanguage";
import { cn } from "@/lib/utils";
import { soundEngine } from "@/lib/soundEngine";
import { useAuth } from "@/hooks/use-auth";

/* ═══════════════════════════════════════════════════════════════════
   KILINGO — coquille authentifiée.

   Toutes les vues existantes (Dashboard, Découverte, Révision, Shadow,
   SleepShadow, Media Hub, Profil, Studio, moteur de contenus) sont
   montées ici via des routes imbriquées : aucune fonctionnalité n'est
   réécrite ni dupliquée, elles sont simplement raccordées.

   Navigation §5 : Accueil · Atlas · Ma bibliothèque · Ma mémoire ·
   Historique · Favoris · Stats · Classement · Succès · Langue des signes
   (LSF) · puis Boutique · Défis · Conversation · Mon espace · Inviter ·
   Paramètres.

   Media Hub masqué (12/10) : les entrées Films & vidéos · Musiques ·
   Livres · Audio ne sont plus rendues dans la navigation (voir
   MEDIA_NAV_HIDDEN ci-dessous). Les routes /app/screen, /app/music,
   /app/books et /app/talk restent montées : les liens directs continuent
   de fonctionner, mais plus aucun menu ne les expose.

   L'administration n'apparaît jamais dans la navigation utilisateur :
   elle n'est montée que si le compte connecté possède le rôle admin.
   ═══════════════════════════════════════════════════════════════════ */

type NavItem = {
  /** Clé i18n (namespace `nav`). */
  key: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Correspondance exacte de la route (utile pour la racine `/app`). */
  end?: boolean;
};

/**
 * Media Hub — retiré de la navigation.
 * Conservé comme source du titre d'en-tête (`labelKey`) pour qu'une visite
 * par URL directe affiche encore « Films & vidéos » et non « Accueil ».
 * Pour les ré-afficher : les recopier dans MAIN_NAV au même endroit.
 */
const MEDIA_NAV_HIDDEN: NavItem[] = [
  { key: "nav.screen", to: "/app/screen", icon: Clapperboard },
  { key: "nav.music", to: "/app/music", icon: Music2 },
  { key: "nav.books", to: "/app/books", icon: BookOpen },
  { key: "nav.audio", to: "/app/talk", icon: Mic },
];

/** §5 — navigation principale. */
const MAIN_NAV: NavItem[] = [
  { key: "nav.home", to: "/app", icon: Home, end: true },
  { key: "nav.atlas", to: "/app/atlas", icon: MapIcon },
  { key: "nav.culture", to: "/app/culture", icon: Globe2 },
  { key: "nav.library", to: "/app/library", icon: Library },
  { key: "nav.memory", to: "/app/memory", icon: Sparkles },
  { key: "nav.history", to: "/app/history", icon: History },
  { key: "nav.favorites", to: "/app/favorites", icon: Heart },
  { key: "nav.analytics", to: "/app/analytics", icon: BarChart3 },
  { key: "nav.dashboard", to: "/app/dashboard", icon: LayoutDashboard },
  { key: "nav.leaderboard", to: "/app/ranking", icon: Trophy },
  { key: "nav.achievements", to: "/app/achievements", icon: Award },
  { key: "nav.signs", to: "/app/signs", icon: Hand },
  { key: "nav.store", to: "/app/store", icon: Store },
  { key: "nav.quiz", to: "/app/quiz", icon: BrainCircuit },
  { key: "nav.conversation", to: "/app/conversation", icon: MessageCircle },
  { key: "nav.space", to: "/app/space", icon: User },
  { key: "nav.invite", to: "/app/invite", icon: UserPlus },
  { key: "nav.settings", to: "/app/settings", icon: Settings2 },
];

/** Modules conservés (§61) — regroupe les outils d'immersion. */
const TOOL_NAV: NavItem[] = [
  { key: "nav.discover", to: "/app/discover", icon: Compass },
  { key: "nav.shadow", to: "/app/shadow", icon: Headphones },
  { key: "nav.sleep", to: "/app/sleep", icon: Moon },
];

/**
 * Administration — hors navigation utilisateur.
 * Ce groupe n'est monté que si le compte connecté est administrateur ;
 * le backend revérifie de toute façon le rôle à chaque appel.
 */
const ADMIN_NAV: NavItem[] = [
  { key: "nav.admin", to: "/app/admin", icon: ShieldCheck },
];

/** Barre inférieure mobile : les 4 gestes du quotidien. */
const MOBILE_NAV: NavItem[] = [
  { key: "nav.home", to: "/app", icon: Home, end: true },
  { key: "nav.discover", to: "/app/discover", icon: Compass },
  { key: "nav.memory", to: "/app/memory", icon: Sparkles },
  { key: "nav.atlas", to: "/app/atlas", icon: MapIcon },
];

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return cn(
    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
    isActive
      ? "bg-gold/10 font-medium text-gold"
      : "text-ink-2 hover:bg-white/[0.03] hover:text-ink",
  );
}

function NavEntry({ item }: { item: NavItem }) {
  const { t } = useI18n();
  // MOD 2 — pastille or sur l'icône Boutique : loot boxes non ouvertes.
  const unopenedLoot = useUnopenedLootCount();
  const showLootDot = item.key === "nav.store" && (unopenedLoot ?? 0) > 0;
  return (
    <li>
      <NavLink to={item.to} end={item.end} className={navLinkClass}>
        {({ isActive }) => (
          <>
            {isActive && (
              <span
                aria-hidden
                className="absolute inset-y-1.5 start-0 w-0.5 rounded-full bg-gold"
              />
            )}
            <span className="relative shrink-0">
              <item.icon className="ln-nav-flip size-4" />
              {showLootDot && (
                <span
                  aria-hidden
                  className="absolute -end-1.5 -top-1.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full border border-noir bg-gold px-0.5 font-mono text-[0.5rem] font-bold text-noir"
                >
                  {unopenedLoot! > 9 ? "9+" : unopenedLoot}
                </span>
              )}
            </span>
            <span className="min-w-0 truncate">{t(item.key)}</span>
          </>
        )}
      </NavLink>
    </li>
  );
}

/** Les libellés sont re-clés sur la langue : fondu au changement de langue. */
function NavGroup({ label, items }: { label: string; items: NavItem[] }) {
  const { lang } = useI18n();
  return (
    <div key={lang} className="ln-lang-fade">
      <p className="px-3 pb-2 font-mono text-[0.625rem] tracking-[0.2em] text-ink-3 uppercase">
        {label}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <NavEntry key={item.to} item={item} />
        ))}
      </ul>
    </div>
  );
}

function NavList({ isAdmin }: { isAdmin: boolean }) {
  const { t } = useI18n();
  return (
    <div className="space-y-5">
      <NavGroup label={t("nav.mainNav")} items={MAIN_NAV} />
      <NavGroup label={t("nav.tools")} items={TOOL_NAV} />
      {isAdmin && <NavGroup label={t("nav.admin")} items={ADMIN_NAV} />}
    </div>
  );
}

function Brand() {
  return <BrandLink to="/app" size="sm" />;
}

/** Sélecteur de langue d'interface : code + nom natif, hover or. */
function UiLangSelect() {
  const { lang, t } = useI18n();
  // Applique ET enregistre dans le profil quand un compte est connecté ;
  // le choix local reste la source immédiate (aucun blocage réseau).
  const { apply } = useInterfaceLanguageChoice();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("common.uiLang")}
          className="gap-2 border border-white/10 text-ink-2 hover:text-gold"
        >
          <Languages className="size-4" />
          <span className="font-mono text-xs uppercase">{lang}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-60 border-white/10 bg-noir-2"
      >
        {SUPPORTED_UI_LANGS.map((code: UiLang) => {
          const meta = uiLangMeta(code);
          return (
            <DropdownMenuItem
              key={code}
              onClick={() => void apply(code)}
              className={cn(
                "cursor-pointer gap-3",
                code === lang ? "text-gold" : "text-ink-2 focus:text-gold",
              )}
            >
              <span className="w-6 font-mono text-[0.625rem] uppercase">
                {code}
              </span>
              <span className="min-w-0 flex-1 truncate">{meta.native}</span>
              {meta.coverage === "partial" && (
                <span className="font-mono text-[0.5rem] tracking-wider text-ink-3 uppercase">
                  {t("common.uiLangPartial")}
                </span>
              )}
              {code === lang && (
                <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-gold" />
              )}
            </DropdownMenuItem>
          );
        })}
        {uiLangMeta(lang).coverage === "partial" && (
          <p className="border-t border-white/5 px-2 py-2 text-[0.625rem] leading-snug text-ink-3">
            {t("common.uiLangPartialNote")}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Mémorise l'échappatoire à l'onboarding le temps de la session onglet. */
const SKIP_ONBOARDING_KEY = "kilingo.onboarding.skipped";

/* ═══════════════════════════════════════════════════════════════════
   TRANSITION DE PAGE — le geste commun à toutes les routes `/app`.

   Un seul mouvement pour les trois régimes : la vue entrante monte de
   12px, la sortante repart vers le haut, en `mode="wait"` pour que deux
   pages ne se superposent jamais.

     • normal  — 400 ms + `--ln-ease-out` (0.16, 1, 0.3, 1), les tokens
       maison des arrivées : assez ample pour se lire comme un déplacement
       et non comme un clignotement.
     • lite    — watchdog FPS (`usePerfMode`) : 150 ms + `--ln-ease`, la
       version courte, pour la machine qui rame.
     • reduced — `prefers-reduced-motion` : AUCUN translate, un fondu seul.
       Le bloc global de `index.css` ne coupe que les animations CSS
       (`animation-duration: 0.01ms`) ; Framer Motion anime en JS et n'y
       réagit pas — ce régime se décide donc ICI, sinon la page glisserait
       400 ms pour exactement les gens qui ont demandé l'inverse.

   La variante 3D (pivot `rotateY` + `translateZ` sous `perspective`) qui
   occupait ce bloc a été retirée au profit de cette transition 2D ; elle
   reste dans l'historique du fichier (`git log -p`).

   Exporté : c'est ce composant — et pas une copie — qu'un banc d'essai
   peut monter seul pour mesurer la durée et l'absence de chevauchement.
   ═══════════════════════════════════════════════════════════════════ */
export function RouteTransition() {
  const { pathname } = useLocation();
  // `useOutlet()` rend l'élément de LA route courante : le figer ici est ce
  // qui laisse la page sortante rester la page sortante. Avec le composant
  // `<Outlet />`, la copie que `AnimatePresence` conserve pendant la sortie
  // relit le contexte du routeur et affiche DÉJÀ la nouvelle page — mesuré au
  // banc d'essai : la page entrante apparaissait à pleine opacité, puis
  // s'effaçait et revenait. Ici, la sortie anime l'ancienne page pour de bon.
  const outlet = useOutlet();
  const perfMode = usePerfMode();
  const reducedMotion = supportsReducedMotion();
  const fullMotion = perfMode === "full" && !reducedMotion;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
        animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
        exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
        transition={
          fullMotion
            ? { duration: 0.4, ease: [0.16, 1, 0.3, 1] }
            : { duration: 0.15, ease: [0.4, 0, 0.2, 1] }
        }
      >
        {outlet}
      </motion.div>    </AnimatePresence>
  );
}

/** Jabari partage son humeur dans tout le shell : une seule source d'état. */
export function AppShell() {
  return (
    <MascotProvider>
      <AppShellInner />
    </MascotProvider>
  );
}

function AppShellInner() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  useEffect(() => startFpsWatchdog(), []);
  // Le thème global est initialisé par ThemeRuntime à la racine.
  const [soundMuted, setSoundMuted] = useState(soundEngine.isMuted());
  const [navOpen, setNavOpen] = useState(false);
  /* Referme le tiroir mobile à chaque navigation, sans effet ni rendu
     supplémentaire : ajustement d'état pendant le rendu (motif React). */
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setNavOpen(false);
  }
  const [focusOpen, setFocusOpen] = useState(false);
  const myLanguages = useQuery(api.learning.myLanguages);
  // Le rôle vient du backend : l'interface ne fait que s'y conformer.
  const access = useQuery(api.ovAdmin.amIAdmin);
  const isAdmin = access?.admin === true;
  const { user } = useAuth();
  // Invités : dernière activité serveur (purge à 28 jours). Aucun appel
  // pour un compte e-mail — le hook sort avant d'écrire.
  useGuestActivityPing();
  // MOD 4 — pseudo obligatoire à la première connexion. On attend que le doc
  // user soit chargé (user non nul) pour éviter un flash sur l'écran de login.
  const needsNickname = user != null && !user.displayName;

  // MOD 2 — économie : compteur gems (header) + badge Double XP animé.
  const doubleXp = useQuery(api.gamification.hasDoubleXp);
  const [, setXpTick] = useState(0);
  useEffect(() => {
    if (!doubleXp?.active) return;
    const id = setInterval(() => setXpTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [doubleXp?.active]);

  // MOD 1 — C : au premier chargement, si la dernière activité date de
  // plus de 24 h, le modal « Dernière chance » prend la main (une seule
  // fois par session de navigation — sessionStorage).
  const myStats = useQuery(api.gamification.getUserStats);
  const [lastChanceOpen, setLastChanceOpen] = useState(false);
  useEffect(() => {
    const seenKey = "kilingo.lastChance.seen";
    let seen = false;
    try {
      seen = sessionStorage.getItem(seenKey) === "1";
    } catch {
      seen = false;
    }
    if (seen || !myStats) return;
    if (myStats.lastActiveAt > 0 && Date.now() - myStats.lastActiveAt > 24 * 3_600_000) {
      try {
        sessionStorage.setItem(seenKey, "1");
      } catch {
        /* sans sessionStorage : ré-affichage possible, sans crash */
      }
      setLastChanceOpen(true);
    }
  }, [myStats]);

  // Premier passage : aucune langue de focus → l'onboarding prend la main.
  // Il propose toujours de passer outre (« Explorer d'abord ») : sans cela, la
  // porte remplace TOUTE l'app et aucune URL — pas même /app/conversation —
  // n'atteint son écran. Le choix est mémorisé en sessionStorage : sans cela
  // un simple rechargement (F5) rejetait l'utilisateur sur l'onboarding.
  // La porte dépend du FOCUS ACTIF, pas du nombre de lignes : un compte qui a
  // désactivé ses langues garde des `rows` mais n'a plus de focus, et doit
  // repasser par l'onboarding. `undefined` (chargement) ne déclenche rien.
  const needsOnboarding = needsFocusOnboarding(myLanguages);
  const [skipOnboarding, setSkipOnboarding] = useState(() => {
    try {
      return sessionStorage.getItem(SKIP_ONBOARDING_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const setSkip = useCallback((next: boolean) => {
    setSkipOnboarding(next);
    try {
      if (next) sessionStorage.setItem(SKIP_ONBOARDING_KEY, "1");
      else sessionStorage.removeItem(SKIP_ONBOARDING_KEY);
    } catch {
      /* sans sessionStorage : l'échappatoire ne tient pas jusqu'au rechargement */
    }
  }, []);

  const activeFocus = myLanguages?.activeFocus ?? [];
  const focusLabel = activeFocus.length
    ? activeFocus
        .map((code) => LANGUAGES.find((l) => l.code === code)?.name ?? code)
        .join(" · ")
    : t("nav.noFocus");

  if (needsOnboarding && !skipOnboarding) {
    return (
      <div className="relative min-h-screen bg-noir text-ink">
        <NoirAmbience />
        <NetworkBackdrop />
        <Onboarding />
        <button
          type="button"
          onClick={() => setSkip(true)}
          className="fixed inset-x-0 bottom-6 z-50 mx-auto w-fit rounded-full border border-white/15 bg-noir/80 px-5 py-2 text-xs text-ink-2 backdrop-blur transition-colors hover:border-gold/50 hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/50 focus-visible:outline-none"
        >
          {t("onboarding.exploreFirst")}
        </button>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-noir text-ink">
      <NoirAmbience />

      {/* ── Barre latérale (desktop) ──────────────────────────────── */}
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-white/5 bg-noir-2/50 backdrop-blur-sm lg:flex">
        <div className="flex h-16 items-center border-b border-white/5 px-5">
          <Brand />
        </div>
        <nav
          aria-label={t("nav.mainNav")}
          className="flex-1 overflow-y-auto px-3 py-5"
        >
          <NavList isAdmin={isAdmin} />
        </nav>
        <p className="border-t border-white/5 px-5 py-4 text-[0.6875rem] leading-relaxed text-ink-3">
          {tx("N'étudie pas la culture. Vis-la.")}
        </p>
      </aside>

      {/* ── Colonne de contenu ────────────────────────────────────── */}
      <div className="relative flex min-h-screen flex-col lg:ps-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-white/5 bg-noir/80 px-3 backdrop-blur sm:gap-3 sm:px-4 lg:h-16 lg:px-8">
          {/* Marque masquée sous 350 px : à cette largeur, le son et les
              trois contrôles de compte doivent rester accessibles. */}
          <div className="hidden min-[350px]:block lg:hidden">
            <Brand />
          </div>
          <span className="hidden font-display text-lg font-semibold lg:block">
            <span className="text-ink-3">—</span>{" "}
            <span className="text-gold">{t(labelKey(pathname))}</span>
          </span>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => setFocusOpen(true)}
            aria-label={t("nav.changeFocus")}
            className="hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-[0.6875rem] text-ink-2 transition-colors hover:border-gold/40 hover:text-gold sm:flex"
          >
            {/* Le focus actif EN DRAPEAUX : l'en-tête doit montrer la même
                imagerie que la boîte de sélection (mêmes classes de cadrage).
                Au-delà de deux langues, l'anneau les fait se chevaucher. */}
            {activeFocus.length > 0 ? (
              <span className="flex shrink-0 -space-x-1.5">
                {activeFocus.slice(0, 2).map((code) => (
                  <FlagIcon
                    key={code}
                    languageCode={code}
                    eager
                    className="ring-1 ring-noir"
                  />
                ))}
              </span>
            ) : (
              <Flame className="size-3.5 text-gold" />
            )}
            <span className="min-w-0 max-w-40 truncate">{focusLabel}</span>
          </button>
          {/* MOD 2 — compteur gems (toutes pages) + badge Double XP.
              LOT H — count-up 600 ms à chaque gain, et `data-coin-target` :
              c'est la cible de la traînée de pièces (fx/coinTrail), qui le
              fait pulser à l'arrivée. */}
          <Link
            to="/app/store"
            data-coin-target=""
            className="hidden items-center gap-1 rounded-full border border-gold/30 px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold/10 sm:flex"
            aria-label={t("nav.store")}
          >
            <Gem className="size-3.5" aria-hidden /> <CountUp value={myStats?.gems ?? 0} />
          </Link>
          {doubleXp?.active && (
            <span
              className="hidden animate-pulse items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1.5 text-[0.6875rem] font-semibold text-gold sm:flex"
              title={t("store.doubleXpTitle")}
            >
              <Zap className="size-3" />×2 ·{" "}
              {Math.max(1, Math.ceil((doubleXp.remainingMs || 0) / 60_000))} min
            </span>
          )}
          <button
            type="button"
            onClick={() => { const next = soundEngine.toggleMuted(); setSoundMuted(next); soundEngine.play("click"); }}
            className="flex size-9 items-center justify-center rounded-full border border-white/10 text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
            aria-label={t(soundMuted ? "sound.unmute" : "sound.mute")}
            title={t(soundMuted ? "sound.unmute" : "sound.mute")}
          >
            {soundMuted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <NotificationsBell />
          <UiLangSelect />
          <LogoDropdown />
        </header>

        {/* MOD 1 — A : bannière rouge streak (20-24 h), toutes pages /app. */}
        <StreakBanner />

        {/* Rappel de l'onboarding écarté : l'app reste navigable, mais le
            choix des langues de focus conditionne les quiz et les cartes. */}
        {needsOnboarding && !nudgeDismissed && (
          <div className="mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/30 bg-gold/5 px-4 py-3 lg:mx-8">
            <p className="text-xs text-ink-2">{t("onboarding.noFocusHint")}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNudgeDismissed(false);
                  setSkip(false);
                  setFocusOpen(true);
                }}
                className="rounded-lg border border-gold/40 px-3 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold/10"
              >
                {t("onboarding.pickFocus")}
              </button>
              <button
                type="button"
                onClick={() => setNudgeDismissed(true)}
                aria-label={t("common.close")}
                className="p-1 text-ink-3 transition-colors hover:text-ink"
              >
                <X className="size-4" />
              </button>
            </div>
          </div>
        )}

        <FocusDialog open={focusOpen} onOpenChange={setFocusOpen} />
        <LastChanceModal
          open={lastChanceOpen}
          onClose={() => setLastChanceOpen(false)}
        />
        <FirstTimeNicknameModal open={needsNickname} />

        <main className="flex-1 px-4 pt-6 pb-24 lg:px-8 lg:pt-8 lg:pb-12">
          {/* Transition de page : toute la mécanique — durées, régime
              `lite`, garde reduced-motion — vit dans `RouteTransition`. */}
          <RouteTransition />
        </main>
      </div>

      {/* ── Navigation mobile ────────────────────────────────────── */}
      <nav
        aria-label={t("nav.mainNav")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/5 bg-noir/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {MOBILE_NAV.map((item) => (
            <li key={item.to} className="min-w-0">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center gap-1 py-2.5 text-[0.625rem] transition-colors",
                    isActive ? "text-gold" : "text-ink-3",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      className={cn("ln-nav-flip size-5", isActive && "drop-shadow-[0_0_8px_rgba(212,165,116,0.45)]")}
                    />
                    <span className="min-w-0 truncate px-1">{t(item.key)}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="min-w-0">
            <Sheet open={navOpen} onOpenChange={setNavOpen}>
              <SheetTrigger asChild>
                <button
                  type="button"
                  className="flex w-full flex-col items-center gap-1 py-2.5 text-[0.625rem] text-ink-3 transition-colors hover:text-gold"
                >
                  <MenuIcon className="size-5" />
                  <span>{t("nav.menu")}</span>
                </button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="max-h-[85dvh] overflow-y-auto border-white/10 bg-noir-2 p-5"
              >
                <SheetTitle className="mb-4 font-display text-lg">
                  <BrandLockup size="sm" />
                </SheetTitle>
                <NavList isAdmin={isAdmin} />
              </SheetContent>
            </Sheet>
          </li>
        </ul>
      </nav>
    </div>
  );
}

/**
 * Clé i18n du titre affiché dans l'en-tête.
 * Deux routes ne portent pas le nom de leur module : `/app/talk` est l'onglet
 * « Audio » du Media Hub, et `/app/space` réunit l'ancien « Mon espace » et
 * l'ancien « Profil ».
 */
const ROUTE_LABEL: Record<string, string> = {
  "/app": "nav.home",
  "/app/talk": "nav.audio",
  "/app/hub": "nav.hub",
  "/app/signs": "nav.signs",
  "/app/signs/credits": "nav.signs",
  "/app/space": "nav.space",
  "/app/analytics": "nav.analytics",
  "/app/dashboard": "nav.dashboard",
  "/app/performance": "nav.space",
  "/app/profile": "nav.space",
};

function labelKey(pathname: string): string {
  const normalized = pathname.replace(/\/+$/, "") || "/app";
  // Mode culture : la vue détail du concept (« /app/culture/:slug »)
  // garde le nom du module dans l'en-tête, comme les routes masquées.
  const known = ROUTE_LABEL[normalized] ??
    (normalized.startsWith("/app/culture") ? "nav.culture" : undefined);
  if (known) return known;
  // MEDIA_NAV_HIDDEN inclus : une route masquée garde son nom dans l'en-tête.
  const hit = [...MAIN_NAV, ...TOOL_NAV, ...MEDIA_NAV_HIDDEN].find(
    (i) => i.to === normalized,
  );
  return hit?.key ?? "nav.home";
}
