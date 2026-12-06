# P0.3.4 — Refonte Shadow, synchronisation, Atlas, langue d'interface

Branche : `work/p034-shadow-privacy`
Base : `a13ce5c5274560441b3186464b560d93403aa61d`
Commits de la mission : `918352f` (code) et `449c8da` (stabilisation du banc média).
Ce document et les captures sont ajoutés dans le commit de documentation qui suit.

Toutes les vérifications ci-dessous ont été exécutées le 2026-12-06 dans le
workspace local, contre le backend **Development** `whimsical-kookabura-560`.
Aucune requête d'écriture, aucun déploiement et aucune fusion n'a visé la
Production (`formal-vulture-518`, `kilingo-ten.vercel.app`) ni `main`.

## 1. Diagnostics et causes racines

### A. Espace Shadow mobile

**Constat** : lecteur surdimensionné, commandes dispersées, expressions toutes
dépliées, sous-titres éloignés, défilement excessif.

**Cause** : la vue empilait un en-tête de lieu, un lecteur haut, la liste
complète des sous-titres et toutes les cartes d'expressions. Un import texte
affichait en plus son titre brut (la première phrase) dans l'en-tête **et**
dans le lecteur, soit deux à quatre lignes répétées.

**Correction** : structure explicite en trois sections A/B/C
(`ShadowView.tsx`) :

- A. lecteur responsive, transport compact, ±5 s, volume, vitesse, plein
  écran, barre de progression, états chargement/buffering/erreur ;
- B. phrase active + traduction, phrase précédente/suivante, liste repliable
  avec défilement automatique désactivable (`SubtitlePanel.tsx`,
  `ShadowTranscript.tsx`) ;
- C. expressions repliées par défaut, compteur, recherche, fiche, Flow Check,
  ajout à Ma mémoire (`ShadowExpressions.tsx`).

Le titre d'un import texte devient « Texte importé · 0:06 » et la première
phrase n'est plus répétée dans le lecteur. Les libellés de cette surface sont
portés par l'overlay `i18n.shadow.ts` (9 langues, repli français).

### B. Synchronisation vidéo / sous-titres

**Constat** : la promesse « la traduction suit le son, ligne par ligne »
n'était pas tenue de façon fiable.

**Causes** :

1. l'ancien panneau reposait sur un intervalle indépendant de la lecture ;
2. la dernière phrase était maintenue plusieurs secondes, y compris pendant la
   lecture, donc une phrase déjà terminée pouvait rester affichée dans un
   silence ;
3. les segments n'étaient pas normalisés (tri, durée négative, chevauchements).

**Correction** :

- `src/lib/mediaClock.ts` branche une horloge `requestAnimationFrame` sur
  `currentTime` et réagit à `play`, `playing`, `pause`, `timeupdate`,
  `seeking`, `seeked`, `ratechange`, `ended`, `waiting`, `stalled`,
  `canplay`, `loadedmetadata`, `durationchange`, `error`, `emptied` ;
- `src/lib/subtitleTimeline.ts` trie, répare, rejette les durées invalides,
  détecte les chevauchements, calcule le segment par recherche binaire et
  expose un état de traduction explicite ;
- `SubtitlePanel.tsx` ne maintient la dernière phrase **qu'en pause** ;
  pendant la lecture, un trou affiche « — » et une traduction absente affiche
  « Traduction indisponible » (jamais l'original recopié) ;
- `ShadowPlayers.tsx` et `use-youtube-player.ts` utilisent la même horloge ;
- les sous-titres Convex portent `sourceLang`, `targetLang`,
  `translationStatus`.

### C. Atlas

**Constat** : « Comment ça vas » produisait une définition de cocktail
(jus d'orange + vodka).

**Cause confirmée** : `guessLang` classait la phrase en anglais ; Atlas
interrogeait alors Urban Dictionary et affichait une définition réelle mais
hors sujet. Ce n'était pas une hallucination du modèle : c'était un mauvais
aiguillage linguistique.

**Correction** : `src/lib/atlasLinguistics.ts` remplace la devinette par un
moteur déterministe : détection de langue, correction orthographique bornée,
fiches vérifiées, variantes par langue cible, registre, exemples, avertissement
offensant, état « je ne sais pas » quand aucune fiche fiable n'existe. Une
définition communautaire est écartée si sa langue ne correspond pas à la
phrase. `Atlas.tsx` affiche les champs disponibles sans les inventer.

Cas obligatoire vérifié dans le navigateur, cible anglais :

- expression corrigée « Comment ça va ? » ;
- « How are you? » ;
- variante « How's it going? » ;
- aucune occurrence de vodka / jus d'orange / cocktail.

### D. Langue de l'interface

**Constat** : il existait un select « Langue de l'interface » dans les
réglages Openverse qui écrivait `ovLibrary.uiLang`, **lu par aucun écran**.
C'était une préférence fantôme.

**Correction** :

- `interfaceLanguage` est une préférence distincte, validée côté serveur par
  `users.setInterfaceLanguage` et stockée dans `users.interfaceLanguage` ;
- `learningLanguages`, `shadow.targetLang` et `def_lang` ne sont jamais
  touchés par un changement d'interface (testé) ;
- la première ouverture demande la langue (`InterfaceLanguageGate`) ;
- les réglages permanents sont dans `/app/settings` → « Langue de
  l'interface » (`InterfaceLanguageSettings`), y compris depuis les réglages
  Openverse qui réutilisent le même panneau ;
- la langue est restaurée depuis le profil connecté et depuis `ui_lang` pour
  les invités.

**Bug supplémentaire trouvé et corrigé** : `applyDictionaryOverlays()`
n'itérait que sur les 12 noyaux « complets ». Les langues partielles
`de`, `pt`, `ja` ne recevaient donc **aucun** overlay récent (Shadow,
Premium, PWA…). Elles sont maintenant incluses ; un test unitaire le couvre,
et le navigateur affiche bien « Shadow-Inhalt » / « Übersetzen nach » en
allemand.

**Limite honnête** : les écrans historiques gardent des libellés français
codés en dur (carte « Défi du jour » de l'accueil, titres du profil, titres de
sections des réglages Openverse). La préférence fonctionne, les menus et la
surface Shadow sont traduits, mais **l'interface entière n'est pas encore
intégralement traduite**. Ce point n'est pas déclaré PASS.

### E. Écran turquoise bloqué

**Cause** : le fallback `<Suspense>` (`RouteLoading`) affichait la mascotte sur
le fond `--bg: #17484a` sans délai maximal ni action. Un chunk de route qui ne
se charge jamais, ou `users.currentUser` qui ne répond pas, laissait cet écran
indéfiniment.

**Correction** :

- `BootScreen.tsx` : état nommé, puis après 12 s une erreur récupérable avec
  « Réessayer », « Vider le cache » (service worker + Cache Storage, jamais
  localStorage) et « Retour à l'accueil » ;
- `lazyWithRetry.ts` : deux essais, un rechargement complet au plus par minute,
  puis propagation à l'ErrorBoundary ;
- `StartupGuard.tsx` : borne la restauration d'auth à 15 s ;
- `RequireAuth.tsx` : ne reste plus sur un spinner infini quand Convex est
  joint mais que le profil ne répond pas.

**Reproduction** : le chunk `Atlas.tsx` a été suspendu volontairement. Le
navigateur affiche d'abord `data-phase="loading"`, puis après 12 s
`data-phase="error"`, avec les deux actions. La condition réseau exacte de la
capture d'origine n'a pas pu être rejouée ; c'est le chemin de blocage commun
qui est reproduit et corrigé.

## 2. Résultats des tests (réels)

| Vérification | Résultat |
|---|---|
| `bun run typecheck` | **0 erreur**, code 0 |
| `bun test` | **807 PASS / 2 SKIP / 0 FAIL**, 809 tests, 50 fichiers |
| Atlas | **63 PASS** |
| Timeline sous-titres | **35 PASS** |
| Horloge média | **10 PASS** |
| Langue d'interface (dont overlay 15 langues) | **19 PASS** |
| Build production local | **code 0**, `vite build` 15,03 s |
| Banc média Playwright | **14/14 PASS**, 3 exécutions consécutives |
| Responsive navigateur (320/360/375/390/414/768/1280) | aucun débordement horizontal, aucun contrôle hors écran |
| Atlas navigateur, cible EN | corrigé + « How are you? » + « How's it going? », aucune mention cocktail |
| Allemand navigateur | « Shadow-Inhalt », « Übersetzen nach », conservé après reload |
| Boot suspendu | `loading` → `error` après 12 s, Réessayer + accueil présents |

Les deux SKIP sont les tests du pipeline ASR réel (worker et word timestamps)
qui exigent les moteurs/clés externes ; ils ne sont pas comptés comme PASS.

### Couverture média

Le fichier original de l'utilisateur (~3:49) **n'était pas présent dans le
workspace**. Le banc utilise un WAV déterministe de 229 s
(`tests/fixtures/shadow-229s.wav`) avec des bips aux repères et un SRT de
7 cues. Les instants testés sont 0:00, 0:59, 1:33, 2:09, 2:24, la fin, les
trous, les seeks arrière/avant, la pause/reprise et la vitesse 2×.

**Le fichier original n'a donc pas été testé** ; le banc ne prétend pas
l'avoir fait.

### Non-régression

Les tests existants (auth, favoris, SRS, premium, sécurité Convex, PWA,
onboarding, paiements, maintenance, seeds) restent dans les 807 PASS. Le
parcours invité réel a été exercé dans Chromium : connexion, onboarding,
pseudo, import Shadow, changement de langue, reload. Aucune donnée n'a été
supprimée.

## 3. Captures

Captures Chromium, backend Development, session invitée. Les captures
pleine page peuvent montrer la barre de navigation fixe au milieu de l'image
(artefact de capture) ; les captures viewport sont la référence.

| Capture | Contenu |
|---|---|
| `captures/shadow-en-top-390.png` | en-tête, section A, import texte compact |
| `captures/shadow-en-subtitles-390.png` | phrase active + traduction, section B |
| `captures/shadow-en-subtitles-320.png` | même écran à 320 px |
| `captures/shadow-en-expressions-390.png` | section C dépliée, recherche/fiche |
| `captures/shadow-mobile-390.png` | vue complète en français |
| `captures/shadow-mobile-320.png` | vue complète à 320 px |
| `captures/shadow-tablet-768.png` / `shadow-desktop-1280.png` | tablette / desktop |
| `captures/atlas-acceptance-en-390.png` | fiche Atlas du cas obligatoire |
| `captures/settings-interface-language-en-390.png` | panneau permanent de langue |
| `captures/boot-loading-390.png` / `boot-error-390.png` | écran borné avant/après 12 s |
| `captures/en-app-390.png` | accueil avec interface anglaise |

## 4. Bloqués / non testés

- **OTP email : BLOCKED.** `FREEBUFF_EMAIL_OTP_API_KEY` est absente et
  `auth.freebuff.app` n'est pas accessible depuis cet environnement. Aucun
  test OTP n'est déclaré PASS.
- **Lemon Squeezy, Groq, YouTube Data, TMDB, Deezer** : clés absentes, aucun
  appel réel ni paiement.
- **Média original de l'utilisateur** : absent du workspace, non testé.
- **Appareils physiques iPhone/Android et PWA installée** : non testés ;
  seuls Chromium et son émulation l'ont été.
- **Recette Preview hébergée / Playwright `test:e2e:preview`** : non exécutée
  ici (elle exige la Preview Vercel, le bypass et l'OTP).
- **Traduction globale de tous les écrans historiques** : partielle, voir D.

## 5. Sécurité

- Aucune clé API ajoutée ni inventée.
- Aucun secret affiché ou commité.
- `CONVEX_DEPLOY_KEY` a été retiré de l'environnement pour les commandes
  Convex ; seul le déploiement Development a été synchronisé.
- Aucun déploiement Vercel, aucun merge, aucun accès en écriture à la
  Production.
