# Matrice des langues d'interface — état mesuré au 6 décembre 2026

> Mesures reproductibles dans le dépôt :
> - `dictionaryCoverage()` — `src/lib/i18n.tsx`
> - `screenCopyCoverage()` — `src/lib/i18n.screen.ts`
> - audit navigateur — `tests/e2e-local/i18n-audit-all.e2e.ts`
> - connexion — `src/lib/i18n.auth.ts` / `tests/i18nPipelineCopy.test.ts`

## 1. Périmètre réel

Quinze langues sont sélectionnables : `fr · en · es · de · pt · ja · zh · ar ·
ru · sw · ln · ha · yo · zu · wo`.

Deux mesures distinctes sont publiées, car elles ne couvrent pas la même chose :

| Mesure | Source | Total | Résultat |
|---|---|---:|---|
| Clés de dictionnaire | `i18n.tsx` + overlays + `COMPLETION` | **1 097** | **0 manquante dans les 15 langues (100 %)** |
| Libellés d'écran historiques | `SCREEN_COPY` + `SCREEN_EXTRA` + `SCREEN_FIXES` | **1 053** | **0 manquante dans les 15 langues (100 %)** |
| Copie de la page de connexion | `i18n.auth.ts` | 15 blocs | **15/15 langues** |
| Routes auditées dans Chromium | 21 routes × 15 langues | 315 pages | **0 français résiduel réel** |

Le total de 1 097 inclut les overlays (Shadow, LSF, Atlas, Premium, PWA,
avatar, export, validation, etc.) et la complétion des clés absentes ou
restées identiques au français. Le total de 1 053 est le corpus de libellés
rendus par `tx()` ; il ne remplace pas le dictionnaire, il le complète.

## 2. Matrice par langue

| Langue | Dictionnaire 1 097 | Écrans 1 053 | Connexion | Français résiduel sur 21 routes | Note |
|---|---:|---:|---|---:|---|
| `fr` | 100 % | 100 % | oui | 0 | référence |
| `en` | 100 % | 100 % | oui | 0 | — |
| `es` | 100 % | 100 % | oui | 0 | — |
| `de` | 100 % | 100 % | oui | 0 réel ; 1 faux positif | `/app/conversation` contient « Uni-Pause / Prof Slang / Studieren » : texte allemand, pas français |
| `pt` | 100 % | 100 % | oui | 0 | — |
| `ja` | 100 % | 100 % | oui | 0 | — |
| `zh` | 100 % | 100 % | oui | 0 | — |
| `ar` | 100 % | 100 % | oui | 0 | RTL vérifié par le registre |
| `ru` | 100 % | 100 % | oui | 0 | — |
| `sw` | 100 % | 100 % | oui | 0 | — |
| `ln` | 100 % | 100 % | oui | 0 | emprunts techniques assumés (serveur, mutation, XP) |
| `ha` | 100 % | 100 % | oui | 0 | — |
| `yo` | 100 % | 100 % | oui | 0 | — |
| `zu` | 100 % | 100 % | oui | 0 | — |
| `wo` | 100 % | 100 % | oui | 0 | emprunts techniques assumés (serveur, XP) |

L'audit navigateur ouvre chaque route dans un vrai Chromium, choisit la langue
via `ui_lang`, puis cherche les mots français dans le texte rendu. Le seul
signal restant est le faux positif allemand ci-dessus, revu manuellement :
« Pause », « Prof », « Slang » et « Studieren » sont des mots allemands ou des
emprunts affichés dans une phrase allemande.

### Qualité brute, pas seulement couverture de clés

Un compteur de clés non vides ne prouve pas une langue naturelle. La liste
versionnée `scripts/i18n-french-loans.ts` signale encore **221 valeurs
lingala** et **157 valeurs wolof** contenant au moins un mot français, le plus
souvent un emprunt technique (`fichier`, `serveur`, `sous-titre`, `classement`,
`XP`). Ce chiffre dépend de la liste et doit être relu par des locuteurs ; ce
n'est pas une mesure de qualité native.
Les variables d'interpolation sont, elles, contrôlées dans les valeurs brutes
comme dans le rendu (`tests/i18nPlaceholders.test.ts`).
Plusieurs écrans visibles ont été relus et corrigés (accueil, Shadow,
LSF, boutique, réglages, classement, mémoire), mais les modales secondaires
et certains états vides gardent des formulations hybrides. La matrice
ci-dessus mesure la **couverture**, pas une validation par un locuteur natif.

Les parcours Shadow et les captures mobiles sont des preuves séparées :
`tests/e2e-local/shadow-full.e2e.ts`, `tests/e2e-local/mobile-player.e2e.ts`
et `artifacts/` (non versionné).

## 3. Ce qui a été traduit dans cette clôture

- **Complétion de masse** : 1 097 clés françaises par langue, y compris les
  overlays qui n'étaient pas chargés au moment de la première génération
  (Shadow, LSF, Atlas, Premium, PWA, avatar, export…).
- **Écrans historiques** : 1 053 libellés via `SCREEN_COPY`, `SCREEN_EXTRA`
  puis `SCREEN_FIXES`, avec priorité aux corrections relues.
- **Connexion** : 15 blocs complets, y compris les erreurs OTP et d'envoi.
- **Données serveur** : badges, succès, actions, personnages et scénarios
  traduits côté client par `tx()`, sans redéploiement Convex.
- **Termes structurels relus** : `nav.store` (`Magazɛ` / `Butik`), en-têtes
  Shadow, légendes médias, réglages de lecture, tableaux de bord et écrans
  d'attente.
- **Tests mis à jour** : les anciens tests qui attendaient un repli français
  pour le swahili et les langues partielles vérifient désormais la traduction
  réelle (15 blocs d'authentification, complétion japonaise).

## 4. Limites honnêtes

- **Qualité linguistique** : la complétion est assistée par traduction
  automatique puis relue sur les écrans les plus visibles. Les langues
  africaines conservent des emprunts techniques (serveur, mutation, XP,
  Deezer, YouTube) qui sont des usages courants, pas des oublis de traduction.
- **Gloss LSF** : les mots français affichés dans les fiches de signes sont le
  contenu pédagogique (le mot à apprendre), pas de l'interface. Ils ne sont pas
  traduits et ne doivent pas l'être.
- **Marques et acronymes** : `KILINGO`, `LSF`, `SRT`, `VTT`, `MP4`, `FSRS`,
  `Deezer`, `YouTube`, `TMDB` restent identiques par nécessité.
- **Déclaration du registre** : `uiLangCoverage()` déclare encore les langues
  non françaises `partial`, car cette déclaration historique ne peut pas être
  promue sur la seule base d'un compteur de clés. La matrice ci-dessus est la
  mesure réelle ; le registre reste conservateur.
- **Revue visuelle** : l'audit navigateur vérifie le texte rendu sur 21 routes
  par langue, pas chaque pixel de chaque état (modales, erreurs réseau,
  contenus vides). Les captures mobiles du lecteur existent séparément dans
  `artifacts/mobile/`.

## 5. Statut de publication (6 décembre 2026)

- La suite unitaire exécutée ce jour inclut les tests i18n et d'interpolation :
  `bun test` → **835 PASS, 2 SKIP, 0 FAIL**. Elle **n'asserte pas** les totaux
  exacts **1 097 / 1 053 / 15 blocs** : ces compteurs viennent des scripts
  d'audit de couverture, pas d'un test.
- L'audit navigateur **21 routes × 15 langues** a été exécuté sur l'arbre de
  code `f590bd0`, identique à celui de la Preview `7f29423` (delta documentaire
  uniquement). Il **n'a pas été rejoué** ce jour : ce n'est pas une nouvelle
  preuve.
- La qualité native reste **non validée**. Les 221 valeurs lingala et 157
  wolof signalées restent à relire ; la couverture technique ne les blanchit
  pas.
- Décision de publication : **NO-GO** pour des raisons d'authentification,
  de backend Production et de déploiement, pas pour un manque de clés i18n.
  Voir [cloture-finale.md](cloture-finale.md).

## 6. Commande de vérification

```bash
bun run typecheck
bun test
VITE_CONVEX_URL="https://whimsical-kookabura-560.eu-west-1.convex.cloud" \
  ONNXRUNTIME_NODE_INSTALL_CUDA=skip bun run build
bun x playwright test -c playwright.local.config.ts \
  tests/e2e-local/i18n-audit-all.e2e.ts --project=w1280
```
