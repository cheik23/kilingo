import { useCallback } from "react";
import { useConvex } from "convex/react";
import type { FunctionReference } from "convex/server";

import { api } from "@/convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { useI18n, type UiLang } from "@/lib/i18n";
import { isInterfaceLanguage } from "@/lib/interfaceLanguages";

/**
 * Référence de la mutation backend `users.setInterfaceLanguage`.
 *
 * Pourquoi ce type explicite plutôt qu'un accès direct `api.users.…` :
 * la mutation est ajoutée par cette mission, et les bindings Convex générés
 * (`src/convex/_generated/api.d.ts`) ne sont rafraîchis qu'au prochain
 * `convex dev` / `convex deploy`. Le cast typé garde le typecheck vert
 * AVANT cette régénération, et l'appel est de toute façon ignoré tant que
 * la référence n'existe pas (le choix local reste appliqué).
 */
type SetInterfaceLanguageRef = FunctionReference<
  "mutation",
  "public",
  { language: string },
  { ok: true; language: string }
>;

const setInterfaceLanguageRef = (
  api.users as unknown as {
    setInterfaceLanguage?: SetInterfaceLanguageRef;
  }
).setInterfaceLanguage;

export type InterfaceLanguageSaveResult = {
  /** Le choix est-il enregistré dans le profil (compte connecté) ? */
  persisted: boolean;
  reason?: "guest" | "unavailable" | "failed";
};

/**
 * Applique une langue d'interface :
 *  1. immédiatement côté client (`setLang` → `ui_lang` + marqueur explicite) ;
 *  2. dans le profil Convex quand un compte est connecté.
 *
 * Ne touche JAMAIS `shadow.targetLang`, `def_lang` ni les langues
 * d'apprentissage : la séparation est le cœur de la mission D.
 */
export function useInterfaceLanguageChoice() {
  const { setLang } = useI18n();
  const { user } = useAuth();
  const convex = useConvex();

  const apply = useCallback(
    async (code: UiLang): Promise<InterfaceLanguageSaveResult> => {
      if (!isInterfaceLanguage(code)) {
        return { persisted: false, reason: "failed" };
      }
      // 1. Local d'abord : la langue change même si le réseau est coupé.
      setLang(code);

      if (!user) return { persisted: false, reason: "guest" };
      if (!setInterfaceLanguageRef) {
        // Bindings pas encore régénérés : ne pas casser l'UI.
        return { persisted: false, reason: "unavailable" };
      }
      try {
        await convex.mutation(setInterfaceLanguageRef, { language: code });
        return { persisted: true };
      } catch (err) {
        // Trace sans donnée personnelle : le serveur peut refuser (session
        // expirée) ou le réseau tomber. Le choix local reste actif.
        console.warn(
          "[interfaceLanguage] enregistrement serveur impossible :",
          err instanceof Error ? err.message : "erreur inconnue",
        );
        return { persisted: false, reason: "failed" };
      }
    },
    [convex, setLang, user],
  );

  return { apply, user };
}
