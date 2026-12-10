# Comptes invités — classification, purge et parcours utilisateur

Date : 9 décembre 2026. Révision : 10 décembre 2026.
Branche : `work/p034-shadow-privacy`.
Les SHA des commits sont fournis dans le compte rendu de fin de mission.
Backend visé : `whimsical-kookabura-560` (Development).
Production : jamais approchée. Aucune suppression réelle.

Ce document remplace le rapport du commit `e571264`. Il décrit l'état
RÉEL du code après la mission corrective. Les chiffres du dry-run sur le
backend Development sont signalés comme non disponibles tant que la clé
de déploiement ne permet pas de lire les données (voir §F).

La révision du 10 décembre corrige trois défauts de lecture révélés par le
premier rapport réel : `guestsConfirmed` n'était pas une confirmation, un
seul champ `truncated` mélangeait deux troncatures, et la fenêtre de
candidats pouvait être saturée par des comptes protégés. Voir §A, §B, §F
et §H.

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

### Compteurs : dérivé n'est pas confirmé

Le rapport distingue trois notions qui ne doivent JAMAIS être confondues :

| Champ | Sens | Preuve |
|---|---|---|
| `derivedGuests` | anonymes que la RÈGLE considère comme invités | déduction |
| `classifiedGuests` | invités COHÉRENTS dont `accountType === "guest"` est persisté | écriture en base |
| `unclassifiedGuests` | anonymes SANS type persisté | absence en base |

Invariant vérifié par les tests :
`derivedGuests === classifiedGuests + unclassifiedGuests`.
Un `guest` qui porte un rôle est contradictoire : il part dans
`roleAccounts`, jamais dans `classifiedGuests`.

`guestsConfirmed` reste exposé pour lire les anciens rapports : c'est un
**alias DÉPRÉCIÉ de `derivedGuests`**. Il ne prouve aucune classification.
Un compte compté dans `unclassifiedGuests` est PROTÉGÉ :
`guestPurgeBlockReason` répond `unclassified`.

`emailAccounts`, `demoAccounts`, `testAccounts`, `roleAccounts` et
`indeterminate` restent des compteurs d'INVENTAIRE sur la même fenêtre.
`classifyAccount` renvoyant un seul type, un compte ne peut appartenir
qu'à une seule catégorie.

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

- Lot effectif : `limit` (100 au plus) est le nombre de SUPPRESSIONS
  autorisées par exécution. Ce n'est PAS le nombre de comptes examinés.
- Sélection : index `by_accountType_lastSeen`, requête
  `accountType === "guest"`, `lastSeenAt > 0` et `lastSeenAt <= cutoff`.
  Le TYPE est la clé, pas `isAnonymous` : un compte `demo`, `staff`,
  `test`, e-mail ou non classé n'entre jamais dans la fenêtre.
- Fenêtre de lecture : une PAGE de `candidateScanLimit` comptes,
  `5 × limit`, plafonnée à 500. Elle contient tous les invités au type
  persisté, y compris ceux qu'un contrôle ultérieur protège.
- Reprise : la fenêtre est paginée (`paginate`). Le curseur de la page
  suivante est écrit dans `guestCleanupRuns.nextCandidateCursor`, avec la
  borne `lastSeenAt` qui l'a produit (`nextCandidateCutoff`). Le passage
  suivant rejoue donc une requête IDENTIQUE ; le délai de 28 jours reste
  évalué sur l'heure courante, donc plus strict ou égal. Un compte `guest` protégé (rôle,
  e-mail, fichier partagé, abonnement) garde une date ancienne, occupe
  l'index en permanence et aurait sinon masqué à jamais l'invité éligible
  situé derrière lui. Testé avec 501 comptes protégés devant un éligible
  (§D).
- Lot plein : le curseur NE PROGRESSE PAS. Le passage suivant relit la
  même page, dont la tête a avancé des comptes réellement supprimés.
  Aucun invité éligible n'est sauté.
- Fin de parcours : `isDone` remet le curseur à zéro, donc le cycle
  suivant réexamine les comptes protégés qui ont pu se libérer.
- Curseur `InvalidCursor` (index modifié par un déploiement) : SEULE
  cette erreur système déclenche un repli. La purge repart du début et le
  rapport porte `cursorRejected: true`. Toute autre erreur est relancée :
  une panne de base, de validation ou interne ne devient jamais un rejet
  de curseur. Une erreur d'une autre nature exige `restart: true`
  explicite.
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

`tests/guestCleanup.integration.test.ts` — 40 tests, tous passés sur les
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
| 2 553 comptes, 2 547 anonymes | inventaire de 1 000 = fenêtre, `inventoryTruncated: true` | oui |
| 996 anonymes sans type ni date | `unclassifiedGuests: 996`, aucun supprimable | oui |
| 4 comptes e-mail dans les 1 000 | `emailAccounts: 4` | oui |
| démo/test NON marqués | protégés, `deleted: 0` en mode actif | oui |
| 501 candidats protégés devant un éligible | reprise par curseur, l'éligible est atteint | oui |
| lot plein | curseur conservé, aucun invité de la page sauté | oui |
| curseur `InvalidCursor` | repli du helper, `cursorRejected: true` | oui (forme simulée ; branche d'état du handler non exercée) |
| erreur générique | relancée, aucun rapport écrit | oui |
| exactement 1 000 comptes | `inventoryTruncated: false` | oui |
| 1 001 comptes | `inventoryTruncated: true`, 1 000 comptés | oui |
| `args.now` futur | reprise par `_creationTime` | oui |
| dates métier identiques | le rapport le plus récent créé gagne | oui |
| page reprise + lot plein | curseur conservé, `deferredToNextRun: 2` | oui |
| compte sans date, mode actif | jamais candidat, `deleted: 0` | oui |
| invité historique récent | type persisté, date inchangée | oui |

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
déployé en `dryRun: true`. Chaque exécution écrit une ligne dans
`guestCleanupRuns` et renvoie les compteurs. Cette ligne contient des
compteurs agrégés ET `nextCandidateCursor` : une métadonnée de pagination
opaque, pseudonyme et potentiellement sensible (elle encode la position
du dernier candidat, donc possiblement son `_id`). Sa valeur brute ne
doit jamais apparaître dans un log public ni dans un rapport destiné à
l'utilisateur.

**Inventaire — une fenêtre, jamais un total**

`inventoryScanned`, `inventoryLimit`, `inventoryTruncated`,
`derivedGuests`, `classifiedGuests`, `unclassifiedGuests`,
`emailAccounts`, `demoAccounts`, `testAccounts`, `roleAccounts`,
`indeterminate`, `guestsWithoutActivityDate`.

`inventoryScanned` est plafonné à `inventoryLimit = MAX_SNAPSHOT = 1 000`
(les 1 000 premiers documents par ordre de création). Au-delà,
`inventoryTruncated` vaut `true` et les compteurs décrivent un ÉCHANTILLON,
jamais un recensement. Aucun `totalUsers` ni `unscannedUsers` n'est publié :
ces valeurs ne sont pas mesurées, et un chiffre non mesuré serait un faux
chiffre. Le total réel de la base se lit ailleurs (par exemple
`landingStats.getLandingStats`, en lecture seule).

**Candidats — la page examinée**

`candidateScanned`, `candidateScanLimit`, `candidateScanTruncated`,
`eligible`, `deleted`, `keptNotEligible`, `skippedSharedStorage`,
`skippedFinancialRecords`, `stoppedAtBatchLimit`, `resumed`,
`cursorRejected`, `candidateScanCutoff`, `deferredToNextRun`,
`nextCandidateCursor`, `nextCandidateCutoff`.

`nextCandidateCursor` n'est PAS un compteur. C'est une métadonnée
opérationnelle pseudonyme, à ne jamais publier telle quelle.

`deferredToNextRun` compte les invités ÉLIGIBLES observés mais NON
supprimés ce passage (lot plein ou relecture finale négative). En dry-run
il vaut `0` : rien n'est différé, c'est une simulation.

**Effets des suppressions**

`sharedReferencesKept`, `anonymizedLogs`, `queuedStorageDeletions`.

**Champs historiques, conservés pour les anciens rapports**

`scanned` (= `inventoryScanned`), `candidates` (= `candidateScanned`),
`guestsConfirmed` (= `derivedGuests`, DÉPRÉCIÉ), `truncated`.

`truncated` est la réunion de trois causes distinctes :
`inventoryTruncated || candidateScanTruncated || stoppedAtBatchLimit`.
Il ne faut plus l'utiliser seul : il ne dit pas QUELLE fenêtre a été
coupée, ni si une simple borne de lot est atteinte.

Rappel : `limit` ne borne que les SUPPRESSIONS. Un rapport à
`limit: 100` avec `candidateScanned: 500` a bien examiné 500 comptes et
n'en a supprimé aucun en dry-run.

### Une page par jour, donc plusieurs jours par cycle

Le Cron n'examine qu'UNE page de candidats par exécution (500 comptes au
plus avec `limit: 100`). Le curseur avance d'une page par jour et repart de
zéro à la fin. Un parcours complet de la file demande donc plusieurs jours,
et un rapport quotidien n'est JAMAIS un recensement de la base.

Signal d'alerte : deux `cursorRejected: true` consécutifs signifient que le
curseur enregistré n'est plus lisible (index modifié, par exemple). La purge
repart alors du début à chaque passage et la famine peut revenir. Dans ce
cas : NE PAS activer le mode réel, inspecter l'index
`by_accountType_lastSeen`, puis relancer avec `restart: true`.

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
| `bun run typecheck` | exit 0 (révision du 10 décembre incluse) |
| `bun test` (suite complète) | 929 passés, 1 ignoré, 0 échec (930 tests, 62 fichiers) |
| `bun test tests/guestCleanup.integration.test.ts` | 40 passés, 0 échec |
| ASR local / OPUS-MT réels | exécutés avec les vrais modèles : Whisper ONNX et trois traductions fr→en, en→fr, es→fr PASS ; les quatre échecs signalés auparavant ne se reproduisent pas |
| `bun run build` | exit 0 (13,22 s ; avertissement de taille de bundle préexistant) |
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
- la ligne `guestCleanupRuns` de l'exécution du 10 décembre 2026
  (03:17 UTC) n'a pas pu être relue directement par l'agent
  (`deployment:data:view` refusé). Le rapport de cette exécution est
  analysé au §H ; il n'est pas reproduit depuis le backend.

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
   avant toute activation réelle. Risque résiduel à connaître : une démo
   NON marquée qu'un humain ouvre est classée `guest` par `touchActivity`
   et reçoit une date d'activité RÉELLE ; elle deviendrait supprimable
   après 28 jours sans marquage. Le marquage reste la seule protection.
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

---

## H. Rapport réel du 10 décembre 2026 — lecture corrigée

Première exécution automatique : 10 décembre 2026, 03:17 UTC.
Rapport observé : `scanned: 1 000`, `guestsConfirmed: 996`,
`unclassifiedGuests: 996`, `guestsWithoutActivityDate: 996`,
`candidates: 0`, `eligible: 0`, `deleted: 0`, `truncated: true`.

### Ce que ces chiffres disent, et ce qu'ils ne disent pas

| Lecture fausse | Lecture correcte |
|---|---|
| « 996 invités confirmés » | 996 comptes ANONYMES sans `accountType` : aucun n'est un invité classé |
| « 996 dates manquantes » | 996 comptes antérieurs au champ `lastSeenAt` (9 décembre 2026) : l'absence de date ne prouve AUCUNE inactivité |
| « 1 000 comptes recensés » | 1 000 comptes LUS ; les autres ne sont pas mesurés par cette fenêtre |
| « `truncated` = candidats tronqués » | `truncated` venait de l'inventaire : la fenêtre de candidats était vide |

Les 996 sont les comptes les PLUS ANCIENS. Le champ `lastSeenAt` a été
introduit le 9 décembre 2026 (commit `e571264`) : ces comptes n'ont jamais
pu l'écrire. Aucune date historique ne doit être écrite à leur place, et
`_creationTime` n'est jamais une dernière activité.

`guestsConfirmed` et `unclassifiedGuests` se chevauchaient : les deux
valaient 996 parce que `classifyAccount` dérive `guest` pour un anonyme
sans type, tandis que `unclassifiedGuests` compte l'absence de type. Ce
n'est pas une contradiction, c'est un compteur mal nommé. La révision
sépare `derivedGuests`, `classifiedGuests` et `unclassifiedGuests`.

### État de protection

- Les comptes anonymes sont PROTÉGÉS. Ceux qui n'ont aucun type persisté
  font répondre `unclassified` à `guestPurgeBlockReason`.
- Aucune purge réelle n'est possible tant qu'un humain n'a pas classé les
  comptes et marqué les démonstrations.
- La fenêtre de candidats était vide : la purge n'a examiné aucun compte
  pour suppression, et `deleted: 0` était la seule valeur possible.

### Ce qui manque encore pour un recensement complet

Le recensement complet de la base, par type, marqueur, e-mail, rôle,
fournisseur d'authentification et source d'activité, exige un accès
`deployment:data:view` ou un export du tableau de bord. La clé de
déploiement courante ne le permet pas (§F). Aucun chiffre global n'est
donc publié ici.

---

## I. P036.1 — réserves de la revue corrigées et propositions

Révision du 10 décembre 2026, après la revue indépendante P036.

### Corrections appliquées

1. **Repli limité à `InvalidCursor`.** `fetchPageWithCursorFallback`
   (`src/convex/guestCleanup.ts`) ne réinitialise la pagination que pour
   l'erreur système `InvalidCursor`. Toute autre erreur est relancée :
   une panne de base, de validation ou interne n'est plus transformée en
   `cursorRejected`. La forme reconnue est celle du hook officiel
   `usePaginatedQuery` de `convex@1.46.0` :
   `data.isConvexSystemError === true && data.paginationError ===
   "InvalidCursor"`, avec repli sur le message de l'erreur.
2. **Dernier rapport choisi par `_creationTime`.** La reprise ne dépend
   plus de `startedAt`, qui vaut `args.now`. Un appelant ne peut plus
   imposer le point de reprise avec une date future : les métadonnées
   système ne sont pas fournies par l'appelant.
3. **Curseur décrit comme pseudonyme.** `nextCandidateCursor` est une
   métadonnée de pagination opaque qui peut encoder le `_id` du dernier
   candidat. Le journal n'est donc pas « sans donnée personnelle » : il
   contient des compteurs et cette métadonnée. Sa valeur brute ne doit
   jamais être publiée.
4. **Faux positif à 1 000 comptes.** L'inventaire lit `MAX_SNAPSHOT + 1`
   documents, n'en compte que 1 000 et distingue « exactement 1 000 »
   (`inventoryTruncated: false`) de « plus de 1 000 » (`true`).

### Proposition — registre des démonstrations (non implémenté)

Aucun compte existant n'est marqué ou modifié dans cette mission.

- Une table `demoAccounts` : `userId` (index unique), `createdAt`,
  `createdBy`, `note`, `source` (`seed` | `manual`).
- Le script de démonstration inscrit chaque compte à sa création.
- `touchActivity` refuse d'écrire `lastSeenAt` et `accountType` pour un
  compte du registre.
- `classifyAccount` reste pur : la vérification du registre se fait dans
  `touchActivity`, dans la purge et dans le classement historique.
- La purge refuse tout compte du registre, même avec
  `accountType: "guest"` et une date ancienne.
- `classifyLegacyGuests` exige une liste explicite d'IDs approuvés
  (`ids`, 100 au plus) et refuse tout ID du registre. Il ne balaie plus
  la table entière.
- Aucune inscription rétroactive automatique : les démos connues sont
  inscrites par une opération humaine revue, pas par une heuristique.

### Proposition — interrupteur destructif (non implémenté)

- Une table `guestCleanupConfig` avec une seule ligne :
  `{ key: "purge", destructiveEnabled: false }`.
- Le chemin actif exige `destructiveEnabled === true`, en plus du jeton
  `supprimer-invites-inactifs`.
- Ligne absente = suppression réelle refusée. Le Cron reste en
  `dryRun: true`.
- Créer ou activer cette ligne est une modification distincte, revue et
  approuvée. P036.1 ne la crée pas.
- Le code ne contient donc aucun chemin nouveau vers une suppression
  réelle.

### Limites des tests

- Le vrai `queryPage` n'est toujours pas exercé : les commandes Convex
  restent refusées (`deployment:data:view`,
  `deployment:functions:runInternalMutations`).
- `convex-test` n'implémente pas `InvalidCursor`. Le repli est testé avec
  la forme exacte de l'erreur, pas avec le backend.
- Une erreur autre que `InvalidCursor` n'est plus avalée : l'exploitant
  doit relancer avec `restart: true`.
