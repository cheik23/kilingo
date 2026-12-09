# Comptes invités — classification, purge et parcours utilisateur

Date : 9 décembre 2026.
Branche : `work/p034-shadow-privacy`.
Les SHA des commits sont fournis dans le compte rendu de fin de mission.
Backend visé : `whimsical-kookabura-560` (Development).
Production : jamais approchée. Aucune suppression réelle.

Ce document remplace le rapport du commit `e571264`. Il décrit l'état
RÉEL du code après la mission corrective. Les chiffres du dry-run sur le
backend Development sont signalés comme non disponibles tant que la clé
de déploiement ne permet pas de lire les données (voir §F).

---

## A. Classification persistante des comptes

### Pourquoi `isAnonymous` ne suffit pas

`@convex-dev/auth` crée un invité avec `isAnonymous: true`. Une
démonstration créée par le même parcours, un compte de test ou un compte
historique incomplet portent le même drapeau. Supprimer sur ce seul champ
détruirait des comptes qui ne sont pas des invités temporaires.

### Types et champs

`users.accountType` (optionnel) prend six valeurs :

| Type | Sens | Supprimable |
|---|---|---|
| `guest` | invité temporaire confirmé, sans e-mail, sans rôle | oui, après 28 j |
| `demo` | compte de démonstration | **non** |
| `email` | compte e-mail, invité converti compris | **non** |
| `staff` | tout rôle attribué (admin, membre, opérateur) | **non** |
| `test` | compte de test d'exploitation | **non** |
| `unknown` | type absent, incomplet ou contradictoire | **non** |

Deux marqueurs complètent le type :

- `users.isDemo === true` : marqueur explicite de démonstration, prioritaire
  sur tout le reste ;
- `users.role` : tout rôle attribué protège le compte, même si
  `accountType` dit `guest`.

Règles de classification (`src/convex/accountClassification.ts`) :

1. `isDemo === true` → `demo` ;
2. `accountType` `demo` ou `test` → conservé tel quel ;
3. `role` attribué → `staff` ;
4. adresse e-mail ou `emailVerificationTime` → `email` ;
5. `isAnonymous === true` sans e-mail ni rôle → `guest` ;
6. tout le reste → `unknown`.

Un document qui se déclare `guest` en portant une identité e-mail est
classé `unknown` : le statut contradictoire protège.

### Écriture du type

Le type n'est jamais déduit au moment de la suppression. Il est PERSISTÉ :

- `users.touchActivity` écrit `accountType: "guest"` au premier signal
  d'activité authentifié d'un invité confirmé (au plus une écriture par
  heure ; le type seul est confirmé une fois si la date est déjà récente) ;
- `updateDisplayName` ne classe pas : il ne doit pas transformer un compte
  en invité ;
- aucun parcours public n'écrit `demo`, `staff` ou `test` : ces marqueurs
  sont posés par l'exploitant ou un script de démonstration.

**Conséquence volontaire** : un compte historique sans `accountType` est
protégé. Il est classé au prochain passage authentifié. Un invité qui ne
revient jamais n'est jamais supprimé tant qu'un humain ne l'a pas classé.
C'est le comportement demandé par « statut absent ⇒ protéger ».

### Outil de classement des invités historiques

`guestCleanup.classifyLegacyGuests` (mutation interne, paginée par
curseur) existe pour ce cas précis : un invité inactif ne revient jamais,
donc `touchActivity` ne peut pas le classer.

1. Par défaut : `dryRun: true`. Elle COMPTE les candidats sans écrire.
2. Elle n'écrit `accountType: "guest"` que sur un compte non ambigu :
   aucun type écrit, aucun rôle, aucune adresse e-mail, aucune
   vérification, `isAnonymous === true`.
3. Le mode actif exige le jeton `classer-invites-historiques`, distinct du
   jeton de purge.
4. Elle ne classe JAMAIS un compte marqué `isDemo`.

**Ordre obligatoire avant toute activation réelle** :

1. marquer chaque compte de démonstration avec `isDemo: true` (ou
   `accountType: "demo"`) ;
2. lancer le classement en DRY-RUN et relire les compteurs ;
3. lancer le classement actif avec le jeton ;
4. seulement après une validation humaine séparée, envisager la purge.

Un compte de démonstration NON marqué est indiscernable d'un invité par
ses seuls champs. Aucune heuristique ne peut le reconnaître : le marquage
est une décision humaine.

### Parcours de création audités

| Parcours | Effet | Classification |
|---|---|---|
| `Anonymous` (`src/convex/auth.ts`) | `isAnonymous: true` | `guest` après le premier `touchActivity` |
| `emailOtp` | `email`, vérification | `email` |
| Conversion invité → e-mail | nouveau compte, pas de migration | `email` |
| Script de démonstration | aucun dans le dépôt | `demo` si `isDemo: true` est posé |
| Compte de test | aucun marqueur automatique | `test` si `accountType: "test"` est posé |

Aucun compte de démonstration n'existe aujourd'hui dans le dépôt. Le
marqueur est donc une protection préventive, pas une classification
rétroactive.

---

## B. Purge sécurisée

### Contrôles, dans l'ordre

1. `isDemo === true` → exclu.
2. `accountType` absent → exclu (`unclassified`).
3. `accountType !== "guest"` → exclu.
4. rôle attribué → exclu.
5. adresse e-mail ou vérification → exclu.
6. `isAnonymous !== true` → exclu.
7. classification dérivée différente de `guest` → exclu
   (`contradictory_status`).
8. `lastSeenAt` absent, non numérique ou postérieur au seuil → exclu.
9. fichier audio partagé avec un autre compte → compte entier exclu.
10. abonnement payant, même expiré → compte entier exclu.
11. relecture fraîche du type et de la date **immédiatement avant** la
    suppression.

La fenêtre est de 28 jours consécutifs (`GUEST_INACTIVITY_DAYS = 28`),
calculée sur `now - lastSeenAt`, en UTC. Une réactivation réécrit
`lastSeenAt` et remet le délai à zéro.

### Réactivation

`users.touchActivity` :

- client : au plus une requête par minute (`useGuestActivityPing`) ;
- serveur : au plus une écriture par heure ;
- uniquement pour un compte classé `guest` ;
- sans session : réponse `signed_out`, aucune écriture ;
- un compte e-mail, démo, staff, test ou inconnu reçoit `permanent`.

### Lot, idempotence, échec

- Lot effectif : 100 suppressions au plus par exécution.
- Sélection : index `by_accountType_lastSeen`, requête
  `accountType === "guest"` et `lastSeenAt <= cutoff`. Le TYPE est la clé,
  pas `isAnonymous` : un compte démo, staff, test ou non classé n'entre
  jamais dans la fenêtre et ne peut pas affamer un invité derrière lui
  (testé avec 501 comptes non classés, §D).
- Fenêtre de lecture : 5 × le lot, plafonnée à 500. Elle ne sert plus
  qu'aux invités éligibles, pas aux comptes protégés.
- Un second passage ne supprime rien (`deleted: 0`).
- Aucun `try/catch` par compte : une erreur annule TOUTE la transaction.
  Le test de rollback est décrit au §D.
- Mode par défaut : DRY-RUN. Le mode actif exige le jeton
  `supprimer-invites-inactifs`.
- Cron : quotidien à 03:17 UTC, `dryRun: true`, `limit: 100`.
  **Aucune activation réelle n'est autorisée par cette mission.**

---

## C. Intégrité des données

### Tables balayées

35 tables possèdent un index dont le premier champ est `userId` :
`userLanguages`, `srsCards`, `learningSessions`, `goals`, `slangFavorites`,
`userMedia`, `mediaJobs`, `ovTranscriptions`, `ovTranslations`,
`ovSubtitles`, `ovFavorites`, `ovHistory`, `userStats`, `userLootBoxes`,
`dailyChallenges`, `dailySlangProgress`, `userCustomization`,
`userNotifications`, `userAchievements`, `achievementCounters`, `weeklyXp`,
`weeklyLeaderboard`, `userFreezes`, `quizHistory`, `quizSessions`,
`aiConversations`, `ovBookmarks`, `ovPlaylists`, `ovCollections`,
`ovPreferences`, `ovSearchHistory`, `subscriptions`, `shadowQuota`,
`lsfSignProgress`, `lsfSignReports`.

S'y ajoutent, dans la même transaction :

- les comptes d'authentification, codes de vérification, sessions et
  jetons de rafraîchissement ;
- le document `users` lui-même.

### Références partagées

| Référence | Traitement | Raison |
|---|---|---|
| `ovLogs.userId` | référence retirée (`userId: undefined`), ligne conservée | journal technique : la trace survit, le lien personnel part |
| `referrals` (self-référence) | ligne supprimée | elle n'appartient qu'au compte supprimé |
| `referrals` (autre partie vivante) | ligne **conservée** | historique du parrain ou du filleul |
| `userMedia.storageId` partagé | compte entier **refusé** | aucun fichier d'un autre compte ne peut partir |
| `subscriptions` | compte entier **refusé** | un payeur n'est jamais purgé automatiquement |
| `ovContents.rightsReviewedBy`, `ovRightsLedger.actor` | jamais visés | seuls des comptes à rôle peuvent y figurer ; un `guest` est refusé avant |

Nouveaux index nécessaires à ces contrôles :

- `ovLogs.by_user` (anonymisation sans balayage) ;
- `userMedia.by_storage` (détection d'un fichier partagé) ;
- `storageDeletions.by_status`, `by_storage` (file différée).

### Fichiers audio — suppression différée

Une suppression de blob n'est pas atomique avec la transaction Convex.
La transaction du compte n'efface donc AUCUN fichier : elle inscrit chaque
`storageId` propre dans `storageDeletions` (`pending`). La tâche
`guestCleanup.processStorageDeletions` (NON programmée dans
`src/convex/crons.ts` : son activation est une décision distincte,
`limit: 100`) supprime le blob puis marque la ligne `done`.

- idempotente : une ligne `done` n'est jamais retraitée ;
- traçable : `requestedAt`, `completedAt` ; le `userId` d'origine est
  EFFACÉ à la fin, aucun identifiant personnel ne survit ;
- sans doublon : une seule ligne par `storageId` ;
- un blob déjà absent est détecté par `ctx.storage.getUrl` (retour `null`)
  et la ligne est marquée `done`. Sans ce contrôle, `ctx.storage.delete`
  lève « Delete on non-existent doc » et bloque toute la file.

### Parrainage après purge

`referrals` peut garder une ligne dont une partie n'existe plus. Deux
gardes ont été ajoutées :

- `rewardReferralInternal` ne crédite que les comptes encore présents et
  clôture la ligne — `ensureStats` ne crée plus de statistiques pour un
  compte supprimé ;
- `getMyReferrals` n'affiche plus un filleul dont le compte a été purgé
  (pas de « Kilingo » fantôme).

---

## D. Tests

`tests/guestCleanup.integration.test.ts` — 26 tests, tous passés sur les
vraies fonctions et le vrai schéma (`convex-test`, base en mémoire) :

| Cas | Attendu | Vérifié |
|---|---|---|
| invité actif (5 j) | conservé | oui |
| invité 27 j | conservé | oui |
| invité exactement 28 j | éligible | oui |
| invité 35 j | supprimé en mode actif | oui |
| invité réactivé | délai remis à zéro | oui |
| invité de démonstration (`isDemo`) | conservé | oui |
| compte e-mail | conservé | oui |
| invité converti (e-mail) | conservé | oui |
| administrateur (`role`) | conservé | oui |
| compte `test` | conservé | oui |
| type absent (invité historique) | conservé | oui |
| statut contradictoire | conservé | oui |
| compte sans date | conservé | oui |
| références de parrainage partagées | conservées | oui |
| self-référence | supprimée | oui |
| fichier audio propre | file différée, puis supprimé | oui |
| fichier audio partagé | compte refusé, fichier intact | oui |
| abonnement payant | compte refusé | oui |
| `ovLogs` | ligne gardée, référence retirée | oui |
| rollback du moteur sur transaction en échec | aucune écriture partielle | oui (mécanisme du moteur, pas une panne injectée dans la purge) |
| 501 comptes non classés devant un invité | invité atteint et supprimé | oui |
| blob déjà absent | ligne `done`, file non bloquée | oui |
| classement historique | dry-run, jeton exigé, démo exclue | oui |
| second passage | `deleted: 0` | oui |
| borne de lot | suite traitée au passage suivant | oui |

Vérifiés aussi : le dry-run ne supprime rien ; le mode actif refuse sans
jeton ; le journal ne contient ni adresse ni pseudo ; le profil supprimé
disparaît du classement ; un parrain purgé ne reçoit aucun crédit
orphelin ; `touchActivity` persiste le type et ignore les comptes
protégés.

Le test d'échec simule une panne APRÈS une première suppression dans une
transaction : la base reste intacte. C'est le mécanisme du MOTEUR sur
lequel repose l'absence de `try/catch` dans la purge. Ce test ne prouve
pas une panne injectée au milieu de `deleteGuestAccount` : aucun point
d'injection n'existe, et le précontrôle « fichier partagé » couvre le cas
de refus réel.

---

## E. Pseudonymes et parcours utilisateur

Non régressé : `src/convex/userIdentity.ts` reste la source unique
(`displayName` → `name` → `KILINGO`, jamais l'e-mail). Le classement,
le Top 10 et « Mon espace » lisent `publicDisplayName`.

### Parcours de déconnexion — limites réelles

- `signOut` révoque toutes les sessions serveur du compte
  (`sessions.revokeAll` du fournisseur) : un invité déconnecté ne peut pas
  reprendre sa session sur un autre appareil.
- La conversion invité → e-mail n'existe pas : `signIn("email-otp")` crée
  un NOUVEAU compte. La progression de l'invité n'est pas migrée.
- Un invité qui efface le stockage local perd donc l'accès à son compte.
  La seule récupération possible est côté exploitant, avec l'identifiant
  du compte ; aucune fonction de récupération n'est exposée au client.
- Le profil affiche l'avertissement des 28 jours et l'absence de
  conversion.

---

## F. Dry-run réel

Le Cron est déclaré dans `src/convex/crons.ts` (quotidien à 03:17 UTC) et
déployé en `dryRun: true`. Chaque exécution écrit
une ligne agrégée dans `guestCleanupRuns` (aucune donnée personnelle) et
renvoie les compteurs :

`scanned`, `guestsConfirmed`, `unclassifiedGuests`, `demoAccounts`,
`testAccounts`, `roleAccounts`, `emailAccounts`, `indeterminate`,
`guestsWithoutActivityDate`, `candidates`, `eligible`, `deleted`,
`keptNotEligible`, `skippedSharedStorage`, `skippedFinancialRecords`,
`sharedReferencesKept`, `anonymizedLogs`, `queuedStorageDeletions`,
`truncated`.

`scanned` est plafonné à `MAX_SNAPSHOT = 1 000` : au-delà de 1 000
comptes, les compteurs d'inventaire sont un ÉCHANTILLON des 1 000 premiers
documents, pas un total de la base. Le champ `truncated` vaut alors `true`.

**Compteurs réels : non disponibles dans cette mission.** Les refus exacts
observés sur le déploiement Development :

- `npx convex run guestCleanup:purgeInactiveGuests '{"dryRun":true}'` →
  `You do not have permission ... (deployment:functions:runInternalMutations)` ;
- `npx convex data guestCleanupRuns` →
  `You do not have permission ... (deployment:data:view)`.

La clé courante permet le déploiement et la lecture des NOMS de variables
d'environnement, pas l'exécution d'une mutation interne ni la lecture des
tables. Aucun chiffre local n'est présenté comme un résultat du backend.

Procédure propriétaire (lecture seule) : voir
`docs/rotation-cle-convex.md` §9. Commande attendue :

```bash
npx convex run guestCleanup:purgeInactiveGuests '{"dryRun":true}'
```

Puis lire la dernière ligne de `guestCleanupRuns` dans le tableau de bord
du déploiement Development.

---

## G. Livraison et limites

### Fichiers

Nouveaux :

- `src/convex/accountClassification.ts` — les six types et les gardes ;
- `storageDeletions` — file de suppression différée (schéma) ;
- tests étendus dans `tests/guestCleanup.integration.test.ts`.

Modifiés :

- `src/convex/guestCleanup.ts` — contrôles 1 à 11, sélection par
  `accountType`, outil `classifyLegacyGuests`, file différée, compteurs
  étendus ;
- `src/convex/schema.ts` — `accountType`, `isDemo`, index
  `by_accountType_lastSeen`, `by_storage`, `by_user` sur `ovLogs`, table
  `storageDeletions`, compteurs du journal ;
- `src/convex/users.ts` — `touchActivity` persiste le type ;
- `src/convex/referrals.ts` — gardes de parrainage orphelin ;
- `src/convex/crons.ts` — Cron quotidien de purge en dry-run (03:17 UTC) ;
- `convex.config.ts` (racine) — supprimé : jamais chargé par Convex ; il
  contenait aussi le Cron du classement, jamais enregistré ;
- `docs/rapport-invites-pseudonyme.md`, `docs/rotation-cle-convex.md`.

### Contrôles exécutés

| Contrôle | Résultat |
|---|---|
| `bun run typecheck` | exit 0 |
| `bun test` (suite complète) | 915 passés, 1 ignoré, 0 échec |
| `bun test tests/guestCleanup.integration.test.ts` | 26 passés, 0 échec |
| `bun run build` | exit 0 (12,34 s ; avertissement de taille de bundle préexistant) |
| `git diff --check` | exit 0 |
| Précontrôle de déploiement | cible Development `whimsical-kookabura-560`, aucun index supprimé |
| Déploiement Development | réussi deux fois (commit `b93300e`, puis correctifs), aucun index supprimé |
| Déploiement Development P036 (commit `9ebd6f9`) | réussi ; module `crons.js` ajouté et `cronDiff.added` = « Purge dry-run des invites inactifs (28 jours) » ; `schemaDiff: null`, aucun index modifié |
| API réelle — classification | `artifacts/p035-classification.mjs` : 11/11 PASS |
| API réelle — pseudonymes et classement | `artifacts/p034-ab.mjs` : 26/26 PASS |
| Navigateur — profil invité | pseudo `M035zfyml`, « Guest session », conservé après actualisation |
| Navigateur — classement | Top 10 avec les pseudos `P034A…`/`P034B…`, aucun « KILINGO » |
| CI GitHub `verify` #113 (commit `a69fa2c`) | job « verify » : SUCCÈS à 10:50:58 UTC (typecheck, tests unitaires, build) ; job « Responsive, mobile émulé et PWA » encore en cours à la fin de la mission |
| Preview Vercel | `dpl_6B6Ttnezdu8X9ZsYGmEFz8Mnx5nE` READY, bundle du commit `a69fa2c` |
| Navigateur — Preview | `VisAt7dx`, « Guest session », avis des 28 jours visible |

Détail de la preuve navigateur : nouvel invité créé par « Continue as
guest » sur le serveur Vite local relié au backend Development, pseudo
`M035zfyml` validé, puis « Mon espace » affiche ce pseudo et « Guest
session ». Après rechargement complet, le pseudo est toujours là. La page
`/app/ranking` affiche le Top 10 trié par XP avec les pseudos des deux
invités du test A/B, jamais le nom de marque.

Captures : `artifacts/p035-profile.png`, `artifacts/p035-ranking.png`
(fichiers locaux non versionnés).

La Preview Vercel du commit `b93300e` est servie sur l'alias de branche
`https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` ; la page
`/app/space?tab=profile` y affiche le compte invité `VisAt7dx` et
l'avertissement des 28 jours. C'est une preuve du bundle déployé, pas une
seconde preuve de la purge : la purge reste en dry-run.

**Non exécuté / bloqué** :

- `preview-e2e` dépend de `FREEBUFF_EMAIL_OTP_API_KEY`, absente : les
tests OTP du parcours e-mail ne sont ni lancés ni déclarés réussis ;
- le job CI « Responsive, mobile émulé et PWA » n'était pas terminé à la
rédaction de ce rapport ; son résultat final doit être relu ;
- `npx convex run` et `npx convex data` sont refusés (voir §F) ;
- le contrôle visuel du Dashboard Development n'a pas été possible :
  `convex dashboard` répond `401 AccessTokenInvalid` avec une clé de
  déploiement seule ; l'enregistrement est prouvé par la réponse du
  serveur (`cronDiff.added`), pas par une capture du Dashboard ;
- la première exécution automatique (10 décembre 2026, 03:17 UTC) et la
  première ligne de `guestCleanupRuns` n'ont pas encore été observées.

### Correctifs issus de l'audit interne

Deux défauts réels ont été trouvés après la première livraison et
corrigés avant la clôture :

1. **Sélection affamée** : l'ancienne requête partait de `isAnonymous` et
   relisait chaque jour les mêmes 500 comptes protégés. Un test avec
   501 comptes non classés devant un invité éligible le prouve :
   l'invité est maintenant atteint. La sélection utilise
   `by_accountType_lastSeen`.
2. **File bloquée par un blob absent** : `ctx.storage.delete` lève sur un
   fichier déjà supprimé. `getUrl` renvoie `null` et la ligne est close ;
   un test le couvre et vérifie aussi l'effacement du `userId`.

Un troisième écart est comblé : `classifyLegacyGuests` permet à
l'exploitant de classer les invités historiques, en dry-run par défaut,
avec un jeton distinct et sans jamais toucher un compte marqué démo.

### Limites qui restent

1. **Compteurs réels indisponibles** tant que la clé n'a pas
   `deployment:data:view` (§F). Aucune simulation locale n'est présentée
   comme un chiffre du backend.
2. **Aucun compte de démonstration existant n'est marqué** : le marqueur
   `isDemo` est préventif. Un humain doit l'appliquer aux comptes de démo
   avant toute activation réelle.
3. **Comptes historiques non classés protégés** : ils ne seront classés
   qu'à leur prochaine activité authentifiée. Aucun backfill automatique
   n'est livré (une écriture de masse non demandée serait un risque).
4. **`ovContents.rightsReviewedBy` / `ovRightsLedger.actor`** ne sont pas
   balayés : un invité ne peut pas obtenir de rôle, mais aucun test ne
   couvre une corruption manuelle de ces champs.
5. **Suppression différée** : la file est testée en mémoire ; le
   comportement d'un blob déjà absent est documenté par Convex, pas observé
   sur le déploiement (la purge reste en dry-run, la file reste vide).
6. **Activation réelle** : toujours interdite sans validation humaine
   distincte.
