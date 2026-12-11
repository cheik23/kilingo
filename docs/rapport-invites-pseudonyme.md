# Comptes invités — classification, purge et parcours utilisateur

Date : 9 décembre 2026. Révision : 11 décembre 2026 (P036.4 + P037.1).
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

La révision P036.2 avait ajouté un registre de démonstrations et un verrou
destructif global. La révision P036.3 SUPPRIME le registre : le parcours
invité n'est pas une démonstration. Elle durcit la primitive destructive et
retire toute date fournie par l'appelant. La révision P036.4 durcit les
suppressions de fichiers et identités e-mail. P037.1 ajoute l'invitation
après 7 jours et la conversion d'un invité en compte e-mail SANS changer
son `userId`, via un challenge temporaire qui ne réserve jamais l'adresse.
Voir §J.

---

## A. Classification persistante des comptes

### Pourquoi `isAnonymous` ne suffit pas

`@convex-dev/auth` crée un invité avec `isAnonymous: true`. Un éventuel
compte artificiel marqué `isDemo`, un compte de test ou un compte
historique incomplet portent le même drapeau. Supprimer sur ce seul champ
détruirait des comptes qui ne sont pas des invités temporaires.

### Types et champs

`users.accountType` (optionnel) prend six valeurs :

| Type | Sens | Supprimable |
|---|---|---|
| `guest` | invité temporaire confirmé, sans e-mail, sans rôle | oui, après 28 j |
| `demo` | compte ARTIFICIEL explicitement marqué `isDemo` | **non** |
| `email` | compte e-mail, invité converti compris | **non** |
| `staff` | tout rôle attribué (admin, membre, opérateur) | **non** |
| `test` | compte de test d'exploitation | **non** |
| `unknown` | type absent, incomplet ou contradictoire | **non** |

Deux marqueurs complètent le type :

- `users.isDemo === true` : marqueur d'un compte ARTIFICIEL déclaré par
  l'exploitant. Il n'est jamais posé sur un invité et ne sert qu'à protéger
  un compte qui n'est pas un vrai utilisateur ;
- `users.role` : tout rôle attribué protège le compte, même si
  `accountType` dit `guest`.

Règles de classification (`src/convex/accountClassification.ts`) :

1. `isDemo === true` ou `accountType: "demo"` → `demo` (artificiel) ;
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
  il répond `demo` uniquement pour un compte marqué `isDemo` ; aucun
  invité réel n'est exclu du suivi ;
- `updateDisplayName` ne classe pas : il ne doit pas transformer un compte
  en invité ;
- aucun parcours public n'écrit `demo`, `staff` ou `test` : ces marqueurs
  sont posés par l'exploitant. Il n'existe plus de registre ni de mutation
  `registerDemoAccount` : un compte artificiel se déclare par `isDemo`, et
  un invité réel ne reçoit jamais ce marqueur.

**Conséquence volontaire** : un compte historique sans `accountType` est
protégé. Il est classé au prochain passage authentifié. Un invité qui ne
revient jamais n'est jamais supprimé tant qu'un humain ne l'a pas classé.
C'est le comportement demandé par « statut absent ⇒ protéger ».

### Outil de classement des invités historiques

`guestCleanup.classifyLegacyGuests` (mutation interne) existe pour ce cas
précis : un invité inactif ne revient jamais, donc `touchActivity` ne peut
pas le classer. Depuis P036.2, elle n'accepte plus de balayer la table :

1. `userIds` est OBLIGATOIRE : 1 à 100 identifiants, sans doublon.
2. Tout ID inconnu, compte artificiel (`isDemo`), test, staff ou e-mail
   fait échouer l'appel AVANT la moindre écriture.
3. Un compte déjà typé est seulement signalé `already_classified` :
   aucune réécriture.
4. Le seul candidat est un anonyme sans type, `isAnonymous === true`.
5. Par défaut : `dryRun: true`. La simulation ne modifie rien.
6. Le mode actif exige le jeton `classer-invites-historiques`, distinct du
   jeton de purge.
7. Le résultat ne contient que l'ID pseudonyme et une catégorie, jamais
   d'adresse ni de pseudo.

Aucun balayage automatique, aucune inférence depuis un pseudo. Aucun
script automatique n'appelle cette mutation.

**Ordre obligatoire avant toute activation réelle** :

1. marquer chaque compte ARTIFICIEL avec `isDemo: true` (le produit ne
   crée aucune démonstration ; ce marquage ne concerne que des comptes
   techniques déclarés) ;
2. lancer le classement en DRY-RUN et relire les compteurs ;
3. lancer le classement actif avec le jeton ;
4. seulement après une validation humaine séparée, envisager la purge.

Un compte artificiel NON marqué est indiscernable d'un invité par ses
seuls champs. Aucune heuristique ne peut le reconnaître : le marquage est
une décision humaine.

### Parcours de création audités

| Parcours | Effet | Classification |
|---|---|---|
| `Anonymous` (`src/convex/auth.ts`) | `isAnonymous: true` | `guest` après le premier `touchActivity` |
| `emailOtp` | `email`, vérification | `email` |
| Conversion invité → e-mail | même compte, même `userId` (P037) | `email` |
| Compte de test | aucun marqueur automatique | `test` si `accountType: "test"` est posé |

Aucun compte de démonstration n'existe dans le produit : le parcours
« sans compte » est un invité réel. `isDemo` est une protection préventive
pour un éventuel compte technique déclaré, pas une classification
rétroactive. Les seuls chemins de création sont les fournisseurs
`@convex-dev/auth` (`Anonymous`, `emailOtp`).

---

## B. Purge sécurisée

### Contrôles, dans l'ordre

1. `isDemo === true` → exclu. Ce marqueur ne vise qu'un compte
   ARTIFICIEL déclaré ; un invité réel ne le porte jamais.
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

La primitive `deleteGuestAccount` REFait elle-même ces contrôles (verrou,
statut, date serveur, absence de fichier partagé et d'abonnement, absence
de changement de `lastSeenAt`). Un appelant interne direct ne peut donc pas
les contourner. Voir §J.

La fenêtre est de 28 jours consécutifs (`GUEST_INACTIVITY_DAYS = 28`),
calculée sur `now - lastSeenAt`, en UTC. Une réactivation réécrit
`lastSeenAt` et remet le délai à zéro.

### Réactivation

`users.touchActivity` :

- client : au plus une requête par minute (`useGuestActivityPing`) ;
- serveur : au plus une écriture par heure ;
- uniquement pour un compte classé `guest` ;
- sans session : réponse `signed_out`, aucune écriture ;
- un compte e-mail, staff, test ou inconnu reçoit `permanent` ;
- une démonstration (marqueur OU registre) reçoit `demo`, sans aucune
  écriture.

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
- Mode par défaut : DRY-RUN. Le mode actif exige DEUX barrières
  indépendantes : la ligne `guestCleanupConfig` avec
  `destructiveEnabled: true`, PUIS le jeton `supprimer-invites-inactifs`.
  Ligne absente = verrou fermé = aucune suppression. Voir §J.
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

Depuis P036.2, cette tâche est protégée par le MÊME verrou global que la
purge : ligne `guestCleanupConfig` absente ou `destructiveEnabled !== true`
⇒ refus explicite, aucun blob supprimé, aucune ligne marquée `done`.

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

Les tests ciblés s'exécutent sur les vraies fonctions et le vrai schéma
(`convex-test`, base en mémoire). Les tests destructifs n'utilisent que des
fixtures éphémères ; le verrou est écrit par une fixture de test, jamais
par une fonction livrée. Couverture :

| Cas | Attendu | Vérifié |
|---|---|---|
| invité actif (5 j) | conservé | oui |
| invité 27 j | conservé | oui |
| invité exactement 28 j | éligible | oui |
| invité 35 j | supprimé en mode actif | oui |
| invité réactivé | délai remis à zéro | oui |
| compte artificiel (`isDemo`) | conservé | oui |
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
| classement historique | liste d'IDs approuvés, dry-run, jeton exigé | oui |
| `isDemo: true` (compte artificiel) | conservé | oui |
| `touchActivity` sur un compte `isDemo` | ni date ni type écrits | oui |
| primitive destructive appelée directement : fichier partagé | refus, rien n'est supprimé | oui |
| primitive destructive appelée directement : abonnement | refus, rien n'est supprimé | oui |
| primitive destructive appelée directement : date changée | refus, rien n'est supprimé | oui |
| configuration dupliquée | `guest_cleanup_config_duplicate`, aucun rapport | oui |
| argument `now` fourni à la purge | refusé par la validation des arguments | oui |
| classement : démo, e-mail, staff, test | refusés | oui |
| classement : 101 IDs, liste vide, doublons, ID inconnu | refusés | oui |
| verrou absent ou `false`, mode actif | refusé, aucun compte supprimé | oui |
| verrou absent ou `false`, file de fichiers | aucun blob supprimé | oui |
| primitive destructive appelée directement | refus statut, date et verrou | oui |
| dry-run sans configuration | fonctionne, `deleted: 0` | oui |
| second passage | `deleted: 0` | oui |
| borne de lot | suite traitée au passage suivant | oui |
| 2 553 comptes, 2 547 anonymes | inventaire de 1 000 = fenêtre, `inventoryTruncated: true` | oui |
| 996 anonymes sans type ni date | `unclassifiedGuests: 996`, aucun supprimable | oui |
| 4 comptes e-mail dans les 1 000 | `emailAccounts: 4` | oui |
| anonymes sans type (non classés) | protégés, `deleted: 0` en mode actif | oui |
| 501 candidats protégés devant un éligible | reprise par curseur, l'éligible est atteint | oui |
| lot plein | curseur conservé, aucun invité de la page sauté | oui |
| curseur `InvalidCursor` | repli du helper, `cursorRejected: true` | oui (forme simulée ; branche d'état du handler non exercée) |
| erreur générique | relancée, aucun rapport écrit | oui |
| exactement 1 000 comptes | `inventoryTruncated: false` | oui |
| 1 001 comptes | `inventoryTruncated: true`, 1 000 comptés | oui |
| date de référence destructive | `Date.now()` serveur, jamais l'appelant | oui |
| dates métier identiques | le rapport le plus récent créé gagne | oui |
| page reprise + lot plein | curseur conservé, `deferredToNextRun: 2` | oui |
| compte sans date, mode actif | jamais candidat, `deleted: 0` | oui |
| invité historique récent | type persisté, date inchangée | oui |

Vérifiés aussi : le dry-run ne supprime rien ; le mode actif refuse sans
jeton ; le journal ne contient ni adresse ni pseudo ; le profil supprimé
disparaît du classement ; un parrain purgé ne reçoit aucun crédit
orphelin ; `touchActivity` persiste le type et ignore les comptes
protégés. Les tests ACTIFS n'utilisent qu'une base `convex-test` isolée :
le verrou y est écrit par une fixture explicite, jamais par une fonction
livrée.

P036.4/P037.1 ajoutent des tests isolés :

- `tests/guestProtection.test.ts` : politique des 7 jours (jour 6 masqué,
  jour 7 affiché), report de 7 jours, pas de seconde invitation le même
  jour, aucune invitation pour un compte e-mail, état conservé après
  rechargement, `markPromptShown` limité au compte connecté ;
- `tests/emailProtection.test.ts` : décision du callback (même `userId`),
  adresse non écrite avant vérification, refus d'une adresse déjà liée à
  un autre compte, refus d'un compte non invité, données `by_user`
  toujours attachées au même compte ;
- `tests/guestEmailLink.test.ts` : demande sans `authAccounts`, challenge
  haché, abandon, expiration, mauvais code, tentatives, deux invités sur
  une adresse, propriétaire déjà inscrit, identité d'un autre fournisseur
  (autre compte refusé, même compte complété), liaison partielle
  finalisable, session perdue, double soumission, même `userId`, données
  conservées ;
- `tests/guestCleanup.integration.test.ts` : P036.4 (fichier partagé
  tardif, statut de file, garde d'écriture, identités `authAccounts`) ;
- `tests/mediaStorageGuard.test.ts` : la garde est exercée par son vrai
  point d'entrée `media.createMedia`, pas seulement en direct.

Aucun test ne contacte le backend réel et aucun code OTP réel n'est
accepté. La réception réelle d'un e-mail n'est PAS validée.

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
- La conversion invité → e-mail existe depuis P037 : le compte garde le
  MÊME `userId` et toutes ses données. Voir §J.
- Un invité qui efface le stockage local AVANT d'avoir protégé son compte
  perd l'accès à ce compte. La seule récupération possible est côté
  exploitant, avec l'identifiant du compte ; aucune fonction de
  récupération n'est exposée au client.
- L'invitation à protéger le compte apparaît dans « Mon espace » après
  7 jours et reste disponible dans les paramètres.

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

`demoAccounts` compte uniquement les documents marqués `isDemo` (compte
artificiel déclaré). Il n'existe plus de registre de démonstrations. La
décision de suppression vérifie chaque candidat individuellement et ne
dépend pas du plafond d'inventaire.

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

`skippedDemoRegistry` n'est plus produit : le registre n'existe plus. Le
champ reste optionnel dans le schéma du journal uniquement pour relire les
anciens rapports ; il vaut alors `0` ou absent.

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

Nouveaux (P036.3/P037.1) :

- `src/convex/emailIdentity.ts` — décision de liaison e-mail, callback
  `createOrUpdateUser` et `createVerifiedGuestEmailIdentity` ;
- `src/convex/guestEmailLink.ts` — challenge temporaire P037.1 ;
- `src/convex/auth/sendOtpEmail.ts` — envoi OTP partagé et point de test ;
- `src/convex/guestProtection.ts` — `status`, `markPromptShown`,
  `postponePrompt`, `checkEmailProtection` ;
- `src/lib/guestProtection.ts` — politique PURE des 7 jours ;
- `src/lib/emailAddress.ts` — normalisation et validation d'adresse ;
- `src/components/learner/GuestProtection.tsx` — carte d'invitation et
  formulaire e-mail (actions P037.1) ;
- `tests/guestProtection.test.ts`, `tests/emailProtection.test.ts`,
  `tests/guestEmailLink.test.ts`.

Modifiés (P036.4/P037.1) :

- `src/convex/guestCleanup.ts` — registre supprimé, primitive
  `deleteGuestAccount` auto-protectrice, horloge serveur, configuration
  fail-closed, relecture avant reclassement ;
- `src/convex/accountClassification.ts` — `demoRegistered` retiré ;
  `isDemo` reste seul marqueur de compte artificiel ;
- `src/convex/users.ts` — `touchActivity` ne lit plus de registre ;
- `src/convex/schema.ts` — table `demoAccounts` retirée,
  `users.guestProtectionPrompt` et `guestEmailLinkChallenges` ajoutés,
  file de suppression avec statut `retained` ;
- `src/convex/auth.ts` — callback `createOrUpdateUser` (seule
  modification : aucun fournisseur changé) ;
- `src/convex/auth/emailOtp.ts` — envoi partagé et `authorize` au moins
  aussi strict que le contrôle par défaut (adresse normalisée + identité
  du compte) ;
- `src/convex/media.ts` — garde d'écriture contre un `storageId` en file
  de suppression ;
- `src/convex/guestCleanup.ts` — `processStorageDeletions` relit la file
  et les références, `retained`, identités `authAccounts`, suppression des
  challenges ;
- `src/lib/accountIdentity.ts` et
  `src/convex/accountClassification.ts` — identité e-mail lue dans
  `authAccounts` ;
- `src/pages/Auth.tsx` — normalisation avant envoi du code ;
- `src/components/learner/MySpaceView.tsx` et
  `src/components/openverse/views.tsx` — carte d'invitation et action
  permanente ;
- `src/lib/authErrorMessage.ts` — messages dédiés, sans texte serveur brut.

Les fichiers P036.1/P036.2 déjà livrés restent en place :
`src/convex/crons.ts` (03:17 UTC, dry-run), `src/convex/referrals.ts`,
index `by_accountType_lastSeen`, table `storageDeletions`.

### Contrôles exécutés (historique P036.2)

Ce tableau décrit la validation de P036.2. Les contrôles de P036.3/P037
sont exécutés après la mise à jour des tests ; leur résultat exact est
consigné dans le compte rendu de mission. Aucun résultat non exécuté
n'est présenté comme acquis ici.

| Contrôle | Résultat |
|---|---|
| `bun run typecheck` | exit 0 (révision du 10 décembre incluse) |
| `bun test` (suite complète) | 953 passés, 1 ignoré, 0 échec (954 tests, 62 fichiers) |
| `bun test tests/guestCleanup.integration.test.ts` | 64 passés, 0 échec (P036.2) |
| ASR local / OPUS-MT réels | exécutés avec les vrais modèles : Whisper ONNX et trois traductions fr→en, en→fr, es→fr PASS ; les quatre échecs signalés auparavant ne se reproduisent pas |
| `bun run build` | exit 0 (13,47 s ; avertissement de taille de bundle préexistant) |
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
2. **Compte artificiel non marqué** : le produit ne crée aucune
   démonstration. Si l'exploitant crée un compte technique hors dépôt sans
   poser `isDemo`, ce compte est un anonyme ordinaire : `touchActivity` le
   classe `guest` et il devient supprimable après 28 jours sans marquage.
   Le marquage reste la seule protection ; aucun code ne le pose
   automatiquement.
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
  comptes et déclaré les éventuels comptes artificiels (`isDemo`).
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
   plus de `startedAt`, qui est l'horloge serveur et peut être identique
   d'un passage à l'autre. Un appelant ne peut plus imposer le point de
   reprise : les métadonnées système ne sont pas fournies par l'appelant.
   P036.3 retire aussi tout argument `now` de la purge.
3. **Curseur décrit comme pseudonyme.** `nextCandidateCursor` est une
   métadonnée de pagination opaque qui peut encoder le `_id` du dernier
   candidat. Le journal n'est donc pas « sans donnée personnelle » : il
   contient des compteurs et cette métadonnée. Sa valeur brute ne doit
   jamais être publiée.
4. **Faux positif à 1 000 comptes.** L'inventaire lit `MAX_SNAPSHOT + 1`
   documents, n'en compte que 1 000 et distingue « exactement 1 000 »
   (`inventoryTruncated: false`) de « plus de 1 000 » (`true`).

### Mise en œuvre (P036.2, corrigée par P036.3)

- Le verrou `guestCleanupConfig` a été livré en P036.2 et conservé :
  ligne absente ou `destructiveEnabled !== true` = aucune suppression.
  Aucune fonction livrée ne crée ni n'active cette ligne.
- Le registre `demoAccounts` et la mutation `registerDemoAccount` ont été
  livrés en P036.2, puis SUPPRIMÉS en P036.3 : le parcours invité n'est
  pas une démonstration, et aucun chemin de création de démo n'existe.
  Seul `users.isDemo` reste, comme marqueur d'un compte artificiel.
- `classifyLegacyGuests` conserve la liste explicite d'IDs (100 au plus),
  le dry-run, le jeton distinct et le refus de tout compte protégé.
  P036.3 ajoute une relecture avant écriture : un compte devenu e-mail,
  staff, test ou démo n'est jamais reclassé `guest`.
- Aucun backfill automatique. Les 996 comptes historiques sans type
  restent protégés.

### Limites des tests

- Le vrai `queryPage` n'est toujours pas exercé : les commandes Convex
  restent refusées (`deployment:data:view`,
  `deployment:functions:runInternalMutations`).
- `convex-test` n'implémente pas `InvalidCursor`. Le repli est testé avec
  la forme exacte de l'erreur, pas avec le backend.
- Une erreur autre que `InvalidCursor` n'est plus avalée : l'exploitant
  doit relancer avec `restart: true`.

---

## J. P036.4 + P037.1 — parcours invité, conversion e-mail et verrou destructif

Révision du 11 décembre 2026. Périmètre : code local, tests isolés,
documentation. Aucune commande Convex, aucune mutation de backend réel et
aucun déploiement. Le fichier `src/convex/_generated/api.d.ts` a été
complété à la main pour typer le nouveau module ; aucun `convex codegen`
n'a été lancé pendant cette révision. Aucun commit, aucun push,
Production non approchée.

### 1. Modèle produit : invité n'est pas démo

Le parcours « Commencer sans compte » est le parcours INVITÉ de Kɪ́LINGO.
Il crée un compte Convex Auth anonyme avec :

- un `userId` stable ;
- un pseudonyme ;
- des langues d'apprentissage et des centres d'intérêt ;
- une progression, des statistiques et des favoris.

Ce compte est un vrai compte utilisateur. Il n'est PAS une démonstration.
Aucun code ne l'inscrit dans un registre de démos, ne le marque `isDemo` ou
ne l'exclut du suivi d'activité. Les protections `test`, `staff`, `email`
et `unknown` restent inchangées. Un compte ARTIFICIEL explicitement déclaré
par l'exploitant peut porter `users.isDemo: true` ; ce marqueur n'est
jamais appliqué à un invité.

### 2. Suppression du registre des démonstrations

P036.2 avait ajouté une table `demoAccounts`, le module
`src/convex/demoRegistry.ts` et la mutation interne
`registerDemoAccount`. Ces éléments sont SUPPRIMÉS en P036.3 :

- la table `demoAccounts` n'existe plus dans le schéma ;
- `registerDemoAccount` n'existe plus ;
- `classifyAccount` et `guestPurgeBlockReason` ne lisent plus
  `demoRegistered` ;
- `touchActivity`, la purge et `classifyLegacyGuests` ne lisent plus de
  registre ;
- les tests et chemins de réparation du registre sont supprimés.

Le champ `guestCleanupRuns.skippedDemoRegistry` reste optionnel dans le
schéma uniquement pour relire d'anciens rapports. La purge ne le produit
plus. Le compteur `demoAccounts` du rapport compte les documents marqués
`isDemo` ou typés `accountType: "demo"` (compte artificiel).

### 3. Corrections de sécurité P036.3

#### R2 — la primitive destructive se protège elle-même

`deleteGuestAccount(ctx, userId, selectedLastSeenAt)` ne fait plus
confiance à `purgeInactiveGuests`. Dans sa propre transaction, elle vérifie :

1. le verrou global, via `assertDestructiveCleanupEnabled` ;
2. l'existence du compte ;
3. le statut invité confirmé : `guestPurgeBlockReason` refuse `isDemo`,
   `accountType` absent ou différent de `guest`, tout rôle, toute identité
   e-mail et tout statut contradictoire ;
4. une date `lastSeenAt` numérique, identique à `selectedLastSeenAt`, et
   antérieure d'au moins 28 jours à l'horloge serveur ;
5. l'absence de fichier audio partagé avec un autre compte ;
6. l'absence d'abonnement, même expiré.

Un fichier partagé, un abonnement, une date changée ou un statut protégé
lèvent `guest_delete_protected_account`. Un verrou fermé lève
`guest_cleanup_destructive_disabled`. Aucune suppression partielle n'a
lieu : une erreur annule la transaction.

Les suppressions de données restent bornées par les index dont le premier
champ est `userId`. Aucune ligne d'un autre compte n'est lue ou déplacée.

#### R5 — horloge serveur

La date de référence destructive est `Date.now()`, lue sur le serveur :

- `purgeInactiveGuests` n'accepte plus d'argument `now` ;
- `processStorageDeletions` n'accepte plus d'argument `now` ;
- `deleteGuestAccount` n'accepte plus de date fournie : elle reçoit
  seulement la date SÉLECTIONNÉE et la compare à l'horloge serveur.

Un appelant ne peut donc plus vieillir artificiellement un compte avec une
date future. Un argument `now` est refusé par la validation des arguments.
Les tests contrôlent l'éligibilité en reculant `lastSeenAt` dans leurs
fixtures, jamais avec une horloge fournie à la mutation. La règle des
28 jours est inchangée.

#### R6 — idempotence et changements de statut

- `classifyLegacyGuests` relit chaque compte juste avant l'écriture. Un
  compte devenu e-mail, staff, test, démo, non anonyme ou déjà typé n'est
  jamais reclassé `guest` ; l'appel échoue avec
  `guest_classification_status_changed` ou renvoie `already_classified`.
- La conversion e-mail n'accepte qu'un invité réel. Un compte e-mail,
  staff, test, démo ou porteur d'un rôle est refusé avec
  `email_conversion_not_allowed`.
- Une répétition de la vérification e-mail reste idempotente : même
  `userId`, aucune création de compte parallèle, aucun doublon.
- Les chemins de réparation du registre ont disparu avec le registre.

#### R3/R4 — configuration absente, invalide ou dupliquée

`readPurgeConfig` lit au plus deux lignes :

- aucune ligne → `null` → `guest_cleanup_destructive_disabled` ;
- une ligne avec `destructiveEnabled !== true` →
  `guest_cleanup_destructive_disabled` ;
- deux lignes → `guest_cleanup_config_duplicate`.

Ces erreurs sont stables, documentées et fail-closed. Une configuration
dupliquée ou illisible ne produit aucun rapport de réussite et ne supprime
rien. `purgeInactiveGuests`, `processStorageDeletions` et
`deleteGuestAccount` passent toutes par la même garde.

#### R1/R7 — limites restantes

- **R1** : `@convex-dev/auth` crée le document anonyme avant toute écriture
  applicative. Une demande de code abandonnée peut laisser un document
  `{}` non classé ; il est alors PROTÉGÉ (`unclassified`). Aucune
  suppression n'est possible avec le verrou fermé.
- **R7** : l'inventaire du dry-run est plafonné à `MAX_SNAPSHOT = 1 000`.
  Au-delà, `inventoryTruncated: true` et les compteurs décrivent un
  échantillon, jamais un total. La décision de suppression vérifie chaque
  candidat individuellement et ne dépend pas de ce plafond.

### 4. Verrou destructif global (conservé)

La table `guestCleanupConfig` reste la seule autorisation de destruction :

```
guestCleanupConfig {
  key: "purge",
  destructiveEnabled: boolean,
  updatedAt: number,
  updatedBy: string,
  reason: string
}
index by_key [key]
```

- Ligne absente = suppression interdite.
- `destructiveEnabled: false` = suppression interdite.
- Jeton incorrect = suppression interdite.
- Configuration dupliquée = suppression interdite.
- Aucun writer n'est livré : ni mutation publique, ni mutation interne, ni
  seed, ni script. Un test vérifie qu'aucune fonction du module ne porte un
  nom d'activation.
- `deleteGuestAccount` et `processStorageDeletions` vérifient directement
  leur autorisation.
- Le mode actif exige, en plus, le jeton
  `supprimer-invites-inactifs` ; le classement exige
  `classer-invites-historiques`.
- Le Cron reste inchangé : quotidien à 03:17 UTC, `dryRun: true`,
  `limit: 100`.

Aucune activation réelle n'est possible avec les fonctions livrées.

### 5. P037 — invitation après 7 jours

La politique est PURE dans `src/lib/guestProtection.ts` et partagée par le
serveur et le client.

- Première invitation : 7 jours après `users._creationTime`.
- `_creationTime` sert UNIQUEMENT à l'invitation. Elle n'est jamais une
  date d'activité et ne participe jamais à la purge, qui exige
  `lastSeenAt`.
- « Plus tard » : prochaine invitation après 7 jours
  (`GUEST_PROTECTION_REMINDER_MS`).
- Deux invitations ne peuvent pas s'afficher le même jour calendaire UTC.
- La carte n'est montée que sur `/app/space` ; elle n'existe pas sur les
  routes d'apprentissage. La politique refuse aussi l'affichage quand
  `learningSurfaceActive` vaut `true`.
- Après conversion, le compte n'est plus anonyme et porte une identité
  e-mail : l'invitation est définitivement inéligible, et
  `guestProtectionPrompt` est effacé.

État persistant : `users.guestProtectionPrompt`
(`firstShownAt`, `lastShownAt`, `shownCount`, et `nextPromptAt` optionnel).
Un seul champ objet. Il survit au rechargement et à la reconnexion de la
session invitée.

Fonctions serveur (`src/convex/guestProtection.ts`) :

- `status` : état du compte connecté (`userId`, `isGuest`, `protected`,
  `email`, `eligible`, `accountCreatedAt`, `nextPromptAt`) ; `null` si
  déconnecté ;
- `markPromptShown` : enregistre un affichage, idempotent le même jour,
  limité au compte authentifié ;
- `postponePrompt` : report de 7 jours, limité au compte authentifié ;
- `checkEmailProtection` : précontrôle de l'adresse, sans envoi d'e-mail.

Interface : `src/components/learner/GuestProtection.tsx`.

- Carte non bloquante sur `/app/space` (onglet Aperçu), jamais une modale
  surgissant pendant un quiz, une révision, une conversation ou une leçon.
- Action permanente dans les paramètres : « Protéger mon compte ».
- Textes : « Votre progression compte ! » ;
  « Vous avez déjà commencé à apprendre avec Kɪ́LINGO. Ajoutez votre
  adresse email pour retrouver votre compte, conserver vos progrès et
  continuer votre apprentissage sur vos autres appareils. » ; bouton
  principal « Protéger ma progression » ; action secondaire « Plus tard ».
- Mention explicite : « Vous pouvez continuer à apprendre gratuitement
  sans inscription. »
- Aucune formulation culpabilisante, aucune promesse de suppression
  imminente. Aucun e-mail ou SMS de rappel n'est envoyé.

### 6. P037.1 — conversion e-mail avec conservation du `userId`

#### Version inspectée

`@convex-dev/auth` **0.0.96** (déclarée `^0.0.96`, installée 0.0.96) et
`convex` 1.46.0. Les tables `authAccounts`, `authSessions`,
`authRefreshTokens` et `users` sont celles de `authTables`.

#### Pourquoi le comportement par défaut ne suffit pas

Dans cette version, `defaultCreateOrUpdateUser`
(`node_modules/@convex-dev/auth/src/server/implementation/users.ts`)
ignore la session courante. Pour une adresse sans compte, il crée un
NOUVEL utilisateur. Un simple `signIn("email-otp")` changerait donc le
`userId` et perdrait la progression de l'invité.

#### Défaut corrigé par P037.1

La version P037 utilisait `signIn("email-otp", { email })` pour le
parcours de protection d'un invité. Dans la version installée de
`@convex-dev/auth` (0.0.96), cet appel exécute
`createVerificationCode` → `upsertUserAndAccount`, qui crée une ligne
`authAccounts` (et parfois un document `users`) **avant** la validation du
code. Un invité A pouvait donc réserver l'adresse de B sans jamais la
prouver. B était ensuite bloqué, et le vrai propriétaire sans session
pouvait être rattaché au compte de A.

P037.1 avait d'abord remplacé `signIn` par une action dédiée. **P037.2**
garde l'action pour la DEMANDE (aucune réservation), mais la VÉRIFICATION
passe désormais par `signIn("email-otp", { guestLinkCode })` : le
fournisseur `email-otp` est devenu un `ConvexCredentials`, `createAccount`
est appelé dans son `authorize` (contexte documenté), et la bibliothèque
crée la session finale du MÊME compte. Voir
`docs/rapport-securite-auth-email-p037-2.md`.

#### Flux P037.1 — challenge temporaire

La table dédiée `guestEmailLinkChallenges` contient :

- `userId` : compte de la session au moment de la demande ;
- `normalizedEmail` ;
- `codeHash` : HMAC-SHA256 avec un secret serveur ;
- `codeSalt` : 128 bits aléatoires par challenge ;
- `createdAt`, `expiresAt` (10 minutes) ;
- `attempts`, `maxAttempts` (5) ;
- `consumedAt`, `status` (`pending`, `verifying`, `consumed`,
  `superseded`, `expired`, `locked`).

Séquence réelle :

1. `guestEmailLink.requestEmailLink` (action) exige une session invitée,
   normalise et valide l'adresse, contrôle sa disponibilité sans la
   réserver, applique une limitation (1 demande/minute, 5/heure), remplace
   l'éventuel challenge actif, puis crée le challenge. Le code à 6 chiffres
   est généré et haché dans l'action ; les mutations ne reçoivent que
   l'empreinte et le sel. Aucun `authAccounts`, aucun `users.email`, aucun
   `accountType`, aucune session n'est écrit.
2. `signIn("email-otp", { guestLinkCode })` appelle `authorize` du
   `ConvexCredentials`. Il lit la session DANS une fonction Convex
   (`getSessionUserId`), exige le MÊME `userId`, recalcule l'empreinte du
   code saisi. La mutation `verifyChallenge` vérifie expiration,
   tentatives, empreinte et disponibilité, puis passe le challenge à
   `verifying`. Un échec est RETOURNÉ, jamais levé après une écriture :
   sinon la transaction Convex serait annulée et la tentative perdue.
3. `createVerifiedGuestEmailIdentity` appelle l'API serveur exportée
   `createAccount` de Convex Auth 0.0.96 avec le fournisseur `email-otp`,
   `profile.emailVerified: true` et le marqueur serveur
   `linkExistingGuest`. L'appel est fait DANS `authorize`, le contexte
   recommandé par la JSDoc de `createAccount` depuis P037.2.
   `createAccount` exécute `auth:store` dans la session courante ; le
   callback `createOrUpdateUser` reconnaît le marqueur et rend le compte
   de la session. La bibliothèque pose elle-même
   `authAccounts.emailVerified`. Aucune écriture directe dans
   `authAccounts` n'est faite.
4. `finalizeLink` relit l'identité, vérifie qu'elle appartient bien au
   `userId` de la session et que l'adresse est unique, puis écrit
   `email`, `emailVerificationTime`, `isAnonymous: false`,
   `accountType: "email"` et efface `guestProtectionPrompt`. Le challenge
   n'est consommé qu'à cette étape. `authorize` retourne ensuite le
   `userId` ; Convex Auth ferme la session invitée et crée la session
   finale pour ce même compte.

Depuis P037.2, le fournisseur `Email` de Convex Auth n'est plus configuré.
Le contrôle `account.providerAccountId === params.email` disparaît avec
lui : le compte n'est plus identifié par une adresse fournie par le
client, mais par l'adresse du challenge serveur déjà prouvée. Aucun
paramètre client ne peut choisir un `authAccounts` existant.

#### Preuve d'absence de réservation

- Une demande ne crée aucune ligne `authAccounts` de fournisseur
  `email-otp` et n'écrit pas `users.email`.
- Un challenge abandonné expire sans identité permanente. Un autre invité
  peut demander la même adresse, et son propriétaire peut se connecter.
- Le code en clair n'est ni stocké ni journalisé par ce code. Il arrive
  dans l'action de vérification comme entrée client, mais aucune mutation
  ne le reçoit : seuls l'empreinte et le sel entrent dans la base.
- `createAccount` est sérialisé par Convex : deux invités qui valident la
  même adresse produisent une seule ligne `email-otp`. Le perdant reçoit
  `email_already_registered` et reste invité.

#### Même compte, mêmes données

Le `userId` ne change pas : `createAccount` reçoit le compte de la session.
Depuis P037.2, Convex Auth remplace la session invitée par une session
finale qui pointe sur le MÊME identifiant (le jeton change, pas le
compte). Aucune table `by_user` n'est déplacée ou réécrite. Pseudonyme, langues,
centres d'intérêt, XP, niveau, classement, progression, cartes, favoris,
statistiques, succès, historique, paramètres, médias et parrainage restent
attachés au même document `users`.

Tests de conservation : `userLanguages`, `userStats`, `userCustomization`,
`weeklyXp`, `slangFavorites`, `learningSessions`, `userAchievements`,
`userMedia`, `referrals` ; absence de doublon `users` et une seule ligne
`authAccounts` de fournisseur `email-otp`.

#### Cartographie réelle des références à `users._id`

Vérifiée dans `src/convex/schema.ts`. Les 35 tables de
`USER_OWNED_TABLES` (`src/convex/guestCleanup.ts`) sont supprimées avec le
compte, via leur index dont le premier champ est `userId` :

```
userLanguages, srsCards, learningSessions, goals, slangFavorites,
userMedia, mediaJobs, ovTranscriptions, ovTranslations, ovSubtitles,
ovFavorites, ovHistory, userStats, userLootBoxes,
dailyChallenges, dailySlangProgress, userCustomization, userNotifications,
userAchievements, achievementCounters, weeklyXp, weeklyLeaderboard,
userFreezes, quizHistory, quizSessions, aiConversations, ovBookmarks,
ovPlaylists, ovCollections, ovPreferences, ovSearchHistory, subscriptions,
shadowQuota, lsfSignProgress, lsfSignReports
```

Traitements spéciaux :

| Table / champ | Référence | Traitement à la purge |
|---|---|---|
| `users` | document principal | supprimé en dernier, après l'identité d'authentification |
| `authAccounts` | `userId` | supprimé, avec les `authVerificationCodes` liés à chaque compte |
| `authSessions` | `userId` | supprimées, avec leurs `authRefreshTokens` |
| `referrals` | `referrerId` + `referredId` | self-référence supprimée ; ligne partagée avec un autre compte conservée |
| `ovLogs` | `userId` optionnel | ligne technique conservée, `userId` retiré (`by_user`) |
| `ovContents.rightsReviewedBy` | `userId` optionnel d'audit | jamais visé : seuls des comptes à rôle peuvent y figurer, et un invité purgeable n'a pas de rôle. Aucun index dédié ; une corruption manuelle n'est pas réparée |
| `ovRightsLedger.actor` | `userId` optionnel d'audit | même règle que `ovContents.rightsReviewedBy` |
| `storageDeletions` | `userId` optionnel de traçabilité | `userId` retiré quand le blob est marqué `done` ; conservé si le blob est `retained` (le blob existe encore) |
| `guestEmailLinkChallenges` | `userId` | toutes les lignes du compte supprimées (`by_user_created`) : aucun hash, sel ou adresse ne survit |
| `userMedia.storageId` | `_storage` | fichier partagé = compte entier refusé ; fichier propre = file différée |

#### Champs écrits à la vérification

Après la preuve du code :

- `email` ;
- `emailVerificationTime` ;
- `isAnonymous: false` ;
- `accountType: "email"` (sauf compte staff, test ou `isDemo`, qui garde
  sa protection) ;
- `guestProtectionPrompt: undefined`.

À la demande, aucun de ces champs n'est écrit. Une demande abandonnée ne
laisse aucun `users.email` et aucun `authAccounts`.

#### Adresse déjà associée

Si l'adresse possède déjà un compte d'authentification ou un `users.email`
pour un AUTRE `userId`, la demande échoue avec
`email_already_registered` : aucune fusion, aucun écrasement, aucune
suppression du compte invité, session invitée active. L'interface propose
de se déconnecter puis de se connecter avec cette adresse.

Deux invités peuvent demander la même adresse tant qu'aucune identité
n'existe. À la validation, `createAccount` sérialise le rattachement : un
seul réussit. Le perdant reçoit `email_already_registered`, son challenge
passe `superseded`, et son compte reste invité.

Les doublons d'adresse dans `users` échouent avec
`email_identity_ambiguous`. Une adresse invalide échoue avec
`email_invalid`.

#### Limitation et erreurs

- 1 demande par minute et 5 par heure et par compte :
  `guest_email_link_rate_limited` ;
- challenge absent ou remplacé : `guest_email_link_no_challenge` ;
- expiré : `guest_email_link_expired` ;
- verrouillé après 5 tentatives : `guest_email_link_locked` ;
- code faux : `guest_email_link_invalid_code` ;
- adresse prise : `email_already_registered` ;
- session expirée : `guest_protection_signed_out` ;
- compte non convertible : `email_conversion_not_allowed` ;
- fournisseur ou secret absent : `guest_email_link_not_configured` ;
- panne d'envoi : `guest_email_link_send_failed`.

Un échec de vérification ne supprime ni le compte ni la session. Le code
et les secrets ne sont jamais affichés ni journalisés.

### 7. Fournisseur OTP réel

`src/convex/auth/sendOtpEmail.ts` lit `FREEBUFF_EMAIL_OTP_API_KEY` côté
serveur. Sans cette variable, l'envoi échoue explicitement et n'appelle
pas le fournisseur. Les deux parcours (classique et invité) passent par
ce seul point de sortie ; le fournisseur `email-otp` n'est plus un
fournisseur `Email` de Convex Auth.

État réel : la variable est ABSENTE de l'environnement de travail. Aucun
e-mail n'a été envoyé pendant la mission. La réception réelle d'un e-mail
et l'acceptation d'un code réel ne sont PAS validées. Aucune valeur n'est
inventée ni modifiée.

Pour l'activer, la variable se pose sur le déploiement Convex
(`npx convex env set FREEBUFF_EMAIL_OTP_API_KEY ...`), jamais dans le
client ni dans un fichier versionné. Le parcours invité reste fonctionnel
sans elle.

### 8. Tests et limites

Fichiers :

- `tests/guestCleanup.integration.test.ts` — suite P036.2/P036.4 :
  registre supprimé, primitive directe (fichier partagé, abonnement, date
  changée, statut protégé), configuration dupliquée, horloge serveur,
  fichiers partagés tardifs (référence ajoutée après la mise en file),
  relecture de la file, garde d'écriture, identités e-mail de
  `authAccounts` (vérifiées, non vérifiées, partielles, multiples),
  suppression des challenges avec le compte ;
- `tests/guestProtection.test.ts` — politique des 7 jours, jour 6 masqué,
  jour 7 affiché, report, même jour, compte e-mail, état persistant,
  mutations limitées au compte connecté ;
- `tests/emailProtection.test.ts` — décision du callback, même `userId`,
  adresse non écrite avant vérification, adresse déjà utilisée, compte non
  invité, données toujours attachées sans doublon ;
- `tests/guestEmailLink.test.ts` — P037.1 : demande sans `authAccounts`,
  challenge haché, limitation, abandon, expiration, mauvais code, 5
  tentatives, code réutilisé, double soumission, session perdue, deux
  invités sur une adresse, propriétaire déjà inscrit, identité d'un autre
  fournisseur (autre compte refusé, même compte complété), adresse prise
  entre demande et vérification, liaison partielle finalisable (avec ou
  sans `emailVerified`), même `userId`, session finale, données et médias
  conservés, aucun doublon `users` ;
- `tests/mediaStorageGuard.test.ts` — la mutation publique
  `media.createMedia` refuse un `storageId` en file avant toute insertion ;
- `tests/emailLogin.test.ts` — P037.2 : `/auth` classique, demande sans
  identité, abandon, propriétaire existant, identité non vérifiée,
  `users.email` non vérifié, mauvais/expiré/réutilisé, double soumission,
  ambiguïté, session invitée refusée, reprise après interruption ;
- `tests/storageRetained.test.ts` — P036.4 : réexamen manuel de la file
  `retained`, référence vivante, référence disparue, course entre les deux
  passages, verrou destructif exigé.

Les tests utilisent uniquement `convex-test` en mémoire et des fixtures
éphémères. Le verrou est écrit par une fixture de test, jamais par une
fonction livrée. L'expéditeur OTP est remplacé par une fonction de test en
mémoire (`setOtpEmailSenderForTests`) : aucun e-mail réel.

Validation du 11 décembre 2026 (P037.2 incluse) :

- tests ciblés authentification/P036.4 : **172 passés, 0 échec**
  (885 assertions) ;
- suite complète : voir le rapport P037.2 pour le compteur final ;
  les 4 échecs environnementaux ASR/OPUS-MT restent diagnostiqués
  séparément (ASR Whisper ONNX et traduction OPUS-MT :
  `onnxruntime-node` n'est pas installable dans ce conteneur, Node 24
  refuse son script d'installation) ; aucun échec dans les modules
  d'authentification ni P036.4 ;
- `bun run typecheck` : 0 erreur ;
- `bun run build` : 0 erreur ;
- `git diff --check` : 0 erreur.

Limites :

- aucun test sur le backend Convex réel ;
- aucun e-mail réel reçu, aucun code réel accepté par le fournisseur ;
- `createAccount` et la mutation `auth:store` SONT exercés par
  `convex-test` (le vrai code de la bibliothèque), mais un `signIn` HTTP
  complet avec JWT et cookies ne l'est pas ;
- la concurrence est celle des mutations sérialisées de `convex-test` ;
  aucun test ne simule un vrai réseau concurrent. La course
  « référence ajoutée après la suppression » est couverte par la garde
  d'écriture et le raisonnement de sérialisation, pas par un test
  d'entrelacement réel ;
- une panne de `ctx.storage.delete` n'est pas injectée. Le code ne marque
  `done` qu'après résolution de `delete` et confirmation d'absence ;
- `convex-test` n'implémente pas `InvalidCursor` ; la branche est testée
  avec la forme simulée de l'erreur ;
- l'inventaire au-delà de 1 000 comptes reste une fenêtre ;
- une ligne `storageDeletions` passée à `retained` n'est pas retraitée
  automatiquement. P037.2 ajoute `recheckRetainedStorageDeletions` :
  procédure MANUELLE, sous verrou destructif, qui relit toutes les
  références puis remet en `pending` sans supprimer ; le blob reste
  intact et le processeur normal refait sa propre relecture ;
- l'inventaire `dryRun` classe les profils à partir de `users` (fenêtre
  1 000) et ne lit pas `authAccounts` par compte : un compte dont
  l'identité e-mail n'est que dans `authAccounts` peut être compté dans
  `derivedGuests`. En revanche, `eligible` et la purge réelle relisent
  `authAccounts` et le protègent ; l'inventaire est une estimation, pas
  une autorisation de suppression ;
- P037.2 a supprimé les deux limites précédentes : `createAccount` est
  appelé dans `authorize` d'un `ConvexCredentials`, et le flux e-mail
  normal n'utilise plus le fournisseur `Email` qui réservait l'adresse à
  la demande ;
- l'envoi réel d'un e-mail et l'acceptation d'un code réel restent non
  exercés (clé absente) ;
- `ConvexCredentials.authorize` reçoit une copie enrichie de `ctx.auth` ;
  lire la session directement dans cette action peut perdre
  `getUserIdentity` selon le runtime. Le code lit donc la session dans une
  fonction Convex (`getSessionUserId`) ; c'est testé par `convex-test`,
  pas par un déploiement réel ;
- la création anonyme par `@convex-dev/auth` précède toute écriture
  applicative (R1).

### 9. Verdicts

- **P036.4 — VALIDABLE SOUS RÉSERVES.** La file est relue, les références
  sont recherchées à nouveau, une référence nouvelle produit `retained`,
  `done` n'est écrit qu'après confirmation du stockage, et toute identité
  e-mail de `authAccounts` protège le compte, même avec `users.email`
  vide. Réserves : lignes `retained` non retraitées automatiquement,
  inventaire `dryRun` estimatif, concurrence réelle non exercée.
- **P037.1 — VALIDABLE SOUS RÉSERVES.** Le parcours invité ne réserve plus
  l'adresse : aucune ligne `authAccounts`, aucun `users.email` à la
  demande ; le code est haché, expire, est limité et n'est consommé
  qu'après liaison. `createAccount`/`auth:store` sont exercés par
  `convex-test`, le `userId` et les données sont conservés, et B garde son
  adresse. Depuis P037.2, `createAccount` est appelé dans `authorize`
  (`ConvexCredentials`) et la session finale est créée par la
  bibliothèque. Réserves restantes : e-mail réel non exercé, concurrence
  réseau non exercée, reprise testée sur `convex-test` seulement.
  Voir le verdict P037.2 détaillé dans
  `docs/rapport-securite-auth-email-p037-2.md`.

### 10. Confirmations

- Aucun compte utilisateur réel modifié.
- Aucun profil réel modifié.
- Aucun e-mail réel envoyé.
- Aucune donnée réelle supprimée.
- Aucune mutation sur un backend Convex réel (seulement `convex-test` en
  mémoire).
- Aucun secret modifié : `GUEST_EMAIL_LINK_SECRET` n'est posé que dans le
  processus de test ; la valeur de production reste absente.
- Aucun déploiement.
- Aucun commit.
- Aucun push.
- Production non touchée.
