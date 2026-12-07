# Clôture Kɪ́LINGO — `work/p034-shadow-privacy`

**Date :** 7 décembre 2026 (UTC)
**Branche :** `work/p034-shadow-privacy`
**Candidat de code final :** `85e2068092b5920d072d8d2c8257596dd79ab0cd`
(`vercel.json` uniquement ; code applicatif identique à `1cfb67a`,
lui-même identique à `853d19a` hors test)
**SHA de code précédemment validé :** `f590bd0a55633552e55e0385c505f98acf787b0a`
**HEAD documentaire :** le commit poussé qui contient ce rapport (`git log -1`).
**Preview vérifiée :** `https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`
(build **testé** : `last-modified` 7 décembre 03:51:32 UTC, `deployment_status` sur
`85e2068` ; l'alias a depuis reconstruit les commits documentaires à 04:28:27,
avec un code applicatif identique).
**`main` :** `6693e6ad2b26bd5b6fa0ab38b50c5c20d4410368` — **non modifiée**.
**Décision :** **NO-GO** — aucune publication Production, aucun merge, aucun
déploiement Convex Production, aucune écriture de données Production.

> Ce rapport sépare strictement **PASS** (exécuté et observé), **FAIL**
> (exécuté et en échec), **BLOCKED** (dépendance externe) et **NOT TESTED**
> (aucune preuve). Un test ignoré n'est jamais compté comme réussi.

---

## A. Ce qui a changé depuis `ffa2eff`

1. **Dépendances sécurisées** : `bun audit` passe de **79 avis** (1 critique,
   59 élevés, 18 modérés, 1 faible) à **0** ; `npm audit` passe de **6 avis**
   supplémentaires (2 élevés, 4 modérés, chaîne `ai`/`undici` propre à l'arbre
   npm utilisé par Vercel) à **0**. Détail en §H.
2. **`package-lock.json` réellement utilisable** : `npm ci` échouait
   historiquement (lockfile désynchronisé, Playwright absent). Il est
   régénéré et `npm ci` installe **499 paquets** sans erreur.
3. **Vercel installe depuis le lockfile exact** : `installCommand` passe de
   `npm install` à `npm ci` (`85e2068`). La Preview est donc reproductible
   depuis Git, comme CI qui utilise `bun install --frozen-lockfile`.
4. **Course corrigée dans le test invité hébergé** : la case « Lecture
   automatique » est pilotée par la requête serveur ; le test rechargeait
   avant le retour de la mutation. L'assertion attend désormais la bascule
   effective avant le reload (assertion renforcée). Vérifié **4/4** sur deux
   répétitions.
5. **Faits corrigés** (voir §D, §J) :
   - `sessions:revokeAll` existe et est protégé ; `sessions:revoke` et
     `sessions:listMine` **n'ont jamais existé** dans le candidat et ne sont
     appelés nulle part. Les sondes Production précédentes interrogeaient des
     fonctions inexistantes : ce n'est pas une régression produit.
   - `app.kilingo.com` ne pointe **pas** vers Vercel : deux enregistrements A
     AWS, HTTP 403, certificat **auto-signé expiré** (`My Company Ltd`).
   - La clé Convex disponible est **Development** et n'a ni
     `deployment:backups:create` ni `deployment:env:view` : la sauvegarde est
     impossible même sur Development, a fortiori sur Production.

Commits de cette passe :

| Commit | Contenu |
|---|---|
| `853d19a` | dépendances + overrides + les deux lockfiles |
| `1cfb67a` | attente de persistance dans le test invité hébergé |
| `85e2068` | `npm ci` dans `vercel.json` |

Aucun force push. `main` n'a pas bougé. Aucun secret n'est écrit dans ce
document.

---

## B. État GitHub et workflows

| Élément | Valeur |
|---|---|
| Dépôt | `cheik23/kilingo` |
| Branche | `work/p034-shadow-privacy` |
| HEAD poussé | `e0e729a` (dernier commit entièrement vérifié) + successeurs documentaires |
| `main` | `6693e6a…` — non modifiée, aucune PR ouverte |
| Worktree | propre hors `artifacts/` non versionné |

| Workflow | Résultat | Preuve |
|---|---|---|
| `verify` (`f590bd0`) | **success** | run 47683842104 |
| `verify` (`853d19a`, `1cfb67a`) | **cancelled** par la concurrence (push suivant) | — |
| `verify` (`03298ff`) | **success** — job `verify` ✅ **et** job « Responsive, mobile émulé et PWA » ✅ | run 47746144849 (**312 exécutions** : 16 fichiers × 12 profils, 17 min) |
| `verify` (`e0e729a`, HEAD livré) | **success** — les deux jobs ✅ | run 47749779248 |
| `preview-e2e` (`853d19a`) | **failure** | run 47743715732 |
| `preview-e2e` (`1cfb67a`) | **failure** | run 47744752643 |
| `preview-e2e` (`85e2068`) | **failure** | run 47745157891 |

Les `preview-e2e` échouent toujours pour la **même** raison, et ce n'est **pas**
l'absence de secrets : l'étape 7 « Vérifier la disponibilité des secrets CI »
est **success** (4/4 présents sur chaque run), et l'étape 9 exécute réellement
Playwright (32–37 s, contre 0 s pour une étape qui ne fait qu'un `echo`). Les
étapes 8 et 9 échouent sur le **même** point : la clé OTP absente du backend
Development. L'étape 8 sort en code 3 sur le SKIP ; l'étape 9 exécute la suite et échoue
sur le seul test OTP. Le workflow n'a pas été neutralisé.

---

## C. Tests exécutés sur le candidat `85e2068`

| Test | Commande | Résultat | Chiffres |
|---|---|---|---|
| Typecheck | `bun run typecheck` | **PASS** | exit 0 |
| Tests unitaires/intégration | `bun test` | **PASS** | 837 tests, **835 PASS / 2 SKIP / 0 FAIL**, 55 fichiers, 10,41 s |
| Invariants | `bun run verify:honesty` | **PASS** | exit 0, 6 601 fiches, 6 601 slugs |
| Build Production | `VITE_CONVEX_URL=…formal-vulture-518… bun run build` | **PASS** | exit 0, 15,72 s, 65 fichiers, 1 fichier avec l'hôte Production, **0** hôte Development |
| Audit bun | `bun audit` | **PASS** | **0 avis** (574 paquets) |
| Audit npm | `npm audit` (lockfile) | **PASS** | **0 avis** |
| Installation npm | `npm ci` (répertoire isolé) | **PASS** | 499 paquets, 16 s |
| Recette API hébergée | `bun run verify:preview` | **BLOQUÉ** (exit 3) | 16 contrôles : **15 PASS / 0 FAIL / 1 SKIP** |
| Preview hébergée — navigateur | `bun run test:e2e:preview` | **6 PASS / 1 ÉCHEC (OTP, cause externe)** | 7 tests ; l'OTP s'arrête au refus du backend. En CI, l'étape s'exécute aussi (32 s) et échoue sur ce même test.

Les **2 tests ignorés** sont les mêmes qu'avant : « worker ASR réel + word
timestamps réels + traduction réelle » et « contrat pur : fuseSubtitles porte
les mots du moteur SANS les fabriquer ». Ils ne sont pas comptés PASS.

**Rejoué par la CI sur le candidat :** le job « Responsive, mobile émulé et
PWA » du run 47746144849 a réexécuté **312 tests** (16 fichiers `tests/e2e-local`
× 12 profils) avec l'arbre de dépendances du candidat — **success**. Cela
couvre les parcours locaux Shadow, mobile émulé et PWA hors ligne sur le
nouvel arbre, et lève la réserve « non rejoué » de l'audit.

**Restent non rejoués ce jour :** parcours Shadow/Atlas **hébergé**, captures
320–414 px, campagne 21 routes × 15 langues, appareils physiques. Leurs
preuves restent celles de `f590bd0`.

---

## D. Authentification et sessions

| Élément | Candidat (Development/Preview) | Production |
|---|---|---|
| `sessions:revokeAll` | **PASS** — existe (`src/convex/sessions.ts`), appelé par `use-auth.ts` | **FAIL** — module absent du backend déployé |
| `sessions:revoke` | **absent du produit** — aucune référence, aucun appel | **absent** (sonde sans objet) |
| `sessions:listMine` | **absent du produit** — aucune référence, aucun appel | **absent** (sonde sans objet) |
| Protection | `getAuthUserId` ; anonyme → `revoked: 0`, aucune session touchée | — |
| Révocation des refresh tokens | **PASS** — `auth.deconnexion` : session supprimée, refresh refusé | non testable (fonction absente) |
| Déploiement Development | `sessions.js:revokeAll` présent dans `function-spec` (299 fonctions), backend `20261204T222512Z-949806f864d2` | — |
| OTP réel | **BLOQUÉ** — `FREEBUFF_EMAIL_OTP_API_KEY` absente (SKIP explicite de la recette) | **PASS** le 6/12 sur l'**ancien** build, pas sur le candidat |
| Invité : session, profil, reload | **PASS** (recette API + navigateur) | — |
| Isolation de deux invités | **PASS** (test navigateur, 2 contextes) | — |
| Énumération de comptes | **PASS** (message identique, deux adresses) | non rejoué |

**Correction factuelle importante.** Les clôtures précédentes présentaient
`sessions:revoke` et `sessions:listMine` comme « manquants en Production ».
Ces fonctions n'existent pas dans le code du candidat et ne sont appelées par
aucun écran. Seule `sessions:revokeAll` est requise par le frontend ; c'est
elle qui manque en Production. Le blocage reste réel, mais son périmètre est
plus étroit qu'annoncé.

**OTP Development :** la recette renvoie un SKIP explicite, ce qui prouve que
le backend Development ne peut pas envoyer d'e-mail. La clé Convex disponible
n'autorise pas `deployment:env:view` : la présence de la variable ne peut pas
être listée directement, seulement déduite du SKIP. Aucun code n'a été émis et aucun
compte n'a été créé ; le navigateur a bien demandé un code, refusé par le
backend.

**Production :** aucun test OTP n'a été relancé ce jour ; le compte de test
`ki***@euploading.com` et ses documents d'authentification sont conservés tels
quels. Aucune suppression n'a été tentée (décision propriétaire).

---

## E. Shadow et Atlas

Preuves conservées de la clôture du 6 décembre sur `f590bd0` (arbre
applicatif identique) :

| Parcours | Résultat |
|---|---|
| SRT | 7 segments, dernier à 3:45, original + traduction |
| WAV 229 s | import, transcription, 8 segments, seek 200 s, volume/mute |
| Voix anglaise réelle 11 s | `speech-en.wav`, 2 segments, traduction espagnole |
| Expressions | 6 détectées |
| Flow Check | micro **synthétique**, 0 % — prononciation humaine **non validée** |
| Tory Lanez 3:49 | **NOT TESTED** (média absent) |

Les tests unitaires Shadow/Atlas font partie des 835 PASS. Le parcours
navigateur hébergé n'a pas été rejoué ce jour ; il n'est pas revendiqué comme
preuve du jour.

---

## F. Langues

Inchangé : 15 langues, 1 097 / 1 097 clés, 1 053 / 1 053 libellés, 15 / 15
blocs de connexion. Aucun fichier i18n n'a été modifié par cette passe.
Qualité native **non validée** (221 valeurs lingala / 157 wolof signalées).
Voir [matrice-langues.md](matrice-langues.md).

---

## G. Mobile et PWA

Preuves du 6 décembre conservées : lecteur Shadow 320/360/375/390/414 px sans
débordement, volume/mute appliqués ; `/` et `/auth` Production sans
débordement ; job CI responsive vert sur `f590bd0`. Aucun appareil physique
iOS/Android testé. Le job CI responsive a bien réexécuté **312 tests** (16
fichiers × 12 profils, mobile émulé inclus) sur le candidat ; les captures
manuelles 320–414 px et les appareils physiques n'ont pas été refaits.

---

## H. Sécurité et dépendances

### Avant / après

| Mesure | Avant | Après |
|---|---:|---:|
| `bun audit` | 79 (1 critique, 59 élevés, 18 modérés, 1 faible) | **0** |
| `npm audit` (arbre Vercel) | 6 (2 élevés, 4 modérés) | **0** |
| Critique affectant un composant de Production | `cross-spawn` (dev, via eslint) | **aucun** |
| `npm ci` | échouait (lockfile désynchronisé) | **499 paquets OK** |

### Mises à jour appliquées

| Paquet | Avant | Après (bun / npm) | Portée |
|---|---|---|---|
| `axios` | 1.18.1 | 1.22.0 / 1.20.0 | action Convex `auth/emailOtp.ts` |
| `follow-redirects` | 1.16.0 | 1.16.3 | dépendance d'`axios` |
| `react-router` | 7.18.1 | 7.18.7 | client |
| `zod` | 4.4.3 | 4.6.7 / 4.6.6 | client/validation |
| `vite` | 7.3.6 | 7.3.8 | build |
| `ws` | 8.21.0 | 8.23.0 (override) | `convex` épingle `8.21.0` |
| `sharp` | 0.34.5 | 0.35.5 (override) | tests PWA uniquement |
| `tar` | 7.5.22 | 8.0.2 (override) | postinstall `onnxruntime-node` |
| `cross-spawn` | 7.0.6 | 7.1.1 (override) | eslint (dev) |
| `postcss`, `nanoid`, `source-map-js`, `brace-expansion`, `js-yaml`, `browserslist` | versions vulnérables | minimales sûres | build/lint |
| `minimatch` | 10.2.5 (typescript-eslint) | 11.0.10 (override ciblé) | lint (dev) |
| `@vly-ai` → `zod` / `ai` | zod 3.25.76, ai 5.0.296 | zod 4.6.6, ai 5.0.222 | plugin Vite de build |

### Justifications techniques

- **`ws`** : `convex` épingle `ws@8.21.0` exactement. L'application n'importe
  pas `ws` (le navigateur utilise `WebSocket`) ; la copie ne sert qu'au client
  Node de Convex. Override vers 8.23.0, compatible mineure.
- **`sharp`** : dépendance de `@huggingface/transformers`, utilisée dans
  `tests/pwa.test.ts` (Node), jamais dans le bundle navigateur. 0.35.5 est la
  première version corrigée.
- **`tar`** : utilisé uniquement par le postinstall d'`onnxruntime-node` pour
  télécharger les binaires CUDA, désactivé ici
  (`onnxruntime-node-install-cuda=skip`). Aucun chemin d'exécution applicatif.
- **`@vly-ai/integrations`** : plugin Vite de build. Son module client
  `src/lib/vly-integrations.ts` n'est importé nulle part. `ai@5.0.222` est la
  dernière version non affectée de la branche 5 (5.0.223–5.0.296 vulnérable) ;
  elle supprime la dépendance `undici`/`@fastify/busboy`.
- **`cross-spawn`** : outil dev uniquement (eslint) ; critique car exécution
  de commandes sous Windows, sans chemin dans le bundle livré.
- Aucun avis n'a été masqué par `--ignore`, suppression de règle ou
  `continue-on-error`.

**Sortie de ces overrides :** ils sont temporaires. À retirer dès que
`convex` (`ws`), `@huggingface/transformers` (`sharp`),
`onnxruntime-node` (`tar`), `@typescript-eslint` (`minimatch`) et
`@vly-ai/integrations` (`zod`, `ai`) élargissent leurs plages. Après retrait,
`bun audit` **et** `npm audit` doivent rester à 0.

### Autres contrôles

- `dist/` : 65 fichiers, aucun secret (clé de déploiement, bypass, OTP, clé
  privée) ; hôte Production uniquement.
- Secrets versionnés : seul `.env.example` est suivi.
- En-têtes Production observés : HSTS, `X-Content-Type-Options: nosniff` ;
  **pas de CSP**, **pas de `X-Frame-Options`**, `Access-Control-Allow-Origin: *`
  sur le HTML public — risque ouvert, inchangé.
- `lint` n'est pas dans `verify` ; exécuté localement il rapporte
  367 problèmes (304 erreurs) observés, sans mesure de référence sur `f590bd0`,
  hors périmètre de cette passe. Aucune règle n'a été désactivée.

---

## I. Services externes

Inchangé et **non inspectable** en Production (aucune clé Production) :

| Service | Development/Preview | Production | Testé |
|---|---|---|---|
| Lemon Squeezy | non configuré | non inspectable | désactivation locale/CI seulement ; paiement sandbox **non** |
| Groq | non configuré | non inspectable | fallback déterministe local |
| YouTube / TMDB / Deezer | non configuré | non inspectable | imports indisponibles, aucun faux résultat |
| Fournisseur OTP | **clé absente** | fonctionnel sur l'ancien build | oui en Production, **pas** sur le candidat |

---

## J. Convex, Vercel et domaine

### Convex

| Élément | Development | Production |
|---|---|---|
| Déploiement | `whimsical-kookabura-560` | `formal-vulture-518` |
| Version backend | `20261204T222512Z-949806f864d2` (299 fonctions) | plus ancien |
| Fiches | 6 601 | 5 175 |
| `sessions.revokeAll` | présent | **absent** |
| Clé disponible | `dev:whimsical-kookabura-560` | **aucune** |

Permissions réellement accordées à la clé disponible, vérifiées par refus du
CLI :

```text
npx convex env list      → deployment:env:view        refusé
npx convex export --path → deployment:backups:create  refusé
```

Conséquence : **aucune sauvegarde exploitable ne peut être produite**, ni en
Production ni même en Development, depuis cet environnement. Le blocage n'est
pas un oubli de procédure : c'est une permission absente.

### Vercel

| Élément | Valeur observée |
|---|---|
| Production active | `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk`, 24/10/2026, branche `pwapub`, `gitDirty: 1` |
| `main` déployée | `dpl_765E7rFsbGFJ7FmzZL2BBjC8hKDs` (`main@6693e6a`), **non promue** sur `kilingo-ten` |
| Preview du candidat | alias de branche ; build **testé** le 07/12 à 03:51:32 UTC (`85e2068`) ; l'alias a depuis reconstruit les commits documentaires, code identique |
| Preuve de déploiement Git | `deployment_status` sur `85e2068` → run 47745157891 |
| Installation | `npm ci` (lockfile exact) — build réussi |
| Protection Preview | SSO actif, bypass d'automatisation pour les tests |

Trois Previews du code (`853d19a`, `1cfb67a`, `85e2068`), puis deux builds
documentaires (`03298ff`, `85f0aee`), ont été construits **depuis Git**, sans
CLI ni worktree sale : la chaîne de build est donc reproductible. La Production, elle, reste un artefact CLI du 24 octobre.

### Domaine officiel

| Contrôle | Résultat du 7 décembre 2026 |
|---|---|
| DNS `app.kilingo.com` | A `52.60.72.148`, `15.223.21.1` (AWS) — **pas Vercel** |
| `https://app.kilingo.com/` | échec TLS (`curl` 60), certificat **expiré et auto-signé** (`O = My Company Ltd`) |
| `http://app.kilingo.com/` | **HTTP 403** |
| `https://kilingo-ten.vercel.app/` | **HTTP 200** |
| Domaine dans le projet Vercel | seul `kilingo-ten.vercel.app` |
| Références codées en dur | `index.html` lignes 29-31 (`canonical`, `hreflang=fr`, `hreflang=x-default`), 37 (`og:url`), 43 (`og:image`), 55 (`twitter:image`) — toutes vers `app.kilingo.com` ; une seule URL canonique pour 15 langues |

Le domaine n'est donc **pas** opérationnel : ce n'est pas un simple
renouvellement de certificat, c'est une origine qui ne pointe pas vers le
projet. Deux options, aucune réalisable sans accès propriétaire :

1. attacher `app.kilingo.com` au projet Vercel (remplacer les A AWS par la
   cible Vercel) et laisser Vercel émettre un certificat valide ;
2. ou changer canonique/OG/Twitter pour l'origine réellement servie.

Aucun DNS n'a été modifié.

**Changements exacts requis.**

- Option 1 (domaine attaché) : aucune modification de code ; dans Vercel,
  ajouter `app.kilingo.com` au projet, remplacer les deux A AWS par la cible
  indiquée par Vercel, attendre l'émission du certificat, puis vérifier
  `https://app.kilingo.com/` en 200 avec un certificat valide.
- Option 2 (origine servie) : remplacer **toutes** les références, pas
  seulement la canonique — `index.html` lignes 29, 30, 31, 37, 43 et 55 ;
  `public/robots.txt` ligne 19 ; `public/sitemap.xml` lignes 13, 16 et 19.
  Une seule canonique et un seul `hreflang` pour 15 langues reste un choix à
  assumer (pas d'URL par langue).

---

## K. Blocages restants

| # | Blocage | Préuve | Action exacte | Qui |
|---|---|---|---|---|
| 1 | Backend Production plus ancien | `sessions.revokeAll` absent ; 5 175 vs 6 601 fiches | déployer Convex Production **après** sauvegarde vérifiée | propriétaire Convex |
| 2 | OTP Development absent | SKIP `FREEBUFF_EMAIL_OTP_API_KEY` ; la CI `preview-e2e` échoue sur ce seul test | poser la clé sur le déploiement Development | admin Convex |
| 3 | Sauvegarde impossible | `deployment:backups:create` refusé (clé Development) | fournir une clé Production avec backup + data view | propriétaire Convex |
| 4 | Production non reproductible | `dpl_2YyZ…`, `pwapub`, `gitDirty: 1` | reconstruire depuis `main` validée via Git | opérateur Vercel |
| 5 | Domaine officiel cassé | DNS AWS, HTTP 403, certificat expiré auto-signé | attacher le domaine ou changer canonique/OG | propriétaire DNS/Vercel |
| 6 | `main` non promue / PR non ouverte | GO non atteint par construction | ouvrir la PR après levée des blocages | propriétaire |
| 7 | Compte de test Production | `ki***@euploading.com` + documents auth | décider conservation ou suppression habilitée | propriétaire |

Les **quatre secrets GitHub Actions sont présents** (étape 7 en succès) : ils
ne sont pas un blocage. La CI n'est rouge qu'à cause de la clé OTP du point 2.

Blocages **non bloquants** pour un GO technique mais à déclarer : Tory Lanez
3:49 absent, Flow Check humain non validé, relecture native absente, appareils
physiques absents, intégrations payantes non testées, CSP/XFO absents.

---

## L. Actions utilisateur

1. **GitHub Actions** : rien à ajouter. Les quatre secrets
   (`VERCEL_AUTOMATION_BYPASS_SECRET`, `PREVIEW_TEST_EMAIL`, `MAILTM_ADDRESS`,
   `MAILTM_PASSWORD`) sont présents et validés par l'étape 7 du workflow ; ne
   pas désactiver le SSO.
2. **Convex Development → Environment Variables** :
   `FREEBUFF_EMAIL_OTP_API_KEY` (valeur fournie par le fournisseur, jamais
   dans le chat ni le dépôt) et `SITE_URL`.
3. **Convex Production** : clé autorisant `deployment:backups:create`,
   `deployment:data:view`, `deployment:env:view` et le déploiement ; exporter,
   vérifier l'archive, puis autoriser explicitement le déploiement.
4. **Vercel/DNS** : attacher `app.kilingo.com` avec un certificat valide, ou
   valider le changement de canonique/OG.
5. **Média Tory Lanez 3:49** et **Flow Check humain**.
6. **Relecture native** des 15 langues, priorité lingala/wolof.
7. **Intégrations** sandbox (Lemon Squeezy, Groq, YouTube/TMDB/Deezer) si elles
   doivent être annoncées.
8. **Compte de test Production** : conserver ou faire supprimer.

Aucune de ces actions ne peut être remplacée par une simulation.

---

## L bis. Pull Request préparée (non ouverte)

Aucune PR n'a été ouverte : le critère GO n'est pas atteint, et `main` ne doit
pas recevoir la branche avant levée des blocages. Le texte prêt à l'emploi :

**Titre :** `Kɪ́LINGO — remédiation sécurité, sessions et Preview reproductible`

**Corps :**

```markdown
## Résumé
- dépendances : 79 avis bun + 6 avis npm → 0 ; lockfiles alignés ; `npm ci` valide
- test invité hébergé : attente de la persistance serveur avant reload
- Vercel : installation depuis `package-lock.json` (`npm ci`)
- docs : faits corrigés (`sessions`, domaine, permissions de sauvegarde)

## Preuves
- typecheck, 835 tests, invariants, build Production : verts
- Preview Git du commit, recette API 15 PASS / 0 FAIL / 1 SKIP (OTP)
- Playwright 6 PASS ; parcours OTP en échec faute de clé Development

## Non résolu (NO-GO)
- backend Production plus ancien (`sessions.revokeAll` absent)
- sauvegarde Production impossible avec les permissions disponibles
- clé OTP absente sur Development (les 4 secrets GitHub sont présents)
- domaine `app.kilingo.com` non attaché, certificat expiré

Ne pas merger avant levée de ces points.
```

---

## M. Matrice des 21 critères GO

| # | Critère | Statut | Preuve / réserve |
|---:|---|---|---|
| 1 | Dépôt propre, commits identifiés | **PASS** | `git status` : seul `artifacts/` non suivi |
| 2 | Branche de livraison correcte | **PASS** | `work/p034-shadow-privacy` |
| 3 | Build de Production | **PASS** | exit 0, 15,72 s, hôte Production seul ; Preview Vercel construite depuis Git |
| 4 | Typecheck | **PASS** | exit 0 |
| 5 | Tests unitaires/intégration | **PASS** | 835 PASS / 2 SKIP / 0 FAIL |
| 6 | Sécurité sans critique/élevé non résolu | **PASS** | bun 0, npm 0, `npm ci` OK |
| 7 | Parcours invité | **PASS** | Preview hébergée, session + profil + reload |
| 8 | Profil et sessions | **FAIL** | candidat PASS (déconnexion, refresh refusé) ; `sessions` absent en Production |
| 9 | Isolation des comptes | **PASS** | deux invités isolés |
| 10 | OTP réel du candidat | **BLOCKED** | clé Development absente ; Production = ancien build |
| 11 | E2E hébergé | **BLOCKED** | API 15 PASS + navigateur 6 PASS ; test OTP exécuté et refusé par le backend (clé absente) |
| 12 | Preview automatisée sans désactiver SSO | **FAIL** | workflow exécuté, SSO intact, 4/4 secrets présents ; échoue uniquement sur l'OTP (clé Development absente) |
| 13 | Shadow sur vraie parole | **PASS (réserve)** | `speech-en.wav` réel ; Tory 3:49 NOT TESTED |
| 14 | Fonctions essentielles sans intégrations | **PASS (réserve)** | désactivation/fallback testés Dev/Preview ; Production non inspectable |
| 15 | Interfaces mobiles | **PASS (réserve)** | job CI responsive du run 47746144849 (**312 exécutions** : 16 fichiers × 12 profils) ; pas d'appareil physique |
| 16 | Pas d'erreur bloquante au démarrage | **PASS** | Preview rendue, aucun crash |
| 17 | Configuration Convex Production | **FAIL** | `sessions` absent ; env non inspectable ; 5 175 fiches |
| 18 | Configuration Vercel Production | **FAIL** | Production CLI `gitDirty` du 24/10 ; domaine 403/TLS expiré |
| 19 | Données protégées et sauvegarde vérifiée | **BLOCKED** | `deployment:backups:create` refusé |
| 20 | Aucun secret manquant pour une fonction annoncée | **FAIL** | clé OTP absente sur Development ; les 4 secrets GitHub sont présents |
| 21 | Procédure de retour arrière identifiée | **PASS (non exécutée)** | cibles Vercel documentées ; rollback non joué |

**Décision : NO-GO.** Huit critères ne sont pas PASS : 8, 10, 11, 12, 17, 18,
19 et 20. Le critère 6 est désormais **PASS** (0 avis).

---

## N. NOT TESTED — aucune preuve

- OTP candidat (Development), OTP expiré/réutilisé/limité.
- `sessions` en Production (fonction absente) et deux comptes e-mail réels.
- Sauvegarde/restauration Production (permission refusée).
- Domaine officiel en HTTPS valide.
- Lighthouse/axe, tests de charge CORS, rate limiting.
- Parcours navigateur Shadow/Atlas hébergé après cette passe.
- Mobile physique iOS/Android, Firefox, WebKit.
- Paiement sandbox, Groq, imports YouTube/TMDB/Deezer.
- Tory Lanez 3:49, Flow Check humain, relecture native.

---

## O. Conclusion

Le candidat `85e2068` est **réellement corrigé et testé** : dépendances sans
avis, les deux lockfiles alignés, `npm ci` vérifié, Preview construite depuis
Git, recette API 15/0/1 et navigateur 6 PASS / 1 ÉCHEC OTP. Il ne reste **aucun
défaut de code connu** dans le périmètre testé.

Il n'est **pas publiable en Production** : le backend Production est plus
ancien (`sessions`), aucune sauvegarde vérifiée n'est possible avec les
permissions disponibles, l'OTP du candidat n'a pas pu être exécuté, la CI
hébergée reste rouge sur ce seul OTP, la Production Vercel n'est pas
reproductible et le domaine officiel ne pointe pas vers le projet avec un
certificat valide.

**Décision : NO-GO.** Aucune publication, aucun merge, aucune écriture
Production n'a été effectuée par cette passe.
