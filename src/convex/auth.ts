// THIS FILE IS READ ONLY. Do not touch this file unless you are correctly adding a new auth provider in accordance to the vly auth documentation

import { convexAuth } from "@convex-dev/auth/server";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { emailOtp } from "./auth/emailOtp";
import { resolveAuthUser } from "./emailIdentity";
import type { MutationCtx } from "./_generated/server";
import type { GenericId } from "convex/values";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [emailOtp, Anonymous],
  callbacks: {
    /**
     * P037 — SEULE modification de ce fichier : liaison d'identité e-mail.
     *
     * Sans ce callback, `@convex-dev/auth` crée un NOUVEL utilisateur pour
     * l'adresse et le `userId` de l'invité change. Le callback rend le
     * compte de la session invitée à `upsertUserAndAccount`, qui y attache
     * l'identité e-mail. Le cast est borné au type généré du projet : le
     * callback de la bibliothèque est générique sur le modèle de données.
     * Aucun fournisseur n'est ajouté, retiré ou reconfiguré ici.
     */
    createOrUpdateUser: async (ctx, args) =>
      await resolveAuthUser(ctx as unknown as MutationCtx, {
        existingUserId: args.existingUserId as GenericId<"users"> | null,
        type: args.type,
        providerId: args.provider.id,
        profile: args.profile,
      }),
  },
});
