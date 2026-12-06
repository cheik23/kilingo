# Clôture Kɪ́LINGO — `work/p034-shadow-privacy`

**Date :** 6 décembre 2026  
**Branche :** `work/p034-shadow-privacy`  
**Commit de code validé :** le HEAD de la branche (`git log -1`). Les
contrôles ci-dessous ont été rejoués sur la version finale ; le SHA exact est
celui du commit qui contient ce rapport.  
**Production `formal-vulture-518`, `main` et les données utilisateur :** non
touchés.

Ce rapport sépare strictement ce qui a été **observé**, ce qui échoue, ce qui
est **bloqué par une dépendance externe** et ce qui n'a **pas été testé**. Une
couverture de clés n'est pas une validation linguistique native.

---

## 1. PASS — vérifié sur cette branche

### 1.1 Couverture i18n

| Mesure | Résultat |
|---|---|
| Langues UI déclarées (`AUTH_LANGS`) | **15** |
| Clés du dictionnaire traduites | **1 097 / 1 097 par langue** |
| Libellés d'écran historiques (`tx`) | **1 053 / 1 053 par langue** |
| Audit navigateur Chromium | **21 routes × 15 langues** |
| Résidus français réels sur ces routes | **0** |
| Faux positif allemand connu | `/app/conversation` : « Uni-Pause / Prof Slang / Studieren » |

L'audit navigateur strict échoue sur toute route résiduelle hors ce faux
positif allemand. Les captures et le journal sont dans
`artifacts/` (non versionné) ; le test est
`tests/e2e-local/i18n-audit-all.e2e.ts`.

### 1.2 Variables d'interpolation

- `src/lib/i18n.placeholders.ts` est la règle unique, partagée par le
  dictionnaire, les écrans et la complétion.
- Les noms français sont conservés lorsqu'ils sont déjà corrects, même si la
  langue réordonne la phrase : le japonais rend
  `Badge に対して 5 を超える`, pas l'inverse.
- Les variables brutes de `COMPLETION`, `SCREEN_COPY`, `SCREEN_EXTRA` et
  `SCREEN_FIXES` sont contrôlées **avant** interpolation par
  `tests/i18nPlaceholders.test.ts` ; le test échoue si une variable source
  disparaît. Il ne se contente pas d'appeler `translateFor`.
- Cas de non-duplication couvert : `{a} et {b}` + `{x} puis {a}` →
  `{b} puis {a}`.

### 1.3 Shadow — parcours réellement exécutés

| Parcours | Preuve observée |
|---|---|
| Sous-titres SRT | fixture de 7 segments, dernier à **3:45**, original et traduction affichés |
| Média WAV | fixture `tests/fixtures/shadow-229s.wav` (229 s) importée, transcrite, 8 segments, seek à 200 s, volume et mute appliqués au média |
| Voix anglaise réelle | `artifacts/shadow/14-speech-en.png` : `speech-en.wav` 11 s, transcription « And so my fellow Americans… », 2 segments, traduction espagnole, seek 0,2 s |
| Expressions | 6 expressions détectées, fiche ouverte |
| Flow Check | parcours UI complet avec micro synthétique `[BEEP]`, score **0 %** — l'évaluation d'une prononciation humaine n'est pas prouvée |
| Ma mémoire | écran vérifié après le parcours |

Le média **Tory Lanez 3:49** n'est pas dans le workspace : voir BLOCKED.

### 1.4 Lecteur mobile

Captures dans `artifacts/mobile/` et métriques dans
`artifacts/mobile/metrics.json`.

| Largeur | Lecteur | Débordement | Volume / mute |
|---|---:|---|---|
| 320 px | 288 px | aucun | `volume=0.35`, `muted=true` |
| 360 px | 328 px | aucun | idem |
| 375 px | 343 px | aucun | idem |
| 390 px | 358 px | aucun | idem |
| 414 px | 382 px | aucun | idem |

Play, pause, seek, volume et mute ont été actionnés ; le mute est appliqué au
média, pas seulement au bouton.

### 1.5 Vérifications locales

| Commande | Résultat |
|---|---|
| `bun run typecheck` | PASS |
| `bun test` | **835 pass / 2 skip / 0 fail** (837 tests, 55 fichiers) |
| `bun run build` | PASS (~14 s) |
| `bun run verify:honesty` | PASS |
| `bun run verify:seeds` | PASS (6 601 slugs, aucun doublon) |
| `bun scripts/i18n-french-loans.ts` | **221 valeurs ln / 157 wo** signalées par la liste versionnée |

### 1.6 CI et déploiement

| Contrôle | État |
|---|---|
| GitHub `verify` (HEAD final) | **success** |
| GitHub `Responsive, mobile émulé et PWA` (HEAD final) | **success**, 16 min 11 s |
| Vercel Preview (HEAD final) | **success — Deployment has completed** |
| Preview locale `127.0.0.1:4173` | HTTP 200 |

La Preview Vercel est protégée par le SSO Vercel ; son contenu n'a pas pu être
inspecté sans le bypass. Le statut READY est donc un PASS de déploiement, pas
une validation visuelle de la Preview hébergée.

---

## 2. FAIL — échec technique constaté

### `preview-e2e` (GitHub Actions)

Le workflow échoue sur `be7e014` :

- ligne 58 : `exit code 3` (configuration Convex/OTP du déploiement) ;
- ligne 69 : `exit code 1` (secrets manquants) ;
- aucune recette navigateur hébergée n'a donc été exécutée.

Ce n'est pas un échec du code applicatif : les causes sont externes et sont
listées en BLOCKED. Le job doit rester rouge tant que ces secrets ne sont pas
fournis ; il ne doit pas être présenté comme PASS.

---

## 3. BLOCKED — dépendance externe ou preuve impossible ici

1. **Média Tory Lanez 3:49 absent.** Le seul fichier audio de plus de 1 Mo est
   `tests/fixtures/shadow-229s.wav` (229 s, 8 kHz, bips), déclaré comme
   fixture. Aucun test ne le présente comme le média Tory Lanez. Il faut
   fournir le média exact pour rejouer ce point.
2. **Preview hébergée derrière SSO.** `VERCEL_AUTOMATION_BYPASS_SECRET`
   absent ; le HTML/JS/CSS servi n'est pas inspectable ici.
3. **OTP réel.** `FREEBUFF_EMAIL_OTP_API_KEY` absente du déploiement
   Development ; le parcours de connexion réel n'a pas été exécuté.
4. **`preview-e2e`.** `PREVIEW_TEST_EMAIL`, `MAILTM_ADDRESS`,
   `MAILTM_PASSWORD` absents ; logs API 403.
5. **Flow Check humain.** Le micro synthétique produit `[BEEP]` et 0 % ; la
   reconnaissance d'une prononciation réelle n'est pas validée.
6. **Qualité linguistique native.** Aucun locuteur natif n'a relu les 15
   langues. La liste versionnée signale 221 valeurs lingala et 157 wolof
   contenant un mot français (souvent un emprunt technique). Ce chiffre est
   une heuristique de relecture, pas une mesure de qualité native ; la
   couverture de clés à 100 % ne le contredit pas.
7. **Services externes non configurés.** LemonSqueezy, Groq, YouTube/TMDB,
   Deezer : aucun parcours réel de paiement, transcription cloud ou import
   externe n'a été prouvé.

---

## 4. NOT TESTED — hors du périmètre exécuté

- Validation native des 15 langues, écran par écran, modales comprises.
- Paiement réel, abonnement, facturation et webhooks LemonSqueezy.
- OTP réel de bout en bout et récupération de compte.
- Import YouTube/TMDB/Deezer réel.
- Appareils physiques iOS/Android ; seules les largeurs Chromium émulées ont
  été mesurées.
- Production `formal-vulture-518` : volontairement non touchée.
- Accessibilité complète, Lighthouse et tests de charge.

---

## 5. Commandes de reproduction

```bash
export PATH="$HOME/.bun/bin:$PATH"
bun run typecheck
bun test
VITE_CONVEX_URL="https://whimsical-kookabura-560.eu-west-1.convex.cloud" \
  ONNXRUNTIME_NODE_INSTALL_CUDA=skip bun run build
bun run verify:honesty
bun run verify:seeds
bun scripts/i18n-french-loans.ts
```

Audit i18n navigateur (après build et Preview locale sur `:4173`) :

```bash
LD_LIBRARY_PATH=/tmp/sysroot/usr/lib/x86_64-linux-gnu:/tmp/sysroot/usr/lib:/tmp/sysroot/lib/x86_64-linux-gnu \
FONTCONFIG_FILE=/tmp/fonts.conf \
bun x playwright test -c playwright.local.config.ts \
  tests/e2e-local/i18n-audit-all.e2e.ts --project=w1280 --reporter=line
```

Shadow et mobile :

```bash
bun x playwright test -c playwright.local.config.ts \
  tests/e2e-local/shadow-full.e2e.ts --project=w1280
bun x playwright test -c playwright.local.config.ts \
  tests/e2e-local/mobile-player.e2e.ts
```

---

## 6. Conclusion

Le périmètre **code, i18n de surface, parcours Shadow avec fixtures, lecteur
mobile et CI** est vérifié. Le périmètre **média Tory Lanez exact, Preview
hébergée derrière SSO, OTP réel, qualité native et services externes** reste
BLOCKED ou NOT TESTED. Aucune de ces limites n'est transformée en PASS.
