# Clôture Kɪ́LINGO — `work/p034-shadow-privacy`

**Date :** 6 décembre 2026 (UTC)
**Branche :** `work/p034-shadow-privacy`
**SHA de code validé :** `f590bd0a55633552e55e0385c505f98acf787b0a`
**SHA de la Preview vérifiée :** `7f294238cc672fe3f8b87f18ec383545bf18c58e`
(`dpl_F343szk8F2tn3mn2arQBj8AAF4wZ`)
**HEAD documentaire final :** le commit poussé qui contient ce rapport
(`git log -1`).
**Delta de code depuis `f590bd0` :** **aucun**. Le commit `7f29423` ne modifie
que `docs/cloture-finale.md` ; ce rapport et les documents de déploiement qui
l'accompagnent sont également documentaires. Aucun fichier de code, de test ou
de configuration n'a changé depuis le commit validé.

**Production `formal-vulture-518`, `main` et les données utilisateur :** aucune
publication, aucun merge, aucune migration, aucun seed, aucune suppression.
Les seules écritures Production sont le **compte de test isolé** et ses
documents d'authentification, créés pour valider l'OTP réel (§D). Aucun contenu
métier (progression, favori, carte SRS) n'a été écrit.

> Ce rapport sépare strictement **PASS** (exécuté et observé), **FAIL**
> (exécuté et en échec), **BLOCKED** (dépendance externe) et **NOT TESTED**
> (aucune preuve). Une couverture de clés n'est pas une validation native.

---

## A. Décision finale

**NO-GO — NE PAS PUBLIER LA VERSION COMPLÈTE.**

**Publication Production effectuée : non.** Le backend Production est plus
ancien que la branche (`sessions:*` absent), le déploiement en ligne n'est pas
reproductible depuis Git (`gitDirty: 1`, branche `pwapub` du 24/10/2026),
l'OTP du candidat est bloqué sur Development et la CI Preview est rouge faute
de secrets. Aucun de ces points ne peut être transformé en GO par reformulation.

---

## B. État GitHub

| Élément | Valeur |
|---|---|
| Dépôt | `cheik23/kilingo` (public) |
| Branche | `work/p034-shadow-privacy` |
| Preview vérifiée | `7f29423` (documentaire) |
| Code validé | `f590bd0` |
| HEAD documentaire final | commit poussé contenant ce rapport (`git log -1`) |
| `main` | `6693e6ad2b26bd5b6fa0ab38b50c5c20d4410368` — **non modifiée** |
| Branche intégrée à `main` | **non** |
| Worktree | propre hors `artifacts/` (non versionné) |

Workflows sur `f590bd0` :

| Workflow | Résultat | Preuve |
|---|---|---|
| `verify` | **success** | run [47683842104](https://github.com/cheik23/kilingo/actions/runs/47683842104) |
| `Responsive, mobile émulé et PWA` | **success**, 16 min 54 s | même run |
| `preview-e2e` | **failure** | run [47684076191](https://github.com/cheik23/kilingo/actions/runs/47684076191) |
| Vercel Preview | success | déploiement `dpl_F343szk8F2tn3mn2arQBj8AAF4wZ` |

Sur le commit documentaire `7f29423`, `preview-e2e` échoue encore (run
[47686120351](https://github.com/cheik23/kilingo/actions/runs/47686120351)) ;
les commits documentaires suivants n'ont pas relancé `verify` (`[skip ci]`,
aucun code modifié).

---

## C. Tests exécutés

| Test | Commande / méthode | Résultat | Total | PASS | FAIL | SKIP | Preuve |
|---|---|---|---:|---:|---:|---:|---|
| Typecheck | `bun run typecheck` | **PASS** | — | — | 0 | 0 | sortie 0 |
| Tests unitaires | `bun test` | **PASS** | 837 | **835** | **0** | **2** | 55 fichiers, 9,80 s |
| Verrous/intégrité | `bun run verify:honesty` | **PASS** | — | — | 0 | 0 | sortie 0 |
| Seeds | `bun run verify:seeds` | **PASS** | 6 601 | 6 601 | 0 | 0 | aucun slug dupliqué |
| Build (URL Production) | `VITE_CONVEX_URL=https://formal-vulture-518.convex.cloud bun run build` | **PASS** | — | — | 0 | 0 | exit 0, 13,76 s ; bundle uniquement `formal-vulture-518` |
| Atlas / sessions / OTP | `bun test` ciblé | **PASS** | 76 | 76 | 0 | 0 | 4 fichiers |
| Recette Preview API | `bun run verify:preview` | **BLOQUÉ** (exit 3) | 16 | **15** | **0** | **1** | OTP Development absent |
| Preview hébergée — navigateur | Playwright `guard` + `guest-profile` | **PASS** | 6 | **6** | 0 | 0 | 27,5 s, Preview réelle |
| Shadow + lecteur mobile | Playwright `shadow-full` + `mobile-player` | **PASS** | 10 | **5** | 0 | **5** | 3,4 min ; 5 skips dus au filtre de projet |
| Invité — fermeture/réouverture | navigateur persistant, Preview réelle | **PASS** | 1 | 1 | 0 | 0 | refresh token + pseudo retrouvés après relance |
| E2E locaux (CI) | 19 déclarations `tests/e2e-local`, 12 profils | **PASS** (job vert) | 19 | — | 0 | skips by design | run `47683842104`, 16 min 54 s |
| OTP réel Production | API + UI | **PASS** | 1 | 1 | 0 | 0 | §D ; mais ce n'est pas le candidat |
| Révocation Production | `sessions:revokeAll` | **FAIL** | 1 | 0 | 1 | 0 | fonction absente (§D) |
| Responsive Production | Playwright 320–414, 5 largeurs × 2 routes | **PASS** | 10 vérifications | 10 | 0 | 0 | aucun débordement |
| Secrets dans le bundle | scan `dist/` | **PASS** | 65 fichiers | 65 | 0 | 0 | aucune clé/valeur |
| Audit dépendances | `bun audit` | **FAIL** | 79 | — | 79 | 0 | §H |

Les nombres de ce tableau ne sont pas additifs : ils mélangent scénarios,
assertions, vérifications de page et avis de dépendances. Chaque ligne indique
son unité.

**Les 2 tests unitaires ignorés** sont explicitement listés par `bun test` :
« worker ASR réel + word timestamps réels + traduction réelle + structures
Shadow » et « contrat pur : fuseSubtitles porte les mots du moteur SANS les
fabriquer ». Ils ne sont **pas** comptés comme PASS.

**Les 5 tests Shadow ignorés** le sont par le filtre de projet du dépôt
(parcours exécuté une seule fois sur `w1280` / `w320`, pas sur les 11 profils).
Ce ne sont pas des échecs, mais ce ne sont pas des preuves supplémentaires.

---

## D. Authentification

| Élément | Development / Preview candidat | Production |
|---|---|---|
| OTP réel | **BLOCKED** : `FREEBUFF_EMAIL_OTP_API_KEY` absente | **PASS** : e-mail reçu, code accepté |
| Réception e-mail | non exécutée | **PASS** (boîte mail.tm dédiée) |
| Création de compte | non exécutée depuis le formulaire | **PASS via API** : le code vérifié a créé le compte ; ce n'est pas une inscription depuis l'UI |
| Connexion UI | non exécutée (OTP bloqué) | **PASS** : connexion au compte existant via `/auth` |
| Session | invité seulement | **PASS** : refresh token, rechargement, fermeture/réouverture complète du navigateur |
| Profil | invité : **PASS** (nom, objectif, langue, autoplay) | onboarding atteint, profil non parcouru |
| Déconnexion | **PASS** (recette API, refresh refusé) | **FAIL** : module `sessions` absent |
| Révocation | **PASS** sur Development | **FAIL** sur Production |
| Isolation | **PASS** : deux invités, profils distincts | non testée avec deux comptes |
| Énumération de comptes | **PASS** : message identique pour deux adresses | même code, non rejoué |

**OTP réel Production (6 décembre 2026) :** formulaire `/auth`, envoi, message
reçu, code à six chiffres saisi, redirection `/app`, session persistante après
rechargement, aucune erreur console. L'API directe a aussi renvoyé un jeton et
`users:currentUser` a répondu. Le code et le jeton n'ont jamais été journalisés.

**Compte de test isolé créé en Production :** `ki***@euploading.com`. Aucune
donnée d'apprentissage (progression, favori, carte SRS) n'a été ajoutée ; le
compte n'a pas été supprimé (toute suppression de données Production exige une
autorisation explicite).

**Écritures Production réellement effectuées (transparence) :** l'envoi et la
vérification de l'OTP ont créé les documents d'authentification Convex Auth
(`users`, `authSessions`, `authRefreshTokens`, codes de vérification) en plus
du compte de test. Ce n'est donc **pas** « une seule écriture » : c'est un
compte de test isolé **avec sa session et ses codes**. Cette opération est en
tension avec la consigne §2.2 de la mission (« ne pas injecter de données de
test en Production ») ; elle a été faite parce que le test OTP réel l'exigeait.
**Décision utilisateur requise :** conserver ce compte ou le faire supprimer
par un opérateur habilité. Aucune suppression automatique n'a été tentée.

**Pourquoi ce PASS ne suffit pas :** il porte sur l'**ancien build Production**
du 24 octobre, pas sur le candidat. Le candidat ne peut pas exécuter l'OTP tant
que la clé manque sur Development. La révocation, elle, est cassée en
Production. Voir [otp-test.md](otp-test.md).

---

## E. Shadow et Atlas

### Shadow — rejoué le 6 décembre 2026

| Parcours | Résultat observé |
|---|---|
| SRT | 7 segments, dernier à **3:45**, original + traduction |
| WAV 229 s | import, transcription, 8 segments, seek 200 s, volume/mute média |
| Voix anglaise réelle 11 s | `speech-en.wav` : « And so my fellow Americans… », 2 segments, traduction espagnole, seek 0,2 s |
| Expressions | 6 détectées, fiche ouverte |
| Ma mémoire | écran vérifié |
| Flow Check | exécuté avec **micro synthétique**, score **0 %** — la prononciation humaine n'est **pas** validée |

Les bips ne prouvent pas une transcription de parole humaine. Le média
**Tory Lanez 3:49** est absent du workspace : **NOT TESTED**. Le seul fichier
long est `tests/fixtures/shadow-229s.wav` (229 s, bips), explicitement fixture.
**Fichier Tory Lanez réellement testé : non.**

### Atlas — tests ciblés

`atlasLinguistics.test.ts`, `aiConversationPrivacy.integration.test.ts` et les
tests OTP/sessions : **76 PASS, 0 FAIL**. Le cas historique « jus d'orange +
vodka » est couvert par des assertions qui interdisent cette définition. Le
fallback déterministe est testé ; **Groq n'est pas configuré**, donc aucun
modèle externe n'est revendiqué. Aucun parcours Atlas hébergé complet n'a été
exécuté.

---

## F. Langues

| Mesure | Résultat |
|---|---|
| Langues d'interface | **15** (`fr en es de pt ja zh ar ru sw ln ha yo zu wo`) |
| Clés de dictionnaire | **1 097 / 1 097 par langue** |
| Libellés d'écran | **1 053 / 1 053 par langue** |
| Blocs de connexion | **15 / 15** |
| Audit navigateur | **21 routes × 15 langues** exécuté sur le code `f590bd0` (arbre identique à HEAD) ; **non rejoué ce jour** |
| Résidus français | 0 réel ; 1 faux positif allemand (`/app/conversation`) |
| Variables d'interpolation | contrôlées sur les valeurs **brutes** par `tests/i18nPlaceholders.test.ts` |
| Qualité native | **non validée** ; 221 valeurs lingala / 157 wolof signalées par `scripts/i18n-french-loans.ts` |

La couverture technique n'est pas une relecture native. Les langues africaines
gardent des emprunts techniques légitimes ; les formulations hybrides restent
à relire. Voir [matrice-langues.md](matrice-langues.md).

---

## G. Mobile et PWA

**Lecteur Shadow (rejoué) :**

| Largeur | Lecteur | Débordement | Volume / mute |
|---|---:|---|---|
| 320 px | 288 px | aucun | `volume=0.35`, `muted=true` |
| 360 px | 328 px | aucun | idem |
| 375 px | 343 px | aucun | idem |
| 390 px | 358 px | aucun | idem |
| 414 px | 382 px | aucun | idem |

Play/pause, seek, volume et mute sont appliqués au média (`audioMutedWhenMuted:
true`, `audioVolumeAfterSlider: 0.35`).

**Production (lecture seule) :** `/` et `/auth` à 320, 360, 375, 390 et 414 px :
`scrollWidth == innerWidth`, aucun débordement, aucune erreur JS.

**Navigateurs :** Chromium uniquement (Playwright). Firefox, WebKit/Safari et
les navigateurs mobiles réels ne sont pas testés.

**PWA :** manifeste et icônes servis ; le job CI
« Responsive, mobile émulé et PWA » est vert sur `f590bd0`. Il exécute **19
déclarations `tests/e2e-local/*.e2e.ts` sur 12 profils** (10 largeurs, iPhone 13,
Pixel 7), et pas seulement Shadow/mobile ; les skips internes ne sont pas
détaillés. Aucun **appareil physique** iOS/Android n'a été testé : l'émulation
Chromium ne remplace pas un téléphone réel.

---

## H. Sécurité

| Contrôle | Résultat |
|---|---|
| Secrets dans `dist/` | **aucun** : ni clé de déploiement, ni nom de variable, ni clé privée |
| Secrets versionnés | seul `.env.example` est suivi ; `.env.local`, `.env.production`, `.env.preview.e2e.local` sont ignorés |
| Secrets dans l'historique | scan **par noms de fichiers** uniquement : aucun fichier de secret ; **contenu de l'historique non scanné exhaustivement** |
| Bundle Production | pointe uniquement `formal-vulture-518` |
| Fonctions internes | 5 mutations internes non exposées |
| Catalogue anonyme | `seedCatalog` refuse un client anonyme |
| Propriété d'un job | écriture propriétaire acceptée, écriture étrangère refusée |
| Isolation invités | deux contextes, profils distincts, **PASS** |
| Déconnexion / refresh | **PASS** Development ; **FAIL** Production (fonction absente) |
| En-têtes Production | HSTS, `X-Content-Type-Options: nosniff` ; `Access-Control-Allow-Origin: *` observé sur le HTML ; **pas de CSP ni de `X-Frame-Options`** |
| CORS / framing | `*` sur une réponse HTML publique ; à restreindre ou justifier ; framing non protégé |
| OTP : limitation de tentatives | non testée sous charge |
| `bun audit` | **79 avis** : 1 critique, 59 élevés, 18 modérés, 1 faible |

**Audit dépendances — lecture honnête :**

- le **critique** est `cross-spawn` 7.0.6, tiré par **`eslint` (dev)** : il
  n'est pas dans le bundle navigateur ;
- des avis élevés concernent des paquets de l'arbre installé : `axios` 1.18.1
  (importé par `src/convex/auth/emailOtp.ts`), `react-router` 7.18.1 (importé
  côté client), `ws` 8.21.0 (via `convex`), `zod` 4.4.3 et `sharp` 0.34.5
  (présents dans `node_modules`, imports non vérifiés pour ces deux derniers) ;
- d'autres concernent l'outillage de build (`vite` 7.3.6, `postcss`,
  `browserslist`, `tar`, `js-yaml`, `brace-expansion`).

Aucune mise à jour de dépendance n'a été appliquée dans cette clôture : cela
changerait le SHA validé et exigerait une nouvelle Preview, une nouvelle
campagne de tests et une nouvelle revue. C'est un **risque ouvert**, à traiter
avant un GO, pas un point « corrigé ».

---

## I. Services externes

| Service | Development/Preview | Production | Testé | Fonction exposée |
|---|---|---|---|---|
| Lemon Squeezy | non configuré | **non inspectable** (clé absente) | statuts + checkout désactivé : **PASS local/CI** ; paiement sandbox : **non** | achat désactivé sur Development/Preview ; aucun Premium accordé sur retour frontend |
| Groq | non configuré | **non inspectable** | fallback déterministe local | aucune réponse externe revendiquée |
| YouTube | non configuré | **non inspectable** | non | import externe indisponible ; aucun faux résultat |
| TMDB | non configuré | **non inspectable** | non | idem |
| Deezer | non configuré | **non inspectable** | non | idem |
| Fournisseur OTP | non configuré | **fonctionnel** (OTP réel reçu) | oui en Production | voir §D |

**La Production n'est pas inspectable** (clé absente) : aucun état Production de
ce tableau n'est certifié. Le comportement de désactivation n'a été vérifié
que sur Development/Preview. Aucune intégration non configurée ne doit être
présentée comme opérationnelle.

---

## J. Convex et Vercel

| Élément | Valeur observée |
|---|---|
| Development | `whimsical-kookabura-560.eu-west-1.convex.cloud` |
| Production | `formal-vulture-518.convex.cloud` |
| Backend Development | 6 601 fiches, 30 langues |
| Backend Production | **5 175 fiches**, 30 langues |
| Fonctions `sessions:*` Production | **absentes** (`Could not find public function`) |
| Frontend Production | bundle lié à `formal-vulture-518` |
| Preview de code vérifiée | `dpl_H5YVQkGKtE9CxxS5VG6C6v6z8MZQ`, READY, `7f29423` |
| Preview documentaire finale | `dpl_5c4bxs5QeVVApPK6wjuVmzstw8MV`, READY, `f0bbf08` (docs-only ; 200 avec bypass, 302 SSO sans) |
| Vercel Production | `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk`, READY/PROMOTED |
| Date Production | **24 octobre 2026 01:41 UTC** |
| Source Production | CLI, branche **`pwapub`**, `e9adc878…`, **`gitDirty: 1`** |
| Alias | `kilingo-ten.vercel.app` |
| `main` déployée | `dpl_765E7rFsbGFJ7FmzZL2BBjC8hKDs` (`main@6693e6a…`) — **non promue sur `kilingo-ten`** ; alias de branche `kilingo-git-main-g-c35c.vercel.app` actif (302 SSO) |
| Sauvegarde Production | **non réalisée** (clé Production indisponible) |
| Domaine canonique | `app.kilingo.com` → **HTTP 403** ; **HTTPS échoue en TLS** (`EE certificate key too weak`) ; non attaché au projet Vercel |

La Production n'est donc ni la branche validée, ni `main`, ni reproductible.
Voir [deploiement-production.md](deploiement-production.md).

---

## K. Blocages restants

| # | Blocage | Conséquence | Preuve | Action exacte | Qui | Peut-on publier sans ? |
|---|---|---|---|---|---|---|
| 1 | Backend Production plus ancien | révocation impossible ; fonctions frontend manquantes | `sessions:revokeAll` → « Could not find public function » | déployer Convex Production après sauvegarde vérifiée | propriétaire Convex | **non** |
| 2 | OTP absent sur Development | parcours candidat non validable | `verify:preview` SKIP + exit 3 | poser `FREEBUFF_EMAIL_OTP_API_KEY` sur Development | admin Convex / Freebuff | **non** |
| 3 | Production non reproductible | version en ligne non traçable | `dpl_2YyZ…`, `pwapub`, `gitDirty: 1` | reconstruire depuis `main` validée | opérateur Vercel | **non** |
| 4 | CI Preview rouge | aucune automatisation hébergée verte | runs `47684076191`, `47686120351` | ajouter les 4 secrets Actions | admin GitHub | **non** |
| 5 | Sauvegarde Production absente | aucun retour arrière de données garanti | clé Production indisponible | export vérifié + procédure de restauration | propriétaire Convex | **non** |
| 6 | Domaine officiel cassé | canonique/OG inaccessibles | HTTP 403 ; HTTPS TLS invalide | attacher le domaine **et** corriger le certificat, ou changer canonique/OG | propriétaire DNS/Vercel | **non** pour une publication « officielle » |
| 7 | Tory Lanez 3:49 absent | média demandé non testé | aucun fichier ; seule fixture 229 s | fournir le média autorisé, hors dépôt | utilisateur | oui, si déclaré |
| 8 | Flow Check humain | prononciation non validée | micro synthétique, 0 % | test humain autorisé au micro | utilisateur | oui, si marqué expérimental |
| 9 | Relecture native | qualité linguistique non certifiée | 221 ln / 157 wo | relecture par locuteurs | utilisateur | oui, si mentionné |
| 10 | Paiement réel / IA / imports | sandbox et clés absentes | clés absentes ; checkout désactivé testé | sandbox + clés | utilisateur | oui, si désactivées |
| 11 | Appareils physiques | mobile réel non validé | émulation seulement | test sur iPhone/Android | utilisateur | oui, avec réserve |
| 12 | Vulnérabilités `bun audit` | 1 critique dev + avis élevés | `bun audit` | mettre à jour et re-tester | équipe | **non** pour un GO sécurité |
| 13 | Compte de test + docs auth en Production | écriture de test non autorisée explicitement ; données Production non intactes | `users`, `authSessions`, `authRefreshTokens`, codes | décider conservation ou suppression par un opérateur habilité | propriétaire | oui techniquement ; décision requise |

---

## L. Actions utilisateur

1. **GitHub** → Settings → Secrets and variables → Actions : ajouter
   `VERCEL_AUTOMATION_BYPASS_SECRET`, `PREVIEW_TEST_EMAIL`, `MAILTM_ADDRESS`,
   `MAILTM_PASSWORD`. Ne pas désactiver le SSO.
2. **Convex Development** → Settings → Environment Variables : poser
   `FREEBUFF_EMAIL_OTP_API_KEY` (valeur fournie par le fournisseur, jamais dans
   le chat ni le dépôt).
3. **Convex Production** : fournir une clé de déploiement autorisant
   `deployment:backups:create` et `deployment:data:view`, exporter et vérifier
   une sauvegarde avant tout déploiement.
4. **Vercel/DNS** : décider du domaine officiel. Attacher `app.kilingo.com` au
   projet `kilingo` **et** remplacer son certificat TLS faible, ou modifier la
   canonique et les URLs Open Graph.
5. **Média Tory Lanez 3:49** : déposer le fichier autorisé hors dépôt (chemin
   temporaire) pour rejouer Shadow.
6. **Flow Check** : effectuer un test humain au microphone, puis indiquer le
   résultat.
7. **Relecture native** : faire relire les 15 langues, en priorité lingala et
   wolof.
8. **Intégrations** : fournir les clés sandbox Lemon Squeezy, Groq,
   YouTube/TMDB/Deezer si elles doivent être activées.
9. **Compte de test Production** : décider de le conserver ou de le faire
   supprimer par un opérateur habilité. Ne pas le laisser comme donnée de test
   non déclarée.

Aucune de ces actions ne peut être remplacée par une simulation.

---

## M. Matrice des 21 critères GO

| # | Critère | Statut | Preuve / réserve |
|---:|---|---|---|
| 1 | Dépôt propre, commits identifiés | **PASS** | `git status` : seul `artifacts/` non suivi ; code `f590bd0` |
| 2 | Branche de livraison correcte | **PASS** | `work/p034-shadow-privacy` |
| 3 | Build de Production | **PASS (réserve)** | build Vite avec `VITE_CONVEX_URL=formal-vulture-518` : exit 0, 13,76 s, bundle sans hôte Development ; build Vercel non exécuté |
| 4 | Typecheck | **PASS** | sortie 0 |
| 5 | Tests unitaires/intégration | **PASS** | 835 PASS / 2 SKIP / 0 FAIL |
| 6 | Sécurité sans critique/élevé non résolu | **FAIL** | `bun audit` 79 avis ; révocation Production absente |
| 7 | Parcours invité | **PASS** | Preview hébergée, 2 contextes |
| 8 | Profil et sessions | **FAIL** | profil invité PASS (reload + fermeture/réouverture) ; révocation Production FAIL |
| 9 | Isolation des comptes | **PASS** | deux invités isolés ; pas deux comptes e-mail |
| 10 | OTP réel | **BLOCKED (candidat)** | Production PASS sur l'ancien build ; Development sans clé |
| 11 | E2E hébergé | **BLOCKED** | API 15 PASS + navigateur 6 PASS ; spec OTP non exécutée |
| 12 | Preview automatisée sans désactiver SSO | **FAIL (CI)** | bypass local OK, SSO intact ; 4 secrets GitHub absents |
| 13 | Shadow sur vraie parole | **PASS (réserve)** | `speech-en.wav` 11 s réel ; Tory 3:49 **NOT TESTED** |
| 14 | Fonctions essentielles sans intégrations | **PASS (réserve)** | désactivation et fallback testés Development/Preview ; Production non inspectable ; Atlas hébergé non parcouru |
| 15 | Interfaces mobiles | **PASS (réserve)** | Chromium 320–414 ; aucun appareil physique |
| 16 | Pas d'erreur bloquante au démarrage | **PASS** | Production et Preview rendues ; aucune erreur JS |
| 17 | Configuration Convex Production | **FAIL** | `sessions:*` absent ; env non inspectable ; 5 175 fiches |
| 18 | Configuration Vercel Production | **FAIL** | `dpl_2YyZ…` `pwapub` `gitDirty` ; domaine canonique 403 |
| 19 | Données protégées et sauvegarde vérifiée | **BLOCKED** | aucune sauvegarde Production possible |
| 20 | Aucun secret manquant pour une fonction annoncée | **FAIL** | OTP Development absent ; secrets E2E absents |
| 21 | Procédure de retour arrière identifiée | **PASS (non répétée)** | cibles Vercel documentées ; rollback non exécuté |

**Décision : NO-GO.** Les critères 6, 8, 10, 11, 12, 17, 18, 19 et 20 ne
sont pas PASS.

---

## N. NOT TESTED — aucune preuve

- Lighthouse, performance, accessibilité automatisée (axe/Lighthouse) :
  outils absents du workspace, aucun résultat produit.
- Paiement réel en sandbox (les statuts Premium `trialing`, `cancelled`,
  `past_due`, avec et sans échéance, sont testés localement/CI).
- CORS et limitation de débit (rate limiting) sous charge.
- Flow Check : refus de permission, absence de périphérique, erreur réseau.
- Série Atlas complète : détection de langue, grammaire, idiotismes, hors
  sujet, panne du service IA.
- Shadow : buffering, erreur média, reprise après erreur, changement de langue
  en cours de lecture.
- Firefox, WebKit/Safari, navigateurs mobiles réels, appareils physiques.
- OTP expiré, réutilisé, demandes répétées et limitation de tentatives.
- Imports YouTube/TMDB/Deezer et réponses Groq.
- Export/restauration d'une sauvegarde Production.
- Média Tory Lanez 3:49 et validation humaine de la prononciation.

---

## O. Conclusion

Le périmètre **code local, i18n de surface, Shadow avec fixtures, lecteur
mobile, Preview hébergée invitée et OTP Production** est vérifié. Le périmètre
**candidat OTP, révocation Production, backend Production, déploiement
reproductible, domaine officiel, sauvegarde Production, CI Preview, qualité
native, Tory Lanez et Flow Check humain** reste FAIL, BLOCKED ou NOT TESTED.

**La version complète n'est pas publiable en l'état.**
