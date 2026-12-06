# Kɪ́LINGO — rapport de clôture finale

> Branche : `work/p034-shadow-privacy` · Backend : Development `whimsical-kookabura-560`
> Frontend : Preview Vercel de la branche · **Production `formal-vulture-518` jamais touchée**
> Date : 6 décembre 2026 · Auteur : Buffy (agent), pour le propriétaire

Ce rapport distingue strictement **PASS** (exécuté et réussi), **FAIL**
(exécuté et échoué), **BLOCKED** (impossible pour une dépendance précise),
**NOT TESTED** (non réalisé) et **SKIP** (volontairement non exécuté, justifié).
Aucun secret, jeton, code de vérification ou valeur d'environnement n'y figure.

> ## Mise à jour de clôture — 6 décembre 2026
>
> État de la branche au commit de code `32fd474` ; le commit de documentation
> qui contient cette mise à jour est le dernier de la branche.
>
> - i18n : 1 097 clés × 15 langues, 1 053 libellés d'écran, 15 blocs auth ;
>   audit Chromium 21 routes × 15 : 0 résidu réel, seul faux positif allemand
>   sur `/app/conversation`. 87 valeurs lingala / 31 wolof gardent un emprunt
>   français (qualité native non revendiquée).
> - Shadow : SRT fixture 7 segments avec 3:45, WAV 229 s importé et lu,
>   voix anglaise réelle 11 s transcrite (2 segments, 22 mots), 6 expressions,
>   fiche, Flow Check rendu à 0 % avec micro synthétique, Ma mémoire vérifiée.
> - Mobile : lecteur 320/360/375/390/414 px, aucun débordement, volume
>   réglable et mute réellement appliqué au média.
> - Tests : 832 pass / 2 skip / 0 fail ; typecheck et build PASS.
> - CI : `verify` PASS ; job responsive PASS (16 min 43 s) ; `preview-e2e`
>   FAIL externe (exit 3 configuration Convex/OTP, exit 1 secrets CI).
> - Vercel : déploiement READY sur le SHA, Preview derrière SSO Vercel (contenu
>   non inspectable ici).
> - Tory Lanez 3:49 : ABSENT du workspace — BLOCKED, le fixture 229 s n'est
>   pas présenté comme ce média.
> - Production `formal-vulture-518`, `main` et les données utilisateur : non
>   touchés.
>
> Les sections 1–20 ci-dessous restent l'historique du commit `0702bc5` ;
> leurs chiffres ne doivent plus être lus comme l'état final.


---

## 1. Commit de départ

`88e7378c71b39f2e85dcbbf91d225c9774ecc9f3` — tête réelle de la branche au
début de la mission, identique au commit de référence fourni. Aucun reset
destructif n'a été effectué ; les travaux antérieurs ont été conservés.

## 2. Commit final

| Rôle | Commit |
|---|---|
| Correctifs et tests | `0702bc5c5ed626d76a4c1343a9d8ba97dcef1e70` — `fix(i18n): ne plus ouvrir la porte pendant la restauration de session` |
| Documentation de clôture | ce commit (voir `git log -1`) |

La branche a été poussée sur `origin` ; ce commit correspond au déploiement
Preview Vercel `0702bc5` (deployment `dpl_HMa3RTtp8zC4dymosNuQzwRSAFQh`,
état READY, alias de branche assigné). Les correctifs cumulés de la clôture
sont `ef14b6f`, `fa2f3c3`, `3b1c554` et `0702bc5`.

## 3. État de la branche

`work/p034-shadow-privacy`, arbre de travail propre après le commit de
documentation. Aucun merge vers `main`, aucune promotion Preview → Production,
aucune modification de la configuration Vercel Production. Les fichiers de
sonde temporaires créés pendant la recette ont été supprimés ; les fichiers
historiques suivis de `_tmp/` sont intacts.

## 4. Modules inspectés

Architecture React et routes (`AppRoutes`, `AppShell`, `RequireAuth`,
`StartupGuard`, `ErrorBoundary`, `BootScreen`, `InterfaceLanguageGate`),
contextes et hooks (`use-auth`, `LanguageProvider`, `useInterfaceLanguage`),
architecture Convex (`schema.ts`, `auth.ts`, `users.ts`, `subscriptions.ts`,
`srs.ts`, `media.ts`, `shadow.ts`, `atlas.ts`, `payments.ts`, `jobs.ts`),
système i18n et préférences (`i18n.tsx`, `interfaceLanguages.ts`, overlays
Shadow, Atlas, interface et africain), modules IA et personnages, médias et
sous-titres, Premium et webhooks, PWA et service worker, scripts de seed,
workflows GitHub Actions (`verify.yml`, `preview-e2e.yml`), configuration
Vercel et documentation de sauvegarde/restauration.

## 5. Défauts identifiés

1. **Porte de langue tardive et bloquante** : elle attendait la fin du
   chargement d'auth, s'ouvrait après le clic « Continuer en invité »,
   recouvrait l'onboarding et interceptait le premier clic. Le même blocage
   empêchait la recette Preview d'atteindre le champ e-mail : le test
   attendait 180 s sans jamais demander de code.
2. **Surface Shadow restée française** : une centaine de toasts, statuts et
   erreurs du pipeline s'affichaient en français quelle que soit la langue.
3. **Raisons de correction Atlas** : phrases du moteur linguistique non
   traduites, et quatre erreurs d'action codées en dur.
4. **Cibles tactiles** : fermeture des dialogues et boutons de la porte sous
   44 px ; libellé de fermeture annoncé « Fermer » même en interface anglaise.
5. **Authentification sans borne** : si le fournisseur de vérification ne
   répond pas, `signIn` ne rejette jamais ; l'écran restait sur « Envoi… ».
6. **Recette obsolète** : helpers E2E franco-centrés, test mobile mesurant le
   titre derrière la modale, spec Preview sans traversée de la porte.
7. **Page de connexion entièrement française** : le premier écran après la
   porte de langue ignorait le choix de l'utilisateur, erreurs comprises.

## 6. Causes racines

- (1) Montage conditionné à `isLoading` : la modale dépendait d'une requête
  réseau alors que le bouton invité était déjà cliquable ; Radix rendait
  ensuite la page inerte. Le test Preview ne fermait pas cette modale avant
  de remplir le champ e-mail, d'où un timeout de 180 s sans requête OTP.
- (2–4) Composants livrés avec des chaînes littérales, sans passer par les
  overlays existants ; primitives UI sans contrainte de taille ni de langue.
- (5) Aucune borne temporelle côté client sur les appels d'authentification.
- (6) Helpers et specs écrits avant la porte de première ouverture.
- (7) `/auth` n'avait jamais été branchée sur l'i18n ; les messages d'erreur
  étaient des constantes françaises dans `authErrorMessage.ts`.

## 7. Corrections apportées

- Porte rendue dès le premier rendu pour un visiteur non connecté, jamais
  pendant la restauration de session ni pour une session authentifiée (plus
  de réapparition par-dessus l'onboarding ni de flash pour un compte existant
  sur un nouvel appareil) ; « Plus tard » enregistre le choix courant.
- ~85 clés Shadow ajoutées dans neuf langues (`fr en es de pt ja zh ar ru`)
  et câblage de tous les toasts/statuts/erreurs ; variables `{n}`, `{error}`,
  `{name}`, `{mb}`, `{min}`, `{limit}` conservées et testées.
- Atlas : quatorze raisons traduites par correspondance exacte, une raison
  inconnue restant affichée telle quelle ; trois nouveaux messages d'erreur
  traduits. Le test importe désormais `CORRECTION_REASONS` du moteur : une
  raison ajoutée sans traduction fait échouer la suite.
- Dialogues : fermeture 44×44, libellé traduit via `common.close` (neuf
  langues, repli français hors provider) ; porte en `min-h-11`.
- Auth : borne `withTimeout` de 15 s sur les trois `signIn`, message dédié,
  boutons réactivés ; tests unitaires du délai et du message.
- Helpers E2E : `dismissInterfaceLanguageGate` identifie la porte par sa
  liste de langues et la ferme avec Échap — indépendant de la langue ; les
  parcours invité, invitation, mobile, « application connectée » et la spec
  Preview l'appellent.
- Connexion : titre, sous-titre, formulaire, code, messages d'erreur et
  retour à l'accueil traduits dans les neuf langues (`i18n.auth.ts`), avec
  repli français documenté ; parcours E2E qui choisit l'anglais et vérifie la
  persistance après rechargement.
- Matrice de couverture générée par script (littéraux d'une seule ligne) et
  documentée ; aucune langue déclarée complète à tort.

Trois audits indépendants successifs ont été réalisés (`fa2f3c3`, puis
`5208a85`, puis `abb0474`). Ils ont
fait corriger : le rapport périmé et ses chiffres, le libellé de fermeture des
dialogues, le helper E2E dépendant du français, le lien entre les raisons
d'Atlas et le moteur, la mesure de la matrice, la page de connexion entière
et le flash de la porte pour une session restaurée. La traduction des écrans
secondaires (médias, openverse, tableaux de bord) reste hors de cette passe et
est documentée comme repli français.

## 8. Fichiers modifiés

`src/lib/i18n.shadow.ts`, `src/lib/i18n.atlas.ts`,
`src/components/learner/ShadowView.tsx`, `src/components/learner/Atlas.tsx`,
`src/components/learner/InterfaceLanguageGate.tsx`,
`src/components/ui/dialog.tsx`, `src/lib/atlasLinguistics.ts`,
`src/lib/requestTimeout.ts` (nouveau), `src/lib/authErrorMessage.ts`,
`src/lib/i18n.auth.ts` (nouveau), `src/pages/Auth.tsx`,
`tests/e2e-local/guestSession.ts`,
`tests/e2e-local/guest.e2e.ts`, `tests/e2e-local/invite.e2e.ts`,
`tests/e2e-local/mobile.e2e.ts`, `tests/e2e-preview/preview.e2e.ts`,
`tests/e2e-local/auth-lang.e2e.ts` (nouveau), `tests/i18nPipelineCopy.test.ts`
(nouveau), `tests/requestTimeout.test.ts` (nouveau),
`tests/authErrorMessage.test.ts`, `scripts/report-i18n-coverage.mjs`
(nouveau), `docs/matrice-langues.md` (nouveau), `docs/cloture-finale.md`.

## 9. Fonctionnalités validées

- Parcours invité complet : accès, persistance après rechargement,
  déconnexion révoquée, isolation de deux invités (local et Preview hébergée).
- Invitations : lien réel, filleul rattaché, code invalide, isolation.
- Apprentissage : recherche, fiche, favori, mémoire, révision SRS et quiz.
- Médias : modules, bibliothèques, fiche inconnue, états indisponibles.
- Premium : état gratuit réel, configuration prestataire absente, webhook non
  signé refusé (aucun paiement réel).
- Profil : édition du pseudo, préférences persistées, isolation.
- PWA : manifeste, icônes, service worker, mode hors ligne.
- Application connectée : dix largeurs sans débordement, mobile émulé.
- Shadow : synchronisation sous-titres/média sur les quinze cas de la recette
  média (trous, seek, pause, vitesse, fin), panneau de sous-titres réel.
- Connexion : choix de l'anglais dans la porte, titre, formulaire, boutons et
  retour à l'accueil anglais, persistance après rechargement (E2E local).
- Atlas : raisons traduites dans neuf langues, repli explicite pour une raison
  inconnue, erreurs d'action traduites.
- Sécurité (recette `verify:preview`) : fonctions internes non exposées,
  catalogue anonyme refusé, job propriétaire isolé, quota Shadow par fuseau,
  déconnexion avec refus du refresh, bundle lié au Development.

## 10. Tests exécutés (commit `0702bc5`)

| Commande | Résultat |
|---|---|
| `bun run typecheck` | **PASS** (0 erreur) |
| `bun test` | **PASS** — 829 pass / 2 skip / 0 fail (54 fichiers, 16,3 s) |
| `bun run build` | **PASS** — Vite en 29,7 s ; `dist` 55 Mo, index 1,88 Mo / 587 kB gzip |
| `bun run verify:honesty` | **PASS** — 0 écart |
| `bun run verify:seeds` | **PASS** — 6 601 entrées, 6 601 slugs uniques |
| `bun run verify:preview` | **PASS partiel** — 15 PASS / 0 FAIL / 1 SKIP, code 3 (dépendance de vérification e-mail) |
| `playwright test -c playwright.local.config.ts` | 72 PASS / 1 FAIL (OTP bloqué) / 131 SKIP, 6,1 min |
| `playwright test -c playwright.media.config.ts` | **PASS** — 15/15 |
| `test:e2e:preview` (parcours invité + garde-fous) | **PASS** — 6/6 sur la Preview hébergée |
| `test:e2e:preview` (spec OTP complète) | **FAIL explicite** — refus du fournisseur en quelques secondes, classé BLOCKED |

Le FAIL local est le test « demande OTP réelle » : il **échoue volontairement**
avec un message `BLOCKED` au lieu d'être transformé en SKIP. Les 131 SKIP sont
les mêmes parcours métier non rejoués sur les projets de largeur qui ne les
concernent pas (exécution unique par projet dédié), pas des tests évités.

## 11–14. Décompte des statuts

- **PASS** : 829 unitaires + 72 E2E locaux + 15 média + 15 Preview + 6
  parcours hébergés = **937 exécutions réussies** (les catégories ne se
  recoupent pas).
- **FAIL** : **0** défaut fonctionnel après correction. Trois exécutions
  échouent volontairement pour motif externe et sont classées **BLOCKED** :
  le test OTP local, la spec OTP Preview et le job CI Preview correspondant.
- **SKIP** : 2 unitaires + 131 E2E locaux + 1 Preview = **134**, tous justifiés.
- **BLOCKED** : vérification e-mail (dépendance privée non configurée sur
  Development) ; Lemon Squeezy, Groq, YouTube Data, TMDB, Deezer (clés
  absentes) ; média original du propriétaire absent ; appareils physiques
  iPhone/Android et PWA installée ; restauration de sauvegarde (permissions).

## 15. Résultats de la CI

Workflow `verify.yml` sur `0702bc5` (run 79, id 47657048996) : **succès**,
deux jobs verts — `verify` (assertions premium, unicité des slugs, typecheck,
829 tests, build) et « Responsive, mobile émulé et PWA » (dix largeurs, PWA
hors ligne). Le workflow `preview-e2e.yml` (run 32, id 47657257180) échoue à
ses deux étapes (recette API et navigateur). Ce commit contient la traversée
de la porte par la spec navigateur ; la recette restante dépend de la
vérification e-mail absente, comme le montrent les exécutions locales et
hébergées. Les journaux détaillés du job ne sont pas accessibles dans cet
environnement, donc la cause exacte côté CI n'est pas prouvée au-delà de ce
fait. Ce n'est pas une régression du code applicatif : le parcours hébergé
sans OTP passe 6/6 et la spec OTP échoue en quelques secondes avec le motif
explicite.

## 16. État du déploiement Preview

Preview du commit `0702bc5` (deployment `dpl_HMa3RTtp8zC4dymosNuQzwRSAFQh`) :
déploiement Vercel READY, alias de branche
`kilingo-git-work-p034-shadow-privacy-g-c35c.vercel.app` assigné. Le chunk
`Auth` servi par la Preview contient les libellés anglais et français, ainsi
que la borne d'authentification. Sur cette Preview : garde-fous de cible 4/4
PASS, parcours invité et isolation 2/2 PASS (6/6 au total). La spec OTP
complète reste bloquée par la dépendance de vérification e-mail, mais elle
s'arrête désormais en secondes avec le refus affiché, plus après un timeout de
180 s. **Aucune promotion Production n'a été demandée ni effectuée.**

## 17. Captures avant/après

Aucune capture nouvelle n'est ajoutée dans ce commit : les captures de
référence du 3 décembre restent dans `docs/captures/` (Shadow mobile 320/390,
sous-titres, transcription, tablette). Les mesures de cette clôture sont des
sorties de tests, pas des captures. Une revue visuelle langue par langue n'a
pas été réalisée et n'est pas revendiquée.

## 18. Dépendances externes restantes

Vérification e-mail (dépendance privée, Development) · Lemon Squeezy
(Sandbox) · Groq · YouTube Data · TMDB · Deezer · média original du
propriétaire. Toutes ont un repli ou un état explicite dans l'interface ;
aucune n'est présentée comme opérationnelle.

## 19. Limites de validation

- Aucune langue autre que `fr` n'est complète ; la matrice le documente et le
  repli est français, jamais un mélange silencieux. Les écrans secondaires
  (médias, openverse, tableaux de bord) restent entièrement français : c'est
  un repli cohérent, pas une traduction.
- L'ASR et quelques notes techniques de Shadow restent français.
- L'OTP réel, la spec Preview complète et l'installation PWA physique ne sont
  pas validés dans cet environnement.
- Aucune restauration de sauvegarde réelle n'a été exécutée (permissions) ;
  la procédure reste documentée et non testée.
- La synchronisation média est validée sur la fixture de 229 s, pas sur le
  média original de 3:49 absent du workspace.
- La porte ne s'ouvre plus pendant la restauration de session ni pour une
  session authentifiée, mais le cas précis d'un compte existant sur un nouvel
  appareil n'a pas de test dédié (le comportement est couvert par les
  parcours invité/profil et la condition d'authentification).

## 20. Confirmation Production

`formal-vulture-518`, `kilingo-ten.vercel.app`, la configuration Vercel
Production et `main` n'ont reçu **aucune écriture, aucun déploiement, aucune
promotion, aucun merge** pendant cette mission. Toutes les opérations sont
restées sur `work/p034-shadow-privacy`, son alias Preview et le backend
Development `whimsical-kookabura-560`. Aucune donnée utilisateur n'a été
supprimée.
