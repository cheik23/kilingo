# Clôture Kɪ́LINGO — `work/p034-shadow-privacy`

> **Document historique.** Il décrit l'état d'une passe antérieure (candidat `85e2068` / `a225d8a`). L'état courant, le candidat `531b599` et la décision sont dans `docs/rapport-final-mission.md`.

**Date :** 7 décembre 2026 (UTC)
**Branche :** `work/p034-shadow-privacy`
**Candidat de code final :** `21e16bd1dceb5901194ffa335a450c9646d40d00`
(lint : 304 → 154 erreurs, toutes préexistantes, aucune règle désactivée ;
surcorrectif de test `d496788` par-dessus)
**SHA de code précédemment validé :** `85e2068092b5920d072d8d2c8257596dd79ab0cd`
**HEAD :** `6f1d6be` — documentation seule ; dernier commit **vérifié par la CI** :
`2f6cd98` (run 47772193887, les deux jobs verts)
**Preview vérifiée :** `https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`
(déploiement `dpl_7WmFs3i8sCCxTWSjVJ1ugE9otdru`, **READY**, construit depuis
`21e16bd`, alias de branche réassigné dessus — c'est ce build qui a servi à
rejouer Shadow et Atlas le 7 décembre).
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

6. **Lint réellement traité** : `npm run lint` n'a jamais été branché dans la
   CI — 367 problèmes (304 erreurs) dormaient dans l'arbre, tous préexistants.
   150 erreurs sont corrigées sans désactiver aucune règle ; les 154 restantes
   sont inventoriées par règle et par fichier (§H bis). Deux vrais défauts
   trouvés au passage sont corrigés : `scripts/count-vi.cjs` ne s'analysait
   pas (expression régulière `/^//` invalide) et un `eslint-disable` de
   `Players.tsx` visait une règle `jsx-a11y` absente du projet, donc en erreur.
7. **Le contrat pur `fuseSubtitles` s'exécute** : il était sauté pour une
   raison sans objet (`!hasLibreTranslate`) alors qu'il n'appelle aucun
   service. Il passe réellement (5 assertions) ; il ne reste donc **qu'un**
   test ignoré, le worker ASR réel, dont la limite d'environnement est
   documentée (§C).
8. **Shadow et Atlas rejoués sur la vraie Preview** du candidat, et non plus
   seulement en local : import SRT, seek, traduction réelle, lecteur média,
   volume, mute, lecture/pause, transcription navigateur, et le cas Atlas
   « Comment ça vas » → « Comment ça va ? ». Détail en §E.

Commits de cette passe :

| Commit | Contenu |
|---|---|
| `853d19a` | dépendances + overrides + les deux lockfiles |
| `1cfb67a` | attente de persistance dans le test invité hébergé |
| `85e2068` | `npm ci` dans `vercel.json` |
| `21e16bd` | lint : 150 erreurs corrigées sans désactiver de règle |
| `d496788` | chargement de la suite Shadow rétabli en CI |

Aucun force push. `main` n'a pas bougé. Aucun secret n'est écrit dans ce
document.

---

## B. État GitHub et workflows

| Élément | Valeur |
|---|---|
| Dépôt | `cheik23/kilingo` |
| Branche | `work/p034-shadow-privacy` |
| HEAD poussé | `2f6cd98` — **vérifié vert** par le run 47772193887 (les deux jobs) |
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
| `verify` (`21e16bd`) | job `verify` ✅ ; job responsive ❌ — suite Shadow non chargée | run 47770186759 (corrigé par `d496788`) |
| `verify` (`d496788`) | job `verify` ✅ ; job responsive **annulé** par la concurrence du push suivant | run 47771852315 |
| `verify` (`2f6cd98`, HEAD) | **success — les deux jobs ✅** (312 tests, 16 min 20 s) | run 47772193887 |
| `preview-e2e` (`2f6cd98`) | **failure** — OTP seul | run 47772373000 |
| `verify` (`6b5419b`) | **success — les deux jobs ✅** (312 tests, 16 min 43 s) | run 47810012893 |
| `asr-worker` (`6b5419b`) | **success** — worker faster-whisper réel, 2 pass / 0 fail | run 47810013030 |

Les `preview-e2e` échouent toujours pour la **même** raison, et ce n'est **pas**
l'absence de secrets : l'étape 7 « Vérifier la disponibilité des secrets CI »
est **success** (4/4 présents sur chaque run), et l'étape 9 exécute réellement
Playwright (32–37 s, contre 0 s pour une étape qui ne fait qu'un `echo`). Les
étapes 8 et 9 échouent sur le **même** point : la clé OTP absente du backend
Development. L'étape 8 sort en code 3 sur le SKIP ; l'étape 9 exécute la suite et échoue
sur le seul test OTP. Le workflow n'a pas été neutralisé.

---

## C. Tests exécutés sur le candidat `21e16bd`

| Test | Commande | Résultat | Chiffres |
|---|---|---|---|
| Typecheck | `bun run typecheck` | **PASS** | exit 0 |
| Lint | `npm run lint` | **FAIL (assumé)** | 367 → **213 problèmes** (304 → **154 erreurs**) ; voir §H bis |
| Tests unitaires/intégration | `bun test` | **PASS** | 837 tests, **836 PASS / 1 SKIP / 0 FAIL**, 55 fichiers, 15,03 s |
| Invariants | `bun run verify:honesty` | **PASS** | exit 0, 6 601 fiches, 6 601 slugs |
| Build Production | `VITE_CONVEX_URL=…formal-vulture-518… bun run build` | **PASS** | exit 0, 16,32 s, 65 fichiers, 1 fichier avec l'hôte Production, **0** hôte Development |
| Audit bun | `bun audit` | **PASS** | **0 avis** (574 paquets) |
| Audit npm | `npm audit` (lockfile) | **PASS** | **0 avis** |
| Installation npm | `npm ci` (répertoire isolé) | **PASS** | 499 paquets, 16 s |
| Recette API hébergée | `bun run verify:preview` | **BLOQUÉ** (exit 3) | 16 contrôles : **15 PASS / 0 FAIL / 1 SKIP** |
| Preview hébergée — navigateur | `bun run test:e2e:preview` | **6 PASS / 1 ÉCHEC (OTP, cause externe)** | 7 tests ; l'OTP s'arrête au refus du backend. En CI, l'étape s'exécute aussi (32 s) et échoue sur ce même test.

Il ne reste **qu'un test ignoré**, et il n'est pas compté PASS : « worker ASR
réel + word timestamps réels + traduction réelle ». Sa limite est
environnementale et vérifiable : `workers/.venv` absent, `espeak-ng` et
`ffmpeg` absents, et l'utilisateur n'est pas root (`uid=206917267`) donc
`apt-get` ne peut pas les installer ; le test se saute avec la raison exacte,
il ne fabrique aucun faux succès.

Le second test auparavant ignoré, « contrat pur : fuseSubtitles porte les mots
du moteur SANS les fabriquer », **s'exécute désormais réellement** : il
n'importe que `fuseSubtitles` et un transcript littéral, sans worker ni
LibreTranslate. La garde `!hasLibreTranslate` qui le sautait était sans objet.

**Rejoué par la CI sur le candidat :** le job « Responsive, mobile émulé et
PWA » du run 47746144849 a réexécuté **312 tests** (16 fichiers `tests/e2e-local`
× 12 profils) avec l'arbre de dépendances du candidat — **success**. Cela
couvre les parcours locaux Shadow, mobile émulé et PWA hors ligne sur le
nouvel arbre, et lève la réserve « non rejoué » de l'audit.

**Shadow et Atlas hébergés ont été rejoués** sur la Preview du candidat
(§E). **Restent non rejoués ce jour :** captures 320–414 px, campagne 21
routes × 15 langues, appareils physiques ; leurs preuves restent celles de
`f590bd0`.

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

### Rejeu hébergé du 7 décembre sur `21e16bd`

Trois scénarios Playwright exécutés contre l'alias de branche du candidat,
avec la garde réseau de la suite Preview (bypass Vercel, refus de tout appel
Production, backend Development `whimsical-kookabura-560`) :

| Scénario | Résultat | Observations réelles |
|---|---|---|
| Shadow — import SRT | **PASS** (13,1 s) | 7 segments, « 3:45 » actif, original « La fin du média » + traduction « El fin de los medios » ; cascade `Groq absent · serveur local absent → Google gtx`, 7/7 traduits en 1,0 s |
| Shadow — média `speech-en.wav` | **PASS** (23,6 s) | lecteur réel `duration = 11 s`, volume réglé à 0,35 et vérifié sur l'élément, mute vérifié, lecture puis pause vérifiées, transcription navigateur réelle (2 segments « ask not what your country can do… »), traduction espagnole, seek 0,2 s |
| Atlas — « Comment ça vas » | **PASS** (21,4 s) | langue FR détectée, correction « Comment ça va ? » avec l'explication « “ça va” est à la 3e personne : “ça vas” n'existe pas », sens réel, contexte, prononciation, exemples, variantes, argot ; aucune définition inventée |

**Non exercé en hébergé :** erreur média, buffering et reprise après erreur
(il faudrait un flux contrôlable côté test), WAV 229 s et Flow Check hébergés,
Tory Lanez 3:49, prononciation humaine. Ces points ne sont pas revendiqués.
Ces trois scénarios ont été exécutés depuis un fichier de recette temporaire,
non versionné, supprimé après la passe.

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
- `lint` n'est pas dans `verify` ; revue complète en §H bis. Aucune règle
  n'a été désactivée, aucun `eslint-disable` n'a été ajouté.

---

## H bis. Revue des 367 problèmes de lint

`npm run lint` n'a **jamais** été branché dans la CI : les 367 problèmes
observés sont donc tous préexistants, antérieurs à cette passe. Revue
ligne à ligne par règle, puis corrections là où le comportement était
certain, sans désactiver aucune règle et sans ajouter un seul
`eslint-disable`.

| Règle | Avant | Après | Traitement |
|---|---:|---:|---|
| `@typescript-eslint/no-unused-vars` | 96 | **0** | imports/variables morts supprimés après vérification d'absence d'usage ; paramètres réellement inutiles retirés des signatures |
| `@typescript-eslint/no-unsafe-function-type` | 20 | **0** | `Function` remplacé par `Pick<ActionCtx, "runQuery" \| "runMutation">` aux six points d'appel |
| `@typescript-eslint/no-explicit-any` | 20 | **0** | types réels (`Id<…>`, `GenericActionCtx<DataModel>`, types webhook Lemon Squeezy) ou `unknown` + rétrécissement |
| `no-useless-escape` | 6 | **0** | 5 échappements sans effet retirés (valeur d'exécution identique) ; 1 copie d'archive historique exemptée comme la fixture existante |
| `prefer-const` | 4 | **0** | `let` → `const` |
| `jsx-a11y/media-has-caption` | 1 | **0** | `eslint-disable` orphelin visant une règle absente du projet supprimé |
| `@typescript-eslint/no-unused-expressions` | 1 | **0** | intention rendue explicite, comportement inchangé |
| `no-empty-pattern` | 1 | **0** | filtre de projet déplacé dans un helper `testInfo` (Playwright impose un motif de déstructuration en `beforeEach`) |
| Erreur de syntaxe `scripts/count-vi.cjs` | 1 | **0** | expression régulière `/^\//` corrigée — le script ne s'analysait pas |
| Directives `eslint-disable` inutiles (`src/convex/_generated`) | 4 | **0** | dossier généré par la CLI Convex ajouté aux `ignores`, comme `dist` |

**Reste 213 problèmes, 154 erreurs + 59 avertissements**, tous dans les règles
React Compiler et rafraîchissement à chaud :

| Règle | Reste | Sévérité | Nature |
|---|---:|---|---|
| `react-hooks/purity` | 60 | erreur | `Date.now()`/`Math.random()` lus pendant le rendu |
| `react-hooks/set-state-in-effect` | 59 | erreur | `setState` synchrone dans un effet (synchronisation de données) |
| `react-refresh/only-export-components` | 44 | avertissement | modules exportant composants **et** constantes (découpage de fichier) |
| `react-hooks/immutability` | 22 | erreur | mutation de props/état en place |
| `react-hooks/exhaustive-deps` | 15 | avertissement | dépendances d'effet incomplètes, souvent volontaires |
| `react-hooks/refs` | 8 | erreur | lecture de `ref.current` pendant le rendu |
| `react-hooks/preserve-manual-memoization` | 5 | erreur | `useMemo`/`useCallback` que le compilateur ne peut pas préserver |

Ces 154 erreurs viennent d'`eslint-plugin-react-hooks@7` (« React Compiler »),
activé par `reactHooks.configs.recommended`. Les corriger demande de réécrire
des effets et des composants (ordre des rendus, mémoïsation, découpage de
modules) sans couverture de test équivalente : c'est un chantier de refonte,
pas une correction de clôture. Il est **documenté et assumé**, pas masqué :
`lint` reste rouge et n'est pas ajouté à `verify` dans cette passe, ce qui
eût caché la dette au lieu de la traiter.

**Défauts réels trouvés pendant cette revue et corrigés** : le script
`count-vi.cjs` (syntaxe invalide), le `eslint-disable` orphelin de
`Players.tsx`, et le contrat `fuseSubtitles` sauté sans raison (§C).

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
| Preview du candidat | `dpl_7WmFs3i8sCCxTWSjVJ1ugE9otdru`, **READY**, construit depuis `21e16bd`, alias de branche réassigné dessus (§E) |
| Preuve de déploiement Git | `deployment_status` sur `21e16bd` → run 47770397160 ; `gitSource.sha` = `21e16bd…` |
| Installation | `npm ci` (lockfile exact) — build réussi, 0 avis |
| Écart de résolution à surveiller | `npm ci` résout `@playwright/test@1.65.2`, `bun install --frozen-lockfile` résout `1.64.1` (même plage `^1.64.1` dans les deux lockfiles) : le build livré et la CI n'utilisent pas le même patch du lanceur de tests |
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

**Valeurs exactes recommandées par Vercel, obtenues depuis l'API du domaine
`app.kilingo.com` (aucune valeur devinée) :**

| Champ | Valeur observée / recommandée |
|---|---|
| A actuels | `52.60.72.148`, `15.223.21.1` |
| `misconfigured` | `true` |
| `serviceType` | `external` |
| Serveurs de noms | `ns1.power-dns.com`, `ns2.power-dns.com`, `ns3.power-dns.com` |
| CNAME recommandé (rang 1) | `cname.vercel-dns.com.` |
| IPv4 recommandée (rang 1) | `76.76.21.21` |

Aucune valeur de CNAME/A n'est à inventer : Vercel n'en fournit que ces deux
cibles. Le domaine n'est en outre attaché à **aucun** projet (la liste des
domaines du projet `kilingo` ne contient que `kilingo-ten.vercel.app`), donc
l'attachement puis la vérification restent à faire côté propriétaire.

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
- lint : 304 → 154 erreurs, sans désactiver aucune règle ; le reste est
  documenté (règles React Compiler/refresh)
- Shadow et Atlas rejoués sur la Preview hébergée du commit
- docs : faits corrigés (`sessions`, domaine, permissions de sauvegarde)

## Preuves
- typecheck, 836 tests, invariants, build Production : verts ; audits à 0
- Preview Git du commit, recette API 15 PASS / 0 FAIL / 1 SKIP (OTP)
- Playwright 6 PASS ; parcours OTP en échec faute de clé Development
- hébergé : Shadow SRT (7 segments, seek 3:45, traduction), Shadow média
  (lecteur, volume/mute, lecture/pause, ASR navigateur), Atlas
  « Comment ça vas » → « Comment ça va ? »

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
| 5 | Tests unitaires/intégration | **PASS** | 836 PASS / 1 SKIP / 0 FAIL ; lint : 154 erreurs restantes documentées (§H bis) |
| 6 | Sécurité sans critique/élevé non résolu | **PASS** | bun 0, npm 0, `npm ci` OK |
| 7 | Parcours invité | **PASS** | Preview hébergée, session + profil + reload |
| 8 | Profil et sessions | **FAIL** | candidat PASS (déconnexion, refresh refusé) ; `sessions` absent en Production |
| 9 | Isolation des comptes | **PASS** | deux invités isolés |
| 10 | OTP réel du candidat | **BLOCKED** | clé Development absente ; Production = ancien build |
| 11 | E2E hébergé | **BLOCKED** | API 15 PASS + navigateur 6 PASS ; Shadow (SRT + média) et Atlas **PASS en hébergé** (§E) ; le scénario OTP reste refusé par le backend (clé absente) |
| 12 | Preview automatisée sans désactiver SSO | **FAIL** | workflow exécuté, SSO intact, 4/4 secrets présents ; échoue uniquement sur l'OTP (clé Development absente) |
| 13 | Shadow sur vraie parole | **PASS (réserve)** | `speech-en.wav` rejoué **sur la Preview** : transcription navigateur réelle, traduction, volume/mute, lecture/pause ; Tory 3:49 NOT TESTED |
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
- Erreur média, buffering et reprise après erreur (aucun flux contrôlable dans la recette).
- WAV 229 s et Flow Check **hébergés** ; Tory Lanez 3:49.
- Mobile physique iOS/Android, Firefox, WebKit.
- Paiement sandbox, Groq, imports YouTube/TMDB/Deezer.
- Tory Lanez 3:49, Flow Check humain, relecture native.

---

## O. Conclusion

> **Passe ultérieure (7 décembre 2026, 11 h UTC)** : le §P ci-dessous lève
> l'écart de reproductibilité `@playwright/test`, ramené le lint à 142 erreurs,
> exécute le vrai worker ASR sur un runner GitHub et rejoue Shadow sur la
> Preview du commit courant. La décision reste **NO-GO**.

Le candidat `21e16bd` (code) et `d496788` (correctif de test) est **réellement
corrigé et testé** : dépendances sans avis, lockfiles alignés, `npm ci` vérifié,
Preview reconstruite depuis Git, typecheck et build Production verts, 836 tests
verts, un seul test ignoré dont la limite d'environnement est prouvée, lint
ramené de 304 à 154 erreurs toutes documentées, et **Shadow et Atlas rejoués
sur la Preview hébergée** du commit — y compris la transcription navigateur
réelle et le cas « Comment ça vas ».

Il n'est **pas publiable en Production** : le backend Production est plus
ancien (`sessions.revokeAll` absent), aucune sauvegarde vérifiée n'est possible
avec les permissions disponibles (la clé Development n'a même pas
`deployment:env:view`), l'OTP du candidat n'a pas pu être exécuté faute de
`FREEBUFF_EMAIL_OTP_API_KEY` sur Development, la CI `preview-e2e` reste rouge
sur ce seul OTP, la Production Vercel n'est pas reproductible (`pwapub`,
`gitDirty: 1`, 24/10) et le domaine officiel ne pointe pas vers le projet avec
un certificat valide.

S'y ajoute un écart de reproductibilité mesuré aujourd'hui : `npm ci` et
`bun install --frozen-lockfile` résolvent deux patches différents de
`@playwright/test` (1.65.2 contre 1.64.1) depuis la même plage, donc le build
livré et la CI n'exécutent pas exactement le même lanceur de tests. À figer
avant de considérer la chaîne verrouillée.

**Décision : NO-GO.** Aucune publication, aucun merge, aucun déploiement
Convex Production, aucune écriture Production n'a été effectuée par cette
passe ; aucun DNS, aucun SSO, aucune donnée n'a été modifiée.

## P. Passe de finalisation — 7 décembre 2026, 11 h UTC

### P.1 Versions

| Élément | Valeur |
|---|---|
| HEAD poussé | `6b5419b` (code + tests + workflow), puis commit documentaire |
| Commit vérifié par la CI | `6b5419b` — run 47810012893, **les deux jobs verts** |
| Parent applicatif | `8f9402d` (documentaire) → `21e16bd` (code) — aucun code applicatif modifié entre `21e16bd` et `8f9402d` |
| Preview testée | `dpl_BqSeWZzF9eT9aV8urn523th37ovz`, **READY**, construite depuis `6b5419b` |

`8f9402d` et `6f1d6be` ne touchent que `docs/cloture-finale.md`, `2f6cd98`
que des documents et `d496788` qu'un fichier de test : l'affirmation « HEAD
documentaire seulement » est exacte, et la Preview de `21e16bd` correspondait
bien au code applicatif.

### P.2 Dépendances

`@playwright/test` est désormais **figé à `1.64.1`** dans `package.json`, et les
deux lockfiles résolvent la même version (`1.64.1` pour `@playwright/test`,
`playwright` et `playwright-core`). Vérifié :

- `npm ci` → exit 0 ; `node -p require('@playwright/test/package.json').version` → `1.64.1` ;
- `bun install --frozen-lockfile` → exit 0 ; `bunx playwright --version` → `Version 1.64.1` ;
- `bunx playwright install chromium` → binaire `chromium-headless-shell v1248` téléchargé.

`@playwright/test` est une dépendance de développement : la version livrée en
Production n'est pas concernée.

> **Mise à jour (§Q.2)** : les quatre divergences ci-dessous ont été alignées
> lors de la passe suivante. Le paragraphe reste comme trace de l'état constaté.

**Divergences restantes, documentées et non modifiées** (dépendances directes) :
`axios` 1.20.0 (npm) / 1.22.0 (Bun), `framer-motion` 12.42.2 / 12.43.0,
`zod` 4.6.6 / 4.6.7, `@zumer/snapdom` 3.2.0 / 3.6.0. Les figer relève d'une
passe dédiée : ce sont des versions exécutées par l'application, pas par les
tests, et les changer sans recette produit n'est pas justifié ici.

### P.3 Lint : 154 → 142 erreurs

React Compiler **n'est pas activé** dans ce projet (aucun
`babel-plugin-react-compiler`, aucune option `reactCompiler` dans la
configuration Vite) : les règles du preset `react-hooks@7` signalent donc des
contraintes de compilation, pas des bugs d'exécution avérés.

| Règle | Restant | Fichiers | Nature | Traitement |
|---|---|---|---|---|
| `react-hooks/purity` | 60 | 13 | `Math.random` (54) et `Date.now` (6) pendant le rendu, dans les décors 3D et fx | Non corrigé : rendu visuel aléatoire par montage, aucun effet observable ; modifier 13 composants 3D sans test visuel serait plus risqué que le signal |
| `react-hooks/set-state-in-effect` | 59 | 44 | Synchronisation d'état dans un effet (média queries, props → état) | Non corrigé : refonte de 44 composants, explicitement hors périmètre d'une passe de clôture |
| `react-hooks/immutability` | 20 | 5 | Mutation d'objets three.js dans `useFrame` (motif R3F documenté) + 1 harnais de test | Non corrigé : c'est le fonctionnement attendu du moteur de rendu |
| `react-hooks/preserve-manual-memoization` | 3 | 2 | `useMemo`/`useCallback` dont les dépendances ne peuvent être préservées | Non corrigé : sans React Compiler, aucun impact à l'exécution |
| `react-hooks/exhaustive-deps` | 14 (avert.) | 9 | Dépendances manquantes | Non corrigé : ajouter des dépendances avant release peut créer des boucles |
| `react-refresh/only-export-components` | 44 (avert.) | 21 | Exports non-composants | Cosmétique (HMR), sans effet sur le build |

**Corrigé dans cette passe** (violations qui étaient de vrais défauts) :

- `react-hooks/refs` : **8 → 0**. `ShadowPlayers.tsx` écrivait quatre refs de
  rappel pendant le rendu, `useSwipe.ts` une, et `MediaHubScreen.tsx` lisait
  `pendingEpisode.current` dans son JSX. Les écritures passent dans des effets,
  et l'état affiché du Hub média vient d'un `useState` miroir.
- `finish` (`DailyChallengeModal.tsx`) et `dismiss` (`useInstallPrompt.ts`)
  étaient référencés avant leur déclaration : les déclarations ont été
  remontées, `dismiss` entre dans les dépendances de `install`.
- Effet mesuré : `immutability` 22 → 20, `preserve-manual-memoization` 5 → 3,
  `exhaustive-deps` 15 → 14 avertissements.

Aucune règle désactivée, aucun `eslint-disable` ajouté, aucune erreur
transformée en avertissement.

### P.4 Worker ASR réel : exécuté sur runner

`.github/workflows/asr-worker.yml` installe `espeak-ng`, `ffmpeg`, un venv
`workers/.venv` avec `faster-whisper`, puis exécute
`tests/pipeline.asr.test.ts` tel quel — aucune transcription simulée.

Run **47810013030**, job `Worker ASR réel` : **success**. Extraits du log :

- `faster-whisper 1.2.1` ;
- `[pipeline] transcription 1.1s — lang=fr text="pour tout le monde, bienvenue dans le monde."` ;
- `[pipeline] SHADOW DATA: 1 segments, 8 mots horodatés — AUDIO → TEXT → WORDS → SHADOW OK` ;
- `2 pass / 0 fail`, 45 assertions ;
- artefact `asr-worker-proof` (log + WAV synthétisé), 65 Ko.

Deux limites explicites : la phrase synthétique est reconnue approximativement
(« Bonjour » → « pour »), ce qui est le comportement réel de `base` sur une
voix `espeak-ng` ; et **LibreTranslate est absent du runner**, donc l'étape de
traduction du même test reste sautée avec sa raison — seule la chaîne
ASR → mots horodatés → structures Shadow est prouvée ici.

### P.5 CI et Preview

Run **47810012893** sur `6b5419b` : job `verify` **success** (typecheck, tests,
build) et job `Responsive, mobile émulé et PWA` **success** en 16 min 43 s
(312 tests, 12 profils). Run précédent `47772193887` sur `2f6cd98` : même
résultat.

Preview : `dpl_BqSeWZzF9eT9aV8urn523th37ovz`, alias de branche
`kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`, backend Convex
`whimsical-kookabura-560` (Development).

### P.6 Rejeu hébergé Shadow sur `6b5419b`

Deux parcours rejoués sur la Preview réelle, avec session invitée réelle :

| Parcours | Résultat | Preuves |
|---|---|---|
| Shadow — import SRT (7 segments) | **PASS** (16,5 s) | 7 segments publiés ; traduction `fr → es` ; cascade « Groq absent · local absent → Google gtx », **7/7 segments traduits**, 0 écho ; premier segment « empezamos por el principio » ; statut `completed` |
| Shadow — voix anglaise 11 s | **PASS** (24,3 s) | `browser_whisper_local` : **2 segments, 22 mots horodatés**, audio 11,0 s ; traduction locale `en → es` en 0,0 s sans requête distante ; « Y mis compatriotas no preguntan qué puede hacer su país. » ; seek 0,2 s |

Un premier essai du parcours voix a échoué parce que mon contournement Vercel
était envoyé à **toutes** les origines, y compris les CDN de polices et de
modèles (refus CORS). Le contournement a été restreint à l'origine Preview et
le test est passé : c'était un défaut de mon harnais, pas de l'application.

**Non rejoué** : média Tory Lanez original, microphone humain, appareil
physique, WAV 229 s hébergé, erreurs de traduction, fallback Atlas — rien de
tout cela n'est revendiqué.

La suite Playwright **locale** (312 tests) a été lancée dans cette VM et
interrompue après 20 échecs, tous dans `ui.e2e.ts` (layout et ergonomie, à
chaque largeur). Cause constatée : cette VM n'a **aucune police installée**
(`fc-list` absent, `/usr/share/fonts` vide), donc Chromium mesure le texte à
0 px. Le job CI exécute la même suite avec les polices du runner et passe :
aucune régression produit n'est déduite de ces échecs, et la suite locale
n'est **pas** comptée comme verte.

### P.7 Convex : ce qui reste inaccessible

Sondes exécutées, messages exacts :

- `npx convex env list` → `You do not have permission to perform this operation (deployment:env:view)` ;
- `npx convex env list --prod` → `Ignoring --prod … using deployment from CONVEX_DEPLOY_KEY`, puis même refus.

La clé `CONVEX_DEPLOY_KEY` disponible est donc liée à **un seul déploiement
Development** et ne permet ni de lire ni d'écrire les variables, ni d'atteindre
`formal-vulture-518`.

Permissions nécessaires, nominatives :

1. Development `whimsical-kookabura-560` : `deployment:env:view` +
   `deployment:env:write` — pour vérifier `SITE_URL` et poser
   `FREEBUFF_EMAIL_OTP_API_KEY` (seule variable manquante pour l'OTP).
2. Production `formal-vulture-518` : `deployment:backups:create` +
   `deployment:env:view` — pour produire une sauvegarde, inventorier les
   fonctions réellement déployées et comparer le schéma au candidat.
3. L'autorisation explicite du propriétaire avant toute écriture Production.

Aucun seed, aucune migration, aucune suppression, aucune sauvegarde n'a été
tentée.

### P.8 Vercel et domaine : valeurs actuelles

Interrogation du projet réel le 7 décembre 2026 :

- domaine `app.kilingo.com` **toujours rattaché à aucun projet** — le projet
  `kilingo` ne possède que `kilingo-ten.vercel.app` ;
- `misconfigured: true`, `serviceType: external` ;
- A actuellement servis : `52.60.72.148`, `15.223.21.1` ;
- **IPv4 recommandées aujourd'hui** : rang 1 `216.198.79.1` et `64.29.17.1`,
  rang 2 `76.76.21.21` ;
- **CNAME recommandé aujourd'hui** : rang 1
  `9627a85bfb45314b.vercel-dns-017.com.`, rang 2 `cname.vercel-dns.com.` ;
- nameservers : `ns1/ns2/ns3.power-dns.com`.

Ces valeurs diffèrent de celles relevées lors de la passe précédente : Vercel a
changé ses cibles recommandées. Aucun enregistrement DNS n'a été modifié, aucun
nameserver touché, et le domaine ne peut pas être déclaré opérationnel : il
n'est pas attaché, ne résout pas vers Vercel et son certificat n'est pas
Vercel.

### P.9 Risques restants et décision

Restent bloquants : sauvegarde Production inexistante, OTP candidat non
exécutable, backend Production non inventorié, domaine officiel non attaché,
Production Vercel non reproductible (`pwapub`, `gitDirty: 1`), 142 erreurs de
lint assumées et documentées, quatre dépendances directes divergentes entre
lockfiles.

**Décision : NO-GO.** Aucune publication, aucun merge, aucun déploiement
Convex, aucune modification DNS, aucune donnée Production touchée.

## Q. Préparation finale après `6b5419b` — 7 décembre 2026

### Q.1 Verrouillage, commits et état CI

| Élément | Valeur |
|---|---|
| HEAD au début de la passe | `b412814` (documentaire) |
| Code applicatif au départ | **identique à `6b5419b`** — `git diff 6b5419b..b412814 -- src index.html public vercel.json package.json package-lock.json bun.lock` vide |
| Commit technique 1 | `e0d5230` — lockfiles alignés, 10 fichiers `src/`, spec Atlas versionnée |
| Commit technique 2 | `f6d1869` — overrides réduits au strict nécessaire |
| Commits documentaires | celui qui porte cette section, puis ses corrections d'audit (`[skip ci]`) |
| `main` | `6693e6a`, non touchée |
| Force push | aucun ; quatre pushes, tous en avance rapide (`e0d5230`, `f6d1869`, `6f63023`, `2884ad7`) |

État des workflows sur `f6d1869` :

| Workflow | État | Lecture |
|---|---|---|
| `verify` (job du run 47821655061) | **success** à 12:37:04 | typecheck + 836 tests + build sur `f6d1869` |
| Responsive/mobile/PWA (même run) | **success** à 12:53:23 (17 min 33 s) | job vert sur `f6d1869` |
| `preview-e2e` (run 47821921665) | **failure** — étapes 8 et 9 | cause : OTP Development absent (Q.7) — étape 8 mesurée, étape 9 non rejouée ; pas une régression, ce rouge existait déjà sur `6b5419b` |

### Q.2 Dépendances : les quatre divergences sont alignées

Vercel construit avec `npm ci` (`vercel.json`) alors que la CI teste avec
`bun install --frozen-lockfile` : une divergence de lockfile faisait tester
une arborescence et livrer une autre.

| Paquet | npm avant | Bun avant | npm après | Bun après |
|---|---|---|---|---|
| `axios` | 1.20.0 | 1.22.0 | **1.22.0** | **1.22.0** |
| `framer-motion` | 12.42.2 | 12.43.0 | **12.43.0** | **12.43.0** |
| `zod` | 4.6.6 | 4.6.7 | **4.6.7** | **4.6.7** |
| `@zumer/snapdom` | 3.2.0 | 3.6.0 | **3.6.0** | **3.6.0** |
| `@playwright/test` | 1.64.1 | 1.64.1 | 1.64.1 | 1.64.1 |

La cible retenue est l'arborescence **déjà testée par la CI** (Bun), pas la
plus récente du registre : `framer-motion` reste en 12.43.0 alors que 15.0.1
existe, et `@zumer/snapdom` en 3.6.0 alors que 3.10.0 existe. Aucune montée
arbitraire n'a été faite.

Mécanique exacte, mesurée : le simple alignement de `zod` en 4.6.7 a d'abord
fait hoister par npm `@ai-sdk/provider-utils@3.0.48`, qui dépend d'`undici`
(5.29.0) et `@fastify/busboy` (2.1.1) : **2 vulnérabilités modérées et 2
hautes** sont apparues dans `npm audit`, alors que `bun audit` restait à zéro.
Deux corrections limitées ont donc été ajoutées :

- `zod` est **figé à `4.6.7`** dans `dependencies` (même convention que
  Playwright), ce qui garde la version 4.6.6 dans le sous-arbre
  `@vly-ai/integrations` via l'override existant ;
- l'override `@vly-ai/integrations` est limité à `zod` 4.6.6, `ai` 5.0.222 et
  `@ai-sdk/openai-compatible` 1.0.42. Le commit `f6d1869` a retiré les
  overrides `@ai-sdk/gateway` et `@ai-sdk/provider-utils` : `ai@5.0.222`
  épingle déjà la passerelle 2.0.121, et forcer `provider-utils` n'était pas
  nécessaire.

Seule différence résiduelle entre les deux arbres, lue dans les lockfiles :
npm résout `@ai-sdk/provider-utils` **3.0.30** dans les trois sous-arbres de
`@vly-ai/integrations` ; Bun garde **3.0.28** sous `@ai-sdk/openai-compatible`
et 3.0.30 ailleurs. Les deux installations passent, les deux audits restent à
zéro et le build Vercel est vert ; cette nuance est documentée, pas maquillée.

Résultat vérifié :

- `npm install --package-lock-only` puis `npm ci` → **exit 0** ;
- `bun install --lockfile-only` puis `bun install --frozen-lockfile` → **exit 0** ;
- versions réellement installées : `1.22.0`, `12.43.0`, `4.6.7`, `3.6.0`,
  `1.64.1`, `zod` imbriqué `4.6.6` ;
- `bun.lock` : **4 insertions, 1 suppression** (spec racine `zod` + overrides),
  aucun autre paquet déplacé ; `package-lock.json` : **239 lignes modifiées**
  (+142/−97), `undici` et `@fastify/busboy` absents ;
- `npm audit` : **0** ; `bun audit` : **0** (574 paquets) ;
- sur cette arborescence : typecheck **0**, `bun test` **836 pass / 1 skip /
  0 fail (192 518 assertions)**, `bun run build` **15,79 s** ;
- Vercel a réellement installé et construit ce commit : déploiement
  `dpl_3QoBfQB2mvT8guTzZD3z9kfBgnvY` **READY** en **88 s**, avec
  `installCommand: npm ci` et `buildCommand: npm run build`.

### Q.3 Lint : 142 → 141 erreurs, 58 → 44 avertissements

Aucune règle désactivée, aucun `eslint-disable`, aucune sévérité abaissée.

**`react-hooks/exhaustive-deps` : 14 → 0.** Chaque cas était traité :

| Fichier | Défaut réel | Correction |
|---|---|---|
| `fx/interact.tsx` | ménage d'un `requestAnimationFrame` jamais planifié | ref morte supprimée |
| `hooks/use-youtube-player.ts` | `hostRef.current` lu dans le ménage | hôte capturé au montage |
| `learner/Atlas.tsx` | effet relançable sans `query.length` | dépendance ajoutée |
| `learner/DailyChallengeModal.tsx` | `t` en dépendance inutile | retirée |
| `learner/AIConversationRoom.tsx`, `AchievementsView.tsx`, `AvatarPicker.tsx`, `ShadowView.tsx` | `x ?? []` recréé à chaque rendu : `useMemo` ne mémorisait rien | expression déplacée dans le `useMemo`, dépendance sur la source |
| `learner/ShadowView.tsx` | source du transcript absente ; `activeKind`/`t` absents ; garde du watchdog dépendant de l'objet `status` | dépendances ajoutées, booléen `pipelineActive` dérivé |
| `media/MediaRoomView.tsx` | `tFromClientX` (dépend de `max`) hors dépendances ; `activeSeg`/`activeSegYt` absents | calcul intégré au gestionnaire, ids dérivés |

**`react-hooks/purity` : 60 → 59.** `HomeView` appelait `Date.now()` à chaque
rendu via `useState(Date.now())` ; l'initialiseur est désormais paresseux.
Les 59 restants sont, vérification faite ligne à ligne sur la sortie
`eslint -f json` : **54 `Math.random`** — tous à l'intérieur d'un `useMemo`
(décors 3D et confettis, donc stables entre rendus) — et **5 `Date.now()`**
d'affichage : `AnalyticsDashboard.tsx:182`, `ProfileView.tsx:604` et `:606`,
`QuizRoom.tsx:368`, `openverse/Rayon.tsx:213`. Aucun n'est un défaut
d'exécution ; les corriger imposerait une horloge/seed partagée dans des
composants sans test visuel.

**Reste, inventorié et justifié** : `set-state-in-effect` 59 (44 fichiers),
`immutability` 20 (mutation d'objets three.js dans `useFrame` + 1 harnais),
`preserve-manual-memoization` 3 (React Compiler n'est pas activé : aucun
effet à l'exécution), `react-refresh/only-export-components` 44 avertissements
(HMR). Le lint n'est **pas** déclaré propre.

### Q.4 Atlas sur la Preview finale : 3 parcours verts

`tests/e2e-preview/atlas-hosted.e2e.ts` (versionné, ignoré sans bypass Vercel).
Premier passage avant le déploiement de `f6d1869` (build alors servi), puis
**rejeu sur l'alias qui sert `f6d1869`** (API Vercel : `aliasAssigned`, `gitSource.sha = f6d1869…`), contre
le backend Convex de Preview : **3/3 PASS en 22,2 s** (7,9 s / 6,6 s / 7,0 s).

| Parcours | Résultat | Preuves |
|---|---|---|
| `comment ça vas` | **PASS** 7,9 s | « Expression corrigée », « « Comment ça va ? » », « Fiche vérifiée », sens réel, explication contextuelle ; **aucune** occurrence de vodka/screwdriver/orange juice |
| `spin the block` | **PASS** 6,6 s | badge « Sens dépendant du contexte », avertissement de conflit, explication contextuelle, **traduction naturelle EN→FR** « Refaire un tour dans le quartier » |
| `zzqxwv` (inconnu) | **PASS** 7,0 s (cache) | « Je n'ai pas de fiche fiable pour « zzqxwv » », aucune fiche, aucun « Sens réel » ; log `[atlas] fallback honnête après 0.0s` |

**Limite de latence, nommée et mesurée deux fois** : au tout premier appel à
froid, le refus honnête d'un terme inconnu a pris **60,7 s** (cascade externe,
6 s par requête, sans budget global). Le cache dictionnaire du backend est de
24 h (`src/convex/dynamicDict.ts`) : le rejeu final du même terme est servi
instantanément, comme le prouve le log `fallback honnête après 0.0s`. Ce n'est
donc pas un blocage de livraison, mais un premier appel lent — limite produit
assumée, non corrigée ici. Interface en français uniquement, un invité par
parcours.

### Q.5 Shadow hébergé : SRT et voix rejoués après les changements d'effets

Les deux parcours ont été rejoués **uniquement parce que les effets React de
`ShadowView`, `MediaRoomView` et `use-youtube-player` ont changé** depuis
`6b5419b`. Le rejeu a eu lieu sur le build de `e0d5230`, qui porte exactement
le code applicatif exercé par `f6d1869` : le commit suivant ne touche que
`package.json` et les deux lockfiles, et Atlas a ensuite été rejoué sur
l'alias servant `f6d1869` (Q.4). Shadow n'a pas été rejoué sur ce dernier
déploiement, précisément parce qu'aucun fichier exécuté n'a changé ; Atlas
traverse la même application et le même backend. Spec temporaire non versionnée (supprimée
après le rejeu) ; les assertions portaient sur des faits observables, pas sur
des captures.

| Parcours | Résultat | Preuves |
|---|---|---|
| SRT 229 s | **PASS 22,5 s** | 7 segments ; `Google gtx — 7/7 segments traduits` ; `0 échos (fr → es)` ; seek « La fin du média » → « El fin de los medios » ; premier segment « empezamos por el principio » |
| Voix 11 s | **PASS 25,1 s** | `browser_whisper_local — 2 segments, 22 mots horodatés, audio 11.0 s` ; statut `processing` puis `completed` ; traduction `en → es` fournie par le moteur local du déploiement, **aucune requête distante**, 0,0 s ; 2 sous-titres finalisés, 0 expression d'argot |

Sens de traduction réellement exercés : Atlas **EN→FR** (la cible FR par
défaut n'affiche pas de traduction, donc la preuve vient d'une requête
anglaise), Shadow SRT **FR→ES**, Shadow voix **EN→ES**. Le seul échec console
toléré reste « Service worker : enregistrement impossible », déjà présent
avant la passe.

**Limites de précision, non maquillées** : voix de synthèse anglaise de 11 s,
un locuteur, modèle Whisper `base` du navigateur ; 2 segments seulement. Les
22 mots horodatés prouvent la chaîne audio → texte → mots → structures Shadow,
pas la qualité sur plusieurs locuteurs, sur un accent marqué ou sur un média
long. Le SRT de 229 s couvre 7 segments d'une seule vidéo.

### Q.6 Worker ASR : preuve d'artefact rouverte

Artefact `asr-worker-proof` du run **47810013030** (65 093 octets)
téléchargé et inspecté :

- `pipeline-asr.log` : `faster-whisper`, `lang=fr`,
  `text="pour tout le monde, bienvenue dans le monde."`,
  `1 segments, 8 mots horodatés`, `2 pass / 0 fail`, `45 expect() calls` ;
- `ln_pipeline.wav` : RIFF/WAVE, **22 050 Hz, mono, 16 bits, 2,21 s** ;
- assertions réellement exécutées par `tests/pipeline.asr.test.ts` :
  `segments.length > 0`, `end >= start` par segment, `words.length > 0`,
  `end >= start` par mot, `language === "fr"`, timestamps conservés à
  l'identique dans `fuseSubtitles`, aucun champ `words` fabriqué ;
- **traduction non prouvée** sur ce runner : LibreTranslate est absent, l'étape
  est sautée avec sa raison.

Précision de l'échantillon : une seule phrase synthétique (`espeak-ng`), modèle
`base`, 1 segment, « Bonjour » reconnu « pour ». Cela prouve la chaîne
audio → texte → mots horodatés → structures Shadow, pas la qualité sur voix
humaine, sur plusieurs locuteurs ou sur un WAV long.

### Q.7 OTP Development : blocage mesuré, pas supposé

`npx convex env list` → `You do not have permission to perform this operation
(deployment:env:view)`. Rien n'a été contourné. Permissions nécessaires sur le
déploiement Development `whimsical-kookabura-560` : `deployment:env:view`
**et** `deployment:env:write`. Ensuite seulement : lire `SITE_URL`, poser
`FREEBUFF_EMAIL_OTP_API_KEY`, exécuter une inscription e-mail réelle, vérifier
le code reçu, le profil, la session, la déconnexion et la révocation.

Preuve ajoutée par cette passe : la recette API hébergée, rejouée localement
avec les mêmes secrets de boîte que la CI, termine sur **15 PASS · 0 FAIL ·
1 SKIP** et sort en **code 3 (bloqué)** avec la raison exacte :

```
Recette bloquée : Backend Development incomplet :
variable FREEBUFF_EMAIL_OTP_API_KEY absente (configuration externe)
```

C'est la cause du rouge `preview-e2e` sur `f6d1869`, mesurée sur l'étape 8
(exit 3). L'étape 9 n'a pas été rejouée cette passe : ses deux tests navigateur
sont conditionnés à `PREVIEW_TEST_EMAIL` et échouaient déjà, sur `6b5419b`
comme ici, sur la même demande OTP non délivrée (message codé pour pointer la
clé absente). Ce rouge n'est **pas** une régression du candidat : sur le même build, backend (version
`20261204T222512Z-949806f864d2`, 6601 fiches / 30 langues), bundle lié au bon
hôte Convex, `/auth` 200, découverte, favoris, SRS, parcours, déconnexion,
verrouillage des fonctions internes et quota Shadow passent tous. Aucun
résultat de l'ancienne Production n'est transposé.

### Q.8 Convex Production : aucune sauvegarde possible

`formal-vulture-518` reste inaccessible avec la clé disponible
(`CONVEX_DEPLOY_KEY` liée à un seul déploiement Development). Aucune
sauvegarde, aucun inventaire de fonctions, aucune comparaison de schéma,
aucune migration, aucun seed. Permissions à accorder :
`deployment:backups:create` + `deployment:env:view`, puis autorisation
explicite du propriétaire avant toute écriture. La procédure de sauvegarde,
le déploiement additif et le rollback restent ceux préparés en §L et §M (clé
autorisant aussi `deployment:data:view`, export vérifié, rollback par
redéploiement du backend Production actuel) ; rien n'en a été exécuté.

### Q.9 Vercel et domaine : rattachement fait, DNS et TLS non validés

- `app.kilingo.com` est **rattaché au projet `kilingo`**
  (`prj_6udD5OqPJkNHQaWDzAxg8qbryuZA`), `verified: true`.
- `misconfigured: true` : les A servis sont `52.60.72.148` et `15.223.21.1`,
  aucun CNAME ; nameservers `ns1/ns2/ns3.power-dns.com` (serviceType
  `external`).
- Enregistrements **exacts renvoyés par Vercel après rattachement** :
  A rang 1 `216.198.79.1` + `64.29.17.1`, rang 2 `76.76.21.21` ;
  CNAME rang 1 `9627a85bfb45314b.vercel-dns-017.com.`, rang 2
  `cname.vercel-dns.com.`.
- `curl https://app.kilingo.com` échoue toujours en TLS :
  `EE certificate key too weak` (`ssl_verify_result=66`). **Aucun DNS n'a été
  modifié** ; le domaine n'est pas déclaré opérationnel.

### Q.10 Décision

Toujours bloquants : OTP candidat non exécutable (permissions Convex : la
recette hébergée sort en « bloqué »), sauvegarde Production inexistante,
backend Production non inventorié, domaine officiel non résolu vers Vercel et
certificat TLS invalide, Production Vercel non reproductible pour l'instant,
141 erreurs et 44 avertissements de lint assumés, refus Atlas d'un terme
inconnu lent au premier appel seulement (60,7 s à froid, 0,0 s ensuite via le
cache 24 h — limite produit documentée).

**Décision : NO-GO.** Aucune fusion, aucune migration, aucun déploiement
Production, aucune modification DNS.

## R. Remédiation finale après `742080a` — 7 décembre 2026, 13 h 50 UTC

Cinq commits sur `work/p034-shadow-privacy` :

- `808c6ad` — borne la cascade Atlas et supprime les attentes de 60 s ;
- `8a6de12` — rendu déterministe, états dérivés retirés ;
- `742080a` — répare la résolution `@ai-sdk/provider-utils` du lock npm ;
- `49300fa` — consigne cette section §R ;
- `a0dd2e4` — borne l'étage Urban Dictionary par la même échéance.

Aucune règle de lint désactivée, aucun `eslint-disable` ajouté, aucune écriture
sur le backend Convex Production, aucun enregistrement DNS modifié.

### R.1 Atlas : cascade bornée de bout en bout

- Budgets dans `src/lib/atlasBudget.ts` : interface **12 s**, action Convex
  `lookupDynamic` **9 s**, résolution locale **8 s**, plancher utile **700 ms**.
- Chaque fetch de la cascade reçoit une échéance absolue (`deadlineFrom`) ;
  `translateRemote` l'accepte aussi : Groq ne peut plus ouvrir un timeout de
  60 s, les planchers Groq/Qwen passent de 5 s à 1 s, MyMemory est enveloppé
  d'un `try/catch`.
- Urban Dictionary reçoit désormais la même échéance (`deadline` optionnel) :
  timeout `min(8 s, temps restant)` et aucun appel sous le plancher de
  700 ms. C'était le dernier étage encore capable de courir après l'échéance
  (relevé par l'audit de cette passe).
- Un seul propriétaire du calcul : `ovStudioEngine`, Groq et Qwen passent par
  `boundedTimeout` / `remainingMs` d'`atlasBudget` au lieu de réimplémenter le
  temps restant ; sous 1 s restante, Groq/Qwen n'ouvrent plus d'appel.
  `qwenTranslate.ts` n'est pas dans la cascade vivante (Groq → local →
  MyMemory) ; il est borné par le même helper au cas où il serait réactivé.
- Trois planchers, chacun avec un rôle distinct : **700 ms** plancher d'une
  requête unitaire (`boundedTimeout`), **900 ms** plancher d'un étage de la
  cascade dynamique (il faut encore traduire ce que l'étage renvoie),
  **500 ms** porte d'entrée de `translateRemote` (en dessous, aucun moteur
  n'est appelé).
- Un échec dû au budget n'est **jamais** mis en cache négatif : la règle des
  80 % du budget consommé distingue « pas de définition » de « budget épuisé »,
  et `origin: "timeout"` n'est pas cacheable. L'entrée « en vol » est retirée
  avant résolution (jeton `Symbol`), donc « Réessayer » relance une vraie
  requête au lieu de recevoir le `null` précédent.
- Interface : statut `timeout` distinct de `none`, message « Recherche
  interrompue après 12 s » et bouton « Réessayer » ; `loading` ne reste plus
  bloqué quand une définition statique est déjà affichée
  (`loading = loadingDict && !head`).
- 18 tests ajoutés (`tests/atlasBudget.test.ts` 11, `tests/translateDeadline.test.ts`
  3, `tests/urbanDeadline.test.ts` 4) : cache froid = 1 requête, cache chaud
  = 0 requête, erreur réseau, 503, budget 900 ms rendu sous 1,8 s sans cache
  négatif, `translateRemote` borné, Urban Dictionary borné (échéance dépassée
  ⇒ zéro appel ; service muet ⇒ main rendue sans rien cacher ; service
  disponible ⇒ définition + cache), `lookupDynamic` en `timeout` pour un
  budget de 1 500 ms quand UD est muet.

### R.2 Mesures Atlas après correctif

Action `dynamicDict:lookupDynamic` appelée directement sur le backend
Development (`whimsical-kookabura-560`, `budgetMs: 9000`), trois termes
inconnus distincts, chacun appelé deux fois :

| terme | cache froid | cache chaud |
|---|---|---|
| `atlas77331` | 4 048 ms | 169 ms |
| `atlas13999` | 1 671 ms | 167 ms |
| `atlas06610` | 1 660 ms | 164 ms |

Avant correctif, le même parcours d'un terme inconnu mesurait **60,7 s** au
premier appel (§Q.10). Les tests `convex-test` à `fetch` simulé prouvent
l'arrêt dans le budget : `translateRemote` muet rend la main, Urban Dictionary
muet rend la main à l'échéance (aucun appel sous le plancher, rien n'est mis
en cache), `lookupDynamic` sort en `timeout` en ~1,5 s pour un budget de
1 500 ms, et la résolution locale à budget 900 ms rend la main sous 1,8 s
(assertion). L'enveloppe 9 s / 12 s est appliquée par le code ; aucun test ne
pilote le minuteur de 12 s de l'interface — limite explicite.

Preview hébergée : déploiement `dpl_BYKuEPQCKcy53m2nfEUa2cDosLu8` (SHA
`742080a`) READY en 82 s, poussé sur l'alias de branche.
`tests/e2e-preview/atlas-hosted.e2e.ts` : **3/3 PASS en 20,0 s** (corrige et
explique, contextualise une expression, refuse honnêtement un terme inconnu),
puis **3/3 PASS en 20,2 s** après redéploiement du backend Development avec
l'échéance Urban Dictionary (14:09:43).
La ligne `[atlas] fallback honnête après 0.1s` correspond au terme inconnu
déjà servi par le cache 24 h : ce n'est pas une mesure à froid, et elle n'est
pas présentée comme telle.

Limite honnête : le budget serveur n'a pas été observé pendant une panne
réelle d'un fournisseur ; il est couvert par les tests unitaires à `fetch`
simulé, pas par une panne provoquée sur le backend hébergé.

### R.3 Lint : 141 → 61 erreurs, sans rien désactiver

| règle | avant | après |
|---|---|---|
| `react-hooks/purity` | 59 | **0** |
| `react-hooks/preserve-manual-memoization` | 3 | **0** |
| `react-hooks/exhaustive-deps` | erreurs résiduelles | **0** |
| `no-unused-vars` | erreurs résiduelles | **0** |
| `react-hooks/set-state-in-effect` | — | **42** |
| `react-hooks/immutability` | — | **19** |
| **Total erreurs** | **141** | **61** |
| `react-refresh/only-export-components` (avertissements) | 44 | 44 |

Les 59 `purity` sont supprimés par deux primitives : `src/lib/stableRandom.ts`
(PRNG déterministe à la place de `Math.random` décoratif) et `src/hooks/useNow.ts`
(horloge partagée via `useSyncExternalStore` à la place de `Date.now()` au
rendu). Trois défauts réels ont été corrigés, pas contournés : le brouillon
Atlas recopié par effet (`808c6ad`), `useLocalizedText` qui appliquait une
traduction périmée après un changement de langue et le harnais de test qui
écrivait un global au rendu (`8a6de12`).

Répartition des 42 `set-state-in-effect` restants, par cause :

| catégorie | nb | emplacements |
|---|---|---|
| Reset de l'état de requête avant une lecture asynchrone (l'état appartient à la requête, pas au rendu) | 20 | Atlas 3, ContentDetail 2, MediaRoomView 2, BookDetail, EpisodeList, InviteView, MediaHubScreen, QuizRoom, Rayon, SearchBar, ShadowPlayers, RpmAvatar, ShareModal, TikTokEmbed, YouTubeEmbed, `use-tiktok-player` |
| Redémarrage volontaire d'une séquence à l'ouverture d'une modale ou au changement d'entrée | 13 | LastChanceModal 2, InterfaceLanguageGate 2, ShadowView 2, DailyChallengeModal, LootBoxModal, FocusDialog, AchievementsView, SubtitlePanel, MediaRoomView, Players |
| Initialisation unique depuis `localStorage`/`sessionStorage`/URL/requête, gardée par un test | 8 | AchievementsView, AppShell, AIConversationRoom, MascotProvider, ShadowView, `useInstallPrompt`, `useThemeMode`, HeroBackdrop |
| Abonnement à un émetteur externe (embla) dont le callback pose du state | 1 | `ui/carousel.tsx:96` |

Répartition des 19 `immutability` :

| catégorie | nb | détail |
|---|---|---|
| Mutation de buffers GPU Three.js dans `useFrame` | 18 | LootChest3D 6, ParticleNetwork 6, LevelUp3D 4, Trophy3D 2 |
| Affectation d'un objet scène Three.js construit en `useMemo` | 1 | LootChest3D `scene.environment = target.texture` |

Règles sans pertinence pour ce dépôt, documentées mais **non désactivées** :

- `react-hooks/immutability` : les 19 occurrences portent sur des objets
  impératifs Three.js (buffers GPU, environnement de scène) jamais lus pendant
  le rendu React ; les passer en state recréerait les buffers à chaque frame.
  Seule exception traitée comme un vrai défaut : l'écriture d'un global au
  rendu dans le harnais de test, corrigée.
- `react-refresh/only-export-components` (44 avertissements, inchangés) :
  ne concerne que le confort HMR de Vite, sans effet à l'exécution ni en
  Production ; les fichiers mixtes exportent des primitives shadcn/ui.

### R.4 Lockfiles : un seul arbre, zéro vulnérabilité

`@ai-sdk/openai-compatible@1.0.42` exige exactement
`@ai-sdk/provider-utils@3.0.28`, mais le lock npm installait 3.0.30 dans son
sous-arbre : `npm ls` sortait en `ELSPROBLEMS`. L'override ciblé
`"@ai-sdk/openai-compatible": { "@ai-sdk/provider-utils": "3.0.28" }` rétablit
la version déclarée.

- `@vly-ai/integrations` (plugin Vite `vlyPlugin` **et** module
  `src/lib/vly-integrations.ts`) est le seul consommateur de cette chaîne ;
  ce n'est pas le chemin d'apprentissage, mais le doublon pouvait exister dans
  le bundle, donc le lock a été aligné au lieu d'être ignoré.
- Résultat : `npm ls` sans `ELSPROBLEMS`, `npm ci` exit 0,
  `bun install --frozen-lockfile` exit 0, `npm audit` **0** vulnérabilité,
  `bun audit` **0** ; 3.0.28 sous `openai-compatible`, 3.0.30 sous
  `ai`/`@ai-sdk/gateway`, dans les deux gestionnaires.

### R.5 OTP Development : toujours bloqué, aucune inscription simulée

`npx convex env list` sur `whimsical-kookabura-560` répond :

> You do not have permission to perform this operation (deployment:env:view)

Les permissions `deployment:env:view` et `deployment:env:write` manquent : il
est impossible de lire ou de poser `SITE_URL` et
`FREEBUFF_EMAIL_OTP_API_KEY`. Aucune inscription réelle n'a donc été tentée,
et aucun PASS n'est déclaré.

Rejeu local de la commande exacte de la CI
(`PREVIEW_CI=1 bun run verify:preview`) : **15 PASS · 0 FAIL · 1 SKIP**, le
SKIP étant `auth.otp` (« variable FREEBUFF_EMAIL_OTP_API_KEY absente »), avec
sortie code 3 « Recette bloquée ». La CI `preview-e2e` est rouge pour cette
seule raison externe (étapes 8 et 9), pas pour un échec applicatif.

### R.6 Convex Production `formal-vulture-518` : intact

La seule clé disponible est `dev:whimsical-kookabura-560`. Aucun accès à
`formal-vulture-518`, donc aucune sauvegarde, aucun inventaire, aucune
comparaison de schéma et **aucune écriture**. Le déploiement Development a été
fait avec `npx convex dev --once --tail-logs disable` ; `npx convex deploy`
n'a jamais été lancé.

### R.7 Domaine `app.kilingo.com` : préparé, rien modifié

- Rattaché au projet `kilingo`, `verified: true`, `misconfigured: true`.
- A servis : `15.223.21.1` et `52.60.72.148` ; nameservers power-dns
  (`external`), donc zone DNS non lisible par l'API Vercel.
- Enregistrements exacts à poser (renvoyés par Vercel) : CNAME rang 1
  `9627a85bfb45314b.vercel-dns-017.com.` ; ou A rang 1 `216.198.79.1` +
  `64.29.17.1`, rang 2 `76.76.21.21` / `cname.vercel-dns.com.`.
- `curl https://app.kilingo.com` échoue toujours en TLS
  (`EE certificate key too weak`, `ssl_verify_result=66`).
- **Aucun enregistrement n'a été modifié** : la zone appartient au
  propriétaire et la modification exige son autorisation explicite.

### R.8 CI sur `742080a`

- `verify` (run `47835189965`, SHA `742080a`) : **les deux jobs en succès** —
  `verify` (typecheck, tests, build) à 13:53:14, `Responsive, mobile émulé et
  PWA` à 14:08:31 (16 min).
- Run `47838789742` (SHA `a0dd2e4`, correctif Urban Dictionary) : job `verify`
  **succès** à 14:12:23 (typecheck 14:11:26, tests 14:11:42, build 14:12:20) ;
  job `Responsive, mobile émulé et PWA` **annulé** à 14:17:03 par le push
  suivant (concurrence), donc sans conclusion.
- Run `47839978704` (SHA `d7a20b8`, tests + docs) : **les deux jobs en
  succès** — `verify` à 14:18:32, `Responsive, mobile émulé et PWA` à
  14:35:05. Le commit final `01a1ce6` ne touche qu'un commentaire de
  `qwenTranslate` et cette section, poussé en `[skip ci]`.
- `preview-e2e` (run `47835459934`, déclenché par le déploiement Vercel) :
  étapes 8 et 9 en échec, cause unique documentée en R.5 (OTP absent).
  L'étape 9 est conçue pour « échouer si bloquée ».
- Suite Preview complète rejouée localement sur l'alias du SHA `742080a` :
  **9 passés / 1 échec** en 53,2 s ; l'unique échec est le parcours
  `preview.e2e.ts` « connexion OTP », refusé par le backend avec
  « Impossible d'envoyer le code » (clé OTP absente). Atlas 3/3, gardes 4/4,
  profils invités 2/2 sont verts. Atlas rejoué 3/3 après le redéploiement
  Development du correctif Urban Dictionary (R.2).
- Conséquence honnête : la CI est **verte sur `742080a` et sur `d7a20b8`**
  (les deux jobs à chaque fois). Sur `a0dd2e4`, le job responsive a été annulé
  par concurrence — aucun PASS n'est revendiqué pour ce run partiel.

### R.9 Pull Request vers `main` : prête, non ouverte

Les cinq commits listés en tête de §R et cette section constituent la PR.
Elle n'est **pas ouverte** et **pas fusionnée** : la décision reste NO-GO, et
l'ouverture / fusion sera faite par le propriétaire après levée des blocages
ci-dessous.

**Titre :** `Kɪ́LINGO — budget Atlas, rendu déterministe et lockfiles alignés`

**Corps :**

```markdown
## Résumé
- Atlas : cascade bornée (interface 12 s, action 9 s, local 8 s), plus aucune
  attente de 60 s, message honnête + « Réessayer », pas de cache négatif sur
  budget épuisé
- Urban Dictionary : même échéance que la cascade (timeout min(8 s, restant),
  aucun appel sous 700 ms), 4 tests convex-test dédiés
- rendu déterministe : plus aucun `Math.random`/`Date.now()` au rendu
  (`stableRandom`, `useNow`), états dérivés calculés pendant le rendu
- lockfiles : `@ai-sdk/openai-compatible` résout `provider-utils` 3.0.28 dans
  npm et Bun, `npm ls` sans ELSPROBLEMS
- lint : 141 → 61 erreurs sans désactiver aucune règle, 42
  `set-state-in-effect` et 19 `immutability` classés et documentés
- docs : section §R (mesures, limites, blocages, décision NO-GO)

## Preuves
- typecheck 0 ; 854 tests passés / 1 skip ; build 0 ; `npm ci` 0 ;
  `bun install --frozen-lockfile` 0 ; audits npm et bun à 0 vulnérabilité
- Atlas hébergé (SHA `742080a`) : 3/3 PASS avant et après redéploiement
  Development du correctif UD ; action directe 1,7–4,0 s à froid, 0,16 s à
  chaud ; suite Preview complète 9/10 (seul échec : OTP sans clé)
- recette API : 15 PASS / 0 FAIL / 1 SKIP (clé OTP Development absente)
- CI `verify` + `Responsive, mobile émulé et PWA` : vertes sur `742080a` et
  `d7a20b8`

## Blocages (NO-GO)
- permissions Convex `deployment:env:*` absentes : OTP non testable
- backend Production non sauvegardé ni inventorié, aucune clé fournie
- `app.kilingo.com` : DNS non modifié, TLS invalide
- 61 erreurs / 44 avertissements de lint assumés
```

### R.10 Décision

Blocages restants, inchangés :

1. OTP Development non exécutable (permissions Convex `deployment:env:*`) ;
2. backend Convex Production ni sauvegardé, ni inventorié, ni accessible ;
3. `app.kilingo.com` non résolu vers Vercel, certificat TLS invalide ;
4. 61 erreurs et 44 avertissements de lint assumés et documentés ;
5. budget serveur Atlas non observé pendant une panne réelle de fournisseur.

Le blocage « refus Atlas de 60,7 s à froid » de §Q.10 est **levé** : mesure
après correctif en R.2 (1,7 s à 4,0 s à froid, 0,16 s à chaud, plafond 12 s).

**Décision : NO-GO.** Aucune fusion, aucune migration, aucun déploiement
Production, aucune modification DNS.

## S. Dernière passe de validation après `97bbf51` — 7 décembre 2026, 15 h UTC

Cette passe ne rejoue pas les audits antérieurs : elle ferme les preuves
manquantes (minuteur d'interface, pannes fournisseurs réelles), traite le
lint restant, et constate les blocages externes inchangés.

### S.1 Identité du candidat

| Objet | Valeur |
|---|---|
| HEAD au début de la passe | `97bbf51` |
| Code applicatif de cette passe | `24bc878` puis `3774b74` |
| Tests et outillage seuls | `c79ca7e`, `362c4fb` (gel d'horloge), `25b93a1` (contenu dynamique) — aucun fichier applicatif |
| Documentation | `47cf417`, `3e91ab8`, puis le commit de cette mise à jour `[skip ci]` |
| Preview de référence | `dpl_2EfWbswyzr2i6tKiDbv8gLay1vx4`, `READY`, SHA `3774b74` (l'alias a depuis servi les builds de `c79ca7e`/`47cf417`, application identique) |
| Alias de branche | `kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` |
| Backend Development | `whimsical-kookabura-560` (fonctions redéployées le 7/12 à 15:09 UTC) |

Les commits `24bc878` et `3774b74` touchent le code applicatif ; `c79ca7e`
ne touche que `tests/e2e-preview/`. La Preview construite sur `3774b74`
sert donc exactement le code applicatif final ; le build du commit de tests
est identique côté application. Aucun fichier applicatif n'a changé après
la dernière Preview `READY` citée. Les commits documentaires ne sont pas
comptés comme builds.

La CI du SHA `25b93a1` (dernier commit de tests, même code applicatif que
`3774b74`) est **verte** : jobs « verify » et « Responsive, mobile émulé et
PWA » en succès. Les runs verts antérieurs sur `742080a`/`d7a20b8` ne
couvraient pas cette passe ; celui-ci la couvre.

### S.2 Minuteur Atlas de 12 secondes — test navigateur réel

Banc : `tests/e2e-preview/atlas-timer.e2e.ts` (+ fixture
`atlasTimerFixtures.ts`). Il ouvre la vraie application sur la Preview, laisse
le vrai WebSocket Convex transporter l'action `dynamicDict:lookupDynamic`
(budget 9 s), et **retient uniquement la trame `ActionResponse`** pour simuler
un fournisseur lent. Aucun protocole n'est fabriqué : la trame retenue est
celle du backend. L'horloge est gelée (`page.clock.install()` puis `pauseAt` à un instant
fixe avec 5 s de marge, pour éviter la course « fast-forward to the past »).
Trois exécutions consécutives ont donné 6/6 PASS (18 scénarios sur 18) ;
la version finale, qui exige en plus le contenu communautaire rendu, repasse
6/6.

| Scénario | Résultat |
|---|---|
| réponse avant expiration (5 s) → définition communautaire réellement rendue (terme sans fiche locale « asdfghjkl »), pas de message | PASS (7,5 s) |
| état de recherche visible, puis 11 900 ms sans expiration | PASS |
| expiration à 12 000 ms → « Recherche interrompue après 12 s » | PASS |
| bouton « Réessayer » → nouvelle action, ancienne réponse ignorée | PASS (11,3 s) |
| réponse juste avant la limite (11,9 s) acceptée | PASS (9,2 s) |
| recherches successives : réponse de l'ancienne requête ignorée | PASS (10,3 s) |
| quitter Atlas pendant la recherche : réponse tardive sans effet | PASS (10,8 s) |
| changement de langue cible pendant la recherche : ancienne réponse ignorée | PASS (9,1 s) |

**6/6 PASS** sur le SHA `3774b74` : trois exécutions consécutives après le correctif d'horloge, puis la version finale (assertion de contenu) repasse 6/6. Deux défauts réels ont été trouvés et
corrigés par ce banc :

1. la fixture délivrait la trame avec `server.send` (vers le backend), qui la
   rejetait en `FatalError` — corrigé en `route.send` (vers la page) ;
2. Convex réémet un nouveau tableau `localRows` à contenu identique, ce qui
   relançait la cascade dynamique et jetait une réponse déjà arrivée.
   `localRowsKey` (signature stable des identifiants) remplace l'identité du
   tableau dans les dépendances de l'effet.

Limite honnête, y compris pour le critère « annulation des appels devenus
inutiles » : l'annulation côté client reste un drapeau `cancelled` ; le
serveur borne l'action à 9 s, il n'y a pas d'abort réseau de l'action Convex.
Le banc prouve que la réponse devenue inutile est ignorée, pas que la requête
réseau est interrompue.
Le banc ne s'exécute que si le bypass Preview est présent (sinon `skip`, jamais
un faux PASS).

### S.3 Pannes de fournisseurs — serveur HTTP local réel

`tests/providerFaults.integration.test.ts` (18 tests) démarre un vrai serveur
`node:http` sur `127.0.0.1` et fait passer les connecteurs par de vraies
requêtes : 500, 429, délai excessif, connexion refusée, connexion interrompue,
JSON invalide, service silencieux, réponse après expiration. Les URL sont
surchargées par `URBAN_DICTIONARY_URL`, `MYMEMORY_URL`, `GROQ_CHAT_URL`,
`QWEN_CHAT_URL` ; les défauts de production sont inchangés.

Défaut réel trouvé et corrigé : un `none` obtenu **après une panne** était
mis en cache 24 h comme une absence de définition. `searchUrban` renvoie
désormais une sentinelle `failed` distincte de `null`, et `lookupDynamic`
marque `degraded` pour ne jamais cacher ce `none`. Aucun cache négatif, aucun
résultat ancien, aucune requête résiduelle après expiration dans les tests.
La suite complète reste **872 pass / 1 skip / 0 fail**.

Limite honnête : ces tests prouvent le comportement des connecteurs face à un
serveur contrôlé, pas une panne réelle d'un service public tiers.

### S.4 Lint — 61 → 55 erreurs, aucune règle applicative désactivée

Mesure finale : **55 erreurs / 44 avertissements** (36
`react-hooks/set-state-in-effect`, 19 `react-hooks/immutability`).
**Six erreurs en moins**, sans ajouter de `eslint-disable` pour le code
applicatif et sans modifier la configuration : sept fichiers revus
(`InterfaceLanguageGate`, `ContentDetail`, `Players`, `YouTubeEmbed`,
`RpmAvatar`, `carousel` avec `off("reInit")`, `LootChest3D` avec
`scene.environment` en effet de commit) ; les deux derniers sont des
corrections défensives qui ne changent pas le compteur. La configuration
garde des dérogations **préexistantes et limitées aux tests**
(`react-hooks/rules-of-hooks` sur `tests/e2e-preview/**`,
`no-useless-escape` sur une fixture historique) : aucune règle n'est
désactivée pour l'application. Le tableau complet
fichier/règle/cause/risque/décision/test des 61 entrées est dans
`docs/lint-triage-97bbf51.md`.

Le lint **n'est pas déclaré propre** : 55 erreurs restent, majoritairement des
synchronisations d'un système externe ou des cycles de requête documentés
(chargement conditionnel, initialisation de modale, registre WebGL), pour
lesquelles un calcul dérivé changerait le comportement. Aucune n'est masquée.

### S.5 Tests et non-régression

| Vérification | Résultat |
|---|---|
| `bun run typecheck` | 0 erreur |
| `bun test` | 872 pass / 1 skip / 0 fail (59 fichiers) |
| `npm ci` | 0 |
| `bun install --frozen-lockfile` | 0 |
| `npm audit` (complet) | 0 vulnérabilité |
| `bun audit` | 0 vulnérabilité (574 paquets) |
| `bun run build` | 0 (16,8 s) |
| Playwright Atlas hébergé | 3/3 PASS sur `3774b74` |
| Playwright Shadow (`preview.e2e.ts`) | **bloqué** : connexion OTP refusée, clé Development absente |
| `verify:preview` local | 15 PASS / 0 FAIL / 1 SKIP, code 3 (OTP) |
| CI `verify` + `Responsive, mobile émulé et PWA` | **vertes** sur `25b93a1`, dernier commit de tests (même code applicatif `3774b74`) |
| CI `preview-e2e` | **rouge** sur `3774b74` et `c79ca7e` : étape API code 3 (OTP) ; étape navigateur code 1, cause exacte non exposée par les logs publics — le même parcours échoue localement à l'OTP |

Le skip unique est le même que les passes précédentes (worker ASR réel) ; il
n'est pas transformé en PASS. La Preview correspond au code applicatif testé
(`3774b74`) ; le dernier SHA de tests `25b93a1` (docs `b2b2d57`) ne modifie aucun fichier servi.

### S.6 OTP Development — toujours bloqué

`npx convex env list` échoue avec :
« You do not have permission to perform this operation
(`deployment:env:view`). This is determined by the permissions granted to
CONVEX_DEPLOY_KEY. » `--prod` est ignoré et retombe sur la clé Development.
Sans `deployment:env:view`/`write`, `FREEBUFF_EMAIL_OTP_API_KEY` ne peut pas
être posée, aucune inscription réelle n'est possible, et
`verify:preview` sort en code 3 avec `SKIP auth.otp`. Aucun contournement.

### S.7 Production `formal-vulture-518` — aucune écriture

Aucune clé Production n'est fournie ; seule la clé Development existe. Aucun
inventaire, aucune sauvegarde, aucune comparaison n'est donc possible, et
aucune écriture n'a été tentée : pas de seed, pas de suppression, pas de reset,
pas de modification d'utilisateur.

### S.8 Domaine `app.kilingo.com` — constat, rien modifié

Lecture Vercel : domaine `verified: true`, `misconfigured: true`,
`serviceType: external`, zone déléguée à `ns1/ns2/ns3.power-dns.com`.
Aujourd'hui : `aValues = 52.60.72.148, 15.223.21.1`, aucun CNAME. Vercel
recommande, par ordre de rang :

1. CNAME `app` → `9627a85bfb45314b.vercel-dns-017.com.` (rang 1) ;
2. à défaut, A `app` → `216.198.79.1` et `64.29.17.1` (rang 1).

Le TLS public a déjà renvoyé `EE certificate key too weak`. Aucun
enregistrement n'a été modifié : la zone appartient au propriétaire du DNS.
Après autorisation, vérifier propagation, HTTPS, certificat, redirections,
métadonnées et sitemap.

### S.9 Décision

| Critère GO | État |
|---|---|
| code exact testé | Oui pour l'application (`3774b74`, Preview `READY`) |
| régressions absentes | Oui sur les suites locales ; `preview-e2e` rouge (API : OTP ; navigateur : cause non exposée) |
| lint problématique corrigé/justifié | Partiel : 55 erreurs classées, aucune désactivée |
| délai Atlas 12 s testé | **Oui**, 6/6 navigateur réel, 3 exécutions consécutives (18/18) |
| annulation des appels inutiles | Partielle : réponse ignorée prouvée, pas d'abort réseau (limite documentée) |
| pannes fournisseurs traitées | **Oui**, 18 tests à serveur réel |
| OTP candidat réel | **Non** (permissions Convex) |
| sauvegarde Production vérifiée | **Non** (aucun accès) |
| compatibilité backend démontrée | Partielle : 15 PASS local, OTP non exécuté |
| domaine HTTPS valide | **Non** (`misconfigured: true`, TLS invalide) |
| rollback prêt | Oui côté Vercel (déploiement précédent `dpl_2e4HT59…`, SHA `24bc878`) ; pas de rollback Production Convex possible sans accès |

**Décision : NO-GO.** Le minuteur et les pannes sont désormais prouvés, mais
l'OTP réel, la sauvegarde Production et le domaine HTTPS restent bloqués.

### S.10 Éléments restant à fournir

1. Permissions Convex `deployment:env:view` et `deployment:env:write` sur la
   clé Development, puis `FREEBUFF_EMAIL_OTP_API_KEY` dans l'environnement
   Development ; ensuite `preview-e2e`, inscription réelle, email, code,
   profil, session, déconnexion, révocation.
2. Accès Production autorisé + sauvegarde créée, intégrité vérifiée et
   restauration documentée avant toute écriture.
3. Autorisation du propriétaire DNS pour le CNAME (ou les A) ci-dessus, puis
   contrôle propagation/HTTPS/certificat/redirections/sitemap.
4. Rejeu de la CI `verify` et `Responsive/PWA` sur le SHA final, et
   `preview-e2e` une fois l'OTP configuré.

Le candidat applicatif est prêt et testé ; la livraison ne l'est pas.
