# Recette Preview — `bun run verify:preview`

Recette automate de la Preview Convex isolée (P0.3.8 → P0.3.9). Elle rejoue
sans navigateur ce qui avait été validé à la main : garde-fous de destination,
authentification OTP réelle, découverte, favoris, SRS (révision, rejet d'un
`expectedLastReview` périmé, idempotence des sessions), verrouillage des
fonctions internes, propriété des jobs média et quota Shadow.

- Script : `scripts/verify-preview.mjs`
- Commande : `bun run verify:preview` (ou `node scripts/verify-preview.mjs`)
- Dépendances : Node ≥ 20 uniquement (fetch natif), rien à installer.

## Cibles

| | |
|---|---|
| Preview Vercel | `https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` (alias stable de la branche) |
| Backend Convex Preview | `https://whimsical-kookabura-560.eu-west-1.convex.cloud` |
| Production Convex (interdite) | `formal-vulture-518.convex.cloud`, `impartial-pony-692.convex.cloud`, `shocking-squid-243.convex.cloud` |
| Production Vercel (interdite) | `kilingo-ten.vercel.app` |

Le script refuse de démarrer si l'URL frontend n'est pas un hôte de Preview
connu, si le backend n'est pas `whimsical-kookabura-560.eu-west-1.convex.cloud`, ou si une cible
interdite est fournie (code de sortie `2`, aucune requête d'écriture).

## Variables

Aucune valeur n'est à committer : tout passe par l'environnement. Les deux
recettes chargent aussi `.env.preview.e2e.local` (ignoré par Git) via
`scripts/preview/load-local-env.mjs` ; les variables déjà exportées restent
prioritaires.

| Variable | Rôle | Obligatoire |
|---|---|---|
| `PREVIEW_BASE_URL` | URL de la Preview | non (défaut ci-dessus) |
| `PREVIEW_CONVEX_URL` | URL du backend Preview | non (défaut ci-dessus) |
| `PREVIEW_TEST_EMAIL` | compte de test pour l'OTP | oui pour les phases authentifiées |
| `MAILTM_API_TOKEN` **ou** `MAILTM_ADDRESS` + `MAILTM_PASSWORD` | boîte de test mail.tm pour lire l'OTP | oui avec `PREVIEW_TEST_EMAIL` |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | bypass Vercel (Protection Bypass for Automation) pour vérifier le frontend hébergé | non |
| `PREVIEW_ALLOW_LOCAL=1` | autorise explicitement `127.0.0.1`/`localhost` | non |

Exemple (les valeurs restent hors du dépôt, p. ex. dans un `.env.preview.local` ignoré) :

```bash
export PREVIEW_TEST_EMAIL="…@…"
export MAILTM_ADDRESS="…@…"
export MAILTM_PASSWORD="…"
bun run verify:preview -- --api-only
```

## Préparation de la boîte de test

1. Créer une adresse jetable sur un service compatible API (mail.tm) :
   `POST https://api.mail.tm/accounts` puis `POST /token`, ou via l'interface.
2. Renseigner `MAILTM_ADDRESS` / `MAILTM_PASSWORD` (ou un `MAILTM_API_TOKEN`).
   `PREVIEW_TEST_EMAIL` doit être **exactement la même adresse** : l'OTP est
   lu dans cette boîte.
3. Le premier passage crée le compte Kɪ́LINGO correspondant sur la Preview : le
   code OTP reçu est saisi automatiquement, aucune intervention manuelle.

**Renouvellement** : rien à renouveler côté compte Kɪ́LINGO (le script
redemande un code à chaque exécution). Si `MAILTM_API_TOKEN` a expiré,
repasser par `MAILTM_ADDRESS`/`MAILTM_PASSWORD`, qui en régénère un.

## Commandes

```bash
# recette backend/frontend complète (échoue en 3 si Vercel SSO bloque la page)
bun run verify:preview

# recette sans navigateur : recommandée en CI tant que le bypass Vercel n'est pas posé
bun run verify:preview -- --api-only

# reçu machine (sans secret) pour archivage local
bun run verify:preview -- --api-only --json /tmp/recette-preview.json

# contrôle partiel assumé : disponibilité + sécurité, sans authentification
bun run verify:preview -- --api-only --no-auth
```

## Étapes et résultats attendus

| Étape | Ce qui est vérifié |
|---|---|
| `gardes.cibles` | hôte frontend et backend autorisés, cibles interdites refusées |
| `backend.version` | `/version` répond sur le backend Preview |
| `auth.otp` | OTP réellement reçu puis validé (le code n'est jamais journalisé) |
| `auth.session` | session utilisable (`users:currentUser`) |
| `decouverte.deck` | `slang:discoveryDeck` renvoie de vraies expressions du Preview |
| `favoris.aller-retour` | ajout, jointure `mySlangFavorites`, retrait — état rendu à l'identique |
| `srs.carte-et-revue` | carte créée, révision (intervalle/statut/XP), refus d'un `expectedLastReview` périmé, session idempotente, carte supprimée |
| `securite.fonctions-internes` | `slang:seed`, `ovAdmin:bootstrapAdmin`, `aiCharacters:seedAiCharacters`, `crossSeed:seedCrossConcepts`, `achievements:seed` non publiques |
| `securite.catalogue-anonyme` | `customizationCatalog:seedCatalog` refuse un client anonyme |
| `securite.proprietaire-job` | job média vide : écriture propriétaire acceptée, écriture d'un autre compte refusée, job supprimé |
| `shadow.quota` | quota Shadow lu depuis le Preview |
| `backend.dataset` | `slang:stats` renvoie `total > 0` : les seeds sont réellement présents |
| `auth.code-invalide` | un code faux est refusé, avec le même refus pour une adresse inconnue (pas d'énumération) |
| `ui.frontend-heberge` | page + bundle contiennent bien le backend Preview, `/auth` répond, aucune cible interdite |

## Prérequis du backend Development

La recette ne peut valider l'authentification que si le déploiement
`whimsical-kookabura-560` porte ses quatre variables serveur :

| Variable | Rôle | Symptôme si absente |
|---|---|---|
| `SITE_URL` | origine publique du frontend (`https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`) | `auth:signIn` échoue avant tout envoi |
| `FREEBUFF_EMAIL_OTP_API_KEY` | clé du fournisseur OTP, lue par `src/convex/auth/emailOtp.ts` | aucun email n'est envoyé |
| `JWT_PRIVATE_KEY` | clé PKCS8 qui signe les sessions (`@convex-dev/auth`) | l'email part, puis la vérification du code renvoie `Missing environment variable \`JWT_PRIVATE_KEY\`` |
| `JWKS` | clé publique servie sur `/.well-known/jwks.json` | la session signée ne peut pas être validée |

`SITE_URL` n'est pas `CONVEX_SITE_URL` : le premier est l'origine du frontend,
le second le domaine HTTP fourni par Convex. Ne jamais échanger les deux.

Vérification sans écrire de secret :

```bash
curl -s https://whimsical-kookabura-560.eu-west-1.convex.cloud/version   # backend vivant
# puis la recette : un FAIL/SKIP nommant la variable manquante est explicite
bun run verify:preview
```

Correction : tableau de bord Convex → projet Kɪ́LINGO → déploiement
Development → *Settings → Environment Variables*. Une paire cohérente se
génère avec `node -e` (RSA 2048, PKCS8 pour `JWT_PRIVATE_KEY`, JWK public
`{kty,n,e,alg:"RS256",use:"sig"}` dans `{"keys":[…]}` pour `JWKS`).
Aucune de ces valeurs ne doit être collée dans le dépôt ni dans un journal.

Tant que ces variables manquent, le script sort en **3** avec
`Backend Development incomplet : variable … absente` : c'est un blocage
d'externalité, pas un échec applicatif, et jamais un succès.

## Codes de sortie

| Code | Sens |
|---|---|
| `0` | tout est passé |
| `1` | au moins une étape a échoué |
| `2` | garde-fou : cible invalide ou interdite, aucune écriture effectuée |
| `3` | bloqué : Preview protégée par Vercel SSO, `PREVIEW_TEST_EMAIL` manquant (sauf `--no-auth`), variable serveur absente du backend Development, jeu de données vide, ou limite de tentatives atteinte |

Le jeu de données Development doit être semé : `slang:stats` doit renvoyer
`total > 0`. Un backend vide est déclaré **bloqué** (les seeds exigent
`deployment:data:write`), jamais « découverte validée ».

Limites connues d'authentification :

- `@convex-dev/auth` borne les **échecs de vérification** (compteur par
  adresse), mais pas l'**émission** des codes. Rien dans ce dépôt ne throttle
  les demandes d'OTP successives ; à traiter côté plateforme (quota d'envoi du
  fournisseur) plutôt qu'en modifiant `src/convex/auth.ts`, marqué lecture
  seule par la documentation du fournisseur.
- Une fois la limite d'échecs atteinte, le serveur renvoie **le même message**
  qu'un code faux (`Could not verify code`) : l'application affiche donc
  « code incorrect » à un utilisateur simplement bloqué, et il réessaie en
  vain. Vérifié sur 11 échecs consécutifs ; indistinguable côté client sans
  toucher aux fonctions d'authentification. Contournement : attendre la
  fenêtre de réinitialisation (1 h) puis redemander un code.

## Erreurs fréquentes

| Symptôme | Diagnostic |
|---|---|
| `FAIL · gardes.cibles` | URL ou backend inattendu : corriger `PREVIEW_BASE_URL` / `PREVIEW_CONVEX_URL` |
| `SKIP · auth.otp · PREVIEW_TEST_EMAIL absent` | variables de boîte manquantes |
| `aucun code OTP reçu dans le délai` | boîte mail.tm inaccessible, mot de passe changé, ou limite d'envoi Convex Auth atteinte (attendre puis relancer) |
| `exit=3` + `Vercel SSO (302)` | protection Vercel active : poser un bypass (ci-dessous) ou lancer `--api-only` |
| `SKIP · auth.otp · Backend Development incomplet : variable JWT_PRIVATE_KEY absente` | configurer `JWT_PRIVATE_KEY` (et `JWKS`) sur le déploiement Development ; rien à corriger dans le code |
| `mediaJobs:create` en échec | le compte de test a déjà trop de jobs actifs : supprimer les jobs `e2e-p039-*` restants |

## Protection Vercel (frontend hébergé)

La Preview est derrière **Vercel Authentication**. Pour vérifier la page et son
bundle sans désactiver la protection :

1. Vercel → projet `kilingo` → **Settings → Deployment Protection →
   Protection Bypass for Automation** → *Generate*.
2. Stocker la valeur **hors du dépôt** et l'exporter :
   `export VERCEL_AUTOMATION_BYPASS_SECRET="…"`.
3. Relancer `bun run verify:preview` (sans `--api-only`).

Sans ce secret, l'étape `ui.frontend-heberge` est signalée `SKIP` et la
recette se termine en `3` : c'est un blocage déclaré, jamais un faux succès.

## Parcours navigateur locaux (6 décembre 2026)

En plus de la recette API, les parcours Playwright ci-dessous tournent sur le
build de production servi en local (`vite preview`, backend Development) avec
une **vraie session invitée** — aucun e-mail, aucune clé externe :

| Fichier | Ce qui est réellement exercé | État |
|---|---|---|
| `tests/e2e-local/profile.e2e.ts` | profil, édition du pseudo (3–20), objectif quotidien, préférences, focus de langue, isolation de deux invités | PASS |
| `tests/e2e-local/learning.e2e.ts` | recherche, fiche, favori persistant, ajout SRS, tirage, révision « Acquis », reprise après reload, 5 questions avec feedback et correction, score/XP réels | PASS |
| `tests/e2e-local/invite.e2e.ts` | lien réel, filleul rattaché et visible, code invalide, isolation des filleuls | PASS |
| `tests/e2e-local/ai.e2e.ts` | personnage + scénario, création de conversation, envoi, repli « IA indisponible », relecture serveur du fil | PASS (repli = `GROQ_API_KEY` absente) |
| `tests/e2e-local/media.e2e.ts` | quatre modules du Media Hub, bibliothèque/historique/favoris, fiche inconnue, aucune exception JS | PASS (intégrations externes non exercées) |
| `tests/e2e-local/premium.e2e.ts` | compte gratuit, configuration prestataire absente, checkout refusé sans clé, webhook non signé refusé | PASS (aucun paiement) |
| `tests/e2e-local/routes.e2e.ts` | 27 routes accessibles, contenu réellement rendu, aucune 404 | PASS |
| `tests/e2e-local/ui.e2e.ts` (connecté) | espace, découverte, mémoire et quiz sans débordement à 12 largeurs/émulations | PASS — deux défauts corrigés (en-tête à 320 px, badges du quiz) |

Le plafond de 10 nouvelles cartes/jour est prouvé dans
`tests/srs.integration.test.ts` (12 cartes éligibles → 10 tirées, puis 0) ;
la révocation est prouvée dans `tests/sessionsRevocation.integration.test.ts`
(propriétaire, autre compte, anonyme, jetons tournés).

**Invitations** : le produit n'a **aucune expiration** de lien ni de code.
Un code reste valable jusqu'à ce que le parrain atteigne 50 filleuls ; un
code malformé ou inconnu renvoie `invalid_referral`, et l'auto-parrainage
`self_referral` (`tests/referrals.integration.test.ts`). Ce n'est pas un
oubli de test : il n'existe pas de date d'expiration dans le schéma.

**Responsive connecté** : `tests/e2e-local/ui.e2e.ts` ouvre une vraie session
invitée à chaque largeur et vérifie l'absence de débordement sur l'espace,
la découverte, la mémoire et le quiz ; `tests/e2e-local/routes.e2e.ts`
parcourt les routes accessibles en 1280 px (les pages exigeant un identifiant
ou un rôle admin sont exclues).

**Résultats complets du 6 décembre** : `playwright test --config=playwright.local.config.ts --workers=4`
→ **71 PASS, 120 SKIP volontaires (projets non concernés), 1 FAIL nommé
`BLOCKED — OTP`** (envoi refusé faute de `FREEBUFF_EMAIL_OTP_API_KEY`, pas un
skip). `bun test` → **680 PASS, 2 SKIP, 0 FAIL**. `verify:preview` →
**15 PASS, 0 FAIL, 1 SKIP OTP**, code 3. `test:e2e:preview` →
**6 PASS, 1 FAIL OTP**, code 1 : le parcours email ne peut pas être vert sans
la clé fournisseur ; sur la Preview hébergée, le profil invité passe réellement
(édition, objectif, préférences, reload), et **deux contextes invités distincts
restent isolés** (11,7 s).

**Non testé sur appareil physique** : iPhone/Safari réels et installation PWA
sur l'écran d'accueil ; seuls Chromium et son émulation sont exercés. Les
intégrations Deezer/YouTube/TMDB, Groq (traduction, Whisper) et Lemon Squeezy
restent dépendantes de clés externes absentes.

## Limites connues

- Cette recette **API** ne clique pas dans l'interface hébergée : elle prouve
  que la page servie référence bien le backend Preview, mais pas les parcours
  visuels sur l'alias Vercel. Les parcours visuels sont couverts en local par
  les tests Playwright ci-dessus, pas sur la Preview hébergée.
- Le compte anonyme créé pour le test de propriété (`securite.proprietaire-job`)
  reste dans la base Preview : un par exécution, sans donnée métier.
- Le compte de test est **dédié** : la recette normalise l'état de l'expression
  témoin (favori et carte SRS) avant de mesurer, et le restaure ensuite. Les
  sessions `recordSession` s'accumulent (une par exécution, clé unique) sans
  jamais doubler l'XP.
- Aucun appel payant n'est déclenché : pas de téléchargement YouTube, pas de
  transcription, pas de traduction.
- La Preview et son backend doivent rester en place ; la recette ne déploie,
  ne seed et ne migre rien.

## État du déploiement Development (2026-12-06)

- `JWT_PRIVATE_KEY` et `JWKS` sont installés sur `whimsical-kookabura-560`
  (paire RSA 2048, PKCS8 + JWK public, correspondance vérifiée en signant puis
  en vérifiant un jeton avec le JWKS publié). Les sessions sont donc signées.
- **`FREEBUFF_EMAIL_OTP_API_KEY` reste absente** : `auth:signIn` refuse
  d'envoyer l'email (`... is not set: refusing to send OTP emails`). La recette
  classe ce cas « bloqué » (code 3). L'inscription email ne peut pas être
  validée tant que la clé n'est pas configurée dans ce même environnement.
- SRS : une carte naît en `new` et n'entre dans la file qu'après
  `drawNewCards` (plafond 10 nouvelles/jour). Avant ce correctif, les cartes
  naissaient en `learning` et le plafond quotidien ne s'appliquait jamais.
- Catalogue semé : **6 601 fiches, 30 langues**, agrégats recalculés. Le seed
  (`internal.slang.seed`, une langue par exécution) est un upsert idempotent ;
  `recomputeAggregates` ne supprime que des compteurs dérivés.
- Depuis que le catalogue existe, la recette exerce réellement découverte,
  favoris, SRS, parcours d'apprentissage et quota avec une identité invitée
  (`auth.session-invite`), et vérifie la révocation serveur à la déconnexion
  (`auth.deconnexion`) : 15 PASS / 0 FAIL / 1 SKIP quand seul l'email est
  bloqué.
- **Déconnexion** : `auth:signOut` de `@convex-dev/auth` 0.0.96 ne supprime
  rien si le jeton d'accès ne porte pas de claim `sessionId` (constaté : ni la
  session ni le jeton de rafraîchissement ne sont invalidés). `useAuth` appelle
  donc `sessions:revokeAll` (suppression des sessions + jetons de
  rafraîchissement du compte) avant de déconnecter le client. Le jeton d'accès
  déjà émis reste valide jusqu'à son `exp` (60 min) : propriété du JWT, sans
  contrôle de session par requête dans cette version.
- `convex dev` peut refuser le typecheck interne sur des `implicit any`
  préexistants (`mediaJobRun`, `mediaRetranslate`, `ovStudio`, `textTranslate`,
  `youtubePipeline`). `bun run typecheck` (le contrôle du dépôt) passe ; ces
  erreurs sont antérieures à cette mission et n'ont pas été masquées ici.
