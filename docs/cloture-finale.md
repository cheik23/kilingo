# Kɪ́LINGO — rapport de clôture finale

> Branche : `work/p034-shadow-privacy` · Backend : Development `whimsical-kookabura-560`
> Frontend : Preview Vercel de la branche · **Production `formal-vulture-518` jamais touchée**
> Date : 6 décembre 2026 · Auteur : Buffy (agent), pour le propriétaire

Ce rapport distingue strictement **PASS** (exécuté et réussi), **FAIL**
(exécuté et échoué), **BLOCKED** (impossible pour une dépendance précise),
**NOT TESTED** (non réalisé) et **SKIP** (volontairement non exécuté, justifié).
Aucun secret, jeton, code de vérification ou valeur d'environnement n'y figure.

---

## 1. Commit de départ

`88e7378c71b39f2e85dcbbf91d225c9774ecc9f3` — tête réelle de la branche au
début de la mission, identique au commit de référence fourni. Aucun reset
destructif n'a été effectué ; les travaux antérieurs ont été conservés.

## 2. Commit final

- Code et tests : `ef14b6f` — `fix(i18n): traduire Shadow et Atlas et
  fiabiliser la porte de langue`
- Documentation de clôture : le présent commit (voir `git log`).

## 3. État de la branche

`work/p034-shadow-privacy`, poussée sur `origin`. Aucun merge vers `main`,
aucune promotion Preview → Production, aucune modification de la
configuration Vercel Production. L'arbre de travail est propre après le
commit de documentation ; les fichiers de sonde temporaires créés pendant la
recette ont été supprimés (les fichiers historiques suivis de `_tmp/` sont
intacts).

## 4. Modules inspectés

Architecture React et routes (`AppRoutes`, `AppShell`, `RequireAuth`,
`StartupGuard`, `ErrorBoundary`, `BootScreen`), contextes et hooks
(`use-auth`, `LanguageProvider`, `useInterfaceLanguage`), architecture Convex
(`schema.ts`, `auth.ts`, `users.ts`, `subscriptions.ts`, `srs.ts`,
`media.ts`, `shadow.ts`, `atlas.ts`, `payments.ts`, `jobs.ts`), système i18n
et préférences (`i18n.tsx`, `interfaceLanguages.ts`, overlays Shadow, Atlas,
interface et africain), modules IA et personnages, médias et sous-titres,
Premium et webhooks, PWA et service worker, scripts de seed, workflows GitHub
Actions (`verify.yml`, `preview-e2e.yml`), configuration Vercel et
documentation de sauvegarde/restauration.

## 5. Défauts identifiés

1. **Porte de langue tardive** : elle attendait la fin du chargement d'auth et
   s'ouvrait après le clic « Continuer en invité », recouvrant l'onboarding et
   rendant le premier clic impossible (`element is not stable` /
   `subtree intercepts pointer events` en recette).
2. **Surface Shadow restée française** : une centaine de toasts, statuts et
   erreurs du pipeline (import, analyse, traduction, SRT, upload, reprise)
   s'affichaient en français quelle que soit la langue d'interface.
3. **Raisons de correction Atlas** : les phrases du moteur linguistique
   (« Accents et ponctuation rétablis. », etc.) restaient françaises, et
   quatre erreurs d'action Atlas étaient codées en dur.
4. **Cibles tactiles** : fermeture des dialogues et boutons de la porte de
   langue sous 44 px.
5. **Recette obsolète** : les parcours E2E ne traversaient pas la porte de
   première ouverture, d'où des attentes infinies sur un comportement
   pourtant voulu.
6. **Test mobile** : le test de clavier virtuel mesurait le titre derrière la
   modale de langue et attribuait à un « panneau fixe » ce qui était la
   première étape demandée.

## 6. Causes racines

- (1) La porte était conditionnée à `isLoading` : son montage dépendait d'une
  requête réseau, alors que le bouton invité était déjà cliquable. La modale
  Radix rendait ensuite le reste de la page inerte.
- (2–4) Les composants Shadow/Atlas avaient été livrés avec des chaînes
  littérales, sans passer par les overlays i18n existants ; les primitives UI
  n'avaient pas de contrainte de taille.
- (5–6) Les helpers E2E connaissaient l'onboarding et le pseudo, pas la
  nouvelle porte ; le test mobile supposait une page sans modale.

## 7. Corrections apportées

- Porte rendue dès le premier rendu, refermée dès qu'un profil porte déjà une
  langue ; « Plus tard » enregistre explicitement le choix courant.
- ~85 clés Shadow ajoutées dans les neuf langues (`fr en es de pt ja zh ar
  ru`) et câblage de tous les toasts/statuts/erreurs ; `STEPS` converti en
  clés ; les variables `{n}`, `{error}`, `{name}`, `{mb}`, `{min}`, `{limit}`
  sont conservées.
- Atlas : quatorze raisons traduites par correspondance exacte
  (`translateAtlasReason`), une raison inconnue restant affichée telle quelle ;
  trois nouveaux messages d'erreur traduits (ajout de terme, ajout à la
  mémoire, favoris).
- Dialogues : bouton de fermeture 44×44, en-tête avec `pe-10` ; porte de
  langue : boutons `min-h-11`.
- Helpers E2E : `dismissInterfaceLanguageGate` ajouté et appelé par les
  parcours invité, invitation, mobile et « application connectée ».
- Matrice de couverture des langues générée par script
  (`scripts/report-i18n-coverage.mjs`) et documentée
  (`docs/matrice-langues.md`), sans déclarer complète une langue qui ne l'est
  pas.

## 8. Fichiers modifiés

`src/lib/i18n.shadow.ts`, `src/lib/i18n.atlas.ts`,
`src/components/learner/ShadowView.tsx`, `src/components/learner/Atlas.tsx`,
`src/components/learner/InterfaceLanguageGate.tsx`,
`src/components/ui/dialog.tsx`, `tests/e2e-local/guestSession.ts`,
`tests/e2e-local/guest.e2e.ts`, `tests/e2e-local/invite.e2e.ts`,
`tests/e2e-local/mobile.e2e.ts`, `tests/i18nPipelineCopy.test.ts` (nouveau),
`scripts/report-i18n-coverage.mjs` (nouveau), `docs/matrice-langues.md`
(nouveau), `docs/cloture-finale.md` (ce rapport).

## 9. Fonctionnalités validées

- Parcours invité complet : accès, persistance après rechargement,
  déconnexion révoquée, isolation de deux invités.
- Invitations : lien réel, filleul rattaché, code invalide, isolation.
- Apprentissage : recherche, fiche, favori, mémoire, révision SRS et quiz.
- Médias : modules, bibliothèques, fiche inconnue, états indisponibles.
- Premium : état gratuit réel, configuration prestataire absente, webhook non
  signé refusé (aucun paiement réel).
- Profil : édition du pseudo, préférences persistées, isolation.
- PWA : manifeste, icônes, service worker, mode hors ligne.
- Application connectée : écrans clés sans débordement à dix largeurs.
- Shadow : synchronisation sous-titres/média sur les quinze cas de la recette
  média (trous, seek, pause, vitesse, fin), panneau de sous-titres réel.
- Atlas : raisons traduites dans neuf langues, repli explicite pour une
  raison inconnue, erreurs d'action traduites.
- Sécurité (recette `verify:preview`) : fonctions internes non exposées,
  catalogue anonyme refusé, job propriétaire isolé, quota Shadow par fuseau,
  déconnexion avec refus du refresh, bundle lié au Development.

## 10. Tests exécutés

| Commande | Résultat |
|---|---|
| `bun run typecheck` | **PASS** (0 erreur) |
| `bun test` | **PASS** — 819 pass / 2 skip / 0 fail (53 fichiers, 10,6 s) |
| `bun run build` | **PASS** — build Vite en 14,2 s |
| `bun run verify:honesty` | **PASS** — 0 écart |
| `bun run verify:seeds` | **PASS** — inclus dans `verify:honesty` (6 601 slugs uniques) |
| `bun run verify:preview` | **PASS partiel** — 15 PASS / 0 FAIL / 1 SKIP, code 3 (dépendance de vérification e-mail) |
| `playwright test -c playwright.local.config.ts` | 71 PASS / 1 FAIL (OTP bloqué) / 120 SKIP, 5,1 min |
| `playwright test -c playwright.media.config.ts` | **PASS** — 15/15 |
| `bun run test:e2e:preview` | **FAIL partiel** — 4 garde-fous PASS, parcours invité hébergé en échec/timeout (voir §16) |

Le FAIL local est le test « demande OTP réelle » : il **échoue volontairement**
avec un message `BLOCKED` au lieu d'être transformé en SKIP. Les 120 SKIP sont
les mêmes parcours métier non rejoués sur les projets de largeur qui ne les
concernent pas (exécution unique par projet dédié), pas des tests évités.

## 11–14. Décompte des statuts

- **PASS** : 819 tests unitaires + 71 E2E locaux + 15 média + 15 vérifications
  Preview + 4 garde-fous de cible = **924** exécutions réussies (les mêmes
  tests ne sont pas recomptés entre catégories).
- **FAIL** : **0** défaut fonctionnel reproduit après correction ; **1**
  exécution locale échoue pour OTP (classée BLOCKED) ; **1** parcours Preview
  hébergée échoue (voir §16).
- **SKIP** : 2 unitaires + 120 E2E locaux + 1 Preview, tous justifiés.
- **BLOCKED** : vérification e-mail (dépendance privée non configurée sur
  Development) ; Lemon Squeezy, Groq, YouTube Data, TMDB, Deezer (clés
  absentes) ; média original du propriétaire absent ; appareils physiques
  iPhone/Android et PWA installée ; restauration de sauvegarde (permissions).

## 15. Résultats de la CI

Workflow `verify.yml` déclenché par le push sur la branche autorisée ; les
conclusions exactes de chaque job sont consignées dans le commit de
documentation suivant (`docs: consigner la CI`) et dans l'onglet Actions du
dépôt. Aucun job n'est présenté comme vert avant sa conclusion réelle.

## 16. État du déploiement Preview

La Preview est reconstruite par l'intégration Vercel à chaque push sur la
branche. La recette hébergée `test:e2e:preview` a été lancée avant le
correctif de la porte : 4 garde-fous PASS, puis le parcours invité hébergé a
échoué après 2,5 min (la version déployée souffrait du blocage de la porte).
Le même parcours local passe après correctif ; il doit être rejoué sur la
Preview reconstruite. **Aucune promotion Production n'a été demandée ni
effectuée.**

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

- Aucune langue autre que `fr` n'est complète ; la matrice le documente
  précisément et le repli est français, jamais un mélange silencieux.
- L'ASR et quelques notes techniques de Shadow restent français.
- Les parcours OTP réels et la Preview hébergée post-correctif ne sont pas
  validés dans cet environnement.
- Aucune restauration de sauvegarde réelle n'a été exécutée (permissions) ;
  la procédure reste documentée et non testée.
- Aucun appareil physique, aucune installation PWA réelle, aucun paiement
  réel.
- La synchronisation média est validée sur la fixture de 229 s, pas sur le
  média original de 3:49 absent du workspace.

## 20. Confirmation Production

`formal-vulture-518`, `kilingo-ten.vercel.app`, la configuration Vercel
Production et `main` n'ont reçu **aucune écriture, aucun déploiement, aucune
promotion, aucun merge** pendant cette mission. Toutes les opérations sont
restées sur `work/p034-shadow-privacy` et le backend Development
`whimsical-kookabura-560`. Aucune donnée utilisateur n'a été supprimée.
