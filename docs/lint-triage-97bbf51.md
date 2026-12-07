# Triage lint — 61 erreurs au HEAD 97bbf51

Mesure finale : **55 erreurs / 44 avertissements** (36 `set-state-in-effect` + 19 `immutability`).
6 erreurs corrigées, aucune règle désactivée, aucun `eslint-disable` ajouté, configuration eslint inchangée.

## `react-hooks/set-state-in-effect` (42 → 36)

| Fichier:ligne | Cause | Risque | Décision | Test |
|---|---|---|---|---|
| `src/components/learner/AIConversationRoom.tsx:1033` | Construction unique des situations à partir des objectifs ; l'état est figé volontairement pour ne pas réorganiser la liste sous le doigt. | Recalcul si les objectifs changent (comportement voulu et documenté). | Justifié — état de session volontairement figé | Aucun dédié ; suite complète |
| `src/components/learner/AchievementsView.tsx:178` | Effet qui écrit dans localStorage pour dédupliquer la modale, puis l'ouvre. | I/O externe : ne peut pas être dérivé pendant le rendu. | Justifié — synchronisation d'un système externe | Aucun dédié ; suite complète |
| `src/components/learner/AchievementsView.tsx:215` | Dépliage initial de la première famille active, une seule fois après l'arrivée des données. | Un calcul dérivé rouvrirait une autre famille quand les progrès changent. | Justifié — initialisation unique depuis des données asynchrones | Aucun dédié ; suite complète |
| `src/components/learner/AppShell.tsx:427` | Ouverture de la modale « dernière chance » d'après sessionStorage et les stats serveur. | Dépend d'un stockage et d'une requête : effet externe légitime. | Justifié — synchronisation d'un système externe | Aucun dédié ; suite complète |
| `src/components/learner/Atlas.tsx:448` | Remise à zéro de l'état du dictionnaire dynamique quand la requête change. | État appartenant à la requête en cours, pas au rendu. | Justifié — cycle de requête (fichier d'un autre lot, non modifié) | Budget couvert par tests/atlasBudget.test.ts ; minuteur d'interface non couvert |
| `src/components/learner/Atlas.tsx:512` | Reset du dictionnaire local avant nouvelle lecture. | Même famille : état de requête. | Justifié — cycle de requête | tests/atlasBudget.test.ts |
| `src/components/learner/Atlas.tsx:535` | Reset de la liste de contenus avant nouvelle lecture. | Même famille : état de requête. | Justifié — cycle de requête | Aucun test d'interface dédié |
| `src/components/openverse/BookDetail.tsx:81` | Reset de l'URL d'archive avant la recherche externe. | État de la requête archive.org. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/openverse/ContentDetail.tsx:51` | Reset des correspondances avant l'action searchUniversal. | État de la requête de correspondance. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/learner/DailyChallengeModal.tsx:67` | Reset de phase à chaque ouverture du défi. | Cycle de vie d'une modale : l'épreuve doit repartir de zéro. | Justifié — cycle de vie de modale | Aucun dédié ; suite complète |
| `src/components/openverse/EpisodeList.tsx:40` | Chargement conditionnel des épisodes selon le type de contenu. | État de chargement lié à la requête. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/learner/FocusDialog.tsx:61` | Sélection initiale des langues lues depuis myLanguages à l'ouverture. | Copie d'une valeur serveur au moment de l'ouverture ; nécessaire pour éditer. | Justifié — initialisation de dialogue depuis le serveur | Aucun dédié ; suite complète |
| `src/components/three/HeroBackdrop.tsx:29` | Porte de montage pour ne pas créer de canvas avant le premier rendu client. | Un état client-only ne peut pas être dérivé du rendu serveur. | Justifié — porte de montage | Aucun dédié ; suite complète |
| `src/components/learner/InviteView.tsx:19` | Génération asynchrone du QR code, réinitialisée à chaque lien. | État d'une opération async externe. | Justifié — opération externe | Aucun dédié ; suite complète |
| `src/components/learner/LastChanceModal.tsx:56` | Reset de l'épreuve à chaque ouverture. | Cycle de vie de la modale. | Justifié — cycle de vie de modale | Aucun dédié ; suite complète |
| `src/components/learner/LastChanceModal.tsx:244` | Génération d'exactement une session quand les compteurs sont chargés. | Garde `generated` : pas de double appel ; sortie asynchrone. | Justifié — initialisation unique depuis des données asynchrones | Aucun dédié ; suite complète |
| `src/components/learner/LootBoxModal.tsx:72` | Reset de phase quand la box change + animation de la mascotte. | L'appel `mascot.play` est une synchronisation d'un système externe. | Justifié — cycle de vie + système externe | Aucun dédié ; suite complète |
| `src/components/three/MascotProvider.tsx:211` | Enregistrement unique dans le registre des scènes montées (claimStage) pour n'autoriser qu'un WebGL. | Registre de module, pas un état dérivable du rendu React. | Justifié — registre externe au rendu | Aucun dédié ; suite complète |
| `src/components/learner/MediaHubScreen.tsx:568` | État de recherche avant l'action TMDB. | État de requête. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/media/MediaRoomView.tsx:709` | Invalidation de la traduction affichée au changement de langue cible. | Sans cela, une traduction d'une autre langue resterait affichée. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/media/MediaRoomView.tsx:723` | Durée et fenêtre recalculées à l'arrivée des sous-titres. | La fenêtre est ensuite éditable par l'utilisateur : elle doit être initialisée. | Justifié — initialisation depuis des données asynchrones | Aucun dédié ; suite complète |
| `src/components/media/MediaRoomView.tsx:784` | Nettoyage de la requête après complétion de l'ajout SRS asynchrone. | La mutation est asynchrone ; l'état est le suivi de cette opération. | Justifié — opération externe | Aucun dédié ; suite complète |
| `src/components/learner/QuizRoom.tsx:391` | Relance une session au changement de langue. | Dépendances restreintes volontairement ; `regen` lit les valeurs courantes, pas de fermeture périmée. | Justifié — cycle de requête (deps documentées) | Aucun dédié ; suite complète |
| `src/components/openverse/Rayon.tsx:257` | Rechargement au changement des filtres. | Même famille ; `load` recréé à chaque rendu et lit les filtres courants. | Justifié — cycle de requête (deps documentées) | Aucun dédié ; suite complète |
| `src/components/learner/SearchBar.tsx:125` | Reset de la recherche supplémentaire quand la saisie change. | État de requête. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/learner/ShadowPlayers.tsx:419` | Reset de l'état de lecture au changement de média. | Cycle de vie du lecteur : chaque média repart de zéro. | Justifié — cycle de vie du lecteur | Aucun dédié ; suite complète |
| `src/components/learner/ShadowView.tsx:354` | Alignement de la langue sur le focus serveur quand il arrive. | Valeur serveur choisie par l'utilisateur ailleurs ; l'écraser est voulu. | Justifié — synchronisation de données serveur | Aucun dédié ; suite complète |
| `src/components/learner/ShadowView.tsx:426` | Reset du transcript au changement de média. | État de requête externe. | Justifié — cycle de requête | Aucun dédié ; suite complète |
| `src/components/learner/ShadowView.tsx:552` | Watchdog d'inactivité du pipeline (interval d'une seconde). | Nécessite un timer et un reset synchronisé. | Justifié — timer externe | Aucun dédié ; suite complète |
| `src/components/learner/ShareModal.tsx:20` | Génération de l'image de partage à l'ouverture. | Opération asynchrone externe. | Justifié — opération externe | Aucun dédié ; suite complète |
| `src/components/media/SubtitlePanel.tsx:272` | Recherche asynchrone des mots connus pour le sous-titre actif. | Le résultat vient d'une lecture async ; le reset évite d'afficher les mots du sous-titre précédent. | Justifié — cycle de requête | tests/e2e-media/subtitle-panel.e2e.ts |
| `src/components/learner/TikTokEmbed.tsx:65` | Reset de l'état du lecteur au changement de vidéo. | Cycle de vie du lecteur embarqué. | Justifié — cycle de vie du lecteur | Aucun dédié ; suite complète |
| `src/hooks/use-tiktok-player.ts:35` | Reset de l'état quand postId change ou disparaît. | Cycle de vie du lecteur. | Justifié — cycle de vie du lecteur | Aucun dédié ; suite complète |
| `src/hooks/useInstallPrompt.ts:50` | Lecture de localStorage + abonnements install/standalone. | I/O externe et listeners : non dérivable. | Justifié — système externe | Aucun dédié ; suite complète |
| `src/hooks/useThemeMode.ts:52` | Application du thème au DOM + interval en mode auto. | Mutation DOM et timer : effet externe légitime. | Justifié — système externe | Aucun dédié ; suite complète |
| `src/components/ui/carousel.tsx:96` | Abonnement embla : `onSelect(api)` immédiat puis `on`/`off`. | Le callback remonte au parent ; c'est une souscription externe. La fuite d'abonnement `reInit` a été corrigée. | Justifié — souscription externe (fuite corrigée) | Aucun dédié ; suite complète |
| `src/components/learner/InterfaceLanguageGate.tsx:62` | Choix recopié depuis la langue appliquée par un effet. | Rendus intermédiaires avec l'ancienne langue. | Corrigé — ajustement pendant le rendu | typecheck + suite complète |
| `src/components/learner/InterfaceLanguageGate.tsx:68` | Fermeture de la porte par un effet quand le profil arrive. | Rendu inutile de la modale avant sa fermeture. | Corrigé — ouvert/fermé dérivé du profil | typecheck + suite complète |
| `src/components/openverse/ContentDetail.tsx:141` | Langue cible recopiée depuis les préférences par un effet. | Rendu intermédiaire en français avant la préférence. | Corrigé — ajustement pendant le rendu | typecheck + suite complète |
| `src/components/openverse/Players.tsx:498` | Texte et erreur recopiés en état par un effet (et texte précédent conservé si le nouveau contenu n'a ni corps ni URL). | Affichage d'un texte périmé pendant le chargement du suivant. | Corrigé — texte et erreur dérivés pendant le rendu | typecheck + suite complète |
| `src/components/learner/YouTubeEmbed.tsx:56` | Reset de l'erreur au changement de vidéo par un effet. | Un rendu avec l'ancienne erreur. | Corrigé — ajustement pendant le rendu | typecheck + suite complète |
| `src/components/three/RpmAvatar.tsx:89` | Reset de l'échec au changement d'URL par un effet. | Un rendu avec l'ancien échec. | Corrigé — ajustement pendant le rendu | typecheck + suite complète |

## `react-hooks/immutability` (19 → 19, dont 1 mutation déplacée hors rendu)

| Fichier:ligne (HEAD) | Cause | Risque | Décision | Test |
|---|---|---|---|---|
| `src/components/three/LevelUp3D.tsx:123` | Tableau `positions` d'un BufferAttribute muté dans useFrame (animation des particules). | Mutation impérative d'un buffer GPU, jamais lue au rendu React. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LevelUp3D.tsx:126` | `geometry.attributes.position.needsUpdate = true` dans useFrame. | C'est l'upload GPU attendu ; le retirer fige l'animation. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LevelUp3D.tsx:231` | Objets d'état du confetti (Vector3/Euler) mutés dans la boucle useFrame. | Objets Three.js créés en useMemo, jamais rendus par React. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LevelUp3D.tsx:248` | `item.vel.y +=` sur un Vector3 dans useFrame. | Physique d'animation impérative. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:107` | `scene.environment = texture` était fait pendant le rendu (useMemo). | Mutation d'un objet scène pendant le rendu React. | Corrigé — mutation déplacée dans un useEffect de commit (la règle signale encore la scène, objet externe mutable) | typecheck + suite |
| `src/components/three/LootChest3D.tsx:311` | Pilotage caméra/visibilité/positions dans useFrame. | Animation impérative par frame. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:321` | `camera.fov` + `updateProjectionMatrix()` dans useFrame. | Effet visuel du coffre ; sans lui, pas de zoom à l'ouverture. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:337` | Reset des positions/vitesses des pièces dans useFrame à chaque ouverture. | Initialisation d'animation par frame. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:342` | Écriture des vitesses dans les buffers. | Animation impérative. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:345` | Écriture des vitesses de rotation. | Animation impérative. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/LootChest3D.tsx:380` | Accumulation des rotations dans le buffer `spins`. | Animation impérative. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:107` | Boucle d'animation dans useFrame. | Mutation des buffers de particules par frame. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:125` | Positions des points mutées dans useFrame. | Buffer GPU. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:149` | Positions des lignes mutées dans useFrame. | Buffer GPU. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:163` | Couleurs des lignes mutées dans useFrame. | Buffer GPU. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:171` | `needsUpdate` du buffer de points. | Upload GPU attendu. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/ParticleNetwork.tsx:172` | `needsUpdate` du buffer de lignes. | Upload GPU attendu. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/Trophy3D.tsx:60` | Positions des particules mutées dans useFrame. | Buffer GPU. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |
| `src/components/three/Trophy3D.tsx:65` | `needsUpdate` du buffer. | Upload GPU attendu. | Justifié — moteur Three.js impératif | Aucun dédié ; build + suite |

## Corrections

- `InterfaceLanguageGate` : le choix suit la langue et la porte se ferme via des états dérivés ajustés pendant le rendu (2 erreurs).
- `ContentDetail` : langue cible initialisée depuis les préférences pendant le rendu (1).
- `Players` : `text`/`error` dérivés de `content.body`/URL courante ; corrige aussi l'affichage d'un texte périmé quand le nouveau contenu n'a ni corps ni URL (1).
- `YouTubeEmbed` et `RpmAvatar` : reset d'erreur au changement de cible pendant le rendu (2).
- `carousel` : fuite d'abonnement `reInit` corrigée (l'erreur `onSelect` reste justifiée : souscription externe).
- `LootChest3D` : `scene.environment` déplacé du rendu vers un effet de commit (la règle signale encore la scène, objet externe).

Les numéros de ligne sont ceux du HEAD `97bbf51` (base de la mesure). Après les corrections, les sites corrigés ont disparu et les lignes de `LootChest3D` ont glissé de 7 (effet ajouté).

## Vérifications

- `npm run typecheck` : exit 0
- `bun test` : 872 pass / 1 skip / 0 fail (59 fichiers)
- `npx eslint .` : 55 erreurs / 44 avertissements (contre 61/44 au HEAD)
