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

---

# Passe finale — candidat `531b599` (7 décembre 2026, 21 h UTC)

Candidat initial de la passe : `a225d8a` (6 fichiers). Le commit `531b599`
ajoute `src/lib/keyedAnswer.ts`, son test et deux retouches ciblées : mesure
inchangée, **47 erreurs / 44 avertissements**, 0 règle désactivée.

Mesure : **47 erreurs / 44 avertissements** (28 `set-state-in-effect` + 19
`immutability`). Huit sites corrigés, **aucune règle désactivée, aucun
`eslint-disable` ajouté, configuration inchangée**. `typecheck` exit 0,
`bun test` 878 pass / 1 skip / 0 fail (60 fichiers).

## Les huit sites corrigés — et le défaut qu'ils révélaient

| Site | Défaut réel | Correction |
|---|---|---|
| `Atlas.tsx` (3 sites) | La définition et les contenus du terme **précédent** restaient affichés pendant le chargement du suivant : `analysis` consommait `dict` encore rempli, et « Contenus liés » montrait les résultats de l'ancienne requête. Après un `timeout`, un `loading` recopié par effet pouvait aussi masquer l'état réel. | Chaque réponse est stockée avec la clé de sa requête (terme corrigé, langue cible, tentative) ; `dict`, `items`, `loadingDict`, `loadingContent` et `dyn` sont **dérivés au rendu**. Une réponse d'une autre clé ne peut plus s'afficher — y compris une réponse tardive. Vérifié par les 6 scénarios Playwright hébergés (recherches successives, réponse tardive, changement de langue, timeout, réessai). |
| `HeroBackdrop.tsx` | Porte de montage écrite par un effet : un rendu supplémentaire en cascade au montage. | `useSyncExternalStore` (serveur `false`, client `true`) : aucun état écrit. |
| `useThemeMode.ts` | `apply()` faisait un `setTheme` **dans un effet** et à chaque clic : rendu supplémentaire systématique, et l'heure était relue à chaque rendu. | Thème effectif **dérivé** de `mode` et d'un tick de minute (`setAutoTheme` uniquement dans le callback du minuteur) ; l'effet ne fait que muter le DOM. |
| `useInstallPrompt.ts` | `localStorage` et `matchMedia` recopiés dans l'état par un effet au montage. | Lecture initiale paresseuse (`useState(readDismissed)`, `useState(isStandalone)`) ; l'effet ne garde que les abonnements. |
| `InviteView.tsx` | Le QR de l'ancien lien pouvait rester affiché pendant la génération du nouveau. | Résultat estampillé `{ link, url }` et `qrUrl` dérivé. |
| `ShareModal.tsx` | `loading` recopié par effet ; réouverture sans garantie de squelette. | Résultat `{ url }` par ouverture ; `loading` dérivé (`open && shot === null`) ; réinitialisation dans le gestionnaire d'ouverture. |

## Les 19 `immutability` restants — justifiés ligne par ligne

Tous sont des mutations **impératives Three.js** dans `useFrame` ou dans un
effet de commit, sur des objets créés par `useMemo`/`useState` et **jamais lus
par React pour rendre** : buffers GPU (`Float32Array`), `BufferGeometry`,
`Object3D`, `Camera`.

| Fichier:ligne | Objet muté | Pourquoi la mutation est nécessaire |
|---|---|---|
| `LevelUp3D.tsx:123` | `data.positions` (Float32Array) | Animation des particules : positions mises à jour par frame puis envoyées au GPU. |
| `LevelUp3D.tsx:126` | `geometry.attributes.position.needsUpdate` | Sans ce drapeau, Three.js ne réuploade pas le buffer : l'animation est figée. |
| `LevelUp3D.tsx:231` | objets `item.pos` / `item.rot` | Physique du confetti (gravité, rotation) calculée par frame. |
| `LevelUp3D.tsx:248` | `item.vel.y` | Intégration de la vitesse ; aucune valeur React n'en dépend. |
| `LootChest3D.tsx:114` | `scene.environment` | Affectation d'une texture d'environnement au commit ; c'est l'API Three.js, pas un état React. |
| `LootChest3D.tsx:317` | caméra / matrices d'instance | Pilotage du coffre et des pièces par frame. |
| `LootChest3D.tsx:327` | `camera.fov` + `updateProjectionMatrix()` | Effet de zoom à l'ouverture ; sans lui, pas d'animation. |
| `LootChest3D.tsx:343/348/351` | positions, vitesses, rotations (Float32Array) | Réinitialisation de l'explosion à chaque ouverture. |
| `LootChest3D.tsx:386` | `spins` (Float32Array) | Accumulation de la rotation des pièces par frame. |
| `ParticleNetwork.tsx:107` | boucle d'animation | Déplacement et wrapping des particules. |
| `ParticleNetwork.tsx:125/149/163` | positions/couleurs des points et lignes | Buffers GPU recalculés par frame (proximité des points). |
| `ParticleNetwork.tsx:171/172` | `needsUpdate` des deux géométries | Upload GPU attendu. |
| `Trophy3D.tsx:60/65` | positions du confetti + `needsUpdate` | Chute et recyclage des confettis par frame. |

Ces sites ne peuvent pas satisfaire la règle sans supprimer l'animation ou
masquer la mutation derrière un cast : ce serait un contournement, pas une
correction. Ils restent donc signalés et assumés.

## Les 28 `set-state-in-effect` restants — familles et raison de non-correction

| Famille | Sites | Nature |
|---|---|---|
| Cycle de requête asynchrone (même classe que le défaut Atlas corrigé) | `BookDetail:81`, `ContentDetail:51`, `EpisodeList:40`, `MediaHubScreen:568`, `SearchBar:125`, `ShadowView:426`, `SubtitlePanel:272`, `MediaRoomView:709/723` | Reset/chargement d'une lecture distante. Le motif correct (état estampillé par la clé de requête) est identifié et appliqué à Atlas ; l'étendre à ces huit écrans demande une recette d'interface dédiée, absente aujourd'hui. **Dette réelle, non masquée.** |
| Cycle de vie d'une modale ou d'un lecteur | `DailyChallengeModal:67`, `LastChanceModal:56`, `LootBoxModal:72`, `ShadowPlayers:419`, `TikTokEmbed:65`, `use-tiktok-player:35` | L'épreuve/le lecteur doit repartir de zéro à chaque ouverture ou changement de média. |
| Initialisation depuis des données serveur | `FocusDialog:61`, `ShadowView:354`, `AIConversationRoom:1033`, `LastChanceModal:244`, `AchievementsView:215` | Valeur serveur copiée une fois, volontairement non écrasée ensuite. |
| Nettoyage d'une opération asynchrone | `MediaRoomView:784`, `AchievementsView:178`, `AppShell:427` | Effet externe (mutation SRS, localStorage, stats) dont le résultat conditionne l'état. |
| Timer / watchdog | `ShadowView:552` | Interval d'une seconde et remise à zéro synchronisée. |
| Souscription externe | `carousel:96` | `onSelect(api)` immédiat puis `on`/`off` embla (la fuite `reInit` a déjà été corrigée). |
| Registre de module | `MascotProvider:211` | `claimStage()` : un seul canvas WebGL monté ; registre hors React. |
| Relance de session | `QuizRoom:391`, `Rayon:257` | `regen()`/`load()` relancés au changement de langue ou de filtres, dépendances volontairement restreintes. |

Aucun de ces 28 sites n'a été neutralisé : ils restent visibles dans
`npm run lint`, et la dette est nommée plutôt que cachée.
