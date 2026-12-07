# CI Preview — tests automatiques après chaque déploiement Vercel

> **Document historique.** Il décrit l'état d'une passe antérieure (candidat `85e2068` / `a225d8a`). L'état courant, le candidat `531b599` et la décision sont dans `docs/rapport-final-mission.md`.

Workflow : [`.github/workflows/preview-e2e.yml`](../.github/workflows/preview-e2e.yml)

Il rejoue, sur le déploiement Preview **précis** annoncé par Vercel :

1. le garde-fou de cible ([`scripts/preview/guard-deployment.mjs`](../scripts/preview/guard-deployment.mjs)) ;
2. la recette API P0.3.9 et le bundle réellement servi (`bun run verify:preview`, bypass Vercel transmis à l'étape) ;
3. la recette navigateur P0.3.10 (`bun run test:e2e:preview`).

## Déclenchement

| Élément | Valeur |
|---|---|
| Événement | `deployment_status` (intégration GitHub de Vercel) |
| Statut | `success` uniquement |
| Environnement | `Preview` (ou `Preview – <projet>`), `Production` exclue deux fois |
| URL testée | `environment_url` de l'événement, sinon `target_url` |
| Branche | commit **propre** à `work/p034-shadow-privacy` : ancêtre de la branche et absent de `main` |
| Commit | `deployment.sha` (checkout exact du commit déployé) |

`deployment.ref` contient un **SHA**, pas un nom de branche : c'est pourquoi
l'appartenance est prouvée par `git merge-base --is-ancestor`, pas par un
filtre d'événement.

Un déploiement **Production** expose lui aussi une URL
`kilingo-<id>-g-c35c.vercel.app` (constaté le 29/10/2026). L'hôte seul ne
prouve donc rien : `environment` est le seul discriminant, et le garde-fou
refuse explicitement tout statut non `Preview`.

## Secrets à configurer

GitHub → dépôt `cheik23/kilingo` → **Settings → Secrets and variables →
Actions → New repository secret** :

| Nom | Rôle |
|---|---|
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Protection Bypass for Automation (Preview uniquement) |
| `PREVIEW_TEST_EMAIL` | compte de test dédié |
| `MAILTM_ADDRESS` | boîte mail.tm du compte de test |
| `MAILTM_PASSWORD` | mot de passe mail.tm |

Sans ces quatre secrets, l'étape navigateur **échoue** avec un statut
`BLOQUÉE` : ce n'est jamais un succès, et le résumé le dit explicitement.
Aucune valeur n'est journalisée ; seuls les **noms** manquants apparaissent.

`.env.preview.e2e.local` reste local : il est ignoré par Git et n'est jamais
transféré vers GitHub.

### État constaté le 7 décembre 2026

- Les **quatre secrets SONT configurés** : l'étape 7 « Vérifier la
  disponibilité des secrets CI » est **success** sur chaque run, et l'étape 9
  exécute réellement Playwright (32–37 s, contre 0 s pour une étape qui ne fait
  qu'un `echo`). Trois Previews du candidat ont été construites depuis Git et
  le workflow échoue sur le **seul parcours OTP** :
  [47743715732](https://github.com/cheik23/kilingo/actions/runs/47743715732)
  (`853d19a`),
  [47744752643](https://github.com/cheik23/kilingo/actions/runs/47744752643)
  (`1cfb67a`),
  [47745157891](https://github.com/cheik23/kilingo/actions/runs/47745157891)
  (`85e2068`). Ce n'est pas un succès partiel.
- En local, les quatre variables existent dans `.env.preview.e2e.local` et la
  recette hébergée a réellement tourné sur le candidat `85e2068` :
  `verify:preview` → **15 PASS, 0 FAIL, 1 SKIP** (OTP Development absent) ;
  Playwright → **6 passed, 1 failed** (garde-fous, invité persistant, deux
  invités isolés ; seul le parcours OTP échoue, faute de clé).
- Le SKIP `auth.otp` vient de `FREEBUFF_EMAIL_OTP_API_KEY`, absente du
  déploiement Development — pas du workflow.
- **Course corrigée** dans `guest-profile.e2e.ts` : la case « Lecture
  automatique » est pilotée par la requête serveur ; le test rechargeait avant
  le retour de la mutation. Il attend désormais la bascule observée avant le
  reload. Vérifié **4/4** sur deux répétitions, puis sur la Preview finale.
- La Preview est construite avec `npm ci` depuis `package-lock.json`
  (`vercel.json`), donc exactement depuis le lockfile versionné.
- Ne pas désactiver le SSO et ne pas transformer l'étape en `continue-on-error` :
  le rouge est honnête tant que la clé OTP manque.

## Activation (à faire une fois, avec autorisation)

1. **Committer et pousser** les fichiers P0.3.9 → P0.3.11. Le workflow teste
   le commit **déployé** : si les scripts ou la dépendance
   `@playwright/test` n'y sont pas, il échoue avant les tests.
2. Vérifier Vercel → projet `kilingo` → **Settings → Git →
   Deployment Status Events** activé (les statuts observés le 29/10/2026
   montrent qu'il l'est déjà).
3. S'assurer que GitHub exécute bien `deployment_status` depuis cette
   branche. La documentation actuelle ne restreint pas cet événement à la
   branche par défaut, mais des comportements historiques l'ont fait :
   si aucun run n'apparaît après un déploiement, merger d'abord le workflow
   dans `main`.
4. Pousser un commit sur `work/p034-shadow-privacy` pour créer une nouvelle
   Preview, puis ouvrir **Actions → preview-e2e**.

Aucune permission d'écriture n'est demandée : `permissions: contents: read`.

## Lire le résultat

Le résumé du run sépare toujours les deux recettes :

| Statut | Signification |
|---|---|
| ✅ réussie | tous les tests exécutés ont abouti |
| ⚠️ partielle | code 0 mais des scénarios ignorés — **pas** une validation complète |
| ⏸️ bloquée | secrets absents ou Preview inaccessible (code 3) |
| ⛔ refusée | garde-fou : Production, hôte inconnu, HTTP, statut non réussi |
| ❌ échec | au moins un test a échoué |

Un test ignoré n'est jamais compté comme réussi.

## Reproduire localement

```bash
# 1. garde-fou, avec les valeurs d'un déploiement réel
GITHUB_EVENT_NAME=deployment_status \
DEPLOY_STATE=success \
DEPLOY_ENVIRONMENT=Preview \
DEPLOYMENT_ENVIRONMENT=Preview \
DEPLOY_URL=https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app \
DEPLOY_SHA=5c6a2ad725f80a29cfb8d65fbded58c1a52b4499 \
AUTHORIZED_BRANCH=work/p034-shadow-privacy \
GITHUB_OUTPUT=/tmp/guard.out \
node scripts/preview/guard-deployment.mjs

# 2. recette API sur l'hôte validé
PREVIEW_CI=1 \
PREVIEW_BASE_URL=https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app \
bun run verify:preview -- --json /tmp/api.json

# 3. navigateur (nécessite les 4 variables locales)
bun run test:e2e:preview

# 4. résumé Markdown
PREVIEW_RESULTS_DIR=/tmp PREVIEW_ON_BRANCH=true \
PREVIEW_TARGET_HOST=kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app \
node scripts/preview/summary.mjs
```

## Prérequis du backend Development

`@convex-dev/auth` exige `SITE_URL` sur le déploiement. Sans cette variable,
`auth:signIn` renvoie 500 (`Missing environment variable SITE_URL`) et les
deux recettes échouent sur l'OTP, alors que les garde-fous et le bundle
sont sains. La poser sur le déploiement Development :

Convex → projet `kilingo-restore-test-20261023` → déploiement
`whimsical-kookabura-560` → **Settings → Environment Variables** :

| Nom | Valeur |
|---|---|
| `SITE_URL` | `https://kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` |
| `FREEBUFF_EMAIL_OTP_API_KEY` | clé **rotée** du fournisseur OTP (jamais dans le dépôt) |

## Limites connues

- Le workflow dépend entièrement des événements Vercel : sans
  `deployment_status`, aucun run n'est créé.
- Vercel peut émettre **plusieurs** statuts `success` pour un même
  déploiement (URLs immuables différentes) : la concurrence par SHA annule
  alors l'exécution précédente.
- Si le déploiement est antérieur au commit des scripts de test, l'étape
  API échoue (« fichier introuvable ») : c'est attendu, pas un bug.
- Aucun artefact (trace, capture, vidéo) n'est publié : ils peuvent contenir
  une session.
- Aucun appel payant n'est déclenché (pas de transcription, pas de YouTube).
- **Écart de résolution constaté le 7 décembre 2026** : la plage
  `"@playwright/test": "^1.64.1"` donne `1.64.1` avec
  `bun install --frozen-lockfile` (CI) et `1.65.2` avec `npm ci` (Vercel).
  Les numéros de build Chromium diffèrent donc entre les deux chaînes
  (`1255` attendu par npm, `1248` dans le cache de la VM). Ce n'est pas une
  panne, mais les deux chemins n'exécutent pas le même patch du lanceur de
  tests : à figer (version exacte) avant de qualifier la chaîne verrouillée.
