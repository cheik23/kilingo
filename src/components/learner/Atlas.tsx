import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAction, useMutation, useQuery } from "convex/react";
import { useNavigate, useSearchParams } from "react-router";
import {
  BookOpen,
  Brain,
  Compass,
  Globe,
  Heart,
  Languages,
  Loader2,
  Map as MapIcon,
  Mic,
  Music2,
  Network,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import { registerKey } from "@/convex/languages";
import { MediaCard } from "@/components/openverse/MediaCard";
import { LANGS, langLabel, type Content } from "@/openverse/model";
import { SpeakButton } from "./SpeakButton";
import { ExpressionCultureBlock } from "./ExpressionDetailCard";
import { hasCultureContent } from "@/data/slang-culture";
import { PlaceEmpty, PlaceHeader } from "@/components/fx/PlaceHeader";
import { translateAtlasReason } from "@/lib/i18n.atlas";
import { Card3D } from "@/components/fx/Card3D";
import { normWord, resolveInLang, type LocalizedEntry } from "@/lib/dictionary";
import {
  ATLAS_DYNAMIC_BUDGET_MS,
  ATLAS_SEARCH_BUDGET_MS,
} from "@/lib/atlasBudget";
import {
  analyzeAtlasQuery,
  correctQuery,
  detectLanguage,
  findAtlasReference,
  type AtlasExample,
} from "@/lib/atlasLinguistics";
import {
  loadDefLang,
  saveDefLang,
  UI_LANGS,
  uiLangMeta,
  useI18n,
  type UiLang,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useLocalizedText } from "@/lib/translate";
import { displayContext } from "@/lib/pedagogicalContext";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════
   ATLAS — Recherche + Ponts culturels dans une seule page.

   Deux modes : RECHERCHE (défaut — base d'expressions, dictionnaire
   dynamique, contenus) et EXPLORATION (concepts culturels multi-langues).
   Un mot qui appartient à un concept fait apparaître l'encart « Pont
   culturel » en tête des résultats ; chaque chip bascule vers cette
   expression. Thème or/noir (ln-card, text-gold, bg-noir), zéro crash
   sur données vides : hooks toujours inconditionnels, fallbacks partout.
   ═══════════════════════════════════════════════════════════════════ */

const SLANG_REGISTERS = new Set(["street", "vulgar", "internet"]);

/**
 * Les fiches de référence emploient les mots français « familier », « argot »,
 * « vulgaire » ; les données historiques emploient « casual », « street »…
 * On projette les premiers sur les identifiants i18n existants — jamais de
 * registre traduit par approximation.
 */
function registerI18nKey(register: string): string | null {
  const direct = registerKey(register);
  if (direct) return direct;
  switch (register) {
    case "argot":
      return "urban";
    case "familier":
      return "colloquial";
    case "vulgaire":
      return "unfiltered";
    case "internet":
      return "trending";
    default:
      return null;
  }
}

/**
 * Une phrase de contexte est RÉELLE (jamais un libellé d'import type
 * « Importé depuis Urban Dictionary ») — sinon la section est masquée.
 */
function isRealSentence(s: string | undefined): s is string {
  const t = (s ?? "").trim();
  if (t.length < 12) return false;
  if (/^Importé depuis/.test(t)) return false;
  return /\s/.test(t) || t.length > 25;
}

/** Sections de contenus : un onglet mental par usage. */
const CONTENT_GROUPS: {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  kinds: string[];
}[] = [
  { key: "screen", label: "Films & vidéos", icon: Sparkles, kinds: ["movie", "series", "video"] },
  { key: "music", label: "Musiques", icon: Music2, kinds: ["music"] },
  { key: "books", label: "Livres", icon: BookOpen, kinds: ["book"] },
  { key: "talk", label: "Podcasts & audio", icon: Mic, kinds: ["podcast", "audio"] },
];

type SlangRow = {
  _id: string;
  language: string;
  expression: string;
  literal?: string;
  meaning: string;
  context: string;
  register: string;
  region: string;
  popularity: number;
  mediaRefs?: string[];
  meaningLang?: string;
};

/* ── Blocs de la fiche du mot recherché ───────────────────────────── */

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-white/5 py-3 first:border-0 first:pt-0">
      <p className="font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
        {label}
      </p>
      <div className="mt-1.5 text-sm leading-relaxed text-ink-2">{children}</div>
    </div>
  );
}

/**
 * Exemple d'une fiche de référence : originale (gris) puis traduction
 * (or). La traduction éditoriale est prioritaire ; à défaut, la cascade
 * existante est utilisée et son échec est DIT, jamais masqué.
 */
function ReferenceExample({
  example,
  sourceLang,
  target,
}: {
  example: AtlasExample;
  sourceLang: string;
  target: UiLang;
}) {
  const curated =
    target === "fr" ? example.translation?.fr : example.translation?.en;
  const auto = useLocalizedText(
    curated ? undefined : example.text,
    sourceLang,
    target,
  );
  const automatic =
    auto.value && normWord(auto.value) !== normWord(example.text)
      ? auto.value
      : undefined;
  const translation = curated ?? automatic;
  return (
    <span className="block space-y-0.5">
      <span className="block text-xs italic text-ink-3">« {example.text} »</span>
      {translation ? (
        <span className="block text-sm font-medium text-gold">« {translation} »</span>
      ) : sourceLang !== target ? (
        <span className="block text-[0.6875rem] text-ink-3">
          {" "}{tx("traduction indisponible pour cette langue")}{" "}</span>
      ) : null}
    </span>
  );
}

/** Carte compacte d'une expression touchée par la recherche. */
function ExpressionCard({
  row,
  favorite,
  onFavorite,
  onLearn,
  onPick,
}: {
  row: SlangRow;
  favorite: boolean;
  onFavorite: () => void;
  onLearn: () => void;
  onPick: () => void;
}) {
  const { t } = useI18n();
  const lang = LANGS.find((l) => l.code === row.language);
  const rk = registerKey(row.register);
  return (
    <div className="ln-card flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onPick}
          className="min-w-0 text-left font-display text-lg italic text-ink hover:text-gold"
        >
          {row.expression}
        </button>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onFavorite}
            aria-label={favorite ? tx("Retirer des favoris") : tx("Ajouter aux favoris")}
            aria-pressed={favorite}
            className={cn(
              "flex size-7 items-center justify-center rounded-full border transition-colors",
              favorite
                ? "border-gold/40 bg-gold/10 text-gold"
                : "border-white/10 text-ink-3 hover:border-gold/30 hover:text-gold",
            )}
          >
            <Heart className={cn("size-3.5", favorite && "fill-current")} />
          </button>
          <button
            type="button"
            onClick={onLearn}
            aria-label={tx("Ajouter à ma mémoire")}
            className="flex size-7 items-center justify-center rounded-full border border-white/10 text-ink-3 transition-colors hover:border-gold/30 hover:text-gold"
          >
            <Brain className="size-3.5" />
          </button>
        </div>
      </div>
      <p className="mt-1 text-sm text-ink-2">{row.meaning}</p>
      {/* BOUCLIER — gabarit PURE/DIRECTIVE/AMBIGUOUS → masqué, MIXED →
          exemple seul, LABEL/libre → intact. */}
      {displayContext(row.context) && (
        <p className="mt-1.5 line-clamp-2 text-xs text-ink-3">
          {displayContext(row.context)}
        </p>
      )}
      <p className="mt-3 font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
        {lang?.flag ?? "🌐"} {row.region} · {rk ? t(`registers.${rk}`) : row.register}
      </p>
    </div>
  );
}

/* ── Sélecteur de langue cible (12 langues, drapeaux) ─────────────── */

function DefLangSelect({
  value,
  onPick,
  ariaLabel,
}: {
  value: UiLang;
  onPick: (l: UiLang) => void;
  ariaLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onEsc);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="flex h-12 items-center gap-2 rounded-xl border border-white/10 bg-noir-2 px-3.5 font-mono text-xs font-semibold text-gold transition-colors hover:border-gold/40"
      >
        <Languages className="size-4" />
        <span aria-hidden>{uiLangMeta(value).flag}</span>
        {value.toUpperCase()}
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute end-0 top-14 z-50 max-h-80 w-44 overflow-auto rounded-xl border border-white/10 bg-noir-2 p-1 shadow-2xl">
            {UI_LANGS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => {
                  onPick(l);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  l === value
                    ? "bg-gold/10 text-gold"
                    : "text-ink-2 hover:bg-gold/10 hover:text-gold"
                }`}
              >
                <span aria-hidden>{uiLangMeta(l).flag}</span>
                <span className="flex-1 text-start">{uiLangMeta(l).native}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════
   PAGE ATLAS
   ═══════════════════════════════════════════════════════════════════ */

export function Atlas() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const query = (params.get("q") ?? "").trim();
  // Mode : une recherche active (q) force Recherche ; sinon `mode=explore`.
  const mode: "search" | "explore" =
    query.length > 0 || params.get("mode") !== "explore" ? "search" : "explore";

  const [draft, setDraft] = useState(query);
  /* Le champ suit la requête de l'URL (chip, retour historique) sans effet
     ni rendu supplémentaire : ajustement d'état pendant le rendu. */
  const [draftQuery, setDraftQuery] = useState(query);
  if (draftQuery !== query) {
    setDraftQuery(query);
    setDraft(query);
  }
  const setMode = useCallback(
    (m: "search" | "explore") => {
      const next = new URLSearchParams(params);
      if (m === "explore") next.set("mode", "explore");
      else next.delete("mode");
      setParams(next);
    },
    [params, setParams],
  );

  // Langue cible : traduction des définitions ET filtre rapide des ponts.
  const [defLang, setDefLangState] = useState<UiLang>(loadDefLang);
  const setDefLang = useCallback((l: UiLang) => {
    setDefLangState(l);
    saveDefLang(l);
  }, []);

  /* ── COUCHE LINGUISTIQUE (P0.3.15) ─────────────────────────────────
     La requête est corrigée AVANT tout appel externe. La langue est
     détectée, jamais supposée anglaise : c'est ce qui envoyait
     « Comment ça vas » à Urban Dictionary et affichait la définition
     d'un cocktail (jus d'orange + vodka) comme le sens du français. */
  const correction = useMemo(() => correctQuery(query), [query]);
  const corrected = correction.corrected || query.trim();
  const detection = correction.detection;
  const lookupLang = detection.lang === "unknown" ? "en" : detection.lang;
  const referencePreview = useMemo(
    () => findAtlasReference(corrected),
    [corrected],
  );

  /* ── Ponts culturels : lecture seule côté client ────────────────────
     PHASE 11 (C-3) — le seed n'est plus déclenché depuis l'interface :
     `seedCrossConcepts` est passé en fonction interne (exploitation via
     `npx convex run`). La donnée est déjà en base, la lecture suffit ;
     l'Atlas affiche son état vide si le seed n'a pas encore tourné. */
  const recordActivity = useMutation(api.achievements.recordActivity);
  const crossConcepts = useQuery(api.crossSeed.getCrossConcepts, {});
  useEffect(() => {
    if (query.trim().length >= 2) void recordActivity({ metric: "atlas:uses" });
  }, [query, recordActivity]);
  useEffect(() => {
    if (mode === "explore" && crossConcepts && crossConcepts.length > 0) {
      void recordActivity({ metric: "cross:uses" });
    }
  }, [crossConcepts, mode, recordActivity]);

  /* ── Suggestions populaires (recherche vide) ─────────────────────── */
  const trending = useQuery(api.slang.trending, { limit: 10 });

  /* ── RECHERCHE : état (repris de SearchPage) ───────────────────────
     Chaque réponse est stockée AVEC la clé de la requête qui l'a produite,
     et l'état affiché est dérivé au rendu. Deux défauts disparaissent :
       · la définition et les contenus du terme PRÉCÉDENT ne restent plus
         affichés pendant le chargement du nouveau ;
       · « loading » est vrai dès le premier rendu de la nouvelle requête,
         sans effet de réinitialisation ni rendu en cascade. */
  const [dictAnswer, setDictAnswer] = useState<{
    key: string;
    entry: LocalizedEntry | null;
  } | null>(null);
  const [contentAnswer, setContentAnswer] = useState<{
    key: string;
    items: Content[];
  } | null>(null);
  const [addingDyn, setAddingDyn] = useState(false);

  const dictKey = `${corrected}\u0000${lookupLang}\u0000${defLang}`;
  const searchable = query.length >= 2;
  const dict: LocalizedEntry | null | undefined = !searchable
    ? undefined
    : dictAnswer?.key === dictKey
      ? dictAnswer.entry
      : undefined;
  const loadingDict = searchable && dictAnswer?.key !== dictKey;
  const items =
    searchable && contentAnswer?.key === query ? contentAnswer.items : [];
  const loadingContent = searchable && contentAnswer?.key !== query;

  const localRows = useQuery(
    api.slang.searchLocal,
    corrected.length >= 2 ? { query: corrected, limit: 20 } : "skip",
  ) as SlangRow[] | undefined;
  /* Signature stable des lignes locales : Convex renvoie un nouveau tableau à
     chaque émission, même à contenu identique. Dépendre de l'identité du
     tableau relançait la cascade dynamique (et payait un second appel
     fournisseur) alors que la réponse était déjà arrivée. */
  const localRowsKey = useMemo(
    () =>
      localRows === undefined
        ? "pending"
        : localRows.length === 0
          ? "empty"
          : `rows:${localRows.map((row) => row._id).join(",")}`,
    [localRows],
  );

  const favoriteIds = useQuery(api.favorites.favoriteSlangIds);
  const toggleFavorite = useMutation(api.favorites.toggleSlangFavorite);
  const addToSrs = useMutation(api.learning.addToSrs);

  /* ── Dictionnaire dynamique (mots HORS base) ──────────────────────
     Appelé UNIQUEMENT quand la base locale n'a rien : la cascade de
     traduction et l'Urban Dictionary prennent alors le relais.          */
  const lookupDynamic = useAction(api.dynamicDict.lookupDynamic);
  const addDynamicCard = useMutation(api.dynamicMemory.addDynamicCard);
  /** Incrémenté par « Réessayer » : relance la cascade pour le même terme. */
  const [dynAttempt, setDynAttempt] = useState(0);
  /** Réponse du dictionnaire dynamique, estampillée par sa requête. */
  type DynAnswer =
    | {
        status: "done";
        origin: string;
        content: string;
        contentSrc?: string;
        example?: string;
        exampleTr?: string;
        meaningLang?: string;
      }
    | { status: "error" }
    /* Budget global épuisé : on le dit, on n'invente rien, on laisse
       réessayer. Un résultat tardif est ignoré (l'écran a déjà répondu). */
    | { status: "timeout" };
  const [dynAnswer, setDynAnswer] = useState<{
    key: string;
    value: DynAnswer;
  } | null>(null);
  /* Clé réelle de la recherche dynamique : terme corrigé, langue cible et
     numéro de tentative. Une réponse d'une autre clé (terme précédent,
     ancienne langue, tentative abandonnée) n'est jamais affichée. */
  const dynKey = `${corrected}\u0000${defLang}\u0000${dynAttempt}`;
  const dynEligible =
    corrected.length >= 2 && !referencePreview && localRowsKey === "empty";
  const dyn: { status: "idle" | "loading" } | DynAnswer = !dynEligible
    ? { status: "idle" }
    : dynAnswer?.key === dynKey
      ? dynAnswer.value
      : { status: "loading" };

  useEffect(() => {
    // Le dictionnaire dynamique n'est appelé qu'une fois la base locale
    // RÉELLEMENT répondue (localRows défini) — sinon on attend sa réponse.
    if (!dynEligible) return;
    const key = dynKey;
    let cancelled = false;
    const settle = (value: DynAnswer) => {
      if (!cancelled) setDynAnswer({ key, value });
    };
    /* Borne GLOBALE côté interface : même si l'action ou le réseau reste
       bloqué au-delà de son propre budget, l'écran répond dans les temps.
       Le serveur reçoit un budget plus court (ATLAS_DYNAMIC_BUDGET_MS) pour
       avoir le temps d'écrire son cache avant cette échéance-ci. */
    const timer = setTimeout(() => {
      cancelled = true;
      setDynAnswer({ key, value: { status: "timeout" } });
    }, ATLAS_SEARCH_BUDGET_MS);
    lookupDynamic({
      text: corrected,
      targetLang: defLang,
      budgetMs: ATLAS_DYNAMIC_BUDGET_MS,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.origin === "timeout") {
          settle({ status: "timeout" });
          return;
        }
        settle({
          status: "done",
          origin: res.origin,
          content: res.content,
          contentSrc: res.contentSrc,
          example: res.example,
          exampleTr: res.exampleTr,
          meaningLang: res.meaningLang,
        });
      })
      .catch(() => settle({ status: "error" }))
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [corrected, defLang, dynEligible, dynKey, lookupDynamic]);

  const searchUniversal = useAction(api.ovSearch.searchUniversal);

  const favoriteKeys = useQuery(api.ovLibrary.favoriteKeys);
  const toggleContentFavorite = useMutation(api.ovLibrary.toggleFavorite);

  // Le terme est recherché à la fois dans la base et dans les sources.
  useEffect(() => {
    if (!searchable) return;
    const key = dictKey;
    let cancelled = false;
    resolveInLang(corrected, lookupLang, defLang)
      .then((entry) => {
        if (!cancelled) setDictAnswer({ key, entry });
      })
      .catch(() => {
        if (!cancelled) setDictAnswer({ key, entry: null });
      });
    return () => {
      cancelled = true;
    };
  }, [corrected, defLang, dictKey, lookupLang, searchable]);

  useEffect(() => {
    if (!searchable) return;
    const key = query;
    let cancelled = false;
    searchUniversal({ query, limit: 200 })
      .then((res) => {
        if (!cancelled)
          setContentAnswer({ key, items: res.items as unknown as Content[] });
      })
      .catch(() => {
        if (!cancelled) setContentAnswer({ key, items: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [query, searchUniversal, searchable]);

  const favorites = useMemo(() => new Set(favoriteIds ?? []), [favoriteIds]);

  // Clic carte = fiche pleine page ; la recherche (filtres + scroll) est
  // conservée par l'historique au retour.
  const openDetail = useCallback(
    (c: Content) => navigate(`/app/content/${encodeURIComponent(c.key)}`),
    [navigate],
  );

  const run = useCallback(
    (term: string) => {
      const value = term.trim();
      if (value.length < 2) return;
      // `q` présent ⇒ mode Recherche automatique (le paramètre `mode` saute).
      setParams({ q: value });
    },
    [setParams],
  );

  /* ── ENCART PONT CULTUREL : le mot appartient à un concept ? ─────── */
  const bridge = useMemo(() => {
    if (query.length < 2 || !crossConcepts) return null;
    const qn = normWord(query);
    if (!qn) return null;
    return (
      crossConcepts.find((c) => c.entries.some((e) => normWord(e.expr) === qn)) ??
      null
    );
  }, [query, crossConcepts]);

  /* ── Partition réelle des expressions touchées ──────────────────── */
  const words = (localRows ?? []).filter(
    (r) => !r.expression.includes(" ") && !SLANG_REGISTERS.has(r.register),
  );
  const expressions = (localRows ?? []).filter((r) => r.expression.includes(" "));
  const slangs = (localRows ?? []).filter((r) => SLANG_REGISTERS.has(r.register));

  /* ── Capture 1 clic : mot hors base → carte SRS (+ entrée slang) ── */
  const onAddDynamic = () => {
    if (dyn.status !== "done" || !dyn.content) return;
    void (async () => {
      setAddingDyn(true);
      try {
        const res = await addDynamicCard({
          text: query,
          // La définition stockée est celle de la SOURCE (UD « en ») — la
          // traduction est refaite à la demande vers la langue cible.
          definition: dyn.origin === "urban" ? (dyn.contentSrc ?? dyn.content) : dyn.content,
          targetLang: defLang,
          origin: dyn.origin,
          // Exemple réel persisté dans context pour les prochaines fois.
          ...(isRealSentence(dyn.example) ? { example: dyn.example } : {}),
        });
        if (res?.ok && res.reason === "already") {
          toast.info("Déjà dans ta mémoire");
        } else if (res?.ok) {
          toast.success(
            res.storedExample
              ? `Ajouté à ta mémoire ! +${res.xpGain} XP · exemple conservé`
              : `Ajouté à ta mémoire ! +${res.xpGain} XP`,
          );
        } else {
          toast.error(t("atlas.ui.addTermFailed"));
        }
      } catch {
        toast.error(t("atlas.ui.addMemoryFailed"));
      } finally {
        setAddingDyn(false);
      }
    })();
  };

  /* ── Le mot recherché : analyse déterministe ──────────────────────
     Référence vérifiée > base locale réellement correspondante >
     dictionnaire dont la langue ET le sujet correspondent. Une source
     hors sujet est écartée, pas maquillée en définition. */
  const analysis = useMemo(
    () =>
      analyzeAtlasQuery({
        raw: query,
        baseRows: localRows,
        dictEntry: dict?.entry ?? null,
        dictionaryLanguage: lookupLang,
        targetLang: defLang,
      }),
    [query, localRows, dict, lookupLang, defLang],
  );
  const head = analysis.entry;
  const isReference = analysis.status === "reference";

  // Langue du terme : fiche/base quand elle est connue, sinon détection
  // réelle. Jamais un « en » par défaut (c'était la cause du cocktail).
  const detectedHead = head ? detectLanguage(head.expression) : detection;
  const headLang =
    head?.language ??
    (detectedHead.lang === "unknown" ? lookupLang : detectedHead.lang);

  /* ── A2 : le sens ET la phrase de contexte suivent la langue cible ──
     Traduction à la volée (cascade client MyMemory, cache 24 h) quand la
     langue stockée diffère de la cible ; skeleton pendant le chargement,
     texte original conservé en repli (italique gris).                  */
  const headSourceLang = head?.meaningLang ?? "fr";
  const headMeaning = useLocalizedText(head?.meaning, headSourceLang, defLang);
  /* Traduction NATURELLE de l'expression (pas le sens) : « How are you? »
     pour « Comment ça va ? ». Les fiches de référence la fournissent dans
     la langue cible quand elle existe ; sinon la cascade habituelle prend
     le relais, sans jamais inventer. */
  const natural = useLocalizedText(
    head?.naturalTranslation,
    head?.naturalTranslationLang ?? "en",
    defLang,
  );
  const naturalShown =
    natural.value &&
    headLang !== defLang &&
    normWord(natural.value) !== normWord(head?.expression ?? "")
      ? natural.value
      : undefined;
  /* Explication contextuelle : déjà dans la langue cible quand la source
     correspond (fiche fr/en) ; sinon traduite, et masquée si la traduction
     échoue — jamais un texte dans une langue non annoncée. */
  const contextualAuto = useLocalizedText(
    head?.contextual,
    head?.meaningLang ?? headLang,
    defLang,
  );
  const contextualShown =
    head?.contextual && (head?.meaningLang ?? headLang) === defLang
      ? head.contextual
      : contextualAuto.value &&
          contextualAuto.value !== head?.contextual &&
          normWord(contextualAuto.value) !== normWord(head?.contextual ?? "")
        ? contextualAuto.value
        : undefined;
  /* BOUCLIER — seules les VALEURS DE PRÉSENTATION passent par
     displayContext() : gabarit de provenance avec exemple complet (MIXED)
     → l'exemple SEUL, gabarit sans exemple exploitable
     (PURE/DIRECTIVE/AMBIGUOUS) → null — le bloc « Exemples » affiche
     son repli propre, jamais un gabarit brut —, phrase libre / LABEL →
     intacte. Les champs bruts head.example / head.context ne sont plus
     rendus ici : leur valeur reste réservée à la logique métier. La
     priorité exemple éditorial > contexte est conservée (le candidat
     contexte n'est examiné qu'en l'absence d'exemple). */
  const exampleCandidate = head && !isReference ? displayContext(head.example) : null;
  const contextCandidate =
    head && !exampleCandidate ? displayContext(head.context) : null;
  const exampleRaw =
    head && exampleCandidate && isRealSentence(exampleCandidate)
      ? exampleCandidate
      : undefined;
  const contextRaw =
    head && !exampleRaw && contextCandidate && isRealSentence(contextCandidate)
      ? contextCandidate
      : undefined;
  const headExample = useLocalizedText(exampleRaw, headLang, defLang);
  const headContext = useLocalizedText(contextRaw, headLang, defLang);
  const exampleOriginal = exampleRaw ?? contextRaw;
  const exampleTranslated = (contextRaw ? headContext.value : headExample.value) ?? undefined;
  const headLangMeta = LANGS.find((l) => l.code === headLang);
  const targetMeta = LANGS.find((l) => l.code === defLang);
  // Nom NATIF (English, Français…) : indépendant de la langue d'interface,
  // contrairement aux libellés français de LANGS (« Anglais »).
  const defLangName =
    uiLangMeta(defLang as UiLang)?.native ??
    LANGS.find((l) => l.code === defLang)?.label ??
    defLang;

  /* Le diagnostic du MOT ne dépend plus de la recherche de contenus :
     celle-ci a son propre squelette (section « Contenus liés ») et peut
     arriver après. Sans cela, un terme inconnu attendait la fin des
     connecteurs médias pour dire qu'il n'a pas de fiche. */
  const loading = loadingDict && !head;

  /* Une définition communautaire anglaise ne peut pas expliquer une phrase
     française : on l'écarte au lieu de l'afficher comme un sens. */
  const dynRejected =
    dyn.status === "done" && dyn.content
      ? dyn.origin === "urban" &&
        detection.lang !== "en" &&
        detection.lang !== "unknown"
      : false;

  const contentGroups = CONTENT_GROUPS.map((group) => ({
    ...group,
    // Règle du Hub : un contenu qui ne se lit pas ici n'est PAS affiché —
    // pas de fiche morte (flux, extrait ou lecteur intégré requis).
    items: items.filter(
      (item) =>
        group.kinds.includes(item.kind) &&
        Boolean(item.streamUrl || item.textUrl || item.body || item.previewUrl || item.embedUrl || item.rssUrl),
    ),
  })).filter((group) => group.items.length > 0);

  const onFavoriteSlang = (row: SlangRow) => {
    void (async () => {
      try {
        const res = await toggleFavorite({ slangId: row._id as never });
        toast.success(res.favorite ? "Ajouté aux favoris" : "Retiré des favoris");
      } catch {
        toast.error(t("atlas.ui.favoriteFailed"));
      }
    })();
  };

  const onLearnSlang = (row: SlangRow) => {
    void (async () => {
      try {
        const res = await addToSrs({ slangId: row._id as never });
        toast[res?.ok ? "success" : "info"](
          res?.ok ? `« ${row.expression} » ajouté à ta mémoire` : "Déjà dans ta mémoire",
        );
      } catch {
        toast.error(t("atlas.ui.addMemoryFailed"));
      }
    })();
  };

  /* ══ EXPLORATION : état des ponts culturels ═══════════════════════ */
  const [filterLangs, setFilterLangs] = useState<Set<string>>(new Set());
  const [insightIdx, setInsightIdx] = useState(0);

  const ranked = useMemo(() => {
    if (!crossConcepts) return [];
    return [...crossConcepts]
      .filter((c) => c.entries.length > 0)
      .sort((a, b) => b.entries.length - a.entries.length || a.slug.localeCompare(b.slug));
  }, [crossConcepts]);

  useEffect(() => {
    if (mode !== "explore" || ranked.length <= 1) return;
    const id = setInterval(() => {
      setInsightIdx((i) => (i + 1) % ranked.length);
    }, 5000);
    return () => clearInterval(id);
  }, [mode, ranked.length]);

  const availableLangs = useMemo(() => {
    if (!crossConcepts) return [];
    const counts = new Map<string, number>();
    for (const c of crossConcepts) {
      for (const e of c.entries) {
        counts.set(e.lang, (counts.get(e.lang) ?? 0) + 1);
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([lang]) => lang);
  }, [crossConcepts]);

  const totalEntries = useMemo(
    () => (crossConcepts ?? []).reduce((a, c) => a + c.entries.length, 0),
    [crossConcepts],
  );

  const visible = useMemo(() => {
    if (!crossConcepts) return [];
    if (filterLangs.size === 0) return crossConcepts;
    return crossConcepts
      .map((c) => ({
        ...c,
        entries: c.entries.filter((e) => filterLangs.has(e.lang)),
      }))
      .filter((c) => c.entries.length > 0);
  }, [crossConcepts, filterLangs]);

  const toggleLang = (lang: string) => {
    setFilterLangs((prev) => {
      const next = new Set(prev);
      if (next.has(lang)) next.delete(lang);
      else next.add(lang);
      return next;
    });
  };

  // Le sélecteur de langue cible sert aussi à filtrer les ponts.
  const pickLangForBridges = (l: UiLang) => {
    setDefLang(l);
    setFilterLangs(new Set([l]));
  };

  const insight = ranked[insightIdx];

  const flagOf = (lang: string) => LANGS.find((l) => l.code === lang)?.flag ?? uiLangMeta(lang as UiLang)?.flag ?? "🌐";

  return (
    <div className="space-y-6" data-atlas-dyn={dyn.status}>
      {/* ── En-tête du lieu « La Carte » + toggle Recherche ↔ Exploration ── */}
      <PlaceHeader
        place="atlas"
        title={t("atlas.title")}
        icon={MapIcon}
        motif="adinkra"
        description={t("atlas.subtitle")}
        actions={
          <div
            role="tablist"
            aria-label={t("atlas.toggle")}
            className="flex rounded-xl border border-white/10 bg-noir-2 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "search"}
              onClick={() => setMode("search")}
              className={cn(
                "rounded-lg px-4 py-2 text-xs font-semibold transition-colors",
                mode === "search"
                  ? "bg-gradient-to-r from-gold-strong to-gold text-noir"
                  : "text-ink-2 hover:text-gold",
              )}
            >
              {t("atlas.search")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "explore"}
              onClick={() => setMode("explore")}
              className={cn(
                "rounded-lg px-4 py-2 text-xs font-semibold transition-colors",
                mode === "explore"
                  ? "bg-gradient-to-r from-gold-strong to-gold text-noir"
                  : "text-ink-2 hover:text-gold",
              )}
            >
              {t("atlas.explore")}
            </button>
          </div>
        }
      />

      {/* ════ MODE RECHERCHE ═════════════════════════════════════════ */}
      {mode === "search" && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(draft);
            }}
            className="flex flex-wrap gap-2 sm:flex-nowrap"
          >
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={tx("bonjour, finna, jazz, Sherlock Holmes…")}
                aria-label={t("atlas.search")}
                className="h-12 w-full rounded-xl border border-white/10 bg-noir-2 ps-11 pe-4 text-base text-ink placeholder:text-ink-3 focus:border-gold/60 focus:outline-none"
              />
            </div>
            <DefLangSelect value={defLang} onPick={setDefLang} ariaLabel={tx("Traduire vers")} />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-gradient-to-r from-gold-strong to-gold px-5 text-sm font-semibold text-noir"
            >
              {t("atlas.search")}
            </button>
          </form>

          {query.length < 2 ? (
            /* ── Suggestions populaires (top expressions) ─────────────── */
            <div className="ln-card p-6">
              <p className="font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
                {t("atlas.popular")}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {trending === undefined
                  ? Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="h-9 w-28 animate-pulse rounded-full bg-white/5"
                      />
                    ))
                  : trending.map((row) => {
                      const flag = LANGS.find((l) => l.code === row.language)?.flag ?? "🌐";
                      return (
                        <button
                          key={row._id}
                          type="button"
                          onClick={() => run(row.expression)}
                          className="rounded-full border border-white/10 bg-noir px-3.5 py-2 text-xs text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
                        >
                          <span aria-hidden className="me-1">{flag}</span>
                          {row.expression}
                        </button>
                      );
                    })}
              </div>
            </div>
          ) : (
            <>
              {/* ── ENCART PONT CULTUREL (le mot appartient à un concept) ─ */}
              {bridge && (
                <div className="ln-card border-gold/30 p-4">
                  <p className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.3em] text-gold uppercase">
                    <Network className="size-3.5" /> {t("atlas.culturalBridge")}
                  </p>
                  <p className="mt-1.5 text-sm text-ink-2">
                    {t("bridges.insightWord", { count: bridge.entries.length })} —{" "}
                    <span className="font-semibold text-gold">{bridge.labelFr}</span>
                    <span className="text-ink-3"> · {bridge.labelEn}</span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {bridge.entries.map((e) => (
                      <button
                        key={`${e.lang}:${e.expr}`}
                        type="button"
                        onClick={() => run(e.expr)}
                        title={e.gloss}
                        className={cn(
                          "group rounded-xl border px-2.5 py-1.5 text-xs transition-colors",
                          normWord(e.expr) === normWord(query)
                            ? "border-gold/50 bg-gold/10 text-gold"
                            : "border-white/10 bg-noir-2 text-ink-2 hover:border-gold/50 hover:text-gold",
                        )}
                      >
                        <span aria-hidden className="me-1">{flagOf(e.lang)}</span>
                        <span className="font-semibold">{e.expr}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ── MOT RECHERCHÉ ─────────────────────────────────────── */}
              <section className="ln-card p-5 sm:p-6">
                <p className="font-mono text-[0.625rem] tracking-[0.3em] text-gold uppercase">
                  {t("atlas.search")}
                </p>

                {/* Correction assumée : on montre ce qui a été corrigé et
                    pourquoi, au lieu de faire comme si la saisie était
                    juste. */}
                {analysis.correction.changed && (
                  <div className="mt-3 flex flex-wrap items-start gap-2 rounded-xl border border-gold/30 bg-gold/5 px-3.5 py-2.5">
                    <span className="rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[0.5625rem] tracking-wider text-gold uppercase">
                      {t("atlas.ui.corrected")}
                    </span>
                    <p className="min-w-0 flex-1 text-sm text-ink">
                      <span className="font-semibold text-gold">
                        « {analysis.corrected} »
                      </span>
                      {analysis.correction.reason && (
                        <span className="text-ink-3">
                          {" "}—{" "}
                          {translateAtlasReason(
                            analysis.correction.reason,
                            lang,
                          )}
                        </span>
                      )}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <h2 className="font-display text-4xl leading-tight font-semibold italic text-ink">
                    {head?.expression ?? analysis.corrected ?? query}
                  </h2>
                  <SpeakButton
                    text={head?.expression ?? analysis.corrected ?? query}
                    language={headLang}
                    size="lg"
                  />
                </div>

                {/* La langue reste visible, quoi qu'affiche la traduction. */}
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[0.6875rem] text-gold">
                    <Languages className="size-3.5" />
                    {t("atlas.ui.language")} : {headLangMeta?.flag ?? "🌐"}{" "}
                    {langLabel(headLang)}
                  </span>
                  {head?.register && (
                    <span className="rounded-full border border-white/10 px-3 py-1 text-[0.6875rem] text-ink-2">
                      {t("atlas.ui.register")} :{" "}
                      {registerI18nKey(head.register)
                        ? t(`registers.${registerI18nKey(head.register)}`)
                        : head.register}
                    </span>
                  )}
                  {head?.region && (
                    <span className="rounded-full border border-white/10 px-3 py-1 text-[0.6875rem] text-ink-2">
                      {t("atlas.ui.region")} : {head.region}
                    </span>
                  )}
                  {isReference && head?.verified && (
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[0.6875rem] text-emerald-300">
                      {t("atlas.ui.verified")}
                    </span>
                  )}
                  {head?.community && (
                    <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-[0.6875rem] text-amber-200">
                      {t("atlas.ui.communitySource")}
                    </span>
                  )}
                  {analysis.contextDependent && (
                    <span className="rounded-full border border-white/10 px-3 py-1 text-[0.6875rem] text-ink-2">
                      {t("atlas.ui.contextDependent")}
                    </span>
                  )}
                </div>

                {/* Avertissement explicite (terme offensant, usage risqué). */}
                {head?.warning && (
                  <p className="mt-3 rounded-xl border border-terracotta/35 bg-terracotta/5 px-3.5 py-2.5 text-sm text-terracotta-ink">
                    <span aria-hidden className="me-1.5">⚠</span>
                    {head.warning}
                  </p>
                )}

                {/* ── RÉSULTAT HORS BASE (dictionnaire dynamique) ────────── */}
                {!isReference && dyn.status === "loading" && (
                  <p className="mt-5 flex items-center gap-2 text-sm text-ink-3">
                    <Loader2 className="size-4 animate-spin" />{" "}
                    {t("atlas.ui.expandedSearch", { query })}
                  </p>
                )}
                {dyn.status === "done" && dyn.content && dynRejected && (
                  <p className="mt-5 rounded-xl border border-white/10 bg-noir px-4 py-3 text-sm text-ink-3">
                    {" "}{tx("Une définition communautaire a été écartée : elle ne correspond pas à «")}{" "}{analysis.corrected || query} {" "}{tx("». Aucun contenu hors sujet n'est affiché.")}{" "}</p>
                )}
                {dyn.status === "done" && dyn.content && !isReference && !dynRejected && (
                  <div
                    data-testid="atlas-dynamic"
                    className="mt-5 rounded-xl border border-white/10 bg-noir p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[0.6875rem] text-ink-2">
                        <Globe className="size-3.5" />
                        {dyn.origin === "urban"
                          ? t("atlas.ui.communityDefinition")
                          : dyn.origin === "translated"
                            ? t("atlas.ui.automaticTranslation")
                            : t("atlas.ui.outsideBase")}
                      </span>
                      <button
                        type="button"
                        onClick={onAddDynamic}
                        disabled={addingDyn}
                        className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-gold-strong to-gold px-3.5 py-1.5 text-xs font-semibold text-noir transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {addingDyn ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Brain className="size-3.5" />
                        )}
                        {t("atlas.addMemory")}
                      </button>
                    </div>
                    {dyn.origin === "urban" ? (
                      <div className="mt-3">
                        <p className="text-sm leading-relaxed text-ink-2">{dyn.content}</p>
                        {/* Définition originale en repli (italique gris). */}
                        {dyn.contentSrc && dyn.content !== dyn.contentSrc && (
                          <p className="mt-1 text-xs italic text-ink-3">
                            {t("atlas.ui.autoUnavailable")} « {dyn.contentSrc} »
                          </p>
                        )}
                        {isRealSentence(dyn.example) && (
                          <div className="mt-2 space-y-1">
                            <p className="text-sm italic text-ink-3">« {dyn.example} »</p>
                            {dyn.exampleTr && dyn.exampleTr !== dyn.example && (
                              <p className="text-sm font-medium text-gold">« {dyn.exampleTr} »</p>
                            )}
                          </div>
                        )}
                        <p className="mt-2 font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
                          {t("atlas.ui.unverifiedSource")}
                        </p>
                      </div>
                    ) : (
                      <p className="mt-3 text-sm leading-relaxed text-ink-2">
                        <span className="font-medium text-gold">{dyn.content}</span>
                      </p>
                    )}
                  </div>
                )}
                {dyn.status === "error" && (
                  <p className="mt-5 text-sm text-ink-3">
                    {" "}{tx("Recherche élargie indisponible pour «")}{" "}{query} {" "}{tx("» — réessaie plus tard.")}{" "}</p>
                )}
                {/* Budget global épuisé : message honnête + nouvelle tentative.
                    Aucune définition partielle n'est affichée comme un sens. */}
                {dyn.status === "timeout" && (
                  <div
                    data-testid="atlas-timeout"
                    className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3"
                  >
                    <p className="min-w-0 flex-1 text-sm text-amber-100">
                      {tx(
                        "Recherche interrompue après {seconds} s : les services externes n'ont pas répondu à temps. Aucune définition n'est inventée.",
                        { seconds: Math.round(ATLAS_SEARCH_BUDGET_MS / 1000) },
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={() => setDynAttempt((n) => n + 1)}
                      className="shrink-0 rounded-lg border border-gold/40 px-3.5 py-1.5 text-xs font-semibold text-gold transition-colors hover:bg-gold/10"
                    >
                      {tx("Réessayer")}
                    </button>
                  </div>
                )}

                {loading ? (
                  <p className="mt-5 flex items-center gap-2 text-sm text-ink-3">
                    <Loader2 className="size-4 animate-spin" />{" "}
                    {t("atlas.ui.searching", { query })}
                  </p>
                ) : !head ? (
                  <div className="mt-5 space-y-2">
                    <p className="text-sm text-ink-2">
                      <span className="font-semibold text-ink">
                        {t("atlas.ui.noReliable", {
                          query: analysis.corrected || query,
                        })}
                      </span>{" "}
                      {analysis.detection.lang !== "unknown" && (
                        <>
                          {t("atlas.ui.detectedLanguage", {
                            lang: langLabel(analysis.detection.lang),
                          })}{" "}
                        </>
                      )}
                      {" "}{tx("Essaie une orthographe proche, ou cherche le mot dans une autre langue.")}{" "}</p>
                    {dyn.status === "done" && dyn.content && !dynRejected && (
                      <p className="text-xs text-ink-3">
                        {" "}{tx("La définition ci-dessus vient d'une source communautaire : elle n'a pas été vérifiée.")}{" "}</p>
                    )}
                    {analysis.rejected.length > 0 && (
                      <p className="text-xs text-ink-3">
                        {analysis.rejected.length} source
                        {analysis.rejected.length > 1 ? "s" : ""} {" "}{tx("écartée")}{" "}{analysis.rejected.length > 1 ? "s" : ""} :{" "}
                        {analysis.rejected
                          .map((r) => r.reason)
                          .join(" · ")}
                        {" "}{tx(". Aucune définition hors sujet n'est affichée.")}{" "}</p>
                    )}
                  </div>
                ) : (
                  <div className="mt-5 grid gap-x-8 lg:grid-cols-2">
                    <div>
                      {naturalShown && (
                        <Field label={t("atlas.ui.naturalTranslation")}>
                          <span className="text-base font-medium text-gold">
                            {naturalShown}
                          </span>
                          <span className="mt-1 block font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
                            {t("atlas.ui.to")} {targetMeta?.flag ?? "🌐"} {defLangName}
                          </span>
                        </Field>
                      )}

                      <Field
                        label={
                          isReference
                            ? t("atlas.ui.realMeaning")
                            : t("atlas.ui.definition")
                        }
                      >
                        {headMeaning.loading ? (
                          <span className="flex items-center gap-2 text-sm text-ink-3">
                            <Loader2 className="size-3.5 animate-spin" />
                            {" "}{tx("Traduction en cours…")}{" "}</span>
                        ) : (
                          <span className="text-base text-ink">
                            {headMeaning.value ?? head.meaning}
                          </span>
                        )}
                        {/* Repli visible : la traduction a échoué, le sens
                            original reste lisible et SIGNALÉ comme tel. */}
                        {!headMeaning.loading &&
                          headSourceLang !== defLang &&
                          normWord(headMeaning.value ?? "") ===
                            normWord(head.meaning) && (
                            <span className="mt-1 block text-xs italic text-ink-3">
                              {t("atlas.ui.autoUnavailable")} «{" "}
                              {head.meaning} »
                            </span>
                          )}
                        {head.literal && (
                          <span className="mt-1 block text-xs italic text-ink-3">
                            {t("atlas.ui.literally")} : « {head.literal} »
                          </span>
                        )}
                      </Field>

                      {contextualShown && (
                        <Field label={t("atlas.ui.contextual")}>
                          {contextualShown}
                        </Field>
                      )}

                      <Field label={t("atlas.ui.pronunciation")}>
                        <span className="flex flex-wrap items-center gap-2">
                          <SpeakButton text={head.expression} language={headLang} />
                          <span className="text-xs text-ink-3">
                            {t("atlas.ui.pronunciationHint")}
                          </span>
                        </span>
                      </Field>
                    </div>

                    <div>
                      <Field label={t("atlas.ui.examples")}>
                        {isReference && (head.examples?.length ?? 0) > 0 ? (
                          <span className="space-y-2">
                            {head.examples!.slice(0, 2).map((ex, i) => (
                              <ReferenceExample
                                key={`${ex.text}-${i}`}
                                example={ex}
                                sourceLang={headLang}
                                target={defLang}
                              />
                            ))}
                          </span>
                        ) : exampleOriginal ? (
                          <span className="space-y-1.5">
                            {/* Phrase réelle en double : originale (gris) puis
                                traduite dans la cible (or), même cascade + cache. */}
                            <span className="block text-xs italic text-ink-3">
                              « {exampleOriginal} »
                            </span>
                            {exampleTranslated && headLang !== defLang && (
                              exampleTranslated !== exampleOriginal ? (
                                <span className="block text-sm font-medium text-gold">
                                  « {exampleTranslated} »
                                </span>
                              ) : (
                                <span className="block text-[0.6875rem] text-ink-3">
                                  {t("atlas.ui.exampleUnavailable")}
                                </span>
                              )
                            )}
                          </span>
                        ) : (
                          <span className="text-ink-3">
                            {t("atlas.ui.noExample")}
                          </span>
                        )}
                      </Field>

                      {(head.variants?.length ?? 0) > 0 && (
                        <Field label={t("atlas.ui.variants")}>
                          <span className="flex flex-wrap gap-1.5">
                            {head.variants!.map((variant) => {
                              const known = findAtlasReference(variant);
                              return known ? (
                                <button
                                  key={variant}
                                  type="button"
                                  onClick={() => run(variant)}
                                  className="rounded-full border border-white/10 px-3 py-1 text-xs text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
                                >
                                  {variant}
                                </button>
                              ) : (
                                <span
                                  key={variant}
                                  className="rounded-full border border-white/10 px-3 py-1 text-xs text-ink-2"
                                >
                                  {variant}
                                </span>
                              );
                            })}
                          </span>
                        </Field>
                      )}

                      {head.origin && (
                        <Field label={t("atlas.ui.origin")}>
                          <span className="text-sm text-ink-2">{head.origin}</span>
                        </Field>
                      )}

                      <Field label={t("atlas.ui.expressions")}>
                        {expressions.length > 0 ? (
                          <span className="flex flex-wrap gap-1.5">
                            {expressions.slice(0, 6).map((row) => (
                              <button
                                key={row._id}
                                type="button"
                                onClick={() => run(row.expression)}
                                className="rounded-full border border-white/10 px-3 py-1 text-xs text-ink-2 transition-colors hover:border-gold/40 hover:text-gold"
                              >
                                {row.expression}
                              </button>
                            ))}
                          </span>
                        ) : (
                          <span className="text-ink-3">
                            {t("atlas.ui.noExpression")}
                          </span>
                        )}
                      </Field>

                      <Field label={t("atlas.ui.slangRegister")}>
                        {head.register || slangs.length > 0 ? (
                          <span className="flex flex-wrap items-center gap-2">
                            {head.register && (
                              <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[0.6875rem]">
                                {registerI18nKey(head.register)
                                  ? t(`registers.${registerI18nKey(head.register)}`)
                                  : head.register}
                              </span>
                            )}
                            {head.region && (
                              <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[0.6875rem]">
                                {head.region}
                              </span>
                            )}
                            {slangs.length > 0 && (
                              <span className="text-xs text-ink-3">
                                {t("atlas.ui.slangCount", {
                                  count: slangs.length,
                                })}
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="text-ink-3">
                            {t("atlas.ui.standardRegister")}
                          </span>
                        )}
                      </Field>

                      {/* Contexte culturel — origine, usage, niveau de langue,
                          variation et exemple. Rendu seulement si la donnée
                          existe (base + enrichissement éditorial) : une section
                          vide serait un titre sans contenu. */}
                      {hasCultureContent(
                        headLang,
                        head.expression,
                        head.register,
                        head.context,
                      ) && (
                        <div className="mt-5 border-t border-white/5 pt-3">
                          <p className="mb-3 font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
                            {t("atlas.ui.culturalContext")}
                          </p>
                          <ExpressionCultureBlock
                            expression={head.expression}
                            language={headLang}
                            register={head.register}
                            region={head.region}
                            context={head.context}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* ── Mots ──────────────────────────────────────────────── */}
              {words.length > 0 && (
                <section>
                  <h3 className="font-mono text-xs tracking-widest text-ink-2 uppercase">
                    {t("atlas.ui.words")}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {words.map((row) => (
                      <ExpressionCard
                        key={row._id}
                        row={row}
                        favorite={favorites.has(row._id)}
                        onFavorite={() => onFavoriteSlang(row)}
                        onLearn={() => onLearnSlang(row)}
                        onPick={() => run(row.expression)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* ── Expressions ───────────────────────────────────────── */}
              {expressions.length > 0 && (
                <section>
                  <h3 className="font-mono text-xs tracking-widest text-ink-2 uppercase">
                    {t("atlas.ui.expressions")}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {expressions.map((row) => (
                      <ExpressionCard
                        key={row._id}
                        row={row}
                        favorite={favorites.has(row._id)}
                        onFavorite={() => onFavoriteSlang(row)}
                        onLearn={() => onLearnSlang(row)}
                        onPick={() => run(row.expression)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* ── Slang ─────────────────────────────────────────────── */}
              {slangs.length > 0 && (
                <section>
                  <h3 className="font-mono text-xs tracking-widest text-ink-2 uppercase">
                    {t("atlas.ui.slang")}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {slangs.map((row) => (
                      <ExpressionCard
                        key={row._id}
                        row={row}
                        favorite={favorites.has(row._id)}
                        onFavorite={() => onFavoriteSlang(row)}
                        onLearn={() => onLearnSlang(row)}
                        onPick={() => run(row.expression)}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* ── Contenus associés, un type par section ────────────── */}
              {loadingContent && items.length === 0 && (
                <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div
                      key={i}
                      className="aspect-[2/3] animate-pulse rounded-xl border border-white/5 bg-white/[0.03]"
                    />
                  ))}
                </section>
              )}

              {contentGroups.map((group) => (
                <section key={group.key}>
                  <h3 className="flex items-center gap-2 font-mono text-xs tracking-widest text-ink-2 uppercase">
                    <group.icon className="size-3.5 text-gold" />
                    {tx(group.label)}
                    <span className="text-ink-3">({group.items.length})</span>
                  </h3>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                    {group.items.map((item, i) => (
                      <MediaCard
                        key={item.key}
                        content={item}
                        index={i}
                        favorite={(favoriteKeys ?? []).includes(item.key)}
                        onOpen={openDetail}
                        onToggleFavorite={(c) => void toggleContentFavorite({ contentKey: c.key })}
                      />
                    ))}
                  </div>
                </section>
              ))}

              {!loading &&
                words.length === 0 &&
                expressions.length === 0 &&
                slangs.length === 0 &&
                items.length === 0 && (
                  <PlaceEmpty
                    place="atlas"
                    icon={Compass}
                    motif="halftone"
                    action={
                      <p className="max-w-lg text-sm leading-relaxed text-ink-3">
                        {" "}{tx("Rien trouvé pour «")}{" "}{query} {" "}{tx("». Essaie une orthographe proche, un titre original, ou un autre type de contenu — la recherche tolère les fautes et les langues différentes.")}{" "}</p>
                    }
                  />
                )}
            </>
          )}
        </>
      )}

      {/* ════ MODE EXPLORATION ═══════════════════════════════════════ */}
      {mode === "explore" && (
        <>
          {/* ── Sélecteur de langue cible (filtre rapide des ponts) ──── */}
          <div className="flex flex-wrap items-center gap-2">
            <DefLangSelect
              value={defLang}
              onPick={pickLangForBridges}
              ariaLabel={t("atlas.filterLanguages")}
            />
            <span className="font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
              {t("atlas.filterLanguages")}
            </span>
          </div>

          {/* ── Bandeau insight (concept le plus riche d'abord) ──────── */}
          <header className="ln-card relative overflow-hidden p-5 sm:p-6">
            <div className="pointer-events-none absolute -right-8 -top-8 text-[7.5rem] opacity-[0.06]">
              🌍
            </div>
            <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
              {crossConcepts
                ? t("bridges.insight", {
                    concepts: crossConcepts.length,
                    languages: availableLangs.length,
                  })
                : t("bridges.loading")}
            </h2>
            {insight && (
              <p className="mt-2 max-w-2xl text-sm text-ink-2 transition-opacity">
                «{" "}
                <span className="font-semibold text-gold">{insight.labelFr}</span>{" "}
                » {t("bridges.insightWord", { count: insight.entries.length })} —{" "}
                {insight.entries
                  .slice(0, 4)
                  .map((e) => `${e.expr} (${flagOf(e.lang)})`)
                  .join(" · ")}
                {insight.entries.length > 4 ? " …" : ""}
              </p>
            )}
            <p className="mt-3 text-xs text-ink-3">{t("atlas.bridges")}</p>
          </header>

          {/* ── Filtres langues (multi-sélection) ────────────────────── */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterLangs(new Set())}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs transition-colors",
                filterLangs.size === 0
                  ? "border-gold bg-gold/15 text-gold"
                  : "border-white/10 text-ink-3 hover:border-gold/40 hover:text-gold",
              )}
            >
              {t("atlas.resetFilters")}
            </button>
            {availableLangs.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => toggleLang(lang)}
                title={uiLangMeta(lang as UiLang)?.native ?? lang}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-xs transition-colors",
                  filterLangs.has(lang)
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-white/10 text-ink-2 hover:border-gold/40 hover:text-gold",
                )}
              >
                {flagOf(lang)} {lang}
              </button>
            ))}
            {filterLangs.size > 0 && (
              <span className="ml-1 font-mono text-[0.625rem] text-ink-3">
                {visible.length}/{crossConcepts?.length ?? 0}
              </span>
            )}
          </div>

          {/* ── Grille de cartes concept — chip = recherche ──────────── */}
          {crossConcepts === undefined ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/5" />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <PlaceEmpty
              place="atlas"
              icon={Compass}
              motif="halftone"
              action={
                <div>
                  <p className="font-display text-lg text-ink">{t("bridges.emptyTitle")}</p>
                  <p className="mt-1 text-sm text-ink-3">{t("bridges.emptyHint")}</p>
                  <button
                    type="button"
                    onClick={() => setFilterLangs(new Set())}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-gold/40 px-3.5 py-2 text-xs text-gold hover:bg-gold/10"
                  >
                    {t("atlas.resetFilters")}
                  </button>
                </div>
              }
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((c) => (
                <Card3D key={c.slug} className="ln-card flex flex-col p-4">
                  <header data-card3d-depth="25" className="mb-3">
                    <h3 className="font-display text-lg font-semibold text-gold">
                      {c.labelFr}
                    </h3>
                    <p className="text-xs text-ink-3">{c.labelEn}</p>
                  </header>
                  <div className="flex flex-wrap gap-1.5">
                    {c.entries.map((e) => (
                      <button
                        key={`${e.lang}:${e.expr}`}
                        type="button"
                        onClick={() => run(e.expr)}
                        title={`${e.expr} → ${t("atlas.search")}`}
                        className="group rounded-xl border border-white/10 bg-noir-2 px-2.5 py-1.5 text-left transition-colors hover:border-gold/50 hover:bg-gold/5"
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="text-sm">{flagOf(e.lang)}</span>
                          <span className="text-sm font-semibold text-ink group-hover:text-gold">
                            {e.expr}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[0.625rem] leading-tight text-ink-3">
                          {e.gloss}
                        </span>
                      </button>
                    ))}
                  </div>
                </Card3D>
              ))}
            </div>
          )}

          {crossConcepts && (
            <p className="text-center font-mono text-[0.625rem] tracking-widest text-ink-3 uppercase">
              {crossConcepts.length} concepts · {totalEntries} expressions ·{" "}
              {availableLangs.length} langues
            </p>
          )}
        </>
      )}
    </div>
  );
}
