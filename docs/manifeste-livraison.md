# Manifeste de livraison — 442 chemins

**Base :** `main` = `6693e6ad2b26bd5b6fa0ab38b50c5c20d4410368`
**Tête :** `work/p034-shadow-privacy` — code applicatif inchangé : `531b599884aedcd1522adc1d2fd4e22c5c8a769d`. Manifeste généré à `82cebf9` ; les commits de clôture ne modifient que le contenu de `docs/`, pas la liste des chemins.
**Écart :** 119 commits d'avance et 0 de retard, mesurés **avant** le commit de clôture (celui-ci ne touche que `docs/`) — 442 chemins modifiés, dont 264 ajoutés, 178 modifiés, **0 supprimé** — +88 346 / −3 856 lignes.

## 1. Méthode et écart avec l'inspection GitHub

L'inspection GitHub annonçait « environ 300 chemins » : l'API de comparaison **tronque à 300 fichiers**. Le diff Git local, seule source complète, en compte **442** (dont 3 documents ajoutés par la passe de clôture). La répartition réelle diffère donc de celle annoncée :

| Dossier | Chemins | Dont livrés |
|---|---:|---:|
| `src` | 204 | 204 |
| `tests` | 92 | 92 |
| `audit-quality-shield` | 63 | 0 |
| `docs` | 40 | 40 |
| `.github` | 3 | 3 |
| `public` | 3 | 3 |
| `asr-worker` | 5 | 5 |
| `scripts` | 14 | 14 |
| `_tmp` | 1 | 0 |
| `(racine)` | 17 | 11 |

Aucun chemin n'est supprimé par la branche : la livraison est **purement additive ou modificative**, aucun fichier de `main` ne disparaît.

**Reproduction :** `git fetch origin main` puis `git diff --name-status origin/main...HEAD` ; classement par préfixe de chemin selon §2. Les compteurs et les totaux sont recalculés depuis ce diff, jamais saisis à la main.

## 2. Décision de livraison

| Catégorie | Fichiers | Décision | Raison |
|---|---:|---|---|
| Code applicatif | 203 | **LIVRER** | Indispensable au fonctionnement |
| Code généré | 1 | **LIVRER** | Types nécessaires au build |
| Tests | 89 | **LIVRER** | Preuves de non-régression |
| Fixtures | 3 | **LIVRER** | Nécessaires aux tests |
| CI | 3 | **LIVRER** | Workflows exigés |
| Documentation | 16 | **LIVRER** | Procédures, manifeste et preuves |
| Outillage | 14 | **LIVRER** | Outillage CI/Preview et seeds |
| Service ASR | 5 | **LIVRER** | Worker ASR documenté, déploiement séparé |
| Assets publics | 3 | **LIVRER** | Icône, manifeste, service worker |
| Configuration | 11 | **LIVRER** | Build, lockfiles, lint, Vercel |
| Captures (preuves) | 24 | **LIVRER** | Preuves visuelles référencées par la documentation |
| Corpus d'audit | 63 | **ARCHIVER** (hors PR) | Données d'audit, non exécutées, doublons de source |
| Rapports historiques | 6 | **ARCHIVER** (hors PR) | Historique de passe, à la racine |
| Temporaire | 1 | **ARCHIVER** (hors PR) | Fichier de travail |
| **Total** | **442** | **372 livrés / 70 archivés** | |

Les 70 chemins archivés **ne sont pas supprimés** : ils restent sur la branche de travail et dans son historique. Ils ne doivent pas entrer dans l'arbre de publication (voir §6). `_tmp/audit-seeds.ts` existe déjà dans `main` (modifié par la branche) : l'exclure laisse simplement la version de `main`.

## 3. Chemins livrés

### Code applicatif (203)

| Chemin | État | Note |
|---|---|---|
| `src/components/analytics/AchievementBadge.tsx` | M | Composant UI |
| `src/components/analytics/ActivityHeatmap.tsx` | M | Composant UI |
| `src/components/analytics/TrendIndicator.tsx` | M | Composant UI |
| `src/components/BackendDown.tsx` | M | Composant UI |
| `src/components/BootScreen.tsx` | A | Composant UI |
| `src/components/brand/Logo.tsx` | M | Composant UI |
| `src/components/ErrorBoundary.tsx` | M | Composant UI |
| `src/components/fx/interact.tsx` | M | Composant UI |
| `src/components/fx/NetworkBackdrop.tsx` | M | Composant UI |
| `src/components/fx/NoirAmbience.tsx` | M | Composant UI |
| `src/components/fx/Reveal.tsx` | M | Composant UI |
| `src/components/fx/rewards.tsx` | M | Composant UI |
| `src/components/fx/RpmHead.tsx` | M | Composant UI |
| `src/components/fx/text.tsx` | M | Composant UI |
| `src/components/landing/SlangShareDonut.tsx` | M | Composant UI |
| `src/components/learner/AchievementsView.tsx` | M | Composant UI |
| `src/components/learner/AIConversationRoom.tsx` | M | Composant UI |
| `src/components/learner/AnalyticsDashboard.tsx` | M | Composant UI |
| `src/components/learner/AppShell.tsx` | M | Composant UI |
| `src/components/learner/Atlas.tsx` | M | Composant UI |
| `src/components/learner/AvatarPicker.tsx` | M | Composant UI |
| `src/components/learner/BookDetail.tsx` | M | Composant UI |
| `src/components/learner/ConceptDetailView.tsx` | M | Composant UI |
| `src/components/learner/ContextParser.tsx` | M | Composant UI |
| `src/components/learner/CultureView.tsx` | M | Composant UI |
| `src/components/learner/DailyChallengeModal.tsx` | M | Composant UI |
| `src/components/learner/DailySlangCard.tsx` | M | Composant UI |
| `src/components/learner/DashboardView.tsx` | M | Composant UI |
| `src/components/learner/DiscoverView.tsx` | M | Composant UI |
| `src/components/learner/ExpressionDetailCard.tsx` | M | Composant UI |
| `src/components/learner/FirstTimeNicknameModal.tsx` | M | Composant UI |
| `src/components/learner/FocusDialog.tsx` | M | Composant UI |
| `src/components/learner/HomeView.tsx` | M | Composant UI |
| `src/components/learner/InterfaceLanguageGate.tsx` | A | Composant UI |
| `src/components/learner/InterfaceLanguageSettings.tsx` | A | Composant UI |
| `src/components/learner/InviteView.tsx` | M | Composant UI |
| `src/components/learner/MediaHubBooksTalk.tsx` | M | Composant UI |
| `src/components/learner/MediaHubRoot.tsx` | M | Composant UI |
| `src/components/learner/MediaHubScreen.tsx` | M | Composant UI |
| `src/components/learner/MediaHubView.tsx` | M | Composant UI |
| `src/components/learner/MemoryView.tsx` | M | Composant UI |
| `src/components/learner/MySpaceView.tsx` | M | Composant UI |
| `src/components/learner/Onboarding.tsx` | M | Composant UI |
| `src/components/learner/PremiumCta.tsx` | M | Composant UI |
| `src/components/learner/ProfileView.tsx` | M | Composant UI |
| `src/components/learner/QuizRoom.tsx` | M | Composant UI |
| `src/components/learner/RankingDashboard.tsx` | M | Composant UI |
| `src/components/learner/ReviewView.tsx` | M | Composant UI |
| `src/components/learner/RpmAvatarStudio.tsx` | M | Composant UI |
| `src/components/learner/SearchBar.tsx` | M | Composant UI |
| `src/components/learner/ShadowExpressions.tsx` | A | Composant UI |
| `src/components/learner/ShadowPlayers.tsx` | M | Composant UI |
| `src/components/learner/ShadowTranscript.tsx` | A | Composant UI |
| `src/components/learner/ShadowView.tsx` | M | Composant UI |
| `src/components/learner/ShareModal.tsx` | M | Composant UI |
| `src/components/learner/SignCreditsView.tsx` | M | Composant UI |
| `src/components/learner/SignLanguageView.tsx` | M | Composant UI |
| `src/components/learner/SleepView.tsx` | M | Composant UI |
| `src/components/learner/SpeakButton.tsx` | M | Composant UI |
| `src/components/learner/StatsDashboard.tsx` | M | Composant UI |
| `src/components/learner/StreakBanner.tsx` | M | Composant UI |
| `src/components/learner/SubtitleImportPanel.tsx` | M | Composant UI |
| `src/components/learner/SubtitlePanel.tsx` | M | Composant UI |
| `src/components/learner/TikTokEmbed.tsx` | M | Composant UI |
| `src/components/learner/UrlInput.tsx` | M | Composant UI |
| `src/components/learner/useInterfaceLanguage.ts` | A | Composant UI |
| `src/components/learner/WorldMapLanguages.tsx` | M | Composant UI |
| `src/components/learner/YouTubeEmbed.tsx` | M | Composant UI |
| `src/components/learner/YouTubeInlineSearch.tsx` | M | Composant UI |
| `src/components/LogoDropdown.tsx` | M | Composant UI |
| `src/components/media/MediaRoomView.tsx` | M | Composant UI |
| `src/components/openverse/AdminView.tsx` | M | Composant UI |
| `src/components/openverse/ContentDetail.tsx` | M | Composant UI |
| `src/components/openverse/EpisodeList.tsx` | M | Composant UI |
| `src/components/openverse/FavoritesInlinePlayer.tsx` | M | Composant UI |
| `src/components/openverse/MediaCard.tsx` | M | Composant UI |
| `src/components/openverse/OpenVerseApp.tsx` | M | Composant UI |
| `src/components/openverse/Players.tsx` | M | Composant UI |
| `src/components/openverse/Rayon.tsx` | M | Composant UI |
| `src/components/openverse/SearchBox.tsx` | M | Composant UI |
| `src/components/openverse/views.tsx` | M | Composant UI |
| `src/components/PwaRuntime.tsx` | M | Composant UI |
| `src/components/RequireAuth.tsx` | M | Composant UI |
| `src/components/StartupGuard.tsx` | A | Composant UI |
| `src/components/three/FreezeCrystals3D.tsx` | M | Composant UI |
| `src/components/three/HeroBackdrop.tsx` | M | Composant UI |
| `src/components/three/LevelUp3D.tsx` | M | Composant UI |
| `src/components/three/LootChest3D.tsx` | M | Composant UI |
| `src/components/three/RpmAvatar.tsx` | M | Composant UI |
| `src/components/three/Trophy3D.tsx` | M | Composant UI |
| `src/components/ui/carousel.tsx` | M | Composant UI |
| `src/components/ui/dialog.tsx` | M | Composant UI |
| `src/components/ui/kbd.tsx` | M | Composant UI |
| `src/components/ui/sidebar.tsx` | M | Composant UI |
| `src/convex/achievements.ts` | M | Fonction Convex |
| `src/convex/aiConversation.ts` | M | Fonction Convex |
| `src/convex/aiConversationStore.ts` | M | Fonction Convex |
| `src/convex/auth/emailOtp.ts` | M | Fonction Convex |
| `src/convex/connectors/deezerCatalog.ts` | M | Fonction Convex |
| `src/convex/connectors/geniusLyrics.ts` | M | Fonction Convex |
| `src/convex/connectors/googlebooks.ts` | M | Fonction Convex |
| `src/convex/connectors/googleBooksCatalog.ts` | M | Fonction Convex |
| `src/convex/connectors/groqTranslate.ts` | M | Fonction Convex |
| `src/convex/connectors/internetArchive.ts` | M | Fonction Convex |
| `src/convex/connectors/itunesCatalog.ts` | M | Fonction Convex |
| `src/convex/connectors/jamendo.ts` | M | Fonction Convex |
| `src/convex/connectors/qwenTranslate.ts` | M | Fonction Convex |
| `src/convex/connectors/tmdbCatalog.ts` | M | Fonction Convex |
| `src/convex/connectors/urbanDictionary.ts` | M | Fonction Convex |
| `src/convex/connectors/youtube.ts` | M | Fonction Convex |
| `src/convex/crossSeed.ts` | M | Fonction Convex |
| `src/convex/customizationCatalog.ts` | M | Fonction Convex |
| `src/convex/dailyChallenge.ts` | M | Fonction Convex |
| `src/convex/dynamicDict.ts` | M | Fonction Convex |
| `src/convex/languages.ts` | M | Fonction Convex |
| `src/convex/learning.ts` | M | Fonction Convex |
| `src/convex/lemonsqueezy.ts` | M | Fonction Convex |
| `src/convex/lyricsTranslate.ts` | M | Fonction Convex |
| `src/convex/media.ts` | M | Fonction Convex |
| `src/convex/mediaHub.ts` | M | Fonction Convex |
| `src/convex/mediaHub2.ts` | M | Fonction Convex |
| `src/convex/mediaHub4.ts` | M | Fonction Convex |
| `src/convex/mediaJobOps.ts` | M | Fonction Convex |
| `src/convex/mediaJobRun.ts` | M | Fonction Convex |
| `src/convex/mediaJobs.ts` | M | Fonction Convex |
| `src/convex/mediaResolver.ts` | M | Fonction Convex |
| `src/convex/mediaRetranslate.ts` | M | Fonction Convex |
| `src/convex/mediaUrlPolicy.ts` | A | Fonction Convex |
| `src/convex/ovAdmin.ts` | M | Fonction Convex |
| `src/convex/ovLibrary.ts` | M | Fonction Convex |
| `src/convex/ovSearch.ts` | M | Fonction Convex |
| `src/convex/ovStudioEngine.ts` | M | Fonction Convex |
| `src/convex/paymentOrigin.ts` | A | Fonction Convex |
| `src/convex/premium.ts` | M | Fonction Convex |
| `src/convex/referrals.ts` | M | Fonction Convex |
| `src/convex/schema.ts` | M | Fonction Convex |
| `src/convex/sessions.ts` | A | Fonction Convex |
| `src/convex/signs.ts` | M | Fonction Convex |
| `src/convex/slang.ts` | M | Fonction Convex |
| `src/convex/slangSeedEnrichmentFa.ts` | M | Fonction Convex |
| `src/convex/slangSeedEnrichmentTl.ts` | M | Fonction Convex |
| `src/convex/slangSeedEnrichmentTl4.ts` | M | Fonction Convex |
| `src/convex/slangSeedEnrichmentUr2.ts` | M | Fonction Convex |
| `src/convex/subscriptions.ts` | M | Fonction Convex |
| `src/convex/subtitles.ts` | M | Fonction Convex |
| `src/convex/textTranslate.ts` | M | Fonction Convex |
| `src/convex/users.ts` | M | Fonction Convex |
| `src/convex/webhookSignature.ts` | A | Fonction Convex |
| `src/convex/youtubePipeline.ts` | M | Fonction Convex |
| `src/hooks/use-auth.ts` | M | Hook |
| `src/hooks/use-mobile.ts` | M | Hook |
| `src/hooks/use-youtube-player.ts` | M | Hook |
| `src/hooks/useInstallPrompt.ts` | M | Hook |
| `src/hooks/useNow.ts` | A | Hook |
| `src/hooks/useSwipe.ts` | M | Hook |
| `src/hooks/useThemeMode.ts` | M | Hook |
| `src/lib/atlasBudget.ts` | A | Logique partagée |
| `src/lib/atlasLinguistics.ts` | A | Logique partagée |
| `src/lib/authErrorMessage.ts` | A | Logique partagée |
| `src/lib/dictionary.ts` | M | Logique partagée |
| `src/lib/discoverDeckState.ts` | A | Logique partagée |
| `src/lib/discoverRegion.ts` | A | Logique partagée |
| `src/lib/i18n.african.ts` | M | Logique partagée |
| `src/lib/i18n.atlas.ts` | A | Logique partagée |
| `src/lib/i18n.auth.ts` | A | Logique partagée |
| `src/lib/i18n.completion.manual.ts` | A | Logique partagée |
| `src/lib/i18n.completion.ts` | A | Logique partagée |
| `src/lib/i18n.interface.ts` | A | Logique partagée |
| `src/lib/i18n.mascot.ts` | M | Logique partagée |
| `src/lib/i18n.placeholders.ts` | A | Logique partagée |
| `src/lib/i18n.pwa.ts` | M | Logique partagée |
| `src/lib/i18n.screen.extra.ts` | A | Logique partagée |
| `src/lib/i18n.screen.fixes.ts` | A | Logique partagée |
| `src/lib/i18n.screen.ts` | A | Logique partagée |
| `src/lib/i18n.shadow.ts` | A | Logique partagée |
| `src/lib/i18n.tsx` | M | Logique partagée |
| `src/lib/interfaceLanguages.ts` | A | Logique partagée |
| `src/lib/keyedAnswer.ts` | A | Logique partagée |
| `src/lib/lazyWithRetry.ts` | A | Logique partagée |
| `src/lib/lexicalMatch.ts` | A | Logique partagée |
| `src/lib/localEngines.ts` | M | Logique partagée |
| `src/lib/mediaClock.ts` | A | Logique partagée |
| `src/lib/onboardingGate.ts` | A | Logique partagée |
| `src/lib/onboardingPersistence.ts` | A | Logique partagée |
| `src/lib/pedagogicalContext.ts` | A | Logique partagée |
| `src/lib/requestTimeout.ts` | A | Logique partagée |
| `src/lib/reviewSessionPersistence.ts` | A | Logique partagée |
| `src/lib/reviewSessionTracker.ts` | A | Logique partagée |
| `src/lib/sessionClock.ts` | A | Logique partagée |
| `src/lib/sleepSpeechScheduler.ts` | A | Logique partagée |
| `src/lib/sleepTtsRecovery.ts` | A | Logique partagée |
| `src/lib/speech.ts` | M | Logique partagée |
| `src/lib/stableRandom.ts` | A | Logique partagée |
| `src/lib/subtitleParse.ts` | M | Logique partagée |
| `src/lib/subtitleTimeline.ts` | A | Logique partagée |
| `src/lib/transcriptProviders.ts` | M | Logique partagée |
| `src/lib/translate.ts` | M | Logique partagée |
| `src/lib/tts.ts` | A | Logique partagée |
| `src/main.tsx` | M | Entrée application |
| `src/pages/AppRoutes.tsx` | M | Page |
| `src/pages/Auth.tsx` | M | Page |
| `src/pages/Landing.tsx` | M | Page |
| `src/pages/NotFound.tsx` | M | Page |

### Code généré (1)

| Chemin | État | Note |
|---|---|---|
| `src/convex/_generated/api.d.ts` | M | Types Convex générés (commit requis) |

### Tests (89)

| Chemin | État | Note |
|---|---|---|
| `tests/aiConversationPrivacy.integration.test.ts` | A | Test unitaire/intégration |
| `tests/atlasBudget.test.ts` | A | Test unitaire/intégration |
| `tests/atlasLinguistics.test.ts` | A | Test unitaire/intégration |
| `tests/atlasUiCopy.test.ts` | A | Test unitaire/intégration |
| `tests/authErrorMessage.test.ts` | A | Test unitaire/intégration |
| `tests/convexSecurity.integration.test.ts` | A | Test unitaire/intégration |
| `tests/discoverDeckState.test.ts` | A | Test unitaire/intégration |
| `tests/discoverRegion.test.ts` | A | Test unitaire/intégration |
| `tests/e2e-local/ai.e2e.ts` | A | E2E local |
| `tests/e2e-local/auth-lang.e2e.ts` | A | E2E local |
| `tests/e2e-local/guest.e2e.ts` | A | E2E local |
| `tests/e2e-local/guestSession.ts` | A | E2E local |
| `tests/e2e-local/i18n-audit-all.e2e.ts` | A | E2E local |
| `tests/e2e-local/i18n-audit.e2e.ts` | A | E2E local |
| `tests/e2e-local/invite.e2e.ts` | A | E2E local |
| `tests/e2e-local/learning.e2e.ts` | A | E2E local |
| `tests/e2e-local/media.e2e.ts` | A | E2E local |
| `tests/e2e-local/mobile-player.e2e.ts` | A | E2E local |
| `tests/e2e-local/mobile.e2e.ts` | A | E2E local |
| `tests/e2e-local/premium.e2e.ts` | A | E2E local |
| `tests/e2e-local/profile.e2e.ts` | A | E2E local |
| `tests/e2e-local/pwa.e2e.ts` | A | E2E local |
| `tests/e2e-local/routes.e2e.ts` | A | E2E local |
| `tests/e2e-local/shadow-full.e2e.ts` | A | E2E local |
| `tests/e2e-local/targets.ts` | A | E2E local |
| `tests/e2e-local/ui.e2e.ts` | A | E2E local |
| `tests/e2e-media/media-sync.e2e.ts` | A | E2E média |
| `tests/e2e-media/subtitle-panel.e2e.ts` | A | E2E média |
| `tests/e2e-preview/atlas-hosted.e2e.ts` | A | E2E Preview |
| `tests/e2e-preview/atlas-timer.e2e.ts` | A | E2E Preview |
| `tests/e2e-preview/atlasTimerFixtures.ts` | A | E2E Preview |
| `tests/e2e-preview/fixtures.ts` | A | E2E Preview |
| `tests/e2e-preview/guard.e2e.ts` | A | E2E Preview |
| `tests/e2e-preview/guest-profile.e2e.ts` | A | E2E Preview |
| `tests/e2e-preview/mail.ts` | A | E2E Preview |
| `tests/e2e-preview/preview.e2e.ts` | A | E2E Preview |
| `tests/e2e-preview/target.ts` | A | E2E Preview |
| `tests/emailOtp.test.ts` | A | Test unitaire/intégration |
| `tests/favorites.test.ts` | A | Test unitaire/intégration |
| `tests/flowCheck.test.ts` | M | Test unitaire/intégration |
| `tests/i18nPipelineCopy.test.ts` | A | Test unitaire/intégration |
| `tests/i18nPlaceholders.test.ts` | A | Test unitaire/intégration |
| `tests/interfaceLanguage.test.ts` | A | Test unitaire/intégration |
| `tests/keyedAnswer.test.ts` | A | Test unitaire/intégration |
| `tests/lexicalMatch.test.ts` | A | Test unitaire/intégration |
| `tests/localEngines.test.ts` | M | Test unitaire/intégration |
| `tests/lotPiloteTl.test.ts` | A | Test unitaire/intégration |
| `tests/maintenanceScripts.test.ts` | A | Test unitaire/intégration |
| `tests/media-harness.html` | A | Harnais de test |
| `tests/media-harness.ts` | A | Harnais de test |
| `tests/mediaClock.test.ts` | A | Test unitaire/intégration |
| `tests/onboardingGate.test.ts` | A | Test unitaire/intégration |
| `tests/onboardingPersistence.test.ts` | A | Test unitaire/intégration |
| `tests/paymentOrigin.test.ts` | A | Test unitaire/intégration |
| `tests/pedagogicalContext.test.ts` | A | Test unitaire/intégration |
| `tests/pipeline.asr.test.ts` | M | Test unitaire/intégration |
| `tests/piperFallback.test.ts` | A | Test unitaire/intégration |
| `tests/premiumGates.integration.test.ts` | A | Test unitaire/intégration |
| `tests/previewConfigGap.test.ts` | A | Test unitaire/intégration |
| `tests/previewHosts.test.ts` | A | Test unitaire/intégration |
| `tests/previewWorkflow.test.ts` | A | Test unitaire/intégration |
| `tests/providerFaults.integration.test.ts` | A | Test unitaire/intégration |
| `tests/pwa.test.ts` | A | Test unitaire/intégration |
| `tests/qualityShieldUrSansAccent.test.ts` | A | Test unitaire/intégration |
| `tests/referrals.integration.test.ts` | A | Test unitaire/intégration |
| `tests/registers.test.ts` | A | Test unitaire/intégration |
| `tests/requestTimeout.test.ts` | A | Test unitaire/intégration |
| `tests/reviewSessionPersistence.test.ts` | A | Test unitaire/intégration |
| `tests/reviewSessionTracker.test.ts` | A | Test unitaire/intégration |
| `tests/seedPipeline.integration.test.ts` | A | Test unitaire/intégration |
| `tests/seedPipeline.test.ts` | A | Test unitaire/intégration |
| `tests/sessionClock.test.ts` | A | Test unitaire/intégration |
| `tests/sessionsRevocation.integration.test.ts` | A | Test unitaire/intégration |
| `tests/shieldAtlasMemoryExport.test.ts` | A | Test unitaire/intégration |
| `tests/shieldDisplayLot1.test.ts` | A | Test unitaire/intégration |
| `tests/shieldDisplayLot2.test.ts` | A | Test unitaire/intégration |
| `tests/sleepShadow.sessionPaused.test.ts` | A | Test unitaire/intégration |
| `tests/sleepTtsRecovery.test.ts` | A | Test unitaire/intégration |
| `tests/srs.integration.test.ts` | A | Test unitaire/intégration |
| `tests/srs.test.ts` | A | Test unitaire/intégration |
| `tests/subscriptions.integration.test.ts` | A | Test unitaire/intégration |
| `tests/subtitle-panel-harness.html` | A | Harnais de test |
| `tests/subtitle-panel-harness.tsx` | A | Harnais de test |
| `tests/subtitlePanel.render.test.tsx` | A | Test unitaire/intégration |
| `tests/subtitles.test.ts` | M | Test unitaire/intégration |
| `tests/subtitleTimeline.test.ts` | A | Test unitaire/intégration |
| `tests/translateDeadline.test.ts` | A | Test unitaire/intégration |
| `tests/urbanDeadline.test.ts` | A | Test unitaire/intégration |
| `tests/webhookSignature.test.ts` | A | Test unitaire/intégration |

### Fixtures (3)

| Chemin | État | Note |
|---|---|---|
| `tests/fixtures/shadow-229s.srt` | A | Fixture de test (binaire) |
| `tests/fixtures/shadow-229s.wav` | A | Fixture de test (binaire) |
| `tests/fixtures/slangSeedEnrichmentTl.before-pilot.ts` | A | Fixture de test (binaire) |

### CI (3)

| Chemin | État | Note |
|---|---|---|
| `.github/workflows/asr-worker.yml` | A | Workflow worker ASR |
| `.github/workflows/preview-e2e.yml` | A | Workflow E2E Preview |
| `.github/workflows/verify.yml` | M | Workflow vérification |

### Documentation (16)

| Chemin | État | Note |
|---|---|---|
| `docs/ci-preview-e2e.md` | A | Fonctionnement du workflow E2E |
| `docs/cloture-finale.md` | A | Clôture de la passe (historique) |
| `docs/deploiement-production.md` | A | Procédure Production + rollback |
| `docs/inventaire-backend-candidat.md` | A | Inventaire backend et protocole Production |
| `docs/lint-triage-97bbf51.md` | A | Triage lint 55→47 |
| `docs/manifeste-livraison.md` | A | Ce manifeste |
| `docs/matrice-langues.md` | A | Matrice des langues |
| `docs/otp-test.md` | A | Recette OTP |
| `docs/p034-shadow-refonte.md` | A | Note de refonte Shadow |
| `docs/premium-sandbox.md` | A | Sandbox premium |
| `docs/pwa-installation.md` | A | Installation PWA |
| `docs/rapport-final-mission.md` | A | Rapport final 20 points |
| `docs/recette-preview-e2e.md` | A | Recette E2E |
| `docs/recette-preview.md` | A | Recette Preview |
| `docs/rotation-cle-convex.md` | A | Rotation de la clé Development |
| `docs/sauvegarde-restauration.md` | A | Sauvegarde / restauration Convex |

### Outillage (14)

| Chemin | État | Note |
|---|---|---|
| `scripts/count-vi.cjs` | M | Maintenance données |
| `scripts/dedup-daily-challenges.mjs` | M | Maintenance données |
| `scripts/generate-shadow-media-fixture.mjs` | A | Fixture média |
| `scripts/i18n-french-loans.ts` | A | Maintenance i18n |
| `scripts/preview/config-gap.mjs` | A | Outillage Preview (CI) |
| `scripts/preview/guard-deployment.mjs` | A | Outillage Preview (CI) |
| `scripts/preview/load-local-env.mjs` | A | Outillage Preview (CI) |
| `scripts/preview/preview-hosts.mjs` | A | Outillage Preview (CI) |
| `scripts/preview/summary.mjs` | A | Outillage Preview (CI) |
| `scripts/report-i18n-coverage.mjs` | A | Maintenance i18n |
| `scripts/seed-backend.mjs` | M | Seed (garde-fous) |
| `scripts/seed-dry-run.mjs` | A | Seed (garde-fous) |
| `scripts/seed-verify.mjs` | A | Seed (garde-fous) |
| `scripts/verify-preview.mjs` | A | Recette API CI |

### Service ASR (5)

| Chemin | État | Note |
|---|---|---|
| `asr-worker/Dockerfile` | A | Service ASR (déploiement séparé) |
| `asr-worker/README.md` | A | Service ASR (déploiement séparé) |
| `asr-worker/requirements.txt` | A | Service ASR (déploiement séparé) |
| `asr-worker/server.py` | A | Service ASR (déploiement séparé) |
| `asr-worker/tests/test_server.py` | A | Service ASR (déploiement séparé) |

### Assets publics (3)

| Chemin | État | Note |
|---|---|---|
| `public/icons/apple-touch-icon-180.png` | A | Asset public |
| `public/manifest.webmanifest` | M | Asset public |
| `public/sw.js` | M | Asset public |

### Configuration (11)

| Chemin | État | Note |
|---|---|---|
| `.gitignore` | M | Ignores (env, artefacts) |
| `.npmrc` | A | Option install ONNX Runtime |
| `bun.lock` | M | Lockfile Bun |
| `eslint.config.js` | M | Config ESLint |
| `index.html` | M | Entrée HTML |
| `package-lock.json` | M | Lockfile npm (npm ci) |
| `package.json` | M | Scripts et dépendances |
| `playwright.local.config.ts` | A | Config Playwright locale |
| `playwright.media.config.ts` | A | Config Playwright média |
| `playwright.preview.config.ts` | A | Config Playwright Preview |
| `vercel.json` | M | installCommand npm ci, rewrites, en-têtes |

### Captures (preuves) (24)

| Chemin | État | Note |
|---|---|---|
| `docs/captures/atlas-acceptance-en-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/atlas-acceptance-en-details-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/atlas-top-en-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/boot-chunk-error-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/boot-error-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/boot-loading-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/en-app-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/en-app-shadow-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/language-gate-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/settings-interface-language-en-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/settings-interface-language-en-partial-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/settings-interface-language-fr-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/settings-language-toast-en-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-desktop-1280.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-en-expressions-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-en-subtitles-320.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-en-subtitles-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-en-top-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-mobile-320.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-mobile-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-subtitles-320.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-subtitles-390.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-tablet-768.png` | A | Capture d'écran — preuve référencée par docs/ |
| `docs/captures/shadow-transcript-390.png` | A | Capture d'écran — preuve référencée par docs/ |

## 4. Chemins archivés (hors PR)

### Corpus d'audit (63)

| Chemin | État | Note |
|---|---|---|
| `audit-quality-shield/analyse-42-non-detectes.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/classification-1204-v2.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/classification-1204.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/classification-resume.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/classification-v2-resume.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/classification-v3.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/contextes-urdu-script.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/gabarits-sans-accent/RAPPORT-AUDIT-GABARITS-UR-SANS-ACCENT.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-display/RAPPORT-PERIMETRE-LOT2.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/analyse-langues.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/analyse-trois-langues.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/application-controlee/RAPPORT-ARRET-RECONCILIATION.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/application-controlee/reconciliation-20-fa.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/application-controlee/reconciliation-resume.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/application-controlee/reconcilie-listes-fa.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/audit-lot2-fa.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/ADDENDUM-APPLICATION-17-CORRECTIONS.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/aplique-corrections-16-fa.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/applique-kerm-rikhtan.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/check-zwnj.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/corrections-16-fa-applique.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/corrections-16-fa-dryrun.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/corrections-16-fa.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/kerm-rikhtan-applique.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/RAPPORT-LOT-APPLICATION.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-application/snapshot-avant/slangSeedEnrichmentFa.ts` | A | Instantané de source (doublon de vérité) |
| `audit-quality-shield/lot-2-selection/lot-application/verifie-corrections-16-fa.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/lot-bengali/RAPPORT-AUDIT-BN.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/metrics-langues.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/RAPPORT-LOT2-SELECTION.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/avant-apres-20-fa.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/dump-candidats-fa.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/LIMITES.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/RAPPORT-VALIDATION-FINALE.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/revue-4-cas/RAPPORT-REVUE-4-CAS.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/revue-4-cas/verdicts-4-cas.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/SOURCES-LINGUISTIQUES.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-2-selection/validation-finale/verdicts-20-fa.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/audit-lot-tl.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/avant/slangSeedEnrichmentTl.ts` | A | Instantané de source (doublon de vérité) |
| `audit-quality-shield/lot-pilote/corrections-tl.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/corrige-tl.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/examine-tl.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/localisation-tl.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/localise-tl.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/RAPPORT-LOT-PILOTE.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/selection-tl.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/validation-linguistique/ADDENDUM-1-CORRECTIONS-APPLIQUEES.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/validation-linguistique/corrections-linguistiques-tl.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/validation-linguistique/RAPPORT-VALIDATION-LINGUISTIQUE.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/validation-linguistique/verdicts-validation.csv` | A | Corpus/rapport d'audit |
| `audit-quality-shield/lot-pilote/verifie-lot-tl.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/RAPPORT-CLOTURE.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/RAPPORT-FINAL.md` | A | Corpus/rapport d'audit |
| `audit-quality-shield/repartition-v3.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/signatures-resume.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/signatures.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/sonde-urdu-bilan.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/sonde-urdu-cases.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/sonde-urdu.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/sonde.mjs` | A | Corpus/rapport d'audit |
| `audit-quality-shield/tl-canonique.json` | A | Corpus/rapport d'audit |
| `audit-quality-shield/verifie-bouclier.mjs` | A | Corpus/rapport d'audit |

### Rapports historiques (6)

| Chemin | État | Note |
|---|---|---|
| `RAPPORT-P0.3.10.md` | A | Rapport historique racine |
| `RAPPORT-P0.3.11.md` | A | Rapport historique racine |
| `RAPPORT-P0.3.12.md` | A | Rapport historique racine |
| `RAPPORT-P0.3.13.md` | A | Rapport historique racine |
| `RAPPORT-P0.3.14.md` | A | Rapport historique racine |
| `RAPPORT-P0.3.9.md` | A | Rapport historique racine |

### Temporaire (1)

| Chemin | État | Note |
|---|---|---|
| `_tmp/audit-seeds.ts` | M | Temporaire — déjà suivi par main, exclu de l'arbre de publication |

## 5. Examens demandés

### `_tmp/audit-seeds.ts`

Script TypeScript qui **lit** `src/convex` et compte les fiches par langue (analyse de source, aucune connexion). Aucun secret, aucune adresse e-mail. Il est déjà suivi par `main` et la branche ne fait que le modifier (1 insertion, 2 suppressions) ; il n'est importé ni par l'application, ni par les tests, ni par la CI (`grep _tmp/` : 0 référence). **Exclu de l'arbre de publication** : la version de `main` y reste.

### `audit-quality-shield/` (63 fichiers, 2,6 Mo)

- Rapports, CSV de classification (jusqu'à 1,1 Mo), JSON de synthèse, scripts `.mjs` et **deux instantanés de sources** (`snapshot-avant/slangSeedEnrichmentFa.ts`, `avant/slangSeedEnrichmentTl.ts`).
- Aucune référence d'exécution : `src/lib/pedagogicalContext.ts` et `tests/lotPiloteTl.test.ts` le citent **en commentaire** ; le test compare à `tests/fixtures/slangSeedEnrichmentTl.before-pilot.ts`, livré.
- Risque : les instantanés `avant/` sont des **doublons de la source de vérité**, les CSV des sorties d'analyse. **Archivé** hors arbre de publication, conservé sur la branche.

### Rapports historiques à la racine (6)

`RAPPORT-P0.3.9.md` à `P0.3.14.md` : traçabilité des passes, hors runtime. **Archivés** ; le rapport final est dans `docs/`.

### Captures (24 PNG, 3,8 Mo) — livrées

Référencées **38 fois** par la documentation livrée (`docs/p034-shadow-refonte.md`, ce manifeste). Les exclure casserait ces liens : elles sont donc livrées. Elles ne contiennent ni secret ni donnée personnelle.

### Fichiers générés et données

- `src/convex/_generated/api.d.ts` : **livré** — le code importe `@/convex/_generated/api`.
- `src/lib/i18n.*.ts` : données source (traductions), livrées.
- Fixtures audio `tests/fixtures/*.wav` (2,2 Mo) : livrées, nécessaires aux tests.
- CSV/JSON d'audit : archivés.

### Recherche de secrets (sans révéler aucune valeur)

- Fichiers suivis contenant une **clé réelle** : **0**. Un JWT **factice** existe dans `tests/convexSecurity.integration.test.ts` (il vérifie qu'il ne fuitte pas dans les messages) : ce n'est pas un secret.
- Historique : 2 commits contiennent le fragment `eyJ2MiI6` (`4693586` ajout de `convex-daily-challenge-recovery.md`, `5493cf4` retrait). Fragment **tronqué** (`eyJ2MiI6…`, 11 caractères) : aucune clé complète.
- 261 fichiers ajoutés scannés : 0 clé réelle ; 3 occurrences = un placeholder (`docs/deploiement-production.md`) et deux fausses valeurs de test (`tests/convexSecurity.integration.test.ts`).
- `.env.local` ignoré (`.gitignore:1`) ; aucune valeur d'environnement suivie.

## 6. Plan de Pull Request (non exécuté)

**État :** aucune PR ouverte ; `main` = `6693e6a`, branche = 119 commits mesurés / 442 chemins. Les critères GO ne sont pas réunis (§20 du rapport final), donc **aucune PR n'est ouverte maintenant**.

| Option | Contenu | Avantage | Inconvénient |
|---|---|---|---|
| **A — arbre de publication propre (recommandée)** | Branche `release/p034` depuis `main`, puis `git checkout work/p034-shadow-privacy -- <372 chemins livrés>` et un commit de release | PR lisible, 442 → 372 fichiers, aucun corpus d'audit publié | L'historique fin des 117 commits n'entre pas dans `main` ; il reste sur la branche |
| B — PR de toute la branche | PR `work/p034-shadow-privacy` → `main` | Historique complet conservé | Publie 70 fichiers d'audit/reports, revue plus lourde |

Commandes de l'option A (à n'exécuter qu'après GO et autorisation) :

```bash
git switch -c release/p034 origin/main
git checkout work/p034-shadow-privacy -- \
  src tests .github public asr-worker scripts docs \
  package.json package-lock.json bun.lock vercel.json \
  eslint.config.js index.html .gitignore .npmrc \
  playwright.local.config.ts playwright.media.config.ts playwright.preview.config.ts
git status --short          # doit montrer exactement les 372 chemins livrés
git commit -m "release: P0.3 Shadow, Atlas et durcissement"
git push -u origin release/p034
```

Attention : `docs` inclut `docs/captures` (livrées) mais **pas** les rapports racine ni `audit-quality-shield`. Vérifier avec `git status` avant de committer.

Puis PR `release/p034` → `main` avec, dans le corps : le SHA de code testé, les runs CI, la Preview, ce manifeste, et la mention explicite du NO-GO tant que OTP/sauvegarde/DNS ne sont pas levés.

**Contrôles avant ouverture :** diff sans suppression ; `git grep` de secrets vide ; lockfiles cohérents (`npm ci`) ; build Production sans hôte Development ; 878 tests verts ; `verify` vert sur le SHA candidat.
