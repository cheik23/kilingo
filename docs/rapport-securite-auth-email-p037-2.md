# P037.2 — Sécurisation globale de l'authentification e-mail

Date : 11 décembre 2026. Dépôt : `cheik23/kilingo`, branche
`work/p034-shadow-privacy`, HEAD de référence `505223f`.

Aucun déploiement, aucun commit, aucun push, aucune mutation sur un backend
Convex réel, aucun e-mail réel, aucun secret modifié, aucune donnée réelle
supprimée. Tous les tests tournent sur `convex-test` en mémoire.

---

## 1. Défaut corrigé dans `/auth`

### Cause exacte

Dans `@convex-dev/auth` 0.0.96, le fournisseur `Email` exécute
`createVerificationCode` **au moment de la demande de code**. Cette mutation
appelle `upsertUserAndAccount`, qui écrit une ligne `authAccounts` (et parfois
un document `users`) **avant** toute validation du code. Le simple appel
`signIn("email-otp", { email })` réservait donc l'adresse.

Scénario réel : A demande un code pour l'adresse de B, abandonne ; la ligne
`authAccounts` de A existe déjà. B demande son code, le reçoit, mais la
résolution de compte peut le rattacher au document créé par A. Le
propriétaire légitime ne peut plus s'inscrire, et une session peut viser le
mauvais utilisateur.

### Architecture retenue

Le fournisseur `Email` est **retiré de la configuration**. `email-otp` est
désormais un `ConvexCredentials` (`src/convex/auth/emailOtp.ts`) avec
`authorize`. Le parcours est séparé en deux temps :

1. `emailLogin.requestEmailCode` (action publique) : adresse normalisée et
   validée, challenge temporaire, code généré et haché dans l'action, envoi.
   **Aucun `users`, aucun `authAccounts`, aucun `authSessions`.**
2. `signIn("email-otp", { email, code })` → `authorize` : le code est
   vérifié, PUIS le compte est résolu ou créé par `createAccount` — l'API
   documentée pour un `ConvexCredentials`. La bibliothèque crée la session
   finale.

Références : `src/convex/emailLogin.ts` (`requestEmailCode`, `verifyCode`,
`resolveOwner`, `finalizeEmailLogin`, `signInWithEmailCode`),
`src/convex/auth/emailOtp.ts`, `src/convex/auth/emailCode.ts`.

### Preuves

- Une demande ne crée ni `users`, ni `authAccounts`, ni session : test
  « le challenge est temporaire, haché, sans users ni authAccounts ».
- Le challenge ne contient pas de code en clair ; l'empreinte est un
  HMAC-SHA256 avec sel aléatoire, secret serveur, comparaison à durée
  constante.
- Une demande abandonnée ne crée aucune identité. Un propriétaire existant
  qui demande ensuite son code retrouve son compte : test « une demande
  abandonnée par A ne bloque pas le propriétaire B ».
- Un compte n'est créé qu'après la preuve : test « inscription : un compte
  vérifié, une identité, une session ».
- Un code faux, expiré, verrouillé ou déjà consommé ne crée rien.
- Une double soumission réelle produit **un seul succès**, un seul compte,
  une seule identité, une session.
- Deux propriétaires vérifiés de la même adresse → `email_identity_ambiguous`,
  aucune session (fail-closed).
- Une session invitée ne se convertit pas par `/auth` : le parcours dédié
  conserve le `userId` ; test « une session invitée ne se convertit pas par
  /auth ».

### Anciennes réservations

Une ligne `authAccounts` `email-otp` **sans `emailVerified`** n'est jamais
une preuve. Après un code valide, `releaseUnprovenEmailIdentities`
(`src/convex/emailIdentity.ts`) la supprime si son propriétaire ne prouve
pas l'adresse :

- `authAccounts.emailVerified === email` → conservée ;
- `users.email === email && users.emailVerificationTime` → conservée ;
- utilisateur ayant vérifié une AUTRE adresse → `ambiguous`, aucune
  suppression ;
- identité d'un autre fournisseur → jamais supprimée, `ambiguous` ;
- réservation sans preuve → supprimée (elle n'ouvrait aucune session).

Le précontrôle de l'interface et la demande invitée **ignorent** ces
réservations : elles ne bloquent ni une demande ni un précontrôle. Le
parcours classique ne consulte pas la disponibilité à la demande. La
suppression n'a lieu qu'après la preuve, jamais avant.

Un `users.email` **non vérifié** est effacé au moment de la preuve : il ne
constitue pas une propriété et créerait un doublon ambigu. Le document, les
données et les autres champs ne sont pas modifiés. Un utilisateur qui avait
seulement réservé l'adresse conserve donc son document, mais n'obtient
jamais l'identité e-mail.

Cette libération est appelée après la preuve dans les deux parcours. Une
simple demande ne peut déclencher aucune suppression.

---

## 2. Liaison invité vers e-mail

Le parcours reste `guestEmailLinkChallenges` : aucun code en clair, sel,
HMAC-SHA256, 10 minutes, 5 tentatives, 1 demande/minute et 5/heure,
consommation unique.

Changements P037.2 :

- la DEMANDE reste `guestEmailLink.requestEmailLink` (aucune réservation) ;
- la VÉRIFICATION passe par `signIn("email-otp", { guestLinkCode })`, donc
  par `authorize` d'un `ConvexCredentials`. `createAccount` y est appelé
  dans le contexte recommandé par sa JSDoc ;
- `linkGuestWithCode` lit la session dans une fonction Convex
  (`getSessionUserId`), car `authorize` reçoit une copie enrichie de
  `ctx.auth` ; lire `getUserIdentity` directement dans l'action peut perdre
  la méthode selon le runtime ;
- la session finale est créée par Convex Auth pour le **même `userId`** ;
  l'ancienne session invitée est remplacée, pas le compte ;
- la reprise d'un challenge `verifying` avec le même code est testée :
  identité créée mais finalisation absente → même compte, aucune deuxième
  identité ;
- une réservation non vérifiée (ligne `email-otp` sans `emailVerified`
  de l'ancien fournisseur) n'est **pas opposée dès la demande** ni par le
  précontrôle de l'interface : elle ne prouve rien. Elle est libérée après
  la preuve de B. Une identité VÉRIFIÉE reste `taken` et B ne peut pas
  prendre le compte de A ; test « réservation NON VÉRIFIÉE existante » ;
- deux invités sur la même adresse : un seul rattachement, le perdant reste
  invité ;
- même `userId`, langues, stats, favoris, XP, médias, parrainage conservés.

Références : `src/convex/guestEmailLink.ts` (`requestEmailLink`,
`linkGuestWithCode`, `verifyChallenge`, `finalizeLink`),
`src/convex/emailIdentity.ts` (`createVerifiedGuestEmailIdentity`,
`decideEmailIdentity`), `src/components/learner/GuestProtection.tsx`.

---

## 3. Gestion des échecs de finalisation

| Étape interrompue | État observé | Reprise | Preuve |
|---|---|---|---|
| Avant création d'identité | challenge `verifying` ou consommé, aucun `authAccounts` | nouveau code, ou même code si `verifying` | test « échec APRÈS preuve mais AVANT identité » (classique) ; test « preuve faite, aucune identité : le MÊME code reprend » (invité) |
| Échec transitoire de `createAccount` | challenge reste `verifying`, aucune identité, session invitée intacte | même code rejouable ; un conflit permanent (`email_already_registered`, `email_conversion_not_allowed`, `email_identity_mismatch`) passe le challenge à `superseded` | test « preuve faite, aucune identité » ; code de `linkGuestWithCode` |
| Pendant `auth:store` | mutation Convex atomique : aucune ligne partielle | nouvelle tentative | `auth:store` est une seule mutation ; les tests de refus vérifient zéro ligne créée |
| Après création d'identité, avant finalisation | identité vérifiée sur le bon compte, `users.email` éventuellement vide | même code ou nouveau code ; `createAccount` renvoie le même compte | test « identité créée mais NON finalisée » (invité) ; test « échec APRÈS création d'identité » (classique) |
| Session créée mais réponse perdue | compte vérifié, session remplacée | même code si l'ancien JWT est encore valide (`already_linked`), sinon `/auth` avec un nouveau code | double soumission invité ; « une seconde connexion retrouve le MÊME compte » |
| Adresse possédée par un autre | refus `email_already_registered` / `email_identity_ambiguous` | aucune fusion, aucune session pour l'autre compte | tests d'ambiguïté et d'identité étrangère |

Limites : Convex sérialise chaque mutation ; l'intervalle entre deux
transactions (vérification, `createAccount`, session) n'est pas atomique.
Aucun test n'injecte une panne réseau réelle ni une erreur interne de
`auth:store` : la reprise est testée par ses états observables (dont le
même code depuis `verifying`), pas par une coupure réseau. La session créée
mais dont la réponse est perdue est couverte par la double soumission
invitée (`already_linked`) et par la reconnexion classique ; elle n'est pas
rejouée avec un vrai jeton réseau.

---

## 4. Providers et contrôle d'adresse

Providers configurés : `email-otp` (`ConvexCredentials`) et `Anonymous`.
Aucun fournisseur OAuth, aucun fournisseur `Email`.

L'ancien contrôle `account.providerAccountId === params.email` disparaît
avec le fournisseur `Email`. Le compte n'est plus identifié par une adresse
fournie par le client : il l'est par l'adresse du challenge serveur, dont
la possession vient d'être prouvée. Aucun paramètre client ne choisit un
`authAccounts` existant. Un test vérifie que le provider n'expose plus
`sendVerificationRequest` et qu'il est de type `credentials`.

Aucun provider ne peut contourner la vérification : `Anonymous` ne porte
pas d'adresse, et `signInViaProvider` n'est pas exposé.

---

## 5. P036.4 — file `retained`

Ajout de `guestCleanup.recheckRetainedStorageDeletions` :

1. exige le verrou destructif global ;
2. relit la ligne dans la transaction courante ;
3. relit `userMedia.by_storage` ;
4. référence encore présente → reste `retained`, blob intact ;
5. aucune référence → repasse `pending`, **sans supprimer le blob** ;
6. `processStorageDeletions` refait sa propre relecture avant toute
   suppression.

La procédure est manuelle : aucune ligne `retained` n'est retraitée
automatiquement. Limite de concurrence : une référence créée entre le
réexamen et le processeur n'est pas dans la même transaction ; le processeur
la relit et remet la ligne en `retained`. Testé.

`media.createMedia` refuse toujours un `storageId` en file
(`assertStorageNotQueuedForDeletion`, avant le quota). Les identités
e-mail de `authAccounts` protègent toujours la purge
(`hasAuthEmailIdentityForUser`), y compris sans `users.email`.

Tests : `tests/storageRetained.test.ts`,
`tests/mediaStorageGuard.test.ts`, `tests/guestCleanup.integration.test.ts`.

---

## 6. Tests et résultats

Fichiers ajoutés ou modifiés pour P037.2 :

- `src/convex/auth/emailCode.ts` (nouveau) : primitives partagées ;
- `src/convex/auth/emailOtp.ts` : `ConvexCredentials` sécurisé ;
- `src/convex/emailLogin.ts` (nouveau) : parcours `/auth` ;
- `src/convex/guestEmailLink.ts` : vérification déplacée dans `authorize`,
  libération des réservations non prouvées ;
- `src/convex/emailIdentity.ts` : marqueurs serveur, propriétaire vérifié,
  `releaseUnprovenEmailIdentities` ;
- `src/convex/schema.ts` : table `emailLoginChallenges` ;
- `src/convex/_generated/api.d.ts` : module `emailLogin` (ajout manuel
  limité) ;
- `src/pages/Auth.tsx` : demande via l'action, vérification après preuve ;
- `src/components/learner/GuestProtection.tsx` : `signIn` avec
  `guestLinkCode` ;
- `src/lib/authErrorMessage.ts` : messages P037.2 ;
- `src/lib/requestTimeout.ts` : commentaire mis à jour ;
- `src/convex/guestCleanup.ts` : réexamen `retained` ;
- `docs/rapport-invites-pseudonyme.md` : corrections P037.2 ;
- `tests/emailLogin.test.ts` (nouveau) : parcours `/auth` ;
- `tests/emailOtp.test.ts` : provider et point de sortie réseau ;
- `tests/guestEmailLink.test.ts` : `signIn`, reprise, réservation non
  vérifiée ;
- `tests/storageRetained.test.ts` (nouveau) : réexamen P036.4 ;
- `tests/authErrorMessage.test.ts` : messages P037.2.

Résultats du 11 décembre 2026 :

- sous-suite authentification/P036.4 (9 fichiers) : **172 tests, 0 échec**
  (885 assertions) ;
- suite complète : **1 047 tests, 1 042 passés, 1 ignoré préexistant,
  4 échecs environnementaux** (ASR Whisper ONNX et traduction OPUS-MT :
  `onnxruntime-node` absent ; `Cannot find package 'onnxruntime-node'`).
  Aucun échec dans les modules d'authentification ni P036.4 ;
- `bun run typecheck` : 0 erreur ;
- `bun run build` : 0 erreur ;
- `git diff --check` : 0 erreur.

La clé JWT des tests est une paire RSA jetable générée dans le processus :
elle permet à Convex Auth de créer une session en mémoire. Aucune clé réelle,
aucun e-mail réel, aucun backend réel.

---

## 7. Verdicts

1. **Authentification e-mail classique — VALIDABLE SOUS RÉSERVES.**
   Aucune adresse n'est écrite dans `authAccounts` ou `users` avant la
   preuve. La demande abandonnée ne crée rien ; le propriétaire qui prouve
   obtient son compte ou un compte neuf vérifié. Réserves : pas de backend
   réel, pas d'e-mail réel, interface non visualisée dans une session réelle.
2. **Liaison invité vers e-mail — VALIDABLE SOUS RÉSERVES.**
   `createAccount` est appelé dans `authorize` (`ConvexCredentials`), la
   session finale porte le même `userId`, les données restent attachées, et
   une réservation non vérifiée ne bat pas la preuve. Réserves : runtime
   Convex réel non exercé, session/JWT réels non exercés.
3. **Gestion des échecs de finalisation — VALIDABLE SOUS RÉSERVES.**
   Les états intermédiaires sont déterministes et testés ; un échec
   transitoire de `createAccount` laisse le challenge `verifying` et le
   MÊME code reprend (test dédié), sans identité au mauvais compte.
   Réserves : `auth:store` atomique non injecté en panne, coupure réseau
   réelle non simulée, réponse de session perdue non rejouée avec un vrai
   jeton (reprise décrite par la double soumission et `/auth`).
4. **Protection des données — VALIDABLE SOUS RÉSERVES.**
   Même `userId`, aucune table `by_user` déplacée, médias/parrainage/XP
   conservés, aucune fusion. Seules des réservations non prouvées sont
   supprimées et un champ `users.email` non vérifié est effacé. Réserves :
   documents historiques orphelins possibles (sans identité e-mail, sans
   accès), `emailLoginChallenges` élaguée globalement par lots bornés
   (20 lignes de plus d'une heure à chaque demande), `retained` conservant
   le `userId` tant que le blob existe.
5. **P036.4 — VALIDABLE SOUS RÉSERVES.**
   La file `retained` a une procédure de réexamen manuelle, testée, qui ne
   supprime jamais sans relecture ; la garde d'écriture et la protection des
   identités e-mail sont maintenues. Réserves : procédure non planifiée,
   concurrence réelle non exercée, panne de stockage non injectée.

---

## 8. État Git et confirmations

- aucun fichier indexé (`git add` non exécuté) ;
- aucun commit, aucun push, aucun déploiement ;
- `docs/manifeste-livraison.md`, `artifacts/` et les modifications
  antérieures sont préservés ;
- Production non touchée ;
- aucun secret modifié ;
- aucun e-mail réel envoyé ;
- aucun compte ni donnée réelle modifiés.

Risques restants : voir les réserves ci-dessus. Le principal risque
d'exploitation résiduel est un backend réel dont les données historiques
contiennent plusieurs identités vérifiées pour une même adresse
(`email_identity_ambiguous`, fail-closed) : aucun compte n'est alors connecté,
mais l'utilisateur doit être traité manuellement. Aucune suppression
automatique n'est faite dans ce cas.

Dette de maintenance : les moteurs de challenge classique et invité
partagent les primitives mais pas la boucle de création/limitation, et la
règle de finalisation existe en trois copies (`emailIdentity`,
`emailLogin`, `guestEmailLink`). Une évolution de cette règle doit être
répercutée aux trois endroits ; aucun défaut n'est constaté dans les tests
actuels. La branche historique `type: email/verification` du callback reste
présente mais n'est plus atteignable par un fournisseur configuré ;
`tests/emailOtp.test.ts` vérifie qu'aucun fournisseur `Email` n'est
reconfiguré.
