# P0.3.4 — Refonte Shadow, synchronisation, Atlas, langue d'interface

Branche : `work/p034-shadow-privacy`
Base : `a13ce5c5274560441b3186464b560d93403aa61d`
Commits de la mission : `918352f` (code), `449c8da` (stabilisation du banc
média), `eda4f80` (premier rapport), puis une série de correctifs (`18e8727`,
`7baf6c3`, `749b932`, `866e562`) et le commit de documentation courant.

Toutes les vérifications ci-dessous ont été exécutées le 2026-12-06 dans le
workspace local, contre le backend **Development** `whimsical-kookabura-560`.
Des données de test ont été créées uniquement sur ce backend Development
(comptes invités, textes importés, préférences). Aucune écriture, aucun
déploiement et aucune fusion n'a visé la Production (`formal-vulture-518`,
`kilingo-ten.vercel.app`) ni `main`.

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
phrase n'est plus répétée dans le lecteur. Les libellés principaux et les
libellés d'accessibilité du transport sont portés par l'overlay
`i18n.shadow.ts` (9 langues, repli français). Les toasts de statut du pipeline
et plusieurs messages d'erreur de `ShadowView` restent en français : cette
surface est donc **partielle**, pas intégralement traduite.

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
- aucune occurrence de vodka / jus d'orange / cocktail ;
- interface en anglais : « Corrected expression », « Actual meaning »,
  « Natural translation », « Verified entry », cible « English » — aucun
  `ATLAS.UI.*` brut. La raison de correction (« Accents et ponctuation
  rétablis. ») reste le texte du moteur linguistique, non un libellé d'UI.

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

**Couverture déclarée honnêtement** : seul `fr` est marqué « complet ».
`en`, `es`, `zh`, `ar` et `ru` étaient déclarés « full » alors que des écrans
historiques gardent des libellés français ; ils sont désormais « partiels »,
comme `de`, `pt`, `ja` et les six langues africaines. Le panneau de réglages et
la première ouverture affichent cet état, au lieu de promettre une traduction
exhaustive.

Les libellés de la fiche Atlas (sens, traduction, exemples, variantes, argot,
contexte culturel, provenance) sont maintenant traduits pour `en`, `es`, `de`,
`pt`, `ja`, `zh`, `ar` et `ru` via `i18n.atlas.ts`, fusionné sous `atlas.ui`
(un test couvre ce point de fusion). Les langues africaines retombent
explicitement sur le français.

**Limite restante** : les raisons de correction d'Atlas, les valeurs de
registre venant de la base (« courant »), les toasts/statuts de Shadow, les
écrans d'erreur et plusieurs écrans historiques (accueil, profil, réglages
Openverse) gardent du français. Les menus, les panneaux de sous-titres
(y compris leurs libellés d'accessibilité), les contrôles du transport et la
fiche Atlas sont traduits ; les toasts et statuts du pipeline Shadow restent
français. **L'interface entière n'est pas encore intégralement traduite** :
ce point reste partiel et n'est pas déclaré PASS.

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
`data-phase="error"`, avec les deux actions. Un chunk **rejeté** (deux échecs
puis rechargement borné) aboutit à l'`ErrorBoundary` : « Une erreur est
survenue », « Réessayer » et « Retour à l'accueil », sans pile technique. La
capture `boot-chunk-error-390.png` montre cet état final ; la condition réseau
exacte de la capture d'origine n'a pas pu être rejouée.

### F. Corrections issues de l'audit #1

- **Qualité de timeline honnête** : le bandeau ne dit plus « aucun
  chevauchement » après une réparation. Il s'appuie sur `auditTimeline()` :
  segments supprimés, chevauchements et fins ajustées déclenchent le message
  « synchronisation ajustée » ; le cas sain seul affiche le message positif.
- **Erreur récupérable** : `ErrorBoundary` et `RootErrorBoundary` proposent
  « Réessayer » et « Retour à l'accueil », sans pile technique ; le chemin de
  chunk rejeté est couvert par une capture navigateur.
- **Volume à 320 px** : le contrôle n'est plus masqué sous 380 px
  (`w-12 min-[380px]:w-14`).
- **Défilement automatique** : la position est calculée avec
  `getBoundingClientRect()` dans le bon repère, plus avec `offsetTop`.
- **YouTube** : la durée réelle remonte par `onDuration` au lieu d'une valeur
  proxy ; le lecteur affiche la durée du média quand elle est connue.
- **Dailymotion** : aucun panneau de sous-titres figé à 0:00 ; une notice
  explicite indique que l'horloge locale n'est pas branchée sur cet embed.
- **Code mort** : `subsClockRef`, `flowOpen`, `ficheOpen`, l'effet
  `activeSubtitle` et la durée factice ont été supprimés.
- **Panneau en cours de transcription (audit #2)** : `SubtitlePanel` recevait
  seulement les sous-titres et le temps. Il reçoit maintenant `paused` et
  `onSeek`, donc la pause entre deux répliques conserve la dernière phrase et
  les boutons précédent/suivant déplacent réellement le lecteur, même avant
  la fin du pipeline. Un test SSR monte le vrai `SubtitlePanel` (pause dans un
  trou, absence de phrase en lecture, boutons actifs avec `onSeek`), un test
  Playwright clique réellement pause et précédent/suivant dans le panneau, et
  une assertion source vérifie le câblage `ShadowView`. Le parcours complet de
  `ShadowView` (route, pipeline, lecteur) n'est pas monté de bout en bout.
- **Libellés d'accessibilité** : les `aria-label` du transport
  (position, segments, ±5/10 s, lecture/pause, son) sont désormais traduits
  dans les neuf langues de l'overlay.
- **Couverture** : voir D ; les langues non françaises ne sont plus déclarées
  complètes.

## 2. Résultats des tests (réels)

| Vérification | Résultat |
|---|---|
| `bun run typecheck` | **0 erreur**, code 0 |
| `bun test` | **814 PASS / 2 SKIP / 0 FAIL**, 816 tests, 52 fichiers |
| Atlas (moteur + libellés) | **66 PASS** |
| Panneau de sous-titres (SSR + navigateur) | **4 PASS** + **1 test Playwright** |
| Timeline sous-titres | **35 PASS** |
| Horloge média | **10 PASS** |
| Langue d'interface (dont overlay 15 langues) | **19 PASS** |
| Build production local | **code 0** (`vite build`) |
| Banc média Playwright | **15/15 PASS** (14 moteur + 1 panneau réel), 3 exécutions du moteur |
| Responsive navigateur (320/360/375/390/414/768/1280) | aucun débordement horizontal ; volume fichier/YouTube à 320 px non capturé |
| Atlas navigateur, cible EN | corrigé + « How are you? » + « How's it going? », aucune mention cocktail |
| Allemand navigateur | « Shadow-Inhalt », « Übersetzen nach », conservé après reload |
| Boot suspendu | `loading` → `error` après 12 s, Réessayer + accueil présents |
| Chunk rejeté | `ErrorBoundary` récupérable, Réessayer + accueil, aucune stack |
| Langue d'interface | bascule FR→EN réelle ; toast « Interface language saved » en anglais |
| Atlas EN | libellés traduits, cible « English », aucun `ATLAS.UI.*` brut |

Les deux SKIP sont les tests du pipeline ASR réel (worker et word timestamps)
qui exigent les moteurs/clés externes ; ils ne sont pas comptés comme PASS.

**Portée exacte du banc média** : `tests/media-harness.ts` monte un DOM maison
autour de `attachMediaClock` et `buildTimeline`. Les 14 premiers tests
prouvent le moteur d'horloge et la timeline ; le 15e monte le vrai
`SubtitlePanel` dans Chromium et clique pause, précédent et suivant. Le test
SSR (`tests/subtitlePanel.render.test.tsx`) couvre le rendu statique et
`ShadowTranscript` / le parcours complet de `ShadowView` ne sont pas montés.

**Volume à 320 px** : la capture `shadow-subtitles-320.png` montre le lecteur
texte (`minimal`), qui n'affiche pas la ligne volume/vitesse. Le volume du
lecteur fichier/YouTube à 320 px n'est donc pas démontré par une capture ; le
CSS (`w-12 min-[380px]:w-14`) et l'audit de débordement le couvrent seulement
indirectement.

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
onboarding, paiements, maintenance, seeds) restent dans les 814 PASS. Le
parcours invité réel a été exercé dans Chromium : connexion, onboarding,
pseudo, import Shadow, changement de langue, reload. Aucune donnée n'a été
supprimée.

## 3. Captures

Captures Chromium, backend Development, session invitée. Les captures
pleine page peuvent montrer la barre de navigation fixe au milieu de l'image
(artefact de capture) ; les captures viewport sont la référence.

| Capture | Contenu |
|---|---|
| `captures/shadow-mobile-390.png` | en-tête final, titre d'import non dupliqué, section A |
| `captures/shadow-mobile-320.png` | même vue à 320 px |
| `captures/shadow-subtitles-390.png` | phrase active + traduction, section B |
| `captures/shadow-subtitles-320.png` | section B à 320 px, aucun contrôle hors écran |
| `captures/shadow-transcript-390.png` | liste et défilement automatique |
| `captures/shadow-tablet-768.png` / `shadow-desktop-1280.png` | tablette / desktop |
| `captures/atlas-top-en-390.png` | Atlas en anglais, en-tête + correction |
| `captures/atlas-acceptance-en-390.png`, `atlas-acceptance-en-details-390.png` | fiche Atlas, sens et traduction anglais |
| `captures/language-gate-390.png` | première ouverture, langues partielles annoncées |
| `captures/settings-interface-language-fr-390.png` | panneau permanent, français complet |
| `captures/settings-interface-language-en-partial-390.png` | anglais déclaré partiel |
| `captures/settings-language-toast-en-390.png` | toast dans la langue choisie |
| `captures/boot-chunk-error-390.png` | chunk rejeté, écran récupérable |
| `captures/boot-loading-390.png` / `boot-error-390.png` | écran borné avant/après 12 s |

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
