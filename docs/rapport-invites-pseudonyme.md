# Pseudonyme invité et purge à 28 jours — rapport de mission

Date : 9 décembre 2026.
Branche de travail : `freebuff/c53c7f3d5486a4d95631fccb`.
Commit de départ : `74861d7` (« Résout les trois derniers écarts documentaires »).
Backend visé : `whimsical-kookabura-560` (Development). Aucune opération
Production, aucune suppression de compte réelle.

---

## A. Pseudonyme

### Cause identifiée

Le pseudo était bien ENREGISTRÉ côté serveur (`users.displayName`, mutation
`users.updateDisplayName`) et bien lu par le profil. Mais le classement lisait
un autre champ :

- `src/convex/leaderboard.ts`, `getCurrentLeaderboard` :
  `name: user?.name ?? user?.email ?? "KILINGO"` ;
- `src/convex/ranking.ts`, `decorate` : même ligne, pour le classement
  multi-périodes et le classement des filleuls.

Les comptes créés par le fournisseur **anonyme** de `@convex-dev/auth` n'ont
jamais de `users.name`. Les deux lectures retombaient donc sur `"KILINGO"`
pour tous les invités, alors que leur pseudo existait. `src/convex/referrals.ts`
avait déjà corrigé exactement ce défaut pour la liste des filleuls (commentaire
« Les invités n'ont pas de `name` : leur pseudo vit dans `displayName` ») :
le classement n'avait pas reçu le même correctif.

Second défaut, plus discret : `MySpaceView` affichait `user?.name ??
t("space.title")` — un invité voyait « Mon espace » au lieu de son pseudo.

### Correction

Nouveau module `src/convex/userIdentity.ts`, source de vérité unique :

| Fonction | Rôle |
|---|---|
| `normalizeDisplayName` | NFC, espaces multiples réduits, bords nettoyés |
| `countDisplayNameCharacters` | longueur en points de code Unicode |
| `isValidDisplayName` | 3 à 20 points de code, au moins une lettre/chiffre, aucun caractère de contrôle |
| `publicDisplayName` | `displayName` → `name` → `KILINGO` (jamais l'e-mail) |

Fichiers modifiés :

- `src/convex/userIdentity.ts` (nouveau) ;
- `src/convex/users.ts` — validation serveur par les helpers ;
- `src/convex/leaderboard.ts` — `name: publicDisplayName(user)` ;
- `src/convex/ranking.ts` — idem ;
- `src/components/learner/MySpaceView.tsx` — pseudo d'abord ;
- `src/components/openverse/OpenVerseApp.tsx` — pseudo d'abord dans l'en-tête.

Champ de référence : **`users.displayName`**. Aucun champ concurrent n'est
créé ; `name` reste un simple repli pour un compte fournisseur qui en aurait un.

### Preuves

`tests/guestIdentity.test.ts` (11 tests, tous passés) :

- normalisation `"  Baba   Street  "` → `"Baba Street"` ;
- 3 et 20 caractères acceptés, 21 refusés ; accents, grec, arabe, japonais ;
- « 👍🏽 » refusé (aucune lettre/chiffre), caractère NUL refusé ;
- mutation réelle : stockage normalisé, refus SANS écriture, refus sans session ;
- **classement réel** : un invité avec `displayName: "Baba Street"` est affiché
  « Baba Street », et aucun « KILINGO » n'apparaît ;
- repli de marque sans pseudo, et jamais l'e-mail.

Preuve navigateur (serveur Vite local, backend Development existant) : session
invitée réelle, pseudo `Babar1lj` validé, puis `Mon espace` affiche
`Babar1lj` (et non plus « Mon espace »), l'avertissement invité est visible,
et les deux survivent à une actualisation.

Limite : le backend n'a pas été déployé sur Development pendant cette mission
(voir E). La preuve du CLASSEMENT est donc l'exécution réelle de la fonction
Convex dans `convex-test`, pas une observation dans un navigateur connecté au
déploiement. L'invité de test avait 0 XP : il n'apparaît pas encore au
classement.

---

## B. Profils invités

### Champ d'inactivité

`users.lastSeenAt` (ms UTC, serveur). Écrit uniquement par
`users.touchActivity`, elle-même appelée par le hook
`src/hooks/useGuestActivityPing.ts` sur ouverture, navigation et retour
d'onglet :

- client : au plus une requête par minute ;
- serveur : au plus une écriture par heure ;
- uniquement si `isAnonymous === true` ;
- sans session : la mutation répond `signed_out` et n'écrit rien.

Une visite non authentifiée ne peut donc pas réactiver un compte.

### Durée et Cron

- Durée : **28 jours consécutifs** (`GUEST_INACTIVITY_DAYS = 28`), calcul
  serveur `now - lastSeenAt >= 28 * 86 400 000`, en UTC.
- Cron : **quotidien à 03:17 UTC** (`convex.config.ts`).
- Mode livré : **DRY-RUN** (`dryRun: true`, `limit: 100`). Il compte, il ne
  supprime pas. L'activation réelle est un changement distinct
  (`dryRun: false`), qui exige en plus le jeton
  `supprimer-invites-inactifs`.

### Classification (règles)

| Catégorie | Règle | Suppression |
|---|---|---|
| A — invité temporaire confirmé | `isAnonymous === true`, pas d'e-mail, pas de rôle, `lastSeenAt` fiable | seule catégorie éligible |
| B — compte e-mail | `email` renseigné (converti compris) | jamais |
| C — démonstration / test | rôle attribué (`admin`, `member`, `user`) | jamais |
| D — indéterminé | ni invité explicite ni e-mail | jamais |

Comptes sans `lastSeenAt` : hors de l'index de sélection
(`gt("lastSeenAt", 0)`) et revérifiés sur lecture fraîche. Conservés.

Limite de classification : aucun profil de démonstration n'est marqué par un
rôle dans le dépôt. Une démo créée par le parcours anonyme est donc, en base,
un invité temporaire (catégorie A) et serait éligible. Le Cron restant en
DRY-RUN, rien n'est supprimé ; l'inventaire devra être relu par un humain
avant toute activation réelle.

### Résultat du DRY-RUN

**Non exécuté sur le déploiement Development** : le backend n'est pas déployé
(voir E). Aucun chiffre réel n'est donc avancé ici. Le rapport du dry-run est
produit par le Cron dans la table `guestCleanupRuns` (compteurs seulement) et
renvoyé par l'appel :

```bash
npx convex run guestCleanup:purgeInactiveGuests '{"dryRun":true}' --deployment dev
```

Les compteurs de la fixture de test (10 profils) sont vérifiés :
6 invités confirmés, 1 compte à rôle (catégorie C, compté à part),
2 comptes e-mail, 1 indéterminé, 1 invité sans date, 2 éligibles,
0 suppression.

---

## C. Suppression

### Tables et relations nettoyées

35 tables possédant un index dont le premier champ est `userId` :
`userLanguages`, `srsCards`, `learningSessions`, `goals`, `slangFavorites`,
`userMedia` (+ blobs `_storage`), `mediaJobs`, `ovTranscriptions`,
`ovTranslations`, `ovSubtitles`, `ovFavorites`, `ovHistory`, `userStats`,
`userLootBoxes`, `dailyChallenges`, `dailySlangProgress`,
`userCustomization`, `userNotifications`, `userAchievements`,
`achievementCounters`, `weeklyXp`, `weeklyLeaderboard`, `userFreezes`,
`quizHistory`, `quizSessions`, `aiConversations`, `ovBookmarks`,
`ovPlaylists`, `ovCollections`, `ovPreferences`, `ovSearchHistory`,
`subscriptions`, `shadowQuota`, `lsfSignProgress`, `lsfSignReports`.

Plus : `referrals` (comme parrain et comme filleul), puis l'identité
d'authentification — `authVerificationCodes` (par compte), `authAccounts`,
`authRefreshTokens` (par session), `authSessions` — puis le document `users`.

Laissés intacts, volontairement : `ovLogs` (journal technique sans index par
compte), `ovContents.rightsReviewedBy` et `ovRightsLedger.actor` (audit
administrateur, jamais un invité).

### Méthode

`internalMutation` `guestCleanup.purgeInactiveGuests`. Aucun `try/catch`
par compte : une erreur annule TOUTE la transaction — aucune suppression
partielle, aucun profil fantôme, aucune ligne orpheline. Le Cron réessaie
le lendemain ; l'erreur reste visible dans les journaux Convex. En mode
actif, l'éligibilité est revérifiée sur une lecture fraîche, juste avant la
suppression.

La fenêtre de lecture vaut 5 fois le lot effectif (plafonnée à 500) : les
comptes non éligibles (rôle, démo) qui occupent l'index ne bloquent plus la
progression des invités situés derrière eux.

### Tests de suppression

`tests/guestCleanup.integration.test.ts` (10 tests, tous passés) :

| Cas | Attendu | Vérifié |
|---|---|---|
| invité 27 j | conservé | oui |
| invité 28 j | éligible | oui |
| invité 35 j | supprimé | oui |
| invité actif 5 j | conservé | oui |
| invité revenu 1 j | conservé | oui |
| compte e-mail 60 j | conservé | oui |
| invité converti 60 j | conservé | oui |
| démo (rôle) 60 j | conservé | oui |
| type indéterminé 60 j | conservé | oui |
| invité sans date fiable | conservé | oui |

Vérifiés aussi : dry-run sans aucune suppression ; refus du mode actif sans
jeton ; suppression des sessions, jetons, comptes et codes d'authentification ;
aucune donnée d'un autre compte touchée ; aucun profil fantôme ; disparition
du classement ; second passage idempotent (`deleted: 0`) ; lot borné et suite
traitée au passage suivant ; rapport sans adresse ni pseudo.

Gestion d'une erreur pendant un lot : le lot n'est pas repris par un
`try/catch` — c'est volontaire. Un échec (limite de transaction, lecture
impossible) annule le lot entier. Aucun test ne simule une panne de basse
couche : le comportement est garanti par la transaction Convex, pas observé
ici.

---

## D. Qualité

| Contrôle | Résultat |
|---|---|
| `bun test` (2 fichiers de la mission + i18n) | 27 passés, 0 échec |
| Tests ciblés existants (onboarding, parrainage, sessions) | 30 passés, 0 échec |
| `bun run typecheck` | exit 0 |
| `bun run build` | exit 0 (avertissement de taille de bundle préexistant) |
| Navigateur (Playwright, serveur local) | scénarios 1 et 2 partiels — voir limites |
| `git diff --check` | exit 0 |

Régressions détectées et corrigées pendant la mise au point :

1. l'index `by_anonymous_lastSeen` rendait aussi les documents SANS date
   (`lte` sur un champ optionnel) : la sélection utilise maintenant
   `gt("lastSeenAt", 0)` et la relecture fraîche reste la seconde barrière ;
2. l'écriture d'activité avait d'abord été placée dans `guestCleanup.ts` alors
   que le client appelle `api.users.touchActivity` : déplacée dans `users.ts` ;
3. un test unitaire validait une chaîne non normalisée : corrigé (la
   normalisation précède toujours la validation).

---

## E. Livraison

### Fichiers

Nouveaux :

- `src/convex/userIdentity.ts`
- `src/convex/guestCleanup.ts`
- `src/lib/guestPolicy.ts` (durée 28 jours partagée backend/interface)
- `src/hooks/useGuestActivityPing.ts`
- `tests/guestIdentity.test.ts`
- `tests/guestCleanup.integration.test.ts`
- `docs/rapport-invites-pseudonyme.md`

Modifiés :

- `convex.config.ts` (Cron quotidien dry-run)
- `src/convex/schema.ts` (`users.lastSeenAt`, deux index, `guestCleanupRuns`)
- `src/convex/users.ts` (validation + `touchActivity`)
- `src/convex/leaderboard.ts`, `src/convex/ranking.ts` (nom public)
- `src/convex/_generated/api.d.ts` (module `guestCleanup` ; `api.js` utilise
  `anyApi`, aucun changement runtime). Ce dossier est ignoré par Git : il est
  régénéré par `npx convex deploy` / codegen. Il a été mis à jour localement
  pour que `tsc -b` passe avant déploiement.
- `src/components/learner/AppShell.tsx`, `ProfileView.tsx`, `MySpaceView.tsx`
- `src/components/openverse/OpenVerseApp.tsx`
- `src/lib/i18n.screen.ts` (avertissement invité, fr + en)

### Interface

Le profil d'un invité affiche : « Ton profil invité est temporaire. Après
28 jours sans activité, il sera automatiquement supprimé. La conversion en
compte permanent n'est pas encore disponible — ne te déconnecte pas de cet
appareil. » Aucun compte à rebours. L'avertissement disparaît pour un compte
non anonyme (`user.isAnonymous !== true`).

### État et limites

- Aucun commit, aucun push : les changements sont sur la branche de travail.
- **Le backend n'a pas été déployé sur Development.** Le Cron, la mutation
  `touchActivity` et le nom public du classement ne sont donc pas actifs sur
  le déploiement. Pour les activer :
  `npx convex deploy --yes` avec la clé de déploiement Development.
- **Playwright partiel** : le parcours invité, la saisie du pseudo, l'affichage
  dans `Mon espace`, l'avertissement et la persistance après actualisation ont
  été vérifiés dans un vrai navigateur, sur le serveur Vite local et le backend
  Development existant. Les scénarios 3 (deux invités), 4 (nettoyage) et la
  vérification du classement en navigateur n'ont PAS été exécutés : le backend
  déployé ne contient pas encore le nom public corrigé ni le Cron. La console
  ne montre aucune erreur applicative (seulement le manifeste PWA en 403,
  propre à l'hôte de prévisualisation).
- **Un invité de test nommé `Babar1lj` a été créé sur Development** par ce
  parcours navigateur. Ce n'est pas un compte personnel. Il n'a pas encore de
  `lastSeenAt` (la mutation n'existe pas sur le déploiement) : il restera
  conservé jusqu'à sa première visite après déploiement.
- **Conversion invité → e-mail : absente.** `signIn("email-otp")` crée un
  nouveau compte ; `signOut` révoque toutes les sessions serveur
  (`sessions.revokeAll`), donc un invité déconnecté ne peut PAS reprendre sa
  session. La progression d'un invité n'est pas migrée vers un compte e-mail.
  Aucune migration risquée n'a été inventée : le manque est signalé.
- **Purge active non activée** : le Cron est en dry-run. L'activation réelle
  (`dryRun: false`) demande une validation humaine distincte, et n'a pas été
  faite ici.
- Le rapport de dry-run réel (nombre d'invités, de comptes e-mail, de démos,
  d'indéterminés sur Development) reste à produire après déploiement.
