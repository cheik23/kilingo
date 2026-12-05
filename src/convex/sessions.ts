import { mutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

/**
 * Déconnexion **serveur**.
 *
 * `auth:signOut` de `@convex-dev/auth` 0.0.96 ne supprime la session que s'il
 * peut lire `sessionId` dans le jeton d'accès. Les jetons émis ici ne portent
 * pas ce claim : l'appel est un no-op silencieux et le jeton de rafraîchissement
 * reste utilisable après déconnexion (constaté sur le Development).
 *
 * Cette mutation supprime donc explicitement les sessions du compte et leurs
 * jetons de rafraîchissement, dans la même transaction que la lecture du
 * compte authentifié. Le jeton d'accès déjà émis reste cryptographiquement
 * valide jusqu'à son `exp` (60 min) : c'est une propriété du JWT, pas une
 * session serveur.
 */
export const revokeAll = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return { revoked: 0 };

    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect();

    let revoked = 0;
    for (const session of sessions) {
      const refreshTokens = await ctx.db
        .query("authRefreshTokens")
        .withIndex("sessionIdAndParentRefreshTokenId", (q) =>
          q.eq("sessionId", session._id),
        )
        .collect();
      for (const token of refreshTokens) {
        await ctx.db.delete(token._id);
      }
      await ctx.db.delete(session._id);
      revoked += 1;
    }
    return { revoked };
  },
});
