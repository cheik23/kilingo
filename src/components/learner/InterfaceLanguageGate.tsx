import { useEffect, useRef, useState } from "react";
import { Check, Languages } from "lucide-react";
import { toast } from "sonner";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import {
  SUPPORTED_UI_LANGS,
  uiLangMeta,
  useI18n,
  type UiLang,
} from "@/lib/i18n";
import {
  hasChosenInterfaceLanguage,
  isInterfaceLanguage,
  persistInterfaceLanguageChoice,
} from "@/lib/interfaceLanguages";
import { cn } from "@/lib/utils";
import { useInterfaceLanguageChoice } from "./useInterfaceLanguage";

/** Profil utilisateur : le champ est optionnel et peut précéder les bindings. */
function profileInterfaceLanguage(
  user: { interfaceLanguage?: string } | null | undefined,
): string | null {
  const code = user?.interfaceLanguage;
  return isInterfaceLanguage(code) ? code : null;
}

/**
 * PORTE DE PREMIÈRE OUVERTURE — « Dans quelle langue souhaites-tu utiliser
 * KILINGO ? ».
 *
 * Elle ne s'affiche que si AUCUN choix explicite n'existe (ni marqueur local,
 * ni langue enregistrée dans le profil). Elle est toujours échappable :
 * « Plus tard » conserve la langue courante et marque le choix comme fait,
 * pour ne pas harceler l'utilisateur à chaque rechargement.
 *
 * Montage attendu : à l'intérieur de `<LanguageProvider>` et du
 * `<ConvexAuthProvider>`, par exemple juste après `<PwaRuntime />` dans
 * `main.tsx`. Ne bloque jamais le rendu de l'application : c'est une modale.
 */
export function InterfaceLanguageGate() {
  const { lang, t } = useI18n();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();
  const { apply } = useInterfaceLanguageChoice();
  const profileLang = profileInterfaceLanguage(
    user as { interfaceLanguage?: string } | null,
  );

  const [openRequested, setOpenRequested] = useState(() => !hasChosenInterfaceLanguage());
  const [choice, setChoice] = useState<UiLang>(lang);
  const [syncedLang, setSyncedLang] = useState<UiLang>(lang);
  const [closedByProfile, setClosedByProfile] = useState(false);
  const [saving, setSaving] = useState(false);

  /* Ajustements pendant le rendu (motif React documenté) : le choix courant
     suit la langue appliquée, et un profil qui porte déjà une langue ferme la
     porte définitivement pour cette session. Aucun état dérivé recopié par un
     effet : la valeur affichée est calculée à chaque rendu. */
  if (syncedLang !== lang) {
    setSyncedLang(lang);
    setChoice(lang);
  }
  if (profileLang && !closedByProfile) setClosedByProfile(true);

  const open = openRequested && !closedByProfile;

  // Elle ne s'ouvre jamais pendant la restauration de session ni pour une
  // session déjà authentifiée : sur une première ouverture, un clic invité
  // peut précéder la fin de l'auth, et une modale ouverte ensuite
  // recouvrirait l'onboarding (défaut reproduit en recette locale). Elle est
  // donc rendue dès le premier rendu seulement pour un visiteur non connecté.
  // Un compte qui porte déjà sa langue la referme aussi via `profileLang`.
  if (!open || profileLang || authLoading || isAuthenticated) return null;

  const closeWithCurrentLanguage = () => {
    // « Plus tard » = choix explicite de garder la langue courante. Sans ce
    // marqueur, la modale reviendrait à chaque rechargement.
    persistInterfaceLanguageChoice(lang);
    setOpenRequested(false);
  };

  const confirm = async () => {
    setSaving(true);
    const result = await apply(choice);
    setSaving(false);
    if (result.reason === "failed") {
      toast.error(t("common.uiLangChangeFailed"));
    }
    setOpenRequested(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) closeWithCurrentLanguage();
      }}
    >
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-white/10 bg-noir-2 p-5 sm:max-w-lg">
        <DialogHeader>
          <p className="flex items-center gap-2 font-mono text-[0.625rem] tracking-[0.28em] text-gold uppercase">
            <Languages className="size-3.5" aria-hidden />
            {t("common.uiLangTitle")}
          </p>
          <DialogTitle className="font-display text-xl leading-snug text-ink">
            {t("common.uiLangPrompt")}
          </DialogTitle>
          <DialogDescription className="text-sm text-ink-2">
            {t("common.uiLangHint")}
          </DialogDescription>
        </DialogHeader>

        <div
          role="listbox"
          aria-label={t("common.uiLangTitle")}
          className="mt-2 grid max-h-[52dvh] grid-cols-1 gap-2 overflow-y-auto pe-1 min-[380px]:grid-cols-2"
        >
          {SUPPORTED_UI_LANGS.map((code) => {
            const meta = uiLangMeta(code);
            const selected = choice === code;
            return (
              <button
                key={code}
                type="button"
                role="option"
                aria-selected={selected}
                aria-pressed={selected}
                onClick={() => setChoice(code)}
                className={cn(
                  "flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start transition-colors",
                  selected
                    ? "border-gold/60 bg-gold/10 text-ink"
                    : "border-white/10 bg-noir/40 text-ink-2 hover:border-gold/35 hover:text-ink",
                )}
              >
                <span aria-hidden className="text-lg leading-none">
                  {meta.flag}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {meta.native}
                  </span>
                  <span className="block font-mono text-[0.5625rem] tracking-widest text-ink-3 uppercase">
                    {code}
                    {meta.coverage === "partial" && (
                      <span className="ms-1.5 text-gold/80">
                        · {t("common.uiLangPartial")}
                      </span>
                    )}
                  </span>
                </span>
                {selected && <Check className="size-4 shrink-0 text-gold" />}
              </button>
            );
          })}
        </div>

        {uiLangMeta(choice).coverage === "partial" && (
          <p className="mt-1 text-[0.6875rem] leading-relaxed text-ink-3">
            {t("common.uiLangPartialNote")}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={closeWithCurrentLanguage}
            className="min-h-11 rounded-xl border border-white/10 px-4 py-2 text-sm text-ink-2 transition-colors hover:border-white/25 hover:text-ink"
          >
            {t("common.uiLangLater")}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={saving}
            className="min-h-11 rounded-xl bg-gradient-to-r from-gold-strong to-gold px-5 py-2 text-sm font-semibold text-noir transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {saving ? t("common.loading") : t("common.uiLangConfirm")}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Applique la langue d'interface du profil au chargement / après connexion.
 *
 * Ne s'exécute que lorsque le profil porte une langue PRISE EN CHARGE et
 * différente de la langue courante ; un invité n'a pas de profil et garde
 * donc son choix local. Aucune écriture : c'est une lecture du profil.
 *
 * Montage attendu : n'importe où sous `<ConvexAuthProvider>` +
 * `<LanguageProvider>` (par exemple à côté de `<ThemeRuntime />`).
 */
export function InterfaceLanguageSync() {
  const { user } = useAuth();
  const { lang, setLang } = useI18n();
  const applied = useRef<string | null>(null);
  const profileLang = profileInterfaceLanguage(
    user as { interfaceLanguage?: string } | null,
  );

  useEffect(() => {
    if (!profileLang || applied.current === profileLang) return;
    applied.current = profileLang;
    if (profileLang !== lang) setLang(profileLang as UiLang);
  }, [lang, profileLang, setLang]);

  return null;
}
