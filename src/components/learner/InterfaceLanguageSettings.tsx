import { useState } from "react";
import { Check, Globe2, Info } from "lucide-react";
import { toast } from "sonner";

import {
  SUPPORTED_UI_LANGS,
  translateFor,
  uiLangMeta,
  useI18n,
  type UiLang,
} from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useInterfaceLanguageChoice } from "./useInterfaceLanguage";

/**
 * PARAMÈTRES → LANGUE DE L'INTERFACE.
 *
 * Panneau permanent et explicite : la langue de l'interface est une
 * préférence DISTINCTE des langues d'apprentissage (gérées plus bas dans
 * « Profil & langues »). Changer l'une ne touche jamais l'autre.
 *
 * Les langues à couverture partielle portent un badge et la note de repli :
 * on n'annonce pas une traduction complète qui n'existe pas.
 */
export function InterfaceLanguageSettings() {
  const { lang, t } = useI18n();
  const { apply } = useInterfaceLanguageChoice();
  const [pending, setPending] = useState<string | null>(null);
  const current = uiLangMeta(lang);

  const choose = async (code: UiLang) => {
    if (code === lang || pending) return;
    setPending(code);
    const result = await apply(code);
    setPending(null);
    if (result.reason === "failed") {
      toast.error(t("common.uiLangChangeFailed"));
    } else {
      // Le toast doit parler la langue QU'ON VIENT DE CHOISIR, pas celle du
      // rendu précédent : `t` est encore fermé sur l'ancienne langue ici.
      toast.success(translateFor(code, "common.uiLangSaved"));
    }
  };

  return (
    <section
      id="interface-language"
      aria-labelledby="interface-language-title"
      className="ln-card p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id="interface-language-title"
            className="flex items-center gap-2 font-display text-lg font-semibold text-ink"
          >
            <Globe2 className="size-4 text-gold" aria-hidden />
            {t("common.uiLangTitle")}
          </h2>
          <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-3">
            {t("common.uiLangHint")}
          </p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-gold/25 bg-gold/10 px-3 py-1 text-[0.6875rem] text-gold">
          <span aria-hidden>{current.flag}</span>
          {current.native}
          {current.coverage === "partial" && (
            <span className="font-mono text-[0.5625rem] uppercase">
              · {t("common.uiLangPartial")}
            </span>
          )}
        </span>
      </div>

      <div
        role="radiogroup"
        aria-label={t("common.uiLangTitle")}
        className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4"
      >
        {SUPPORTED_UI_LANGS.map((code) => {
          const meta = uiLangMeta(code);
          const selected = code === lang;
          const busy = pending === code;
          return (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => void choose(code)}
              disabled={Boolean(pending)}
              className={cn(
                "flex min-h-11 min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-start transition-colors disabled:opacity-60",
                selected
                  ? "border-gold/60 bg-gold/10 text-ink"
                  : "border-white/10 bg-noir/40 text-ink-2 hover:border-gold/35 hover:text-ink",
              )}
            >
              <span aria-hidden className="text-base leading-none">
                {meta.flag}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">
                  {meta.native}
                </span>
                <span className="block truncate font-mono text-[0.5rem] tracking-widest text-ink-3 uppercase">
                  {meta.coverage === "partial"
                    ? t("common.uiLangPartial")
                    : code}
                </span>
              </span>
              {selected && (
                <Check className="size-3.5 shrink-0 text-gold" aria-hidden />
              )}
              {busy && (
                <span
                  aria-hidden
                  className="size-3 shrink-0 animate-spin rounded-full border border-gold/40 border-t-gold"
                />
              )}
            </button>
          );
        })}
      </div>

      {current.coverage === "partial" && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-[0.6875rem] leading-relaxed text-amber-200/90">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {t("common.uiLangPartialNote")}
        </p>
      )}

      <p className="mt-3 border-t border-white/5 pt-3 text-[0.6875rem] leading-relaxed text-ink-3">
        <span className="font-medium text-ink-2">
          {t("common.learningLanguages")}
        </span>{" "}
        — {t("common.uiLangLearningNote")}
      </p>
    </section>
  );
}
