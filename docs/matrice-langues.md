# Matrice des langues d'interface — état réel

> Mesure reproductible : `node scripts/report-i18n-coverage.mjs`
> Registre : `src/lib/interfaceLanguages.ts` · dictionnaires : `src/lib/i18n.tsx`
> Overlays : `src/lib/i18n.shadow.ts`, `src/lib/i18n.atlas.ts`,
> `src/lib/i18n.interface.ts`, `src/lib/i18n.african.ts`

## 1. Ce que le produit propose

Quinze langues d'interface sont proposées à la première ouverture :

`fr · en · es · zh · ar · ru · sw · ln · ha · yo · zu · wo · de · pt · ja`

Une seule est déclarée **complète** (`full`) : le français. Les quatorze
autres sont déclarées **partielles** (`partial`) et retombent clé par clé sur
le français (`fill(dict, fr)`). Ce repli est volontaire et sans mélange
silencieux : une clé absente s'affiche en français, jamais en anglais tronqué.

| Langue | Déclaration | Dictionnaire de base | Overlay Shadow | Overlay Atlas (libellés + raisons) | Noyau interface |
|---|---|---|---|---|---|
| `fr` | full | `fr` | oui | oui | — |
| `en` | partial | `en` | oui | oui | — |
| `es` | partial | `es` | oui | oui | — |
| `zh` | partial | `zh` | oui | oui | — |
| `ar` | partial | `ar` | oui | oui | — |
| `ru` | partial | `ru` | oui | oui | — |
| `de` | partial | `deCore` + repli fr | oui | oui | `deCore` |
| `pt` | partial | `ptCore` + repli fr | oui | oui | `ptCore` |
| `ja` | partial | `jaCore` + repli fr | oui | oui | `jaCore` |
| `sw` | partial | `swDict` + repli fr | — | — | `i18n.african.ts` |
| `ln` | partial | `lnDict` + repli fr | — | — | `i18n.african.ts` |
| `ha` | partial | `haDict` + repli fr | — | — | `i18n.african.ts` |
| `yo` | partial | `yoDict` + repli fr | — | — | `i18n.african.ts` |
| `zu` | partial | `zuDict` + repli fr | — | — | `i18n.african.ts` |
| `wo` | partial | `woDict` + repli fr | — | — | `i18n.african.ts` |

Les overlays Shadow et Atlas couvrent neuf langues (`fr en es de pt ja zh ar
ru`) : importation, analyse, toasts du pipeline, erreurs d'upload, étapes,
libellés d'action, raisons de correction linguistique. La page de connexion
a sa propre copie (`src/lib/i18n.auth.ts`, neuf langues également), y compris
ses messages d'erreur. Les six langues africaines restent couvertes par leur
dictionnaire de base et le repli français ; elles ne sont pas déclarées
complètes.

## 2. Ce qui reste en français dans les écrans

Inventaire heuristique des chaînes littérales françaises dans
`src/components`, `src/pages` et `src/main.tsx` :

**95 occurrences** au total, réparties sur 30 fichiers (chaînes littérales
d'une seule ligne ; le script compte aussi les `.ts` de `src/components`).
Les plus denses :

| Fichier | Occurrences |
|---|---:|
| `src/components/learner/MediaHubBooksTalk.tsx` | 13 |
| `src/components/learner/MediaHubView.tsx` | 10 |
| `src/components/media/MediaRoomView.tsx` | 10 |
| `src/components/openverse/Players.tsx` | 9 |
| `src/components/learner/MediaHubScreen.tsx` | 6 |
| `src/components/learner/ShadowView.tsx` | 6 |
| `src/components/learner/AchievementsView.tsx` | 4 |
| `src/components/learner/SleepView.tsx` | 3 |
| `src/components/learner/SubtitleImportPanel.tsx` | 3 |
| `src/components/BootScreen.tsx` | 2 |
| `src/components/learner/AnalyticsDashboard.tsx` | 2 |
| `src/components/learner/DailySlangCard.tsx` | 2 |
| `src/components/learner/MySpaceView.tsx` | 2 |
| `src/components/learner/ProfileView.tsx` | 2 |
| `src/components/learner/SubscriptionCard.tsx` | 2 |

Le compteur inclut des libellés d'accessibilité (`aria-label`), des messages
techniques du panneau de diagnostic ASR et des valeurs internes qui ne sont
pas tous visibles. Il sous-estime en revanche les pages entièrement rédigées
en français dont les phrases ne contiennent aucun mot-clé de la liste : c'est
le cas des écrans médias (`MediaHub*`, `MediaRoomView`), d'`openverse/*` et
de plusieurs tableaux de bord (`StatsDashboard`, `RankingDashboard`,
`AchievementsView`, `SleepView`). Ces pages restent françaises quelle que
soit la langue choisie : c'est un repli cohérent, pas une traduction
complète, et elles ne sont donc pas déclarées couvertes. La connexion, elle,
est traduite dans les neuf langues ; ses erreurs aussi.

Il **prouve** en revanche qu'aucune langue autre que le français ne peut être
déclarée complète aujourd'hui.

## 3. Ce qui a été corrigé dans cette clôture

- Shadow : les toasts et statuts du pipeline (import, analyse, traduction,
  échec, reprise, upload, SRT) passent par `t("shadow.*")` dans les neuf
  langues de l'overlay ; les variables `{n}`, `{error}`, `{name}`, `{mb}`,
  `{min}`, `{limit}` sont conservées (test `tests/i18nPipelineCopy.test.ts`).
- Atlas : les quatre messages d'erreur (« Impossible d'ajouter ce terme /
  à ta mémoire / de mettre à jour tes favoris ») sont traduits dans les neuf
  langues ; les raisons de correction du moteur linguistique sont traduites
  par correspondance exacte, sans invention : une raison inconnue reste
  affichée telle quelle.
- Première ouverture : la porte de langue est rendue dès le premier rendu
  (plus d'attente `isLoading`), ce qui évite qu'elle s'ouvre après le clic
  invité et bloque l'onboarding. Les parcours E2E la traversent désormais
  explicitement (`dismissInterfaceLanguageGate`).
- Cibles tactiles : bouton de fermeture des dialogues en 44×44 et boutons de
  la porte de langue en `min-h-11`.

## 4. Limites honnêtes

- Aucune langue autre que `fr` n'est complète. `en`, `es`, `zh`, `ar`, `ru`
  ont un dictionnaire de base substantiel mais des écrans secondaires
  (médias, statistiques, classement, diagnostic ASR) restent français.
- Les six langues africaines reposent sur un dictionnaire partiel + repli
  français ; les déclarer « complètes » serait faux.
- La persistance de la langue choisie est vérifiée par les tests de profil
  (`interfaceLanguage` dans le profil invité/authentifié) ; une bascule de
  langue en cours de session rafraîchit les écrans sans rechargement, mais
  n'a pas été testée sur les quinze langues une par une.
- Les captures d'écran de chaque langue ne font pas partie de cette
  livraison ; la matrice ci-dessus est un inventaire de code, pas une revue
  visuelle langue par langue.
