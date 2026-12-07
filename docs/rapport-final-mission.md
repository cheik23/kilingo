# Mission finale Kɪ́LINGO — rapport de résolution coordonnée

**Date :** 7 décembre 2026, 21 h UTC
**Dépôt :** `cheik23/kilingo` — branche `work/p034-shadow-privacy`
**Candidat de code de cette passe :** `531b599884aedcd1522adc1d2fd4e22c5c8a769d`
(deux commits de code : `a225d8a` puis `531b599`)
**Candidat applicatif précédent :** `3774b74` (source identique à la Preview `5ed34dc`)
**`main` :** `6693e6ad2b26bd5b6fa0ab38b50c5c20d4410368` — **non modifiée**
**Décision : `NO-GO`.** Aucune PR, aucun merge, aucun déploiement Production,
aucune écriture Convex Production, aucun DNS modifié.

> Légende : **PASS** = exécuté et observé ; **FAIL** = exécuté et en échec ;
> **BLOCKED** = dépendance externe absente ; **NOT TESTED** = aucune preuve.
> Un test ignoré n'est jamais compté comme réussi.

---

## 1. État GitHub

| Élément | Valeur |
|---|---|
| Dépôt | `cheik23/kilingo` (public) |
| Branche de travail | `work/p034-shadow-privacy` |
| HEAD de code (local = distant) | `531b599884aedcd1522adc1d2fd4e22c5c8a769d` |
| HEAD documentaire | `d637bb3a0e93e6d0c6bee97eeaecf70f1969fe72`, puis le commit de cette passe (`docs/` seuls) |
| `main` | `6693e6ad…` — inchangée, aucun commit de cette passe |
| PR ouvertes | **0** (`GITHUB_LIST_PULL_REQUESTS`, état `all`) |
| Worktree | propre, hors `artifacts/` non suivi (préexistant) |
| Force push / reset | aucun |

Derniers commits : `d637bb3` (docs), `531b599` (code), `b9ff7a1`, `ada87f2`,
`80de98b` (docs),
`a225d8a` (code), `5ed34dc`, `b2b2d57`, `25b93a1`, `3e91ab8`, `362c4fb`,
`47cf417`, `c79ca7e`, `3774b74` (candidat applicatif précédent), `24bc878`.

## 2. HEAD et commit de code

La chaîne d'identité est vérifiable sans supposition :

| Maillon | Preuve |
|---|---|
| Code applicatif candidat précédent | `3774b74` — `git diff 3774b74..5ed34dc -- src public index.html vite.config.ts package.json vercel.json convex.config.ts convex.json eslint.config.js tsconfig*.json postcss.config.cjs components.json` : **vide** |
| Preview qui l'a servi | `dpl_2EfWbswyzr2i6tKiDbv8gLay1vx4` (`gitSource.sha = 3774b74…`) |
| Preview de la veille | `dpl_7PVcfpo6zf8bi57CAn4L8h5u5vqy`, `gitSource.sha = 5ed34dc…`, alias de branche |
| Preview intermédiaire | `dpl_8oojZgbehtaNqFQFkemrUWgpsY7K`, `gitSource.sha = a225d8a…`, READY |
| **Preview du code candidat** | `dpl_ComkrdTA3v12DMnkQsbWAXRMomm3`, `gitSource.sha = 531b599…`, **READY**, alias `kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app`, URL immuable `kilingo-99pss195t-g-c35c.vercel.app` |
| Preview du commit documentaire | `dpl_EpKscPvVWBWEDKWjuemqZfV2mYi7`, `gitSource.sha = d637bb3…`, READY — code applicatif identique à `531b599`. Le `[skip ci]` ne bloque pas Vercel ; `preview-e2e`, déclenché par `deployment_status`, s'exécute donc aussi sur les commits documentaires, alors que `verify` (sur `push`) est sauté |
| Workflow `preview-e2e` | job du run #77 (`a225d8a`) : `head_sha` = SHA déployé, étape 2 « Checkout du commit réellement déployé » **success** ; run suivant sur `531b599` même signature |

Les Previews `dpl_8oojZ…` (`a225d8a`) et `dpl_Comkrd…` (`531b599`) sont
construites depuis Git (`source: "git"`, `gitSource.sha` = SHA poussé, pas de
CLI, pas de worktree sale). Le candidat final `531b599` a été testé localement
puis rejoué sur sa Preview (§6, §7) : même code des deux côtés.

## 3. Changements effectués

Huit fichiers applicatifs sur deux commits (`a225d8a` : 6 fichiers ; `531b599` :
4 fichiers dont 2 nouveaux), aucun secret, aucune dépendance :

| Fichier | Changement | Défaut réel corrigé |
|---|---|---|
| `src/components/learner/Atlas.tsx` | Les réponses du dictionnaire, des contenus et de la cascade dynamique sont **estampillées par la clé de leur requête** (terme corrigé, langue cible, tentative) et l'état affiché est **dérivé au rendu**. | La définition et les « Contenus liés » du terme **précédent** restaient affichés pendant le chargement du suivant ; `loading` n'arrivait qu'après un effet. |
| `src/hooks/useThemeMode.ts` | Thème effectif dérivé ; l'heure n'est lue qu'à l'initialisation et dans le tick d'une minute. | `setTheme` dans un effet, à chaque application : rendu supplémentaire systématique. |
| `src/hooks/useInstallPrompt.ts` | Lecture initiale paresseuse de `localStorage`/`matchMedia`. | Deux `setState` de synchronisation au montage. |
| `src/components/three/HeroBackdrop.tsx` | `useSyncExternalStore` (serveur `false`, client `true`). | Rendu en cascade au montage. |
| `src/components/learner/InviteView.tsx` | QR estampillé par son lien, `qrUrl` dérivé. | QR de l'ancien lien potentiellement affiché. |
| `src/components/learner/ShareModal.tsx` | Résultat par ouverture, `loading` dérivé, **reset pendant le rendu à toute réouverture**, y compris pilotée par l'état du parent. | `loading` recopié par effet ; puis, en réouverture externe, l'ancienne image restait affichée au lieu du squelette. |
| `src/lib/keyedAnswer.ts` + `tests/keyedAnswer.test.ts` (nouveaux) | Dérivation pure clé → valeur / attente, 6 tests A→B. | Une réponse d'une autre requête n'était verrouillée par aucun test : le correctif de définition périmée reposait sur la seule revue. |

Lint : **55 → 47 erreurs** (28 `set-state-in-effect` + 19 `immutability`
justifiées), **aucune règle désactivée, aucun `eslint-disable` ajouté**.
Détail par site : [lint-triage-97bbf51.md](lint-triage-97bbf51.md).

Documentation corrigée : ce rapport, le triage lint, et la phrase devenue
fausse de [deploiement-production.md](deploiement-production.md) §3 (« le
projet ne possède qu'un seul domaine » — `app.kilingo.com` est désormais
attaché et vérifié).

### 3.1 Limite réelle de l'annulation Atlas

Le budget de 12 s est un **abandon d'attente côté interface**, pas une
annulation réseau : l'action Convex `lookupDynamic` peut poursuivre son calcul
côté serveur après l'expiration, et aucun `AbortController` n'est transmis à
Convex. Ce qui est garanti — et testé — c'est que sa réponse tardive est
**ignorée** : elle n'écrase ni l'état `timeout`, ni la recherche suivante,
parce qu'elle est estampillée par une clé différente. Aucun mécanisme
d'annulation serveur n'est revendiqué.

## 4. Pull Request

**Aucune PR ouverte.** Les critères GO ne sont pas réunis (§20) et la mission
interdit d'en ouvrir une « simplement parce qu'un corps de PR est prêt ».
Aucun merge, aucun force push.

## 5. CI

| Run | SHA | Résultat | Preuve |
|---|---|---|---|
| `verify` #108 | `a225d8a` | **success** (les deux jobs) | workflow observé terminé vers 21:07:50 UTC ; job `verify` : invariants, seeds, typecheck, 873 tests, build tous **success** (21 s de tests, 29 s de build, horodatages du job) |
| `preview-e2e` #77 | `a225d8a` | **failure** | étapes 1–7 **success** (secrets 4/4 présents), étape 8 **failure** (9 s), étape 9 **failure** (92 s), résumé success |
| `verify` #109 | `531b599` | **success** (les deux jobs) | observé terminé à 21:44:46 UTC ; `47922823114` |
| `preview-e2e` #81 | `531b599` | **failure** | étape 7 (secrets 4/4) **success**, étape 8 **failure**, étape 9 **failure**, résumé success — même signature que #77 |
| `preview-e2e` #82 | `d637bb3` | **failure** | même signature : étape 8 (API) et étape 9 (navigateur) en échec, OTP Development absent ; code identique à `531b599` |
| `preview-e2e` #76 | `5ed34dc` | **failure** | même signature : étapes 8 et 9 en échec |

**Cause des deux échecs `preview-e2e`, établie par réexécution identique :**

- Étape 8 (API) : `verify:preview` sort en **code 3** — 15 PASS / 0 FAIL /
  1 SKIP, le SKIP étant `auth.otp` (« `FREEBUFF_EMAIL_OTP_API_KEY` absente »).
- Étape 9 (navigateur) : la **même commande**, sur la **même Preview** et le
  **même SHA**, donne **15 tests réussis / 1 échec** en 1,6 min ; l'unique
  échec est le test de connexion OTP, avec le message réel du backend
  (« Impossible d'envoyer le code. Réessaie dans un instant. »). Les 6
  scénarios du minuteur Atlas et les 3 scénarios Atlas hébergés passent.
- Limite honnête : le corps complet des logs du job CI n'est pas lisible avec
  l'outil disponible (réponse tronquée à son début). L'attribution repose donc
  sur la réexécution exacte, pas sur la fin du log CI. Aucune autre cause n'est
  apparue dans cette réexécution.

## 6. Tests

| Test | Commande | Résultat |
|---|---|---|
| Typecheck | `npx tsc -b --noEmit` | **PASS** exit 0 |
| Tests unitaires/intégration | `bun test` | **PASS** 878 pass / 1 skip / 0 fail (60 fichiers, 20,3 s) |
| Tests Atlas ciblés | `bun test tests/atlas*.test.ts` | **PASS** 77 pass / 0 fail |
| Dérivation clé/réponse | `bun test tests/keyedAnswer.test.ts` | **PASS** 6 pass / 0 fail |
| Build Production (endpoint Production seul) | `VITE_CONVEX_URL=https://formal-vulture-518.convex.cloud` (sans `.env.local`) | **PASS** exit 0, 11,9 s |
| Hôtes du bundle Production | `grep` sur `dist/` | **PASS** 6 × `formal-vulture-518.convex.cloud`, **0** hôte Development, `happy-otter-123` = exemple du message d'erreur de `convex` |
| Lint | `npx eslint .` | **FAIL assumé** 47 erreurs / 44 avertissements, toutes inventoriées |
| Audit npm | `npm audit` | **PASS** 0 vulnérabilité |
| Audit Bun | `bun audit` | **PASS** 0 vulnérabilité (574 paquets) |
| Pannes fournisseurs (serveur HTTP réel) | `bun test tests/providerFaults.integration.test.ts` | **PASS** 18 pass / 0 fail (7,4 s) |
| `npm ci` | (passe précédente, non rejouée) | **PASS** 499 paquets — lockfile utilisé par Vercel (`vercel.json` : `installCommand: npm ci`) |

Le seul test ignoré reste le worker ASR réel, dont la limite d'environnement
est documentée (pas de faux succès). Aucun test simulé n'est présenté comme
réel.

### 6.1 Atlas — chaque exigence de la phase B et sa preuve

| Exigence | Preuve | Statut |
|---|---|---|
| Cache froid utilisable | `atlasBudget` : « cache froid → une seule requête, résultat mémorisé » ; le premier appel n'est pas dupliqué | **PASS** (une requête, pas de mesure de latence isolée) |
| Cache chaud rapide | `atlasBudget` : « la deuxième résolution ne fait AUCUNE requête » | **PASS** |
| Recherches successives sans résultat périmé | e2e hébergé « recherches successives : la réponse de l'ancienne requête n'écrase pas la nouvelle » + dérivation par clé (`keyedAnswer`, 6 tests) | **PASS** sur les Previews `a225d8a` et `531b599` |
| Réponse tardive sans écrasement | e2e « expire à 12 s » (réponse du premier appel après l'expiration), « recherches successives », « changement de langue » | **PASS** (3 scénarios) |
| Erreurs fournisseurs non cachées comme vides | `providerFaults` 18/18, dont « panne réelle et absence de cache négatif » ; sentinelle `failed` + `Trace.degraded` dans `dynamicDict` | **PASS** |
| Réponse honnête + bouton de nouvelle tentative | e2e « expire à 12 s » : message « Recherche interrompue après 12 s », bouton « Réessayer », puis **nouvelle** demande observée | **PASS** |
| Limite d'abandon serveur | §3.1 — aucune annulation réseau revendiquée | **documentée** |
| Dérivation `dict`/`items` (définition du terme précédent) | `tests/keyedAnswer.test.ts` : même clé → valeur ; autre clé → rien + attente ; réponse tardive ; réponse nulle ; désactivé | **PASS** (6 tests) |

Les 6 scénarios du minuteur Atlas et les 3 scénarios Atlas hébergés font
partie des 15 tests réussis sur la Preview `531b599`.

### 6.2 Shadow / ASR — ce qui est prouvé, ce qui ne l'est pas

Les preuves des passes précédentes sont **conservées, non rejouées** : import
SRT (7 segments, seek 3:45, original + traduction), média `speech-en.wav`
(11 s, transcription navigateur réelle, traduction, volume/mute,
lecture/pause), expressions détectées.

**Ce que ces preuves ne valident pas :** un bip, une tonalité ou un micro
synthétique **ne valident pas une transcription vocale**. Le Flow Check a été
exécuté avec un micro synthétique et a rendu 0 % : la prononciation humaine
n'est **pas** validée.

**NOT TESTED dans cette passe, et non revendiqué :**

- média Tory Lanez 3:49 (fichier absent) ;
- microphone humain réel et parole réelle en conditions de terrain ;
- appareil physique iOS/Android (l'émulation CI n'en tient pas lieu) ;
- worker ASR réel (le test reste explicitement ignoré, faute de
  `workers/.venv`, `espeak-ng` et `ffmpeg`).

Aucune transcription vocale réelle n'a été produite par cette passe.

### 6.3 Réserves déclarées

Les deux réserves de l'audit 3 sont fermées : le contrat A→B a six tests
(`keyedAnswer`), et `ShareModal` repart du squelette à toute réouverture. Il
reste :

- `ShareModal` : le générateur est une fonction passée par le parent ; un
  re-rendu du parent relance la génération (comportement antérieur au
  candidat, non exercé au navigateur).
- Chemin « terme présent en base » (aucun appel dynamique) : garanti par
  `dynEligible` (`localRowsKey !== "empty"` → `idle`) et couvert par les
  scénarios Atlas hébergés, sans assertion dédiée sur le nombre d'appels.

## 7. État Preview

| Élément | Valeur |
|---|---|
| Déploiement | `dpl_ComkrdTA3v12DMnkQsbWAXRMomm3`, **READY**, `readySubstate: STAGED` |
| SHA construit | `531b599884aedcd1522adc1d2fd4e22c5c8a769d` |
| Alias de branche | `kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` (HTTP 200 avec bypass) |
| Backend du bundle servi | `whimsical-kookabura-560.eu-west-1.convex.cloud` uniquement (aucun hôte Production) |
| Recette API hébergée | **15 PASS / 0 FAIL / 1 SKIP**, exit 3 (OTP) — rejouée sur `531b599` |
| Backend Development servi | `20261207T190828Z-06e9c05e2a82`, 6 601 fiches / 30 langues (version redéployée depuis la passe précédente ; même dataset) |
| Suite navigateur | **15 réussis / 1 échec** (OTP), 1,6 min — rejouée sur `531b599` (asset `index-BkfFb8Qa.js`), y compris les 6 scénarios du minuteur et les 3 scénarios Atlas hébergés |
| Protection | SSO actif + bypass d'automatisation ; non désactivé |

## 8. Vercel Production

| Élément | Valeur observée |
|---|---|
| Déploiement actif | `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk`, **READY / PROMOTED** |
| Source | **CLI**, branche `pwapub`, commit `e9adc878…`, **`gitDirty: 1`** |
| Lié à Git ? | non : aucun `gitSource` sur ce déploiement ; le projet est lié à GitHub (`link.productionBranch: main`, `sourceless: true`, aucun deploy hook) — un push sur `main` **construirait**, mais la Production active n'en vient pas |
| Bundle servi | `https://formal-vulture-518.convex.cloud` (seul hôte configuré ; `.convex.site` absent ; `happy-otter-123` = exemple de message d'erreur) |
| Déploiement `main` | `dpl_765E7rFsbGFJ7FmzZL2BBjC8hKDs`, `main@6693e6a`, READY, **promu puis remplacé** par le déploiement CLI plus récent — preuve qu'un build Git depuis `main` fonctionne |
| `installCommand` projet | `null` au niveau projet ; `vercel.json` impose `npm ci` (lockfile `package-lock.json` présent, cohérent) |

La Production reste un artefact CLI non reproductible : elle ne peut pas être
remplacée par un build Git tant que les critères GO ne sont pas remplis.

## 9. Variables Vercel (noms seuls, aucune valeur)

| Nom | Portée | Constat |
|---|---|---|
| `VITE_CONVEX_URL` | Production | présente, **chiffrée** ; valeur non déchiffrée ; le bundle servi confirme `formal-vulture-518` |
| `VITE_CONVEX_URL` | Preview (générique) | présente, chiffrée (historique) |
| `VITE_CONVEX_URL` | Preview (`work/p034-shadow-privacy`) | présente, clair : backend Development européen |
| `ONNXRUNTIME_NODE_INSTALL_CUDA` | Preview (branche) | `skip` (runner sans GPU) |
| `VITE_CONVEX_SITE_URL` | — | **absente** de Vercel (normal : dérivée de `VITE_CONVEX_URL` par `src/openverse/model.ts`) |

Aucun doublon créé, aucune variable modifiée. **Ne jamais définir
`VITE_CONVEX_SITE_URL` avec une valeur Development en Production** : si elle
est un jour ajoutée, elle doit être `https://formal-vulture-518.convex.site`.

## 10. OTP

**BLOCKED.** Le backend Development répond correctement au refus d'un code
invalide et à l'énumération de comptes, mais l'envoi échoue :

- `verify:preview` → `SKIP auth.otp` : « variable
  `FREEBUFF_EMAIL_OTP_API_KEY` absente (configuration externe) ».
- Navigateur → « Impossible d'envoyer le code. Réessaie dans un instant. »
- Aucun code n'a été fabriqué, aucun compte n'a été créé, aucune API de
  substitution n'a été mise en place.

### 10.1 Recette à rejouer après la clé (phase D, 16 vérifications)

Dans cet ordre, sur `whimsical-kookabura-560` :

1. lister les variables existantes et vérifier `SITE_URL` ;
2. vérifier le provider OTP configuré côté Convex Auth ;
3. poser `FREEBUFF_EMAIL_OTP_API_KEY` dans le coffre Convex (jamais dans le
   chat) ;
4. vérifier les fonctions d'authentification déployées ;
5. redéployer Development **seulement si** nécessaire ;
6. relancer `bun run verify:preview` (attendu : 16 PASS, exit 0) ;
7. ouvrir `/auth` sur la Preview et demander un code depuis l'interface ;
8. vérifier la **réception réelle** du code ;
9. le valider ;
10. vérifier la création du profil ;
11. vérifier l'émission de la session ;
12. recharger la page et vérifier la persistance ;
13. se déconnecter ;
14. vérifier que le refresh token est refusé après déconnexion ;
15. vérifier l'isolation de deux comptes ;
16. relancer `preview-e2e` et exiger **les deux** étapes vertes.

## 11. Permissions Convex Development

Déploiement : `whimsical-kookabura-560`.

| Opération | Résultat |
|---|---|
| `npx convex dev --once` (déployer les fonctions) | **PASS** — « Convex functions ready » à 20:41:55 UTC |
| `npx convex env list` | **refusé** : `deployment:env:view` |
| `npx convex export --path` | **refusé** : `deployment:backups:create` |

La clé disponible est une clé **Development** (`dev:whimsical-kookabura-560`).
Elle permet de déployer les fonctions, pas de lire ni d'écrire les variables
d'environnement. Backend Development observé le 7/12 : version
`20261207T190828Z-06e9c05e2a82`, 6 601 fiches, 30 langues. La rotation de
cette clé est détaillée dans `docs/rotation-cle-convex.md` (§18.1).

## 12. Permissions Convex Production

Déploiement : `formal-vulture-518`. **Aucune clé Production disponible.**

| Tentative | Résultat |
|---|---|
| `npx convex env list --prod` | « Ignoring `--prod`… using deployment from CONVEX_DEPLOY_KEY » puis refus `deployment:env:view` |
| `npx convex export --prod --path …` | refus `deployment:backups:create`, aucun fichier créé |
| `npx convex data --prod` | le drapeau est ignoré : les tables listées sont celles du **Development**, pas un inventaire Production |

`npx convex function-spec --prod` subit le même sort : le CLI répond
« Ignoring `--prod`… using deployment from CONVEX_DEPLOY_KEY ». Aucun
inventaire Production n'a donc été produit, et aucun nombre de fonctions
Production n'est avancé ici. Méthode et commandes exactes :
`docs/inventaire-backend-candidat.md`.

## 13. Sauvegarde

**BLOCKED.** Aucune sauvegarde n'a pu être créée : la permission
`deployment:backups:create` est refusée et aucun fichier d'export n'existe
(`/tmp/prod-export.zip` absent). En conséquence, **aucune migration, aucun
déploiement et aucune écriture Production ne sont permis.**

## 14. Compatibilité backend

**NOT VERIFIED / FAIL connu.** Le backend Production est plus ancien ; une
sonde antérieure y a constaté l'absence de `sessions.revokeAll`, requise par le
frontend candidat (`src/hooks/use-auth.ts`). Sans accès
`deployment:data:view`/function-spec Production, la comparaison complète
fonctions/index/validations n'est pas possible. Le candidat n'est donc **pas
déclaré compatible** avec l'état Production actuel.

Inventaire réel du **Development** (`function-spec`) : **299 fonctions**
(101 queries, 124 mutations, 69 actions, 5 routes HTTP), 63 modules, dont
`sessions:revokeAll` et les 4 fonctions `auth:*`. Schéma candidat : **54
tables** (identiques à `main`), **97 index** (+2 additifs : `users.role`,
`learningSessions.by_user_session_key`, aucun retiré). Détail :
`docs/inventaire-backend-candidat.md`.

## 15. DNS

`app.kilingo.com` **est attaché au projet Vercel** (`VERCEL_GET_PROJECT_DOMAINS`
→ `verified: true`, `redirect: null`, `apexName: kilingo.com`), mais la
configuration DNS reste **incorrecte** :

| Contrôle | Valeur observée (7 décembre 2026, 21 h UTC) |
|---|---|
| `misconfigured` | **true** |
| Enregistrements A de `app` | `15.223.21.1`, `52.60.72.148` (deux A, hors Vercel) |
| CNAME de `app` | **aucun** (`resolveCname` → ENODATA) |
| Serveurs de noms | `ns1/ns2/ns3.power-dns.com` (zone externe) |
| CNAME recommandé (rang 1) | `9627a85bfb45314b.vercel-dns-017.com.` |
| CNAME recommandé (rang 2) | `cname.vercel-dns.com.` |
| IPv4 recommandée (rang 1) | `216.198.79.1`, `64.29.17.1` |
| `kilingo.com` (apex) | domaines de l'équipe : `verified: true`, `serviceType: external` — A identiques, également cassé |

Aucune modification DNS n'a été effectuée : la zone appartient au propriétaire
et n'est pas pilotable depuis Vercel.

## 16. TLS

`https://app.kilingo.com/` et `https://kilingo.com/` échouent en `curl` 60
(`http_code` 000 ; recontrôlé le 7/12 vers 22 h UTC) :

```
subject/issuer : C=GB, ST=Berkshire, L=Newbury, O=My Company Ltd  (auto-signé)
notBefore 2009-07-09 · notAfter 2019-07-07 (expiré)
Signature      : sha1WithRSAEncryption · Public-Key: 1024 bit
```

Ce n'est pas un certificat Vercel à renouveler : l'origine ne pointe pas vers
Vercel. **Le domaine n'est pas opérationnel** et aucun certificat n'a été
forcé. Les A de `app` sont inchangés (`15.223.21.1`, `52.60.72.148`), aucun
CNAME n'existe, et les nameservers sont toujours ceux de power-dns.

## 17. Rollback

| Côté | Cible | État |
|---|---|---|
| Frontend | Re-promouvoir `dpl_2YyZsJymqhsT3jovHvoCGGTk6hTk` (Production actuelle) ; Preview de secours `dpl_7PVcfpo6zf8bi57CAn4L8h5u5vqy` | documenté, **non exécuté** |
| Backend | Redéployer le commit connu bon, puis restaurer l'export Production (`npx convex import`) si des données ont changé | **BLOCKED** : pas d'export possible, donc pas de restauration |
| Code | Revenir à `3774b74` (candidat précédent) sans force push | possible, non exécuté |

Aucun rollback n'a été joué : il n'y a rien à annuler, aucune écriture n'a eu
lieu.

## 18. Blocages

| # | Blocage | Preuve | Débloqué par |
|---|---|---|---|
| 1 | OTP Development | SKIP + refus navigateur | clé `FREEBUFF_EMAIL_OTP_API_KEY` sur `whimsical-kookabura-560` |
| 2 | Permissions env Development | `deployment:env:view` refusé | clé Development avec `deployment:env:view`/`env:write` |
| 3 | Accès Convex Production | aucune clé ; `backups:create` et `env:view` refusés | clé Production limitée à `formal-vulture-518` |
| 4 | Sauvegarde Production | aucun export créé | permission `deployment:backups:create` |
| 5 | Compatibilité backend Production | `sessions.revokeAll` absent (sondes antérieures) | déploiement Convex Production après sauvegarde |
| 6 | DNS `app` | `misconfigured: true`, deux A AWS | modification de la zone chez power-dns |
| 7 | TLS | certificat auto-signé 1024 bits expiré 2019 | correction DNS puis émission Vercel |
| 8 | Production Vercel non reproductible | CLI, `pwapub`, `gitDirty: 1` | build Git depuis `main` validée |
| 9 | Dette lint restante | 47 erreurs (28 + 19) | chantiers documentés, non masqués |
| 10 | Clé Development exposée | incident §18.1, empreinte `a36f9749f5e6` | nouvelle clé installée puis ancienne révoquée (`docs/rotation-cle-convex.md`) |

### 18.1 Incident de séance — clé Development exposée

Une commande de cette session a imprimé la valeur complète de
`CONVEX_DEPLOY_KEY` (clé **Development**) dans la sortie d'un outil. La règle
« aucun secret affiché » n'a donc pas été respectée par l'agent, même si :

- aucun fichier suivi ne contient cette valeur (`git grep` sur le matériel de
  clé : aucun résultat) ;
- `.env.local`, seul fichier où elle réside, est ignoré par Git
  (`.gitignore:1`) ;
- la valeur n'a été recopiée ni dans les documents, ni dans un commit, ni dans
  la réponse finale.

**Conséquence : cette clé Development doit être considérée comme compromise et
rotée** (créer la nouvelle clé limitée décrite en §19, puis révoquer
l'ancienne). Aucun autre secret n'a été affiché (ni bypass Vercel, ni clé OTP,
ni mot de passe mail.tm).

État au 7 décembre : **rotation non réalisable depuis cet environnement**
(pas de session navigateur, création de clé impossible sans écrire un secret
dans une sortie, révocation interdite avant vérification de la nouvelle).
Empreinte de la clé active : `a36f9749f5e6` ; portée réelle
`dev:whimsical-kookabura-560`. Procédure propriétaire complète :
`docs/rotation-cle-convex.md`.

## 19. Actions exactes du propriétaire

1. **Convex Development** (`whimsical-kookabura-560`) — dans le tableau de
   bord, créer une clé limitée à ce déploiement avec `deployment:env:view` et
   `deployment:env:write` ; la stocker dans **Settings → Project settings →
   Secrets** de Freebuff sous `CONVEX_DEPLOY_KEY` (jamais dans le chat) ;
   ouvrir une nouvelle session pour la charger ; **puis révoquer l'ancienne
   clé** exposée en séance (§18.1), seulement après vérification de la
   nouvelle (empreinte différente de `a36f9749f5e6`, `env list` accepté).
   Détail : `docs/rotation-cle-convex.md`.
2. **Convex Development → Environment Variables** — ajouter
   `FREEBUFF_EMAIL_OTP_API_KEY` (valeur fournie par le fournisseur) et vérifier
   `SITE_URL`. Si le fournisseur ne fournit pas de clé, contacter Freebuff pour
   la solution officielle ; ne pas fabriquer d'API de remplacement.
3. **Convex Production** (`formal-vulture-518`) — clé distincte avec
   `deployment:backups:create`, `deployment:data:view`,
   `deployment:env:view` et le droit de déployer, plus une autorisation écrite.
   Sans elle, aucune sauvegarde, aucun inventaire, aucun déploiement.
4. **DNS `app` uniquement** — dans la zone `kilingo.com` chez power-dns :
   1. ouvrir la zone ;
   2. repérer **uniquement** l'hôte `app` ;
   3. vérifier les enregistrements A/CNAME existants de cet hôte (constaté :
      A `15.223.21.1` et `52.60.72.148`, aucun CNAME) ;
   4. supprimer les enregistrements conflictuels de `app` ;
   5. créer **un seul** CNAME `app` → `9627a85bfb45314b.vercel-dns-017.com.`
      (alternative exclusive : A `216.198.79.1` + `64.29.17.1`) ;
   6. ne pas toucher `@`, MX, SPF, DKIM, DMARC, TXT ni les nameservers ;
   7. enregistrer ;
   8. attendre la propagation, puis vérifier `misconfigured`, HTTPS et le
      certificat.
   Ne pas mélanger CNAME et A.
5. **Vercel Production** — laisser `VITE_CONVEX_URL` (Production) sur
   `formal-vulture-518` ; ne pas ajouter `VITE_CONVEX_SITE_URL` (elle est
   dérivée), ou si elle est ajoutée, utiliser
   `https://formal-vulture-518.convex.site`.
6. **Compte de test Production** — décider de sa conservation ou de sa
   suppression ; aucune suppression n'a été tentée.
7. **Après 1 et 2** — relancer `preview-e2e` : les étapes API et navigateur
   doivent toutes deux passer avant tout GO.
8. **Pull Request** — choisir entre l'arbre de publication propre (378
   chemins) et la PR de toute la branche (442 chemins) ; manifeste complet et
   commandes dans `docs/manifeste-livraison.md`. Aucune PR n'est ouverte.

## 20. Décision

**NO-GO.** Critères GO non remplis à ce jour :

| Critère | Statut |
|---|---|
| Code actuel identifié | **PASS** (`531b599`, Preview `dpl_Comkrd…`, CI liée au même SHA) |
| CI applicative verte | **PASS** (`verify` #109 sur `531b599`, deux jobs) |
| Tests obligatoires verts | **PASS** (878/1/0, build, audits npm/Bun à 0) |
| Audits propres | **FAIL assumé** (47 erreurs lint inventoriées) |
| Défauts lint réels traités | **PASS partiel** (8 sites, défauts de données réels corrigés ; dette restante nommée) |
| OTP réellement fonctionnel sur le candidat | **BLOCKED** |
| Parcours navigateur E2E complet | **FAIL** (1 test OTP ; 15/16 passent) |
| Sauvegarde Production créée et vérifiée | **BLOCKED** |
| Backend Production compatible | **FAIL** (`sessions.revokeAll` absent) |
| Aucune donnée existante détruite | **PASS** (aucune écriture) |
| Vercel peut publier depuis Git | **PASS** pour les Previews ; Production encore CLI |
| Domaine HTTPS avec certificat valide | **FAIL** (auto-signé expiré) |
| Rollback documenté et praticable | **PASS partiel** (frontend oui, backend bloqué) |
| Clé Development exposée révoquée | **BLOCKED** (rotation propriétaire, §18.1) |
| Manifeste des 442 chemins examiné | **PASS** (`docs/manifeste-livraison.md`) |

Aucune publication, aucun merge, aucun déploiement Convex, aucune écriture de
données, aucun DNS, aucun SSO, aucun secret n'a été modifié par cette passe.

## Annexes

- `docs/manifeste-livraison.md` — 442 chemins classés, 378 livrés / 64 archivés,
  plan de PR et recherche de secrets.
- `docs/inventaire-backend-candidat.md` — inventaire Development réel (299
  fonctions), schéma (54 tables, 97 index, +2 additifs), protocole de
  comparaison Production et rollback backend.
- `docs/rotation-cle-convex.md` — identification par empreinte, preuves
  d'exposition, procédure exacte de rotation et de révocation.
- `docs/deploiement-production.md`, `docs/sauvegarde-restauration.md`,
  `docs/recette-preview.md`, `docs/ci-preview-e2e.md` — procédures.
