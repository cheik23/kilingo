import { api } from "@/convex/_generated/api";
import { useAuthActions } from "@convex-dev/auth/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";

export function useAuth() {
  const { isLoading: isAuthLoading, isAuthenticated } = useConvexAuth();
  const user = useQuery(api.users.currentUser);
  const { signIn, signOut } = useAuthActions();
  const revokeSessions = useMutation(api.sessions.revokeAll);

  // `auth:signOut` n'efface que les jetons côté navigateur : les sessions et
  // jetons de rafraîchissement survivraient côté serveur. On les révoque
  // d'abord, puis on déconnecte le client même si la révocation échoue
  // (réseau coupé) : l'utilisateur ne doit jamais rester bloqué connecté.
  const signOutEverywhere = async () => {
    try {
      await revokeSessions({});
    } catch {
      // Révocation impossible (hors ligne) : la déconnexion locale reste due.
      // Trace sans donnée personnelle ni jeton, pour ne pas rendre la panne
      // invisible alors qu'un jeton de rafraîchissement survivrait côté serveur.
      console.warn("Déconnexion : révocation serveur impossible (réseau).");
    }
    await signOut();
  };

  // Derive isLoading directly from the dependencies instead of managing separate state
  const isLoading = isAuthLoading || user === undefined;

  return {
    isLoading,
    isAuthenticated,
    user,
    signIn,
    signOut: signOutEverywhere,
  };
}
