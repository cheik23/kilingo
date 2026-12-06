import { useMemo, useState } from "react";
import { useMutation } from "convex/react";
import {
  BookOpen,
  Brain,
  Check,
  ChevronDown,
  Loader2,
  Mic,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "@/convex/_generated/api";
import type { SlangHit } from "@/convex/subtitles";
import type { LanguageCode } from "@/convex/languages";
import { displayContext } from "@/lib/pedagogicalContext";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ExpressionDetailCard } from "./ExpressionDetailCard";
import { PronunciationCheck } from "./PronunciationCheck";
import { tx } from "@/lib/i18n.screen";

/* ═══════════════════════════════════════════════════════════════════════
   SECTION « EXPRESSIONS » DE SHADOW

   L'ancienne version empilait TOUTES les cartes détaillées sous le lecteur :
   sur mobile, trois expressions suffisaient à repousser les sous-titres et
   les commandes hors de l'écran. Ici :
     · un en-tête repliable avec le NOMBRE TOTAL d'expressions ;
     · une recherche locale (expression, sens, contexte) ;
     · une carte compacte par expression — fiche enrichie, Flow Check et
       ajout à Ma mémoire à la demande, jamais montés d'office.

   Aucune donnée n'est inventée : l'expression et son sens viennent du
   pipeline (base d'argot), le contexte passe par `displayContext()`.
   ═══════════════════════════════════════════════════════════════════════ */

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

export function ShadowExpressions({
  hits,
  language,
  targetLang,
  className,
}: {
  hits: SlangHit[];
  language: string;
  /** Langue de la définition mémorisée (celle de l'interface). */
  targetLang: string;
  className?: string;
}) {
  const { t } = useI18n();
  const addDynamicCard = useMutation(api.dynamicMemory.addDynamicCard);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [ficheOpen, setFicheOpen] = useState<string | null>(null);
  const [flowOpen, setFlowOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<string>>(new Set());

  const filtered = useMemo(() => {
    const q = normalize(query);
    if (!q) return hits;
    return hits.filter((hit) => {
      const haystack = normalize(
        `${hit.expression} ${hit.meaning} ${hit.context ?? ""}`,
      );
      return haystack.includes(q);
    });
  }, [hits, query]);

  const addToMemory = async (hit: SlangHit) => {
    if (adding) return;
    setAdding(hit.expression);
    try {
      const example = displayContext(hit.context);
      const res = await addDynamicCard({
        text: hit.expression,
        definition: hit.meaning,
        targetLang,
        origin: "shadow",
        ...(example ? { example } : {}),
      });
      if (res?.ok && res.reason === "already") {
        setAdded((prev) => new Set(prev).add(hit.expression));
        toast.info(t("shadow.already"));
      } else if (res?.ok) {
        setAdded((prev) => new Set(prev).add(hit.expression));
        toast.success(t("shadow.added", { expr: hit.expression }));
      } else {
        toast.error(t("shadow.addFailed"));
      }
    } catch {
      toast.error(t("shadow.addFailed"));
    } finally {
      setAdding(null);
    }
  };

  return (
    <section
      aria-label={t("shadow.expressions")}
      className={cn("overflow-hidden rounded-2xl border border-white/10 bg-noir-2", className)}
      data-testid="shadow-expressions-section"
      data-count={hits.length}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2.5 px-4 py-3 text-start transition-colors hover:bg-white/[0.03]"
      >
        <span className="flex size-5 items-center justify-center rounded-full border border-gold/40 bg-gold/10 font-sans text-[0.625rem] font-bold text-gold">
          C
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="font-mono text-[0.6875rem] tracking-[0.18em] text-gold uppercase">
              {t("shadow.expressions")}
            </span>
            <span
              className="rounded-full bg-gold/15 px-2 py-0.5 font-mono text-[0.625rem] font-semibold text-gold"
              data-testid="shadow-expressions-count"
            >
              {hits.length}
            </span>
          </span>
          {!open && hits.length > 0 && (
            <span className="mt-1 flex flex-wrap gap-1">
              {hits.slice(0, 4).map((hit) => (
                <span
                  key={hit.expression}
                  className="max-w-[9rem] truncate rounded-full border border-white/10 px-2 py-0.5 text-[0.625rem] text-ink-2"
                >
                  {hit.expression}
                </span>
              ))}
              {hits.length > 4 && (
                <span className="px-1 py-0.5 font-mono text-[0.625rem] text-ink-3">
                  +{hits.length - 4}
                </span>
              )}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-ink-3 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open && (
        <div className="border-t border-white/5 px-3 pt-3 pb-3">
          {hits.length === 0 ? (
            <p className="px-1 py-4 text-center text-sm text-ink-3">
              {" "}{tx("Aucune expression d'argot repérée dans ce média.")}{" "}</p>
          ) : (
            <>
              <label className="relative block">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("shadow.searchExpressions")}
                  aria-label={t("shadow.searchExpressions")}
                  className="h-9 w-full rounded-lg border border-white/10 bg-noir ps-9 pe-3 text-xs text-ink placeholder:text-ink-3 focus:border-gold/50 focus:outline-none"
                />
              </label>
              <p className="mt-2 px-1 font-mono text-[0.5625rem] text-ink-3">
                {t("shadow.expressionsFound", { n: filtered.length })}
              </p>

              {filtered.length === 0 ? (
                <p className="px-1 py-4 text-center text-sm text-ink-3">
                  {t("shadow.noMatch")}
                </p>
              ) : (
                <ul className="mt-1 space-y-2">
                  {filtered.map((hit) => {
                    const isAdded = added.has(hit.expression);
                    return (
                      <li
                        key={`${hit.expression}-${hit.subtitleIds.join("-")}`}
                        className="rounded-xl border border-white/8 bg-noir p-3"
                        data-testid={`shadow-expression-${hit.expression}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-base italic text-ink">
                              {hit.expression}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-gold">
                              {hit.meaning}
                            </p>
                          </div>
                          {hit.subtitleIds.length > 0 && (
                            <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 font-mono text-[0.5625rem] text-ink-3">
                              ×{hit.subtitleIds.length}
                            </span>
                          )}
                        </div>

                        {displayContext(hit.context) && (
                          <p className="mt-1 line-clamp-2 text-[0.6875rem] text-ink-3">
                            {displayContext(hit.context)}
                          </p>
                        )}

                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setFicheOpen((current) =>
                                current === hit.expression ? null : hit.expression,
                              )
                            }
                            aria-expanded={ficheOpen === hit.expression}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[0.6875rem] font-medium text-ink-2 transition-colors hover:border-gold/30 hover:text-gold"
                          >
                            <BookOpen className="size-3" /> {t(tx("shadow.fiche"))}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setFlowOpen((current) =>
                                current === hit.expression ? null : hit.expression,
                              )
                            }
                            aria-expanded={flowOpen === hit.expression}
                            className="inline-flex items-center gap-1 rounded-lg border border-gold/30 px-2 py-1 text-[0.6875rem] font-medium text-gold transition-colors hover:bg-gold/10"
                          >
                            <Mic className="size-3" /> {t("shadow.flow")}
                          </button>
                          <button
                            type="button"
                            onClick={() => void addToMemory(hit)}
                            disabled={adding === hit.expression || isAdded}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[0.6875rem] font-medium transition-colors disabled:opacity-70",
                              isAdded
                                ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
                                : "border-white/10 text-ink-2 hover:border-gold/30 hover:text-gold",
                            )}
                          >
                            {adding === hit.expression ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : isAdded ? (
                              <Check className="size-3" />
                            ) : (
                              <Brain className="size-3" />
                            )}
                            {t("shadow.addToMemory")}
                          </button>
                        </div>

                        {ficheOpen === hit.expression && (
                          <ExpressionDetailCard
                            key={`fiche-${hit.expression}`}
                            className="mt-2"
                            expression={hit.expression}
                            language={language}
                            meaning={hit.meaning}
                            context={hit.context}
                          />
                        )}
                        {flowOpen === hit.expression && (
                          <PronunciationCheck
                            key={`flow-${hit.expression}`}
                            className="mt-2"
                            expression={hit.expression}
                            meaning={hit.meaning}
                            language={language as LanguageCode}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      {!open && hits.length === 0 && (
        <p className="border-t border-white/5 px-4 py-2 text-[0.6875rem] text-ink-3">
          <Sparkles className="me-1 inline size-3" aria-hidden />
          {" "}{tx("Aucune expression d'argot repérée dans ce média.")}{" "}</p>
      )}
    </section>
  );
}
