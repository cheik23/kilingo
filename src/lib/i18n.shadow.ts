/* ═══════════════════════════════════════════════════════════════════════
   SHADOW — libellés de la refonte mobile (sections vidéo / sous-titres /
   expressions), en neuf langues d'interface.

   Pourquoi un overlay séparé : le dictionnaire historique `i18n.tsx` est
   déjà volumineux et la refonte ajoute un vocabulaire propre (défilement
   automatique, traduction indisponible, mise en mémoire tampon…). Ce module
   est fusionné par `applyDictionaryOverlays()` comme les autres overlays.

   Les six langues africaines (sw, ln, ha, yo, zu, wo) n'ont pas de bloc ici :
   le repli français de `t()` s'applique, comme pour les modules voisins.
   Aucune traduction n'est inventée au-delà de ce qui est écrit.
   ═══════════════════════════════════════════════════════════════════════ */

export type ShadowCopy = {
  boot: {
    slowHint: string;
  };
  shadow: {
    placeTitle: string;
    placeDescription: string;
    translateTo: string;
    modeLink: string;
    modeFile: string;
    modeText: string;
    modeSubs: string;
    uploadCta: string;
    analyseText: string;
    textImportedTitle: string;
    statusDone: string;
    statusFailed: string;
    translationPending: string;
    definition: string;
    slangBadge: string;
    panelLabel: string;
    gapNotice: string;
    adjustedNotice: string;
    previousLine: string;
    nextLine: string;
    video: string;
    subtitles: string;
    expressions: string;
    noSubtitles: string;
    pausedBetweenLines: string;
    playToFollow: string;
    autoScroll: string;
    allLines: string;
    showAll: string;
    hideAll: string;
    searchExpressions: string;
    expressionsFound: string;
    noMatch: string;
    addToMemory: string;
    added: string;
    already: string;
    addFailed: string;
    fiche: string;
    flow: string;
    translationMissing: string;
    qualityOk: string;
    qualityAdjusted: string;
    loadingMedia: string;
    buffering: string;
    mediaError: string;
    fullscreen: string;
    exitFullscreen: string;
    transportPosition: string;
    previousSegment: string;
    nextSegment: string;
    back5: string;
    forward5: string;
    back10: string;
    forward10: string;
    play: string;
    pause: string;
    unmute: string;
    volume: string;
    speed: string;
    sessionDone: string;
    done: string;
    newMedia: string;
    stepPending: string;
    stepTranscript: string;
    stepTranslate: string;
    stepSlang: string;
    importLinesSynced: string;
    importLinesUnsynced: string;
    importTruncated: string;
    importUpdated: string;
    importFailed: string;
    analyzeFailed: string;
    retranslateFailed: string;
    targetSameSource: string;
    completeTitle: string;
    completeDescription: string;
    slangCount: string;
    embedTitle: string;
    embedDescription: string;
    pipelineFailedTitle: string;
    unknownError: string;
    kickOk: string;
    kickFailed: string;
    mediaSent: string;
    textEmpty: string;
    textSaved: string;
    playbackUnavailable: string;
    directPlaybackUnavailable: string;
    failureCard: string;
    failureUnknown: string;
    retryInBrowser: string;
    transcribing: string;
    linkSavedYt: string;
    linkSavedEmbed: string;
    directLimited: string;
    sessionFailed: string;
    textUnavailable: string;
    fetchFailed: string;
    mediaLangTag: string;
    engineHintLocal: string;
    engineHintAuto: string;
    textPlaceholder: string;
    ytSubsRecovering: string;
    slangDetecting: string;
    sourceVideoSubs: string;
    sourceWhisperLocal: string;
    sourceFasterWhisper: string;
    sourceAutoTranscript: string;
    sourcePastedText: string;
    sourceAudioAnalyzed: string;
    sourceTextSegmented: string;
    mediaUnavailable: string;
    uploadTooLarge: string;
    notMediaFile: string;
    decodeFailed: string;
    decodeFailedHint: string;
    audioTooLong: string;
    videoFileTitle: string;
    audioFileTitle: string;
    translationLocal: string;
    translationFallback: string;
    localTranscriptionFailed: string;
    localFailureNote: string;
    chooseAnotherFile: string;
    retryProcessing: string;
    tryAnotherMedia: string;
    noTranscriptNotice: string;
    rateLimitedHint: string;
    importSrt: string;
    timeoutHint: string;
    missingKeyHint: string;
    analyzeAnotherLink: string;
    textClock: string;
    officialPlayer: string;
    processing: string;
    detected: string;
    viewStacked: string;
    viewSideBySide: string;
    sourceVideoSubsRecovered: string;
    sourceAudioTranscribed: string;
    stageTranslateLocal: string;
    stagePublish: string;
    uploadInProgress: string;
    chooseFileHint: string;
    textLabel: string;
    characters: string;
    srtReplaceTitle: string;
  };
};

const fr: ShadowCopy["shadow"] = {
  placeTitle: "Shadow un contenu",
  placeDescription:
    "Envoie un extrait, colle un lien ou un texte. Traduction automatique, argot repéré et lecture synchronisée — sans clé payante.",
  translateTo: "Traduire vers",
  modeLink: "Coller un lien",
  modeFile: "Fichier",
  modeText: "Texte",
  modeSubs: "Sous-titres (SRT/VTT)",
  uploadCta: "Upload fichier",
  analyseText: "Analyser le texte",
  textImportedTitle: "Texte importé",
  statusDone: "terminé",
  statusFailed: "échec",
  translationPending: "Traduction en cours…",
  definition: "Définition",
  slangBadge: "argot",
  panelLabel: "Sous-titres synchronisés",
  gapNotice:
    "Des silences séparent certaines répliques — aucune phrase n'est affichée pendant ces trous.",
  adjustedNotice: "Horodatages ajustés pour éviter les chevauchements.",
  previousLine: "Phrase précédente",
  nextLine: "Phrase suivante",
  video: "Vidéo",
  subtitles: "Sous-titres",
  expressions: "Expressions",
  noSubtitles: "Aucun sous-titre pour ce média.",
  pausedBetweenLines: "Pause entre deux répliques.",
  playToFollow: "Lance la vidéo — la traduction suit le son, ligne par ligne.",
  autoScroll: "Défilement auto",
  allLines: "Toutes les phrases",
  showAll: "Afficher tout",
  hideAll: "Réduire",
  searchExpressions: "Rechercher une expression…",
  expressionsFound: "{n} expression(s)",
  noMatch: "Aucune expression ne correspond.",
  addToMemory: "Ma mémoire",
  added: "« {expr} » ajouté à ta mémoire",
  already: "Déjà dans ta mémoire",
  addFailed: "Impossible d'ajouter cette expression.",
  fiche: "Fiche",
  flow: "Flow Check",
  translationMissing: "Traduction indisponible",
  qualityOk: "Horodatages vérifiés : aucun chevauchement anormal.",
  qualityAdjusted: "Horodatages ajustés pour rester alignés sur le son.",
  loadingMedia: "Chargement du média…",
  buffering: "Mise en mémoire tampon…",
  mediaError: "Lecture indisponible pour le moment.",
  fullscreen: "Plein écran",
  exitFullscreen: "Quitter le plein écran",
  transportPosition: "Position",
  previousSegment: "Segment précédent",
  nextSegment: "Segment suivant",
  back5: "Reculer de 5 secondes",
  forward5: "Avancer de 5 secondes",
  back10: "Reculer de 10 secondes",
  forward10: "Avancer de 10 secondes",
  play: "Lecture",
  pause: "Pause",
  unmute: "Réactiver le son",
  volume: "Volume",
  speed: "Vitesse de lecture",
  sessionDone: "Session shadowing enregistrée · +XP",
  done: "Terminer la session",
  newMedia: "Nouveau média",
  stepPending: "Lien ou fichier ajouté",
  stepTranscript: "Récupération des paroles",
  stepTranslate: "Traduction",
  stepSlang: "Repérage de l'argot",
  importLinesSynced: "{n} lignes importées — les temps du fichier sont gardés",
  importLinesUnsynced: "{n} lignes importées — lues les unes après les autres",
  importTruncated: "Seules les 5 000 premières lignes ont été gardées.",
  importUpdated: "{n} lignes importées — traduction et argot mis à jour",
  importFailed: "Import impossible",
  analyzeFailed: "Analyse impossible",
  retranslateFailed: "Re-traduction impossible",
  targetSameSource:
    "Choisis une autre langue que celle du média — sinon la colonne de droite serait identique à la colonne de gauche.",
  completeTitle: "Terminé ! 🎉",
  completeDescription: "{n} sous-titres synchronisés",
  slangCount: "{n} expression(s) d'argot",
  embedTitle: "Lecteur monté ▶",
  embedDescription:
    "Lecture TikTok active — TikTok ne donne pas les paroles : le karaoké n'est pas possible ici.",
  pipelineFailedTitle: "Le traitement a échoué",
  unknownError: "Erreur inconnue",
  kickOk: "Analyse relancée",
  kickFailed: "Relance impossible",
  mediaSent: "Média envoyé — transcription locale en cours",
  textEmpty: "Colle d'abord un texte à analyser.",
  textSaved: "Texte enregistré — l'analyse démarre",
  playbackUnavailable: "Lecture indisponible pour le moment.",
  directPlaybackUnavailable: "Lecture directe indisponible pour le moment.",
  failureCard: "Le traitement a échoué : {error}",
  failureUnknown: "erreur inconnue",
  retryInBrowser: "Réessayer dans le navigateur",
  transcribing: "Transcription en cours…",
  linkSavedYt: "Lien enregistré — sous-titres YouTube en récupération",
  linkSavedEmbed: "Lien enregistré — lecteur officiel monté",
  directLimited:
    "Lecture directe limitée — utilise « Upload fichier » pour l'analyse complète.",
  sessionFailed: "Session non enregistrée",
  textUnavailable: "Texte indisponible pour ce contenu.",
  fetchFailed: "Récupération impossible pour le moment.",
  mediaLangTag: "langue du média",
  engineHintLocal: "sur ton appareil · rien à installer",
  engineHintAuto: "transcription · traduction · argot — automatiques",
  textPlaceholder:
    "Le texte complet arrive ici — segmentation, traduction et détection d'argot sont automatiques.",
  ytSubsRecovering: "Récupération des sous-titres YouTube…",
  slangDetecting: "Détection d'argot…",
  sourceVideoSubs: "sous-titres de la vidéo",
  sourceWhisperLocal: "transcription Whisper locale (dans ton navigateur)",
  sourceFasterWhisper: "transcription faster-whisper (local)",
  sourceAutoTranscript: "transcription automatique de l'audio",
  sourcePastedText: "texte importé",
  sourceAudioAnalyzed: "audio analysé",
  sourceTextSegmented: "Texte segmenté",
  mediaUnavailable: "Média indisponible.",
  uploadTooLarge:
    "Fichier trop volumineux ({mb} Mo) — la limite est de 64 Mo. Découpe l'audio ou convertis-le en MP3 avant de réessayer.",
  notMediaFile:
    "« {name} » n'est pas un fichier audio ou vidéo. Choisis un MP3, MP4, WAV, MOV…",
  decodeFailed: "« {name} » n'a pas pu être lu comme audio.",
  decodeFailedHint:
    "Convertis-le en MP3 ou WAV, ou importe des sous-titres SRT/VTT. Aucun fichier n'a été téléversé.",
  audioTooLong:
    "Audio trop long ({min} min) — la limite du moteur navigateur est de {limit} minutes.",
  videoFileTitle: "Fichier vidéo",
  audioFileTitle: "Fichier audio",
  translationLocal:
    "Traduction assurée par le moteur local (aucune requête distante).",
  translationFallback: "Traduction assurée par le service de repli.",
  localTranscriptionFailed: "Transcription locale impossible",
  localFailureNote:
    "Le fichier importé reste dans ton stockage KILINGO. Aucun envoi automatique vers un moteur de transcription serveur, un worker ou un service externe n'a été déclenché après l'échec du navigateur.",
  chooseAnotherFile: "Choisir un autre fichier",
  retryProcessing: "Relancer le traitement",
  tryAnotherMedia: "Essayer un autre média",
  noTranscriptNotice:
    "Transcription indisponible pour ce contenu — la vidéo reste lisible ci-dessus.",
  rateLimitedHint:
    "C'est temporaire — réessaie dans une minute, ou passe directement par « Upload fichier » qui n'est pas concerné.",
  importSrt: "Importer SRT/VTT",
  timeoutHint:
    "Réessaie avec un média plus court (quelques minutes), ou découpe-le en plusieurs uploads.",
  missingKeyHint:
    "La transcription automatique n'est pas disponible pour le moment. Réessaie plus tard, ou importe un fichier qui contient déjà ses sous-titres.",
  analyzeAnotherLink: "Analyser un autre lien",
  textClock: "horloge du texte",
  officialPlayer: "Lecteur officiel",
  processing: "traitement…",
  detected: "détecté",
  viewStacked: "Passer en vue empilée",
  viewSideBySide: "Passer en vue côte à côte",
  sourceVideoSubsRecovered: "Sous-titres de la vidéo récupérés",
  sourceAudioTranscribed: "Audio transcrit automatiquement",
  stageTranslateLocal: "Traduction locale…",
  stagePublish: "Publication des sous-titres…",
  uploadInProgress: "Upload en cours…",
  chooseFileHint: "Clique pour choisir un fichier (MP4, MP3, MOV, WAV)",
  textLabel: "Colle un texte (article, paroles, dialogue, interview…)",
  characters: "caractères",
  srtReplaceTitle:
    "Importer un fichier SRT/VTT pour remplacer ces sous-titres",
};

const en: ShadowCopy["shadow"] = {
  placeTitle: "Shadow a media",
  placeDescription:
    "Upload a clip, paste a link or a text. Automatic translation, slang detection and synced playback — no paid key.",
  translateTo: "Translate to",
  modeLink: "Paste a link",
  modeFile: "File",
  modeText: "Text",
  modeSubs: "Subtitles (SRT/VTT)",
  uploadCta: "Upload file",
  analyseText: "Analyse text",
  textImportedTitle: "Imported text",
  statusDone: "completed",
  statusFailed: "failed",
  translationPending: "Translation in progress…",
  definition: "Definition",
  slangBadge: "slang",
  panelLabel: "Synced subtitles",
  gapNotice:
    "Silences separate some lines — no line is shown during those gaps.",
  adjustedNotice: "Timestamps adjusted to avoid overlaps.",
  previousLine: "Previous line",
  nextLine: "Next line",
  video: "Video",
  subtitles: "Subtitles",
  expressions: "Expressions",
  noSubtitles: "No subtitles for this media.",
  pausedBetweenLines: "Paused between two lines.",
  playToFollow: "Play the video — the translation follows the sound, line by line.",
  autoScroll: "Auto-scroll",
  allLines: "All lines",
  showAll: "Show all",
  hideAll: "Collapse",
  searchExpressions: "Search an expression…",
  expressionsFound: "{n} expression(s)",
  noMatch: "No expression matches.",
  addToMemory: "My memory",
  added: "“{expr}” added to your memory",
  already: "Already in your memory",
  addFailed: "Could not add this expression.",
  fiche: "Details",
  flow: "Flow Check",
  translationMissing: "Translation unavailable",
  qualityOk: "Timestamps checked: no abnormal overlap.",
  qualityAdjusted: "Timestamps adjusted to stay aligned with the sound.",
  loadingMedia: "Loading media…",
  buffering: "Buffering…",
  mediaError: "Playback unavailable right now.",
  fullscreen: "Full screen",
  exitFullscreen: "Exit full screen",
  transportPosition: "Position",
  previousSegment: "Previous segment",
  nextSegment: "Next segment",
  back5: "Back 5 seconds",
  forward5: "Forward 5 seconds",
  back10: "Back 10 seconds",
  forward10: "Forward 10 seconds",
  play: "Play",
  pause: "Pause",
  unmute: "Unmute",
  volume: "Volume",
  speed: "Playback speed",
  sessionDone: "Shadowing session saved · +XP",
  done: "End session",
  newMedia: "New media",
  stepPending: "Link or file added",
  stepTranscript: "Fetching the lyrics",
  stepTranslate: "Translation",
  stepSlang: "Slang detection",
  importLinesSynced: "{n} lines imported — the file's timings are kept",
  importLinesUnsynced: "{n} lines imported — read one after another",
  importTruncated: "Only the first 5,000 lines were kept.",
  importUpdated: "{n} lines imported — translation and slang updated",
  importFailed: "Import failed",
  analyzeFailed: "Analysis failed",
  retranslateFailed: "Retranslation failed",
  targetSameSource:
    "Pick a language other than the media's — otherwise the right column would be identical to the left one.",
  completeTitle: "Done! 🎉",
  completeDescription: "{n} subtitles synced",
  slangCount: "{n} slang expression(s)",
  embedTitle: "Player mounted ▶",
  embedDescription:
    "TikTok playback active — TikTok does not provide the lyrics, so karaoke is not possible here.",
  pipelineFailedTitle: "Processing failed",
  unknownError: "Unknown error",
  kickOk: "Analysis restarted",
  kickFailed: "Could not restart",
  mediaSent: "Media sent — local transcription running",
  textEmpty: "Paste some text to analyse first.",
  textSaved: "Text saved — analysis is starting",
  playbackUnavailable: "Playback unavailable right now.",
  directPlaybackUnavailable: "Direct playback unavailable right now.",
  failureCard: "Processing failed: {error}",
  failureUnknown: "unknown error",
  retryInBrowser: "Retry in the browser",
  transcribing: "Transcribing…",
  linkSavedYt: "Link saved — fetching YouTube subtitles",
  linkSavedEmbed: "Link saved — official player mounted",
  directLimited:
    "Direct playback is limited — use “Upload file” for full analysis.",
  sessionFailed: "Session not saved",
  textUnavailable: "Text unavailable for this content.",
  fetchFailed: "Could not fetch right now.",
  mediaLangTag: "media language",
  engineHintLocal: "on your device · nothing to install",
  engineHintAuto: "transcription · translation · slang — automatic",
  textPlaceholder:
    "The full text appears here — segmentation, translation and slang detection are automatic.",
  ytSubsRecovering: "Fetching YouTube subtitles…",
  slangDetecting: "Detecting slang…",
  sourceVideoSubs: "video subtitles",
  sourceWhisperLocal: "local Whisper transcription (in your browser)",
  sourceFasterWhisper: "faster-whisper transcription (local)",
  sourceAutoTranscript: "automatic audio transcription",
  sourcePastedText: "imported text",
  sourceAudioAnalyzed: "audio analysed",
  sourceTextSegmented: "Segmented text",
  mediaUnavailable: "Media unavailable.",
  uploadTooLarge:
    "File too large ({mb} MB) — the limit is 64 MB. Split the audio or convert it to MP3 and try again.",
  notMediaFile:
    "“{name}” is not an audio or video file. Choose an MP3, MP4, WAV, MOV…",
  decodeFailed: "“{name}” could not be read as audio.",
  decodeFailedHint:
    "Convert it to MP3 or WAV, or import SRT/VTT subtitles. No file was uploaded.",
  audioTooLong:
    "Audio too long ({min} min) — the browser engine limit is {limit} minutes.",
  videoFileTitle: "Video file",
  audioFileTitle: "Audio file",
  translationLocal:
    "Translation provided by the local engine (no remote request).",
  translationFallback: "Translation provided by the fallback service.",
  localTranscriptionFailed: "Local transcription failed",
  localFailureNote:
    "The imported file stays in your KILINGO storage. No automatic upload to a server transcription engine, worker or external service was triggered after the browser failure.",
  chooseAnotherFile: "Choose another file",
  retryProcessing: "Restart processing",
  tryAnotherMedia: "Try another media",
  noTranscriptNotice:
    "Transcript unavailable for this content — the video remains playable above.",
  rateLimitedHint:
    "This is temporary — try again in a minute, or use “Upload file” directly, which is not affected.",
  importSrt: "Import SRT/VTT",
  timeoutHint:
    "Try a shorter media (a few minutes), or split it into several uploads.",
  missingKeyHint:
    "Automatic transcription is unavailable right now. Try again later, or import a file that already contains its subtitles.",
  analyzeAnotherLink: "Analyse another link",
  textClock: "text clock",
  officialPlayer: "Official player",
  processing: "processing…",
  detected: "detected",
  viewStacked: "Switch to stacked view",
  viewSideBySide: "Switch to side-by-side view",
  sourceVideoSubsRecovered: "Video subtitles retrieved",
  sourceAudioTranscribed: "Audio transcribed automatically",
  stageTranslateLocal: "Local translation…",
  stagePublish: "Publishing subtitles…",
  uploadInProgress: "Uploading…",
  chooseFileHint: "Tap to choose a file (MP4, MP3, MOV, WAV)",
  textLabel: "Paste a text (article, lyrics, dialogue, interview…)",
  characters: "characters",
  srtReplaceTitle: "Import an SRT/VTT file to replace these subtitles",
};

const es: ShadowCopy["shadow"] = {
  placeTitle: "Shadow un contenido",
  placeDescription:
    "Sube un clip, pega un enlace o un texto. Traducción automática, argot detectado y reproducción sincronizada, sin claves de pago.",
  translateTo: "Traducir a",
  modeLink: "Pegar un enlace",
  modeFile: "Archivo",
  modeText: "Texto",
  modeSubs: "Subtítulos (SRT/VTT)",
  uploadCta: "Subir archivo",
  analyseText: "Analizar el texto",
  textImportedTitle: "Texto importado",
  statusDone: "completado",
  statusFailed: "error",
  translationPending: "Traducción en curso…",
  definition: "Definición",
  slangBadge: "argot",
  panelLabel: "Subtítulos sincronizados",
  gapNotice:
    "Los silencios separan algunas frases: no se muestra ninguna durante esos huecos.",
  adjustedNotice: "Marcas de tiempo ajustadas para evitar solapamientos.",
  previousLine: "Frase anterior",
  nextLine: "Frase siguiente",
  video: "Vídeo",
  subtitles: "Subtítulos",
  expressions: "Expresiones",
  noSubtitles: "No hay subtítulos para este contenido.",
  pausedBetweenLines: "Pausa entre dos réplicas.",
  playToFollow: "Reproduce el vídeo: la traducción sigue el audio, línea por línea.",
  autoScroll: "Desplazamiento automático",
  allLines: "Todas las frases",
  showAll: "Mostrar todo",
  hideAll: "Contraer",
  searchExpressions: "Buscar una expresión…",
  expressionsFound: "{n} expresión(es)",
  noMatch: "Ninguna expresión coincide.",
  addToMemory: "Mi memoria",
  added: "«{expr}» añadido a tu memoria",
  already: "Ya está en tu memoria",
  addFailed: "No se pudo añadir esta expresión.",
  fiche: "Ficha",
  flow: "Flow Check",
  translationMissing: "Traducción no disponible",
  qualityOk: "Marcas de tiempo verificadas: sin solapamiento anormal.",
  qualityAdjusted: "Marcas de tiempo ajustadas para seguir el audio.",
  loadingMedia: "Cargando el contenido…",
  buffering: "Almacenando en búfer…",
  mediaError: "Reproducción no disponible por ahora.",
  fullscreen: "Pantalla completa",
  exitFullscreen: "Salir de pantalla completa",
  transportPosition: "Posición",
  previousSegment: "Segmento anterior",
  nextSegment: "Segmento siguiente",
  back5: "Retroceder 5 segundos",
  forward5: "Avanzar 5 segundos",
  back10: "Retroceder 10 segundos",
  forward10: "Avanzar 10 segundos",
  play: "Reproducir",
  pause: "Pausa",
  unmute: "Activar sonido",
  volume: "Volumen",
  speed: "Velocidad de reproducción",
  sessionDone: "Sesión de shadowing guardada · +XP",
  done: "Terminar la sesión",
  newMedia: "Nuevo contenido",
  stepPending: "Enlace o archivo añadido",
  stepTranscript: "Obtención de la letra",
  stepTranslate: "Traducción",
  stepSlang: "Detección de argot",
  importLinesSynced: "{n} líneas importadas — se conservan los tiempos del archivo",
  importLinesUnsynced: "{n} líneas importadas — leídas una tras otra",
  importTruncated: "Solo se conservaron las primeras 5.000 líneas.",
  importUpdated: "{n} líneas importadas — traducción y argot actualizados",
  importFailed: "Importación imposible",
  analyzeFailed: "Análisis imposible",
  retranslateFailed: "Retraducción imposible",
  targetSameSource:
    "Elige un idioma distinto al del contenido; si no, la columna derecha sería idéntica a la izquierda.",
  completeTitle: "¡Terminado! 🎉",
  completeDescription: "{n} subtítulos sincronizados",
  slangCount: "{n} expresión(es) de argot",
  embedTitle: "Reproductor montado ▶",
  embedDescription:
    "Reproducción de TikTok activa — TikTok no ofrece la letra, así que aquí no es posible el karaoke.",
  pipelineFailedTitle: "El procesamiento falló",
  unknownError: "Error desconocido",
  kickOk: "Análisis reiniciado",
  kickFailed: "No se pudo reiniciar",
  mediaSent: "Contenido enviado — transcripción local en curso",
  textEmpty: "Pega primero un texto para analizar.",
  textSaved: "Texto guardado — el análisis empieza",
  playbackUnavailable: "Reproducción no disponible por ahora.",
  directPlaybackUnavailable: "Reproducción directa no disponible por ahora.",
  failureCard: "El procesamiento falló: {error}",
  failureUnknown: "error desconocido",
  retryInBrowser: "Reintentar en el navegador",
  transcribing: "Transcribiendo…",
  linkSavedYt: "Enlace guardado — obteniendo subtítulos de YouTube",
  linkSavedEmbed: "Enlace guardado — reproductor oficial montado",
  directLimited:
    "Reproducción directa limitada — usa «Subir archivo» para el análisis completo.",
  sessionFailed: "Sesión no guardada",
  textUnavailable: "Texto no disponible para este contenido.",
  fetchFailed: "Obtención imposible por ahora.",
  mediaLangTag: "idioma del contenido",
  engineHintLocal: "en tu dispositivo · nada que instalar",
  engineHintAuto: "transcripción · traducción · argot — automáticos",
  textPlaceholder:
    "El texto completo aparece aquí — la segmentación, la traducción y la detección de argot son automáticas.",
  ytSubsRecovering: "Obteniendo subtítulos de YouTube…",
  slangDetecting: "Detectando argot…",
  sourceVideoSubs: "subtítulos del vídeo",
  sourceWhisperLocal: "transcripción Whisper local (en tu navegador)",
  sourceFasterWhisper: "transcripción faster-whisper (local)",
  sourceAutoTranscript: "transcripción automática del audio",
  sourcePastedText: "texto importado",
  sourceAudioAnalyzed: "audio analizado",
  sourceTextSegmented: "Texto segmentado",
  mediaUnavailable: "Contenido no disponible.",
  uploadTooLarge:
    "Archivo demasiado grande ({mb} MB) — el límite es de 64 MB. Divide el audio o conviértelo a MP3 y vuelve a intentarlo.",
  notMediaFile:
    "«{name}» no es un archivo de audio o vídeo. Elige un MP3, MP4, WAV, MOV…",
  decodeFailed: "«{name}» no se pudo leer como audio.",
  decodeFailedHint:
    "Conviértelo a MP3 o WAV, o importa subtítulos SRT/VTT. No se subió ningún archivo.",
  audioTooLong:
    "Audio demasiado largo ({min} min) — el límite del motor del navegador es de {limit} minutos.",
  videoFileTitle: "Archivo de vídeo",
  audioFileTitle: "Archivo de audio",
  translationLocal:
    "Traducción a cargo del motor local (ninguna petición remota).",
  translationFallback: "Traducción a cargo del servicio de respaldo.",
  localTranscriptionFailed: "Transcripción local imposible",
  localFailureNote:
    "El archivo importado permanece en tu almacenamiento KILINGO. No se activó ningún envío automático a un motor de transcripción del servidor, a un worker ni a un servicio externo tras el fallo del navegador.",
  chooseAnotherFile: "Elegir otro archivo",
  retryProcessing: "Reiniciar el procesamiento",
  tryAnotherMedia: "Probar otro contenido",
  noTranscriptNotice:
    "Transcripción no disponible para este contenido — el vídeo sigue siendo visible arriba.",
  rateLimitedHint:
    "Es temporal — vuelve a intentarlo en un minuto o usa «Subir archivo», que no se ve afectado.",
  importSrt: "Importar SRT/VTT",
  timeoutHint:
    "Prueba con un contenido más corto (unos minutos) o divídelo en varias subidas.",
  missingKeyHint:
    "La transcripción automática no está disponible por ahora. Vuelve a intentarlo más tarde o importa un archivo que ya contenga sus subtítulos.",
  analyzeAnotherLink: "Analizar otro enlace",
  textClock: "reloj del texto",
  officialPlayer: "Reproductor oficial",
  processing: "procesando…",
  detected: "detectado",
  viewStacked: "Cambiar a vista apilada",
  viewSideBySide: "Cambiar a vista lado a lado",
  sourceVideoSubsRecovered: "Subtítulos del vídeo recuperados",
  sourceAudioTranscribed: "Audio transcrito automáticamente",
  stageTranslateLocal: "Traducción local…",
  stagePublish: "Publicación de los subtítulos…",
  uploadInProgress: "Subiendo…",
  chooseFileHint: "Toca para elegir un archivo (MP4, MP3, MOV, WAV)",
  textLabel: "Pega un texto (artículo, letra, diálogo, entrevista…)",
  characters: "caracteres",
  srtReplaceTitle:
    "Importar un archivo SRT/VTT para sustituir estos subtítulos",
};

const zh: ShadowCopy["shadow"] = {
  placeTitle: "Shadow 一段内容",
  placeDescription:
    "上传片段、粘贴链接或文本。自动翻译、俚语识别与同步播放——无需付费密钥。",
  translateTo: "翻译为",
  modeLink: "粘贴链接",
  modeFile: "文件",
  modeText: "文本",
  modeSubs: "字幕（SRT/VTT）",
  uploadCta: "上传文件",
  analyseText: "分析文本",
  textImportedTitle: "已导入文本",
  statusDone: "已完成",
  statusFailed: "失败",
  translationPending: "翻译中…",
  definition: "定义",
  slangBadge: "俚语",
  panelLabel: "同步字幕",
  gapNotice: "句间存在静音——静音期间不显示任何句子。",
  adjustedNotice: "为避免重叠已调整时间戳。",
  previousLine: "上一句",
  nextLine: "下一句",
  video: "视频",
  subtitles: "字幕",
  expressions: "表达",
  noSubtitles: "此媒体没有字幕。",
  pausedBetweenLines: "两句之间已暂停。",
  playToFollow: "播放视频——翻译会逐行跟随声音。",
  autoScroll: "自动滚动",
  allLines: "全部句子",
  showAll: "展开全部",
  hideAll: "收起",
  searchExpressions: "搜索表达…",
  expressionsFound: "{n} 条表达",
  noMatch: "没有匹配的表达。",
  addToMemory: "我的记忆",
  added: "已将「{expr}」加入记忆",
  already: "已在记忆中",
  addFailed: "无法添加此表达。",
  fiche: "详情",
  flow: "Flow Check",
  translationMissing: "暂无翻译",
  qualityOk: "时间戳已检查：没有异常重叠。",
  qualityAdjusted: "时间戳已调整以对齐声音。",
  loadingMedia: "正在加载媒体…",
  buffering: "正在缓冲…",
  mediaError: "暂时无法播放。",
  fullscreen: "全屏",
  exitFullscreen: "退出全屏",
  transportPosition: "位置",
  previousSegment: "上一段",
  nextSegment: "下一段",
  back5: "后退 5 秒",
  forward5: "前进 5 秒",
  back10: "后退 10 秒",
  forward10: "前进 10 秒",
  play: "播放",
  pause: "暂停",
  unmute: "取消静音",
  volume: "音量",
  speed: "播放速度",
  sessionDone: "跟读练习已保存 · +XP",
  done: "结束练习",
  newMedia: "新媒体",
  stepPending: "已添加链接或文件",
  stepTranscript: "获取歌词",
  stepTranslate: "翻译",
  stepSlang: "俚语识别",
  importLinesSynced: "已导入 {n} 行 — 保留文件中的时间轴",
  importLinesUnsynced: "已导入 {n} 行 — 依次朗读",
  importTruncated: "仅保留前 5,000 行。",
  importUpdated: "已导入 {n} 行 — 翻译和俚语已更新",
  importFailed: "无法导入",
  analyzeFailed: "无法分析",
  retranslateFailed: "无法重新翻译",
  targetSameSource:
    "请选择与媒体不同的语言，否则右栏会与左栏完全相同。",
  completeTitle: "完成！🎉",
  completeDescription: "{n} 条字幕已同步",
  slangCount: "{n} 条俚语表达",
  embedTitle: "播放器已挂载 ▶",
  embedDescription:
    "TikTok 播放已启用 — TikTok 不提供歌词，因此这里无法卡拉OK。",
  pipelineFailedTitle: "处理失败",
  unknownError: "未知错误",
  kickOk: "已重新开始分析",
  kickFailed: "无法重新开始",
  mediaSent: "媒体已发送 — 本地转写进行中",
  textEmpty: "请先粘贴要分析的文本。",
  textSaved: "文本已保存 — 分析开始",
  playbackUnavailable: "暂时无法播放。",
  directPlaybackUnavailable: "暂时无法直接播放。",
  failureCard: "处理失败：{error}",
  failureUnknown: "未知错误",
  retryInBrowser: "在浏览器中重试",
  transcribing: "正在转写…",
  linkSavedYt: "链接已保存 — 正在获取 YouTube 字幕",
  linkSavedEmbed: "链接已保存 — 官方播放器已挂载",
  directLimited: "直接播放受限 — 请使用「上传文件」进行完整分析。",
  sessionFailed: "会话未保存",
  textUnavailable: "此内容暂无文本。",
  fetchFailed: "暂时无法获取。",
  mediaLangTag: "媒体语言",
  engineHintLocal: "在你的设备上 · 无需安装",
  engineHintAuto: "转写 · 翻译 · 俚语 — 全自动",
  textPlaceholder:
    "完整文本会显示在这里 — 分段、翻译和俚语识别都是自动的。",
  ytSubsRecovering: "正在获取 YouTube 字幕…",
  slangDetecting: "正在识别俚语…",
  sourceVideoSubs: "视频字幕",
  sourceWhisperLocal: "本地 Whisper 转写（在你的浏览器中）",
  sourceFasterWhisper: "faster-whisper 转写（本地）",
  sourceAutoTranscript: "音频自动转写",
  sourcePastedText: "导入的文本",
  sourceAudioAnalyzed: "音频已分析",
  sourceTextSegmented: "已分段文本",
  mediaUnavailable: "媒体不可用。",
  uploadTooLarge:
    "文件过大（{mb} MB）— 上限为 64 MB。请分割音频或转换为 MP3 后重试。",
  notMediaFile:
    "「{name}」不是音频或视频文件。请选择 MP3、MP4、WAV、MOV…",
  decodeFailed: "无法将「{name}」作为音频读取。",
  decodeFailedHint:
    "请转换为 MP3 或 WAV，或导入 SRT/VTT 字幕。未上传任何文件。",
  audioTooLong:
    "音频过长（{min} 分钟）— 浏览器引擎的上限为 {limit} 分钟。",
  videoFileTitle: "视频文件",
  audioFileTitle: "音频文件",
  translationLocal: "由本地引擎翻译（无远程请求）。",
  translationFallback: "由备用服务翻译。",
  localTranscriptionFailed: "无法进行本地转写",
  localFailureNote:
    "导入的文件仍保存在你的 KILINGO 存储中。浏览器失败后，没有向服务器转写引擎、worker 或外部服务自动发送任何内容。",
  chooseAnotherFile: "选择其他文件",
  retryProcessing: "重新开始处理",
  tryAnotherMedia: "尝试其他媒体",
  noTranscriptNotice: "此内容暂无转写 — 视频仍可在上方观看。",
  rateLimitedHint:
    "这是暂时的 — 请一分钟后重试，或直接使用不受影响的「上传文件」。",
  importSrt: "导入 SRT/VTT",
  timeoutHint: "请尝试更短的媒体（几分钟），或将其分成多次上传。",
  missingKeyHint:
    "自动转写暂时不可用。请稍后重试，或导入已包含字幕的文件。",
  analyzeAnotherLink: "分析其他链接",
  textClock: "文本时钟",
  officialPlayer: "官方播放器",
  processing: "处理中…",
  detected: "已检测到",
  viewStacked: "切换到堆叠视图",
  viewSideBySide: "切换到并排视图",
  sourceVideoSubsRecovered: "已获取视频字幕",
  sourceAudioTranscribed: "音频已自动转写",
  stageTranslateLocal: "本地翻译…",
  stagePublish: "正在发布字幕…",
  uploadInProgress: "正在上传…",
  chooseFileHint: "点击选择文件（MP4、MP3、MOV、WAV）",
  textLabel: "粘贴文本（文章、歌词、对话、访谈…）",
  characters: "字符",
  srtReplaceTitle: "导入 SRT/VTT 文件以替换这些字幕",
};

const ar: ShadowCopy["shadow"] = {
  placeTitle: "Shadow محتوى",
  placeDescription:
    "ارفع مقطعًا أو الصق رابطًا أو نصًا. ترجمة تلقائية وكشف للعامية وتشغيل متزامن — دون مفتاح مدفوع.",
  translateTo: "ترجم إلى",
  modeLink: "لصق رابط",
  modeFile: "ملف",
  modeText: "نص",
  modeSubs: "الترجمة (SRT/VTT)",
  uploadCta: "رفع ملف",
  analyseText: "تحليل النص",
  textImportedTitle: "نص مستورد",
  statusDone: "مكتمل",
  statusFailed: "فشل",
  translationPending: "الترجمة قيد التنفيذ…",
  definition: "التعريف",
  slangBadge: "عامية",
  panelLabel: "ترجمات متزامنة",
  gapNotice:
    "تفصل فترات صمت بين بعض الجمل — لا تُعرض أي جملة خلال هذه الفجوات.",
  adjustedNotice: "تم ضبط الطوابع الزمنية لتجنّب التداخل.",
  previousLine: "الجملة السابقة",
  nextLine: "الجملة التالية",
  video: "الفيديو",
  subtitles: "الترجمة المكتوبة",
  expressions: "التعابير",
  noSubtitles: "لا توجد ترجمة مكتوبة لهذا المحتوى.",
  pausedBetweenLines: "توقف مؤقت بين جملتين.",
  playToFollow: "شغّل الفيديو — تتبع الترجمة الصوت سطراً بسطر.",
  autoScroll: "تمرير تلقائي",
  allLines: "كل الجمل",
  showAll: "عرض الكل",
  hideAll: "طي",
  searchExpressions: "ابحث عن تعبير…",
  expressionsFound: "{n} تعبير",
  noMatch: "لا يوجد تعبير مطابق.",
  addToMemory: "ذاكرتي",
  added: "أُضيف «{expr}» إلى ذاكرتك",
  already: "موجود بالفعل في ذاكرتك",
  addFailed: "تعذّر إضافة هذا التعبير.",
  fiche: "بطاقة",
  flow: "Flow Check",
  translationMissing: "الترجمة غير متاحة",
  qualityOk: "تم التحقق من الطوابع الزمنية: لا تداخل غير طبيعي.",
  qualityAdjusted: "عُدّلت الطوابع الزمنية لتبقى متزامنة مع الصوت.",
  loadingMedia: "جارٍ تحميل المحتوى…",
  buffering: "جارٍ التخزين المؤقت…",
  mediaError: "التشغيل غير متاح حالياً.",
  fullscreen: "ملء الشاشة",
  exitFullscreen: "الخروج من ملء الشاشة",
  transportPosition: "الموضع",
  previousSegment: "المقطع السابق",
  nextSegment: "المقطع التالي",
  back5: "رجوع 5 ثوانٍ",
  forward5: "تقدّم 5 ثوانٍ",
  back10: "رجوع 10 ثوانٍ",
  forward10: "تقدّم 10 ثوانٍ",
  play: "تشغيل",
  pause: "إيقاف مؤقت",
  unmute: "إعادة الصوت",
  volume: "مستوى الصوت",
  speed: "سرعة التشغيل",
  sessionDone: "تم حفظ جلسة التكرار · +XP",
  done: "إنهاء الجلسة",
  newMedia: "محتوى جديد",
  stepPending: "تمت إضافة رابط أو ملف",
  stepTranscript: "جارٍ جلب الكلمات",
  stepTranslate: "الترجمة",
  stepSlang: "كشف العامية",
  importLinesSynced: "تم استيراد {n} سطرًا — مع الحفاظ على توقيتات الملف",
  importLinesUnsynced: "تم استيراد {n} سطرًا — تُقرأ واحدًا بعد الآخر",
  importTruncated: "تم الاحتفاظ بأول 5,000 سطر فقط.",
  importUpdated: "تم استيراد {n} سطرًا — تم تحديث الترجمة والعامية",
  importFailed: "تعذّر الاستيراد",
  analyzeFailed: "تعذّر التحليل",
  retranslateFailed: "تعذّرت إعادة الترجمة",
  targetSameSource:
    "اختر لغة مختلفة عن لغة الوسائط، وإلا فسيكون العمود الأيمن مطابقًا للأيسر.",
  completeTitle: "تم! 🎉",
  completeDescription: "تمت مزامنة {n} ترجمة",
  slangCount: "{n} تعبير عامي",
  embedTitle: "تم تركيب المشغّل ▶",
  embedDescription:
    "تشغيل TikTok نشط — لا يوفّر TikTok الكلمات، لذا لا يمكن الكاريوكي هنا.",
  pipelineFailedTitle: "فشلت المعالجة",
  unknownError: "خطأ غير معروف",
  kickOk: "أُعيد بدء التحليل",
  kickFailed: "تعذّرت إعادة البدء",
  mediaSent: "تم إرسال الوسائط — النسخ المحلي جارٍ",
  textEmpty: "الصق نصًا لتحليله أولًا.",
  textSaved: "تم حفظ النص — يبدأ التحليل",
  playbackUnavailable: "التشغيل غير متاح حاليًا.",
  directPlaybackUnavailable: "التشغيل المباشر غير متاح حاليًا.",
  failureCard: "فشلت المعالجة: {error}",
  failureUnknown: "خطأ غير معروف",
  retryInBrowser: "أعد المحاولة في المتصفح",
  transcribing: "جارٍ النسخ…",
  linkSavedYt: "تم حفظ الرابط — جارٍ جلب ترجمة YouTube",
  linkSavedEmbed: "تم حفظ الرابط — تم تركيب المشغّل الرسمي",
  directLimited:
    "التشغيل المباشر محدود — استخدم «تحميل ملف» للتحليل الكامل.",
  sessionFailed: "لم تُحفظ الجلسة",
  textUnavailable: "النص غير متاح لهذا المحتوى.",
  fetchFailed: "تعذّر الجلب حاليًا.",
  mediaLangTag: "لغة الوسائط",
  engineHintLocal: "على جهازك · لا شيء لتثبيته",
  engineHintAuto: "نسخ · ترجمة · عامية — تلقائيًا",
  textPlaceholder:
    "يظهر النص الكامل هنا — التقسيم والترجمة وكشف العامية تلقائية.",
  ytSubsRecovering: "جارٍ جلب ترجمة YouTube…",
  slangDetecting: "جارٍ كشف العامية…",
  sourceVideoSubs: "ترجمة الفيديو",
  sourceWhisperLocal: "نسخ Whisper محلي (في متصفحك)",
  sourceFasterWhisper: "نسخ faster-whisper (محلي)",
  sourceAutoTranscript: "نسخ تلقائي للصوت",
  sourcePastedText: "نص مستورد",
  sourceAudioAnalyzed: "تم تحليل الصوت",
  sourceTextSegmented: "نص مقسّم",
  mediaUnavailable: "الوسائط غير متاحة.",
  uploadTooLarge:
    "الملف كبير جدًا ({mb} ميغابايت) — الحد 64 ميغابايت. قسّم الصوت أو حوّله إلى MP3 ثم أعد المحاولة.",
  notMediaFile:
    "«{name}» ليس ملف صوت أو فيديو. اختر MP3 أو MP4 أو WAV أو MOV…",
  decodeFailed: "تعذّرت قراءة «{name}» كملف صوتي.",
  decodeFailedHint:
    "حوّله إلى MP3 أو WAV، أو استورد ترجمة SRT/VTT. لم يُرفع أي ملف.",
  audioTooLong:
    "الصوت طويل جدًا ({min} دقيقة) — حد محرك المتصفح {limit} دقيقة.",
  videoFileTitle: "ملف فيديو",
  audioFileTitle: "ملف صوتي",
  translationLocal: "الترجمة عبر المحرك المحلي (دون طلب بعيد).",
  translationFallback: "الترجمة عبر خدمة احتياطية.",
  localTranscriptionFailed: "تعذّر النسخ المحلي",
  localFailureNote:
    "يبقى الملف المستورد في مساحة تخزين KILINGO. لم يُرسل أي شيء تلقائيًا إلى محرك نسخ على الخادم أو عامل أو خدمة خارجية بعد فشل المتصفح.",
  chooseAnotherFile: "اختيار ملف آخر",
  retryProcessing: "إعادة بدء المعالجة",
  tryAnotherMedia: "تجربة وسائط أخرى",
  noTranscriptNotice:
    "النسخ غير متاح لهذا المحتوى — يبقى الفيديو قابلًا للمشاهدة أعلاه.",
  rateLimitedHint:
    "هذا مؤقت — أعد المحاولة بعد دقيقة، أو استخدم «تحميل ملف» مباشرة فهو غير متأثر.",
  importSrt: "استيراد SRT/VTT",
  timeoutHint: "جرّب وسائط أقصر (بضع دقائق)، أو قسّمها إلى عدة عمليات رفع.",
  missingKeyHint:
    "النسخ التلقائي غير متاح حاليًا. أعد المحاولة لاحقًا، أو استورد ملفًا يحتوي على ترجمته.",
  analyzeAnotherLink: "تحليل رابط آخر",
  textClock: "ساعة النص",
  officialPlayer: "المشغّل الرسمي",
  processing: "جارٍ المعالجة…",
  detected: "تم اكتشافه",
  viewStacked: "التبديل إلى العرض المكدّس",
  viewSideBySide: "التبديل إلى العرض جنبًا إلى جنب",
  sourceVideoSubsRecovered: "تم استرداد ترجمة الفيديو",
  sourceAudioTranscribed: "تم نسخ الصوت تلقائيًا",
  stageTranslateLocal: "ترجمة محلية…",
  stagePublish: "نشر الترجمة…",
  uploadInProgress: "جارٍ الرفع…",
  chooseFileHint: "اضغط لاختيار ملف (MP4، MP3، MOV، WAV)",
  textLabel: "الصق نصًا (مقال، كلمات، حوار، مقابلة…)",
  characters: "حرفًا",
  srtReplaceTitle: "استيراد ملف SRT/VTT لاستبدال هذه الترجمة",
};

const ru: ShadowCopy["shadow"] = {
  placeTitle: "Shadow контент",
  placeDescription:
    "Загрузите фрагмент, вставьте ссылку или текст. Автоперевод, поиск сленга и синхронное воспроизведение — без платного ключа.",
  translateTo: "Перевести на",
  modeLink: "Вставить ссылку",
  modeFile: "Файл",
  modeText: "Текст",
  modeSubs: "Субтитры (SRT/VTT)",
  uploadCta: "Загрузить файл",
  analyseText: "Анализировать текст",
  textImportedTitle: "Импортированный текст",
  statusDone: "готово",
  statusFailed: "ошибка",
  translationPending: "Перевод выполняется…",
  definition: "Определение",
  slangBadge: "сленг",
  panelLabel: "Синхронизированные субтитры",
  gapNotice:
    "Между репликами есть паузы — в эти моменты строка не показывается.",
  adjustedNotice: "Временные метки скорректированы во избежание наложений.",
  previousLine: "Предыдущая фраза",
  nextLine: "Следующая фраза",
  video: "Видео",
  subtitles: "Субтитры",
  expressions: "Выражения",
  noSubtitles: "Для этого материала нет субтитров.",
  pausedBetweenLines: "Пауза между репликами.",
  playToFollow: "Включите видео — перевод следует за звуком, строка за строкой.",
  autoScroll: "Автопрокрутка",
  allLines: "Все фразы",
  showAll: "Показать всё",
  hideAll: "Свернуть",
  searchExpressions: "Найти выражение…",
  expressionsFound: "{n} выражений",
  noMatch: "Нет подходящих выражений.",
  addToMemory: "Моя память",
  added: "«{expr}» добавлено в вашу память",
  already: "Уже в вашей памяти",
  addFailed: "Не удалось добавить это выражение.",
  fiche: "Карточка",
  flow: "Flow Check",
  translationMissing: "Перевод недоступен",
  qualityOk: "Временные метки проверены: аномальных перекрытий нет.",
  qualityAdjusted: "Временные метки скорректированы для синхронизации со звуком.",
  loadingMedia: "Загрузка материала…",
  buffering: "Буферизация…",
  mediaError: "Воспроизведение сейчас недоступно.",
  fullscreen: "Полный экран",
  exitFullscreen: "Выйти из полного экрана",
  transportPosition: "Позиция",
  previousSegment: "Предыдущий сегмент",
  nextSegment: "Следующий сегмент",
  back5: "Назад на 5 секунд",
  forward5: "Вперёд на 5 секунд",
  back10: "Назад на 10 секунд",
  forward10: "Вперёд на 10 секунд",
  play: "Воспроизвести",
  pause: "Пауза",
  unmute: "Включить звук",
  volume: "Громкость",
  speed: "Скорость воспроизведения",
  sessionDone: "Сессия шэдоуинга сохранена · +XP",
  done: "Завершить сессию",
  newMedia: "Новый материал",
  stepPending: "Ссылка или файл добавлены",
  stepTranscript: "Получение текста песни",
  stepTranslate: "Перевод",
  stepSlang: "Поиск сленга",
  importLinesSynced: "Импортировано строк: {n} — тайминги файла сохранены",
  importLinesUnsynced: "Импортировано строк: {n} — читаются по очереди",
  importTruncated: "Сохранены только первые 5000 строк.",
  importUpdated: "Импортировано строк: {n} — перевод и сленг обновлены",
  importFailed: "Импорт невозможен",
  analyzeFailed: "Анализ невозможен",
  retranslateFailed: "Повторный перевод невозможен",
  targetSameSource:
    "Выберите язык, отличный от языка медиа, иначе правый столбец будет совпадать с левым.",
  completeTitle: "Готово! 🎉",
  completeDescription: "Субтитров синхронизировано: {n}",
  slangCount: "Сленговых выражений: {n}",
  embedTitle: "Плеер подключён ▶",
  embedDescription:
    "Воспроизведение TikTok активно — TikTok не передаёт текст, поэтому караоке здесь невозможно.",
  pipelineFailedTitle: "Обработка не удалась",
  unknownError: "Неизвестная ошибка",
  kickOk: "Анализ перезапущен",
  kickFailed: "Перезапуск невозможен",
  mediaSent: "Медиа отправлено — идёт локальная расшифровка",
  textEmpty: "Сначала вставьте текст для анализа.",
  textSaved: "Текст сохранён — анализ начинается",
  playbackUnavailable: "Воспроизведение сейчас недоступно.",
  directPlaybackUnavailable: "Прямое воспроизведение сейчас недоступно.",
  failureCard: "Обработка не удалась: {error}",
  failureUnknown: "неизвестная ошибка",
  retryInBrowser: "Повторить в браузере",
  transcribing: "Идёт расшифровка…",
  linkSavedYt: "Ссылка сохранена — загружаются субтитры YouTube",
  linkSavedEmbed: "Ссылка сохранена — официальный плеер подключён",
  directLimited:
    "Прямое воспроизведение ограничено — используйте «Загрузить файл» для полного анализа.",
  sessionFailed: "Сессия не сохранена",
  textUnavailable: "Текст для этого материала недоступен.",
  fetchFailed: "Сейчас получить не удалось.",
  mediaLangTag: "язык медиа",
  engineHintLocal: "на вашем устройстве · ничего устанавливать не нужно",
  engineHintAuto: "расшифровка · перевод · сленг — автоматически",
  textPlaceholder:
    "Полный текст появится здесь — разбивка, перевод и поиск сленга выполняются автоматически.",
  ytSubsRecovering: "Загружаются субтитры YouTube…",
  slangDetecting: "Идёт поиск сленга…",
  sourceVideoSubs: "субтитры видео",
  sourceWhisperLocal: "локальная расшифровка Whisper (в браузере)",
  sourceFasterWhisper: "расшифровка faster-whisper (локально)",
  sourceAutoTranscript: "автоматическая расшифровка аудио",
  sourcePastedText: "импортированный текст",
  sourceAudioAnalyzed: "аудио проанализировано",
  sourceTextSegmented: "Разбитый текст",
  mediaUnavailable: "Медиа недоступно.",
  uploadTooLarge:
    "Файл слишком большой ({mb} МБ) — предел 64 МБ. Разделите аудио или конвертируйте в MP3 и повторите.",
  notMediaFile:
    "«{name}» не является аудио- или видеофайлом. Выберите MP3, MP4, WAV, MOV…",
  decodeFailed: "Не удалось прочитать «{name}» как аудио.",
  decodeFailedHint:
    "Конвертируйте в MP3 или WAV либо импортируйте субтитры SRT/VTT. Файл не был загружен.",
  audioTooLong:
    "Аудио слишком длинное ({min} мин) — предел браузерного движка {limit} минут.",
  videoFileTitle: "Видеофайл",
  audioFileTitle: "Аудиофайл",
  translationLocal:
    "Перевод выполняет локальный движок (без удалённых запросов).",
  translationFallback: "Перевод выполняет резервный сервис.",
  localTranscriptionFailed: "Локальная расшифровка невозможна",
  localFailureNote:
    "Импортированный файл остаётся в вашем хранилище KILINGO. После сбоя браузера автоматическая отправка на серверный движок расшифровки, worker или внешний сервис не выполнялась.",
  chooseAnotherFile: "Выбрать другой файл",
  retryProcessing: "Перезапустить обработку",
  tryAnotherMedia: "Попробовать другой материал",
  noTranscriptNotice:
    "Расшифровка для этого материала недоступна — видео выше остаётся доступным.",
  rateLimitedHint:
    "Это временно — повторите через минуту или используйте «Загрузить файл», на который это не влияет.",
  importSrt: "Импортировать SRT/VTT",
  timeoutHint:
    "Попробуйте более короткий материал (несколько минут) или разделите его на несколько загрузок.",
  missingKeyHint:
    "Автоматическая расшифровка сейчас недоступна. Повторите позже или импортируйте файл, уже содержащий субтитры.",
  analyzeAnotherLink: "Проанализировать другую ссылку",
  textClock: "часы текста",
  officialPlayer: "Официальный плеер",
  processing: "обработка…",
  detected: "обнаружено",
  viewStacked: "Переключить на stacked-вид",
  viewSideBySide: "Переключить на вид рядом",
  sourceVideoSubsRecovered: "Субтитры видео получены",
  sourceAudioTranscribed: "Аудио расшифровано автоматически",
  stageTranslateLocal: "Локальный перевод…",
  stagePublish: "Публикация субтитров…",
  uploadInProgress: "Загрузка…",
  chooseFileHint: "Нажмите, чтобы выбрать файл (MP4, MP3, MOV, WAV)",
  textLabel: "Вставьте текст (статья, текст песни, диалог, интервью…)",
  characters: "символов",
  srtReplaceTitle: "Импортировать файл SRT/VTT вместо этих субтитров",
};

const de: ShadowCopy["shadow"] = {
  placeTitle: "Shadow-Inhalt",
  placeDescription:
    "Lade einen Ausschnitt hoch, füge einen Link oder Text ein. Automatische Übersetzung, Slang-Erkennung und synchrones Abspielen — ohne bezahlten Schlüssel.",
  translateTo: "Übersetzen nach",
  modeLink: "Link einfügen",
  modeFile: "Datei",
  modeText: "Text",
  modeSubs: "Untertitel (SRT/VTT)",
  uploadCta: "Datei hochladen",
  analyseText: "Text analysieren",
  textImportedTitle: "Importierter Text",
  statusDone: "abgeschlossen",
  statusFailed: "fehlgeschlagen",
  translationPending: "Übersetzung läuft…",
  definition: "Definition",
  slangBadge: "Slang",
  panelLabel: "Synchronisierte Untertitel",
  gapNotice:
    "Pausen trennen einige Zeilen — während dieser Lücken wird keine Zeile angezeigt.",
  adjustedNotice: "Zeitstempel angepasst, um Überlappungen zu vermeiden.",
  previousLine: "Vorherige Zeile",
  nextLine: "Nächste Zeile",
  video: "Video",
  subtitles: "Untertitel",
  expressions: "Ausdrücke",
  noSubtitles: "Für dieses Medium gibt es keine Untertitel.",
  pausedBetweenLines: "Pause zwischen zwei Zeilen.",
  playToFollow: "Starte das Video — die Übersetzung folgt dem Ton, Zeile für Zeile.",
  autoScroll: "Automatisches Scrollen",
  allLines: "Alle Zeilen",
  showAll: "Alles anzeigen",
  hideAll: "Einklappen",
  searchExpressions: "Ausdruck suchen…",
  expressionsFound: "{n} Ausdruck/Ausdrücke",
  noMatch: "Kein Ausdruck passt.",
  addToMemory: "Mein Gedächtnis",
  added: "„{expr}“ wurde deinem Gedächtnis hinzugefügt",
  already: "Bereits in deinem Gedächtnis",
  addFailed: "Dieser Ausdruck konnte nicht hinzugefügt werden.",
  fiche: "Details",
  flow: "Flow Check",
  translationMissing: "Übersetzung nicht verfügbar",
  qualityOk: "Zeitstempel geprüft: keine ungewöhnliche Überlappung.",
  qualityAdjusted: "Zeitstempel angepasst, damit sie zum Ton passen.",
  loadingMedia: "Medium wird geladen…",
  buffering: "Wird gepuffert…",
  mediaError: "Wiedergabe derzeit nicht verfügbar.",
  fullscreen: "Vollbild",
  exitFullscreen: "Vollbild verlassen",
  transportPosition: "Position",
  previousSegment: "Vorheriges Segment",
  nextSegment: "Nächstes Segment",
  back5: "5 Sekunden zurück",
  forward5: "5 Sekunden vor",
  back10: "10 Sekunden zurück",
  forward10: "10 Sekunden vor",
  play: "Abspielen",
  pause: "Pause",
  unmute: "Ton einschalten",
  volume: "Lautstärke",
  speed: "Wiedergabegeschwindigkeit",
  sessionDone: "Shadowing-Sitzung gespeichert · +XP",
  done: "Sitzung beenden",
  newMedia: "Neues Medium",
  stepPending: "Link oder Datei hinzugefügt",
  stepTranscript: "Songtext wird geladen",
  stepTranslate: "Übersetzung",
  stepSlang: "Slang-Erkennung",
  importLinesSynced:
    "{n} Zeilen importiert — die Zeitangaben der Datei bleiben erhalten",
  importLinesUnsynced: "{n} Zeilen importiert — nacheinander gelesen",
  importTruncated: "Nur die ersten 5.000 Zeilen wurden behalten.",
  importUpdated: "{n} Zeilen importiert — Übersetzung und Slang aktualisiert",
  importFailed: "Import nicht möglich",
  analyzeFailed: "Analyse nicht möglich",
  retranslateFailed: "Neuübersetzung nicht möglich",
  targetSameSource:
    "Wähle eine andere Sprache als die des Mediums — sonst wäre die rechte Spalte identisch mit der linken.",
  completeTitle: "Fertig! 🎉",
  completeDescription: "{n} Untertitel synchronisiert",
  slangCount: "{n} Slang-Ausdruck/Ausdrücke",
  embedTitle: "Player eingebunden ▶",
  embedDescription:
    "TikTok-Wiedergabe aktiv — TikTok liefert keinen Songtext, Karaoke ist hier daher nicht möglich.",
  pipelineFailedTitle: "Verarbeitung fehlgeschlagen",
  unknownError: "Unbekannter Fehler",
  kickOk: "Analyse neu gestartet",
  kickFailed: "Neustart nicht möglich",
  mediaSent: "Medium gesendet — lokale Transkription läuft",
  textEmpty: "Füge zuerst einen Text zum Analysieren ein.",
  textSaved: "Text gespeichert — die Analyse startet",
  playbackUnavailable: "Wiedergabe derzeit nicht verfügbar.",
  directPlaybackUnavailable: "Direkte Wiedergabe derzeit nicht verfügbar.",
  failureCard: "Verarbeitung fehlgeschlagen: {error}",
  failureUnknown: "unbekannter Fehler",
  retryInBrowser: "Im Browser erneut versuchen",
  transcribing: "Transkription läuft…",
  linkSavedYt: "Link gespeichert — YouTube-Untertitel werden geladen",
  linkSavedEmbed: "Link gespeichert — offizieller Player eingebunden",
  directLimited:
    "Direkte Wiedergabe eingeschränkt — nutze „Datei hochladen“ für die vollständige Analyse.",
  sessionFailed: "Sitzung nicht gespeichert",
  textUnavailable: "Text für diesen Inhalt nicht verfügbar.",
  fetchFailed: "Abruf derzeit nicht möglich.",
  mediaLangTag: "Sprache des Mediums",
  engineHintLocal: "auf deinem Gerät · nichts zu installieren",
  engineHintAuto: "Transkription · Übersetzung · Slang — automatisch",
  textPlaceholder:
    "Der vollständige Text erscheint hier — Segmentierung, Übersetzung und Slang-Erkennung laufen automatisch.",
  ytSubsRecovering: "YouTube-Untertitel werden geladen…",
  slangDetecting: "Slang wird erkannt…",
  sourceVideoSubs: "Untertitel des Videos",
  sourceWhisperLocal: "lokale Whisper-Transkription (in deinem Browser)",
  sourceFasterWhisper: "faster-whisper-Transkription (lokal)",
  sourceAutoTranscript: "automatische Transkription des Audios",
  sourcePastedText: "importierter Text",
  sourceAudioAnalyzed: "Audio analysiert",
  sourceTextSegmented: "Segmentierter Text",
  mediaUnavailable: "Medium nicht verfügbar.",
  uploadTooLarge:
    "Datei zu groß ({mb} MB) — das Limit liegt bei 64 MB. Teile das Audio oder konvertiere es in MP3 und versuche es erneut.",
  notMediaFile:
    "„{name}“ ist keine Audio- oder Videodatei. Wähle eine MP3, MP4, WAV, MOV…",
  decodeFailed: "„{name}“ konnte nicht als Audio gelesen werden.",
  decodeFailedHint:
    "Konvertiere sie in MP3 oder WAV oder importiere SRT/VTT-Untertitel. Es wurde keine Datei hochgeladen.",
  audioTooLong:
    "Audio zu lang ({min} min) — das Limit der Browser-Engine liegt bei {limit} Minuten.",
  videoFileTitle: "Videodatei",
  audioFileTitle: "Audiodatei",
  translationLocal:
    "Übersetzung durch die lokale Engine (keine entfernte Anfrage).",
  translationFallback: "Übersetzung durch den Ausweichdienst.",
  localTranscriptionFailed: "Lokale Transkription nicht möglich",
  localFailureNote:
    "Die importierte Datei bleibt in deinem KILINGO-Speicher. Nach dem Browser-Fehler wurde kein automatisches Senden an eine Server-Transkriptions-Engine, einen Worker oder einen externen Dienst ausgelöst.",
  chooseAnotherFile: "Andere Datei wählen",
  retryProcessing: "Verarbeitung neu starten",
  tryAnotherMedia: "Anderes Medium versuchen",
  noTranscriptNotice:
    "Transkript für diesen Inhalt nicht verfügbar — das Video bleibt oben abspielbar.",
  rateLimitedHint:
    "Das ist vorübergehend — versuche es in einer Minute erneut oder nutze direkt „Datei hochladen“, das nicht betroffen ist.",
  importSrt: "SRT/VTT importieren",
  timeoutHint:
    "Versuche ein kürzeres Medium (wenige Minuten) oder teile es in mehrere Uploads.",
  missingKeyHint:
    "Die automatische Transkription ist derzeit nicht verfügbar. Versuche es später erneut oder importiere eine Datei, die bereits Untertitel enthält.",
  analyzeAnotherLink: "Anderen Link analysieren",
  textClock: "Textuhr",
  officialPlayer: "Offizieller Player",
  processing: "Verarbeitung…",
  detected: "erkannt",
  viewStacked: "Zur gestapelten Ansicht wechseln",
  viewSideBySide: "Zur Ansicht nebeneinander wechseln",
  sourceVideoSubsRecovered: "Untertitel des Videos abgerufen",
  sourceAudioTranscribed: "Audio automatisch transkribiert",
  stageTranslateLocal: "Lokale Übersetzung…",
  stagePublish: "Untertitel werden veröffentlicht…",
  uploadInProgress: "Upload läuft…",
  chooseFileHint:
    "Tippe, um eine Datei zu wählen (MP4, MP3, MOV, WAV)",
  textLabel: "Füge einen Text ein (Artikel, Songtext, Dialog, Interview…)",
  characters: "Zeichen",
  srtReplaceTitle:
    "SRT/VTT-Datei importieren, um diese Untertitel zu ersetzen",
};

const pt: ShadowCopy["shadow"] = {
  placeTitle: "Shadow um conteúdo",
  placeDescription:
    "Envia um excerto, cola um link ou um texto. Tradução automática, deteção de calão e reprodução sincronizada — sem chave paga.",
  translateTo: "Traduzir para",
  modeLink: "Colar um link",
  modeFile: "Ficheiro",
  modeText: "Texto",
  modeSubs: "Legendas (SRT/VTT)",
  uploadCta: "Enviar ficheiro",
  analyseText: "Analisar o texto",
  textImportedTitle: "Texto importado",
  statusDone: "concluído",
  statusFailed: "falhou",
  translationPending: "Tradução em curso…",
  definition: "Definição",
  slangBadge: "gíria",
  panelLabel: "Legendas sincronizadas",
  gapNotice:
    "Silêncios separam algumas falas — nenhuma linha é mostrada nesses intervalos.",
  adjustedNotice: "Carimbos ajustados para evitar sobreposições.",
  previousLine: "Frase anterior",
  nextLine: "Frase seguinte",
  video: "Vídeo",
  subtitles: "Legendas",
  expressions: "Expressões",
  noSubtitles: "Não há legendas para este conteúdo.",
  pausedBetweenLines: "Pausa entre duas falas.",
  playToFollow: "Reproduza o vídeo — a tradução acompanha o áudio, linha por linha.",
  autoScroll: "Rolagem automática",
  allLines: "Todas as frases",
  showAll: "Mostrar tudo",
  hideAll: "Recolher",
  searchExpressions: "Pesquisar uma expressão…",
  expressionsFound: "{n} expressão(ões)",
  noMatch: "Nenhuma expressão corresponde.",
  addToMemory: "Minha memória",
  added: "«{expr}» adicionado à sua memória",
  already: "Já está na sua memória",
  addFailed: "Não foi possível adicionar esta expressão.",
  fiche: "Ficha",
  flow: "Flow Check",
  translationMissing: "Tradução indisponível",
  qualityOk: "Marcações temporais verificadas: sem sobreposição anormal.",
  qualityAdjusted: "Marcações temporais ajustadas para acompanhar o áudio.",
  loadingMedia: "A carregar o conteúdo…",
  buffering: "A colocar em memória temporária…",
  mediaError: "Reprodução indisponível de momento.",
  fullscreen: "Ecrã inteiro",
  exitFullscreen: "Sair do ecrã inteiro",
  transportPosition: "Posição",
  previousSegment: "Segmento anterior",
  nextSegment: "Segmento seguinte",
  back5: "Retroceder 5 segundos",
  forward5: "Avançar 5 segundos",
  back10: "Retroceder 10 segundos",
  forward10: "Avançar 10 segundos",
  play: "Reproduzir",
  pause: "Pausa",
  unmute: "Ativar som",
  volume: "Volume",
  speed: "Velocidade de reprodução",
  sessionDone: "Sessão de shadowing guardada · +XP",
  done: "Terminar a sessão",
  newMedia: "Novo conteúdo",
  stepPending: "Ligação ou ficheiro adicionado",
  stepTranscript: "Obtenção da letra",
  stepTranslate: "Tradução",
  stepSlang: "Deteção de calão",
  importLinesSynced: "{n} linhas importadas — os tempos do ficheiro são mantidos",
  importLinesUnsynced: "{n} linhas importadas — lidas uma após outra",
  importTruncated: "Apenas as primeiras 5 000 linhas foram mantidas.",
  importUpdated: "{n} linhas importadas — tradução e calão atualizados",
  importFailed: "Importação impossível",
  analyzeFailed: "Análise impossível",
  retranslateFailed: "Retradução impossível",
  targetSameSource:
    "Escolhe um idioma diferente do conteúdo — caso contrário, a coluna da direita seria idêntica à da esquerda.",
  completeTitle: "Concluído! 🎉",
  completeDescription: "{n} subtítulos sincronizados",
  slangCount: "{n} expressão(ões) de calão",
  embedTitle: "Leitor montado ▶",
  embedDescription:
    "Reprodução do TikTok ativa — o TikTok não fornece a letra, por isso o karaoke não é possível aqui.",
  pipelineFailedTitle: "O processamento falhou",
  unknownError: "Erro desconhecido",
  kickOk: "Análise reiniciada",
  kickFailed: "Não foi possível reiniciar",
  mediaSent: "Conteúdo enviado — transcrição local em curso",
  textEmpty: "Cola primeiro um texto para analisar.",
  textSaved: "Texto guardado — a análise começa",
  playbackUnavailable: "Reprodução indisponível de momento.",
  directPlaybackUnavailable: "Reprodução direta indisponível de momento.",
  failureCard: "O processamento falhou: {error}",
  failureUnknown: "erro desconhecido",
  retryInBrowser: "Tentar novamente no navegador",
  transcribing: "A transcrever…",
  linkSavedYt: "Ligação guardada — a obter subtítulos do YouTube",
  linkSavedEmbed: "Ligação guardada — leitor oficial montado",
  directLimited:
    "Reprodução direta limitada — usa «Enviar ficheiro» para a análise completa.",
  sessionFailed: "Sessão não guardada",
  textUnavailable: "Texto indisponível para este conteúdo.",
  fetchFailed: "Obtenção impossível de momento.",
  mediaLangTag: "idioma do conteúdo",
  engineHintLocal: "no teu dispositivo · nada a instalar",
  engineHintAuto: "transcrição · tradução · calão — automáticos",
  textPlaceholder:
    "O texto completo aparece aqui — segmentação, tradução e deteção de calão são automáticas.",
  ytSubsRecovering: "A obter subtítulos do YouTube…",
  slangDetecting: "A detetar calão…",
  sourceVideoSubs: "subtítulos do vídeo",
  sourceWhisperLocal: "transcrição Whisper local (no teu navegador)",
  sourceFasterWhisper: "transcrição faster-whisper (local)",
  sourceAutoTranscript: "transcrição automática do áudio",
  sourcePastedText: "texto importado",
  sourceAudioAnalyzed: "áudio analisado",
  sourceTextSegmented: "Texto segmentado",
  mediaUnavailable: "Conteúdo indisponível.",
  uploadTooLarge:
    "Ficheiro demasiado grande ({mb} MB) — o limite é de 64 MB. Divide o áudio ou converte-o em MP3 e tenta novamente.",
  notMediaFile:
    "«{name}» não é um ficheiro de áudio ou vídeo. Escolhe um MP3, MP4, WAV, MOV…",
  decodeFailed: "«{name}» não pôde ser lido como áudio.",
  decodeFailedHint:
    "Converte-o em MP3 ou WAV, ou importa subtítulos SRT/VTT. Nenhum ficheiro foi enviado.",
  audioTooLong:
    "Áudio demasiado longo ({min} min) — o limite do motor do navegador é de {limit} minutos.",
  videoFileTitle: "Ficheiro de vídeo",
  audioFileTitle: "Ficheiro de áudio",
  translationLocal:
    "Tradução assegurada pelo motor local (nenhum pedido remoto).",
  translationFallback: "Tradução assegurada pelo serviço de recurso.",
  localTranscriptionFailed: "Transcrição local impossível",
  localFailureNote:
    "O ficheiro importado permanece no teu armazenamento KILINGO. Nenhum envio automático para um motor de transcrição do servidor, um worker ou um serviço externo foi acionado após a falha do navegador.",
  chooseAnotherFile: "Escolher outro ficheiro",
  retryProcessing: "Reiniciar o processamento",
  tryAnotherMedia: "Experimentar outro conteúdo",
  noTranscriptNotice:
    "Transcrição indisponível para este conteúdo — o vídeo continua visível acima.",
  rateLimitedHint:
    "É temporário — tenta novamente dentro de um minuto ou usa «Enviar ficheiro», que não é afetado.",
  importSrt: "Importar SRT/VTT",
  timeoutHint:
    "Tenta um conteúdo mais curto (alguns minutos) ou divide-o em vários envios.",
  missingKeyHint:
    "A transcrição automática não está disponível de momento. Tenta mais tarde ou importa um ficheiro que já contenha os seus subtítulos.",
  analyzeAnotherLink: "Analisar outra ligação",
  textClock: "relógio do texto",
  officialPlayer: "Leitor oficial",
  processing: "a processar…",
  detected: "detetado",
  viewStacked: "Mudar para vista empilhada",
  viewSideBySide: "Mudar para vista lado a lado",
  sourceVideoSubsRecovered: "Subtítulos do vídeo obtidos",
  sourceAudioTranscribed: "Áudio transcrito automaticamente",
  stageTranslateLocal: "Tradução local…",
  stagePublish: "Publicação dos subtítulos…",
  uploadInProgress: "A enviar…",
  chooseFileHint: "Toca para escolher um ficheiro (MP4, MP3, MOV, WAV)",
  textLabel: "Cola um texto (artigo, letra, diálogo, entrevista…)",
  characters: "carateres",
  srtReplaceTitle:
    "Importar um ficheiro SRT/VTT para substituir estes subtítulos",
};

const ja: ShadowCopy["shadow"] = {
  placeTitle: "Shadow コンテンツ",
  placeDescription:
    "クリップをアップロードするか、リンクやテキストを貼り付けてください。自動翻訳・スラング検出・同期再生を、有料キーなしで。",
  translateTo: "翻訳先",
  modeLink: "リンクを貼り付け",
  modeFile: "ファイル",
  modeText: "テキスト",
  modeSubs: "字幕（SRT/VTT）",
  uploadCta: "ファイルをアップロード",
  analyseText: "テキストを分析",
  textImportedTitle: "インポートしたテキスト",
  statusDone: "完了",
  statusFailed: "失敗",
  translationPending: "翻訳中…",
  definition: "定義",
  slangBadge: "スラング",
  panelLabel: "同期字幕",
  gapNotice: "セリフの間に無音があります。その間は何も表示されません。",
  adjustedNotice: "重なりを避けるためタイムスタンプを調整しました。",
  previousLine: "前の文",
  nextLine: "次の文",
  video: "動画",
  subtitles: "字幕",
  expressions: "表現",
  noSubtitles: "このメディアには字幕がありません。",
  pausedBetweenLines: "セリフの間で一時停止しています。",
  playToFollow: "動画を再生してください — 翻訳が音声に合わせて一行ずつ進みます。",
  autoScroll: "自動スクロール",
  allLines: "すべての文",
  showAll: "すべて表示",
  hideAll: "折りたたむ",
  searchExpressions: "表現を検索…",
  expressionsFound: "{n} 件の表現",
  noMatch: "一致する表現はありません。",
  addToMemory: "マイメモリー",
  added: "「{expr}」をメモリーに追加しました",
  already: "すでにメモリーにあります",
  addFailed: "この表現を追加できませんでした。",
  fiche: "詳細",
  flow: "Flow Check",
  translationMissing: "翻訳は利用できません",
  qualityOk: "タイムスタンプを確認済み：異常な重なりはありません。",
  qualityAdjusted: "音声に合わせてタイムスタンプを調整しました。",
  loadingMedia: "メディアを読み込み中…",
  buffering: "バッファリング中…",
  mediaError: "現在再生できません。",
  fullscreen: "全画面",
  exitFullscreen: "全画面を終了",
  transportPosition: "位置",
  previousSegment: "前のセグメント",
  nextSegment: "次のセグメント",
  back5: "5秒戻る",
  forward5: "5秒進む",
  back10: "10秒戻る",
  forward10: "10秒進む",
  play: "再生",
  pause: "一時停止",
  unmute: "ミュート解除",
  volume: "音量",
  speed: "再生速度",
  sessionDone: "シャドーイングを保存しました · +XP",
  done: "セッションを終了",
  newMedia: "新しいメディア",
  stepPending: "リンクまたはファイルを追加しました",
  stepTranscript: "歌詞を取得中",
  stepTranslate: "翻訳",
  stepSlang: "スラング検出",
  importLinesSynced: "{n} 行を読み込みました — ファイルのタイミングを保持します",
  importLinesUnsynced: "{n} 行を読み込みました — 順番に読み上げます",
  importTruncated: "最初の 5,000 行のみ保持しました。",
  importUpdated: "{n} 行を読み込みました — 翻訳とスラングを更新しました",
  importFailed: "インポートできません",
  analyzeFailed: "分析できません",
  retranslateFailed: "再翻訳できません",
  targetSameSource:
    "メディアと違う言語を選んでください。同じだと右の列が左と同じになります。",
  completeTitle: "完了！🎉",
  completeDescription: "{n} 件の字幕を同期しました",
  slangCount: "{n} 件のスラング表現",
  embedTitle: "プレーヤーを表示 ▶",
  embedDescription:
    "TikTok の再生中です — TikTok は歌詞を提供しないため、ここではカラオケはできません。",
  pipelineFailedTitle: "処理に失敗しました",
  unknownError: "不明なエラー",
  kickOk: "分析を再開しました",
  kickFailed: "再開できません",
  mediaSent: "メディアを送信しました — ローカル文字起こし中",
  textEmpty: "まず分析するテキストを貼り付けてください。",
  textSaved: "テキストを保存しました — 分析を開始します",
  playbackUnavailable: "現在再生できません。",
  directPlaybackUnavailable: "現在、直接再生できません。",
  failureCard: "処理に失敗しました：{error}",
  failureUnknown: "不明なエラー",
  retryInBrowser: "ブラウザで再試行",
  transcribing: "文字起こし中…",
  linkSavedYt: "リンクを保存しました — YouTube 字幕を取得中",
  linkSavedEmbed: "リンクを保存しました — 公式プレーヤーを表示",
  directLimited:
    "直接再生は制限されています — 完全な分析には「ファイルをアップロード」を使ってください。",
  sessionFailed: "セッションを保存できませんでした",
  textUnavailable: "このコンテンツのテキストは利用できません。",
  fetchFailed: "現在取得できません。",
  mediaLangTag: "メディアの言語",
  engineHintLocal: "端末内で完結 · インストール不要",
  engineHintAuto: "文字起こし · 翻訳 · スラング — 自動",
  textPlaceholder:
    "全文がここに表示されます — 分割・翻訳・スラング検出は自動です。",
  ytSubsRecovering: "YouTube 字幕を取得中…",
  slangDetecting: "スラングを検出中…",
  sourceVideoSubs: "動画の字幕",
  sourceWhisperLocal: "ローカル Whisper 文字起こし（ブラウザ内）",
  sourceFasterWhisper: "faster-whisper 文字起こし（ローカル）",
  sourceAutoTranscript: "音声の自動文字起こし",
  sourcePastedText: "インポートしたテキスト",
  sourceAudioAnalyzed: "音声を分析済み",
  sourceTextSegmented: "分割済みテキスト",
  mediaUnavailable: "メディアを利用できません。",
  uploadTooLarge:
    "ファイルが大きすぎます（{mb} MB）— 上限は 64 MB です。音声を分割するか MP3 に変換して再試行してください。",
  notMediaFile:
    "「{name}」は音声・動画ファイルではありません。MP3、MP4、WAV、MOV を選んでください…",
  decodeFailed: "「{name}」を音声として読み取れませんでした。",
  decodeFailedHint:
    "MP3 または WAV に変換するか、SRT/VTT 字幕をインポートしてください。ファイルはアップロードされていません。",
  audioTooLong:
    "音声が長すぎます（{min} 分）— ブラウザエンジンの上限は {limit} 分です。",
  videoFileTitle: "動画ファイル",
  audioFileTitle: "音声ファイル",
  translationLocal: "ローカルエンジンによる翻訳（リモート通信なし）。",
  translationFallback: "代替サービスによる翻訳。",
  localTranscriptionFailed: "ローカル文字起こしができません",
  localFailureNote:
    "インポートしたファイルは KILINGO のストレージに残ります。ブラウザでの失敗後、サーバーの文字起こしエンジン、worker、外部サービスへの自動送信は行われていません。",
  chooseAnotherFile: "別のファイルを選ぶ",
  retryProcessing: "処理をやり直す",
  tryAnotherMedia: "別のメディアを試す",
  noTranscriptNotice:
    "このコンテンツの文字起こしは利用できません — 動画は上で再生できます。",
  rateLimitedHint:
    "一時的なものです — 1 分後に再試行するか、影響を受けない「ファイルをアップロード」を直接使ってください。",
  importSrt: "SRT/VTT をインポート",
  timeoutHint:
    "より短いメディア（数分）を試すか、複数回に分けてアップロードしてください。",
  missingKeyHint:
    "自動文字起こしは現在利用できません。後で再試行するか、字幕を含むファイルをインポートしてください。",
  analyzeAnotherLink: "別のリンクを分析",
  textClock: "テキスト時計",
  officialPlayer: "公式プレーヤー",
  processing: "処理中…",
  detected: "を検出しました",
  viewStacked: "積み重ね表示に切り替え",
  viewSideBySide: "並列表示に切り替え",
  sourceVideoSubsRecovered: "動画の字幕を取得しました",
  sourceAudioTranscribed: "音声を自動で文字起こししました",
  stageTranslateLocal: "ローカル翻訳…",
  stagePublish: "字幕を公開中…",
  uploadInProgress: "アップロード中…",
  chooseFileHint: "クリックしてファイルを選択（MP4、MP3、MOV、WAV）",
  textLabel: "テキストを貼り付け（記事・歌詞・会話・インタビュー…）",
  characters: "文字",
  srtReplaceTitle:
    "これらの字幕を置き換える SRT/VTT ファイルをインポート",
};

const BY_LANG: Record<string, ShadowCopy["shadow"]> = {
  fr,
  en,
  es,
  zh,
  ar,
  ru,
  de,
  pt,
  ja,
};

/** Une phrase d'attente bornée — l'écran de démarrage ne tourne pas muet. */
const SLOW_HINT: Record<string, string> = {
  fr: "Si rien ne change après {s} s, une option de réessai apparaîtra.",
  en: "If nothing changes after {s} s, a retry option will appear.",
  es: "Si nada cambia tras {s} s, aparecerá una opción para reintentar.",
  zh: "如果 {s} 秒后仍无变化，将出现重试选项。",
  ar: "إذا لم يتغير شيء بعد {s} ثانية، فستظهر خيار إعادة المحاولة.",
  ru: "Если через {s} с ничего не изменится, появится кнопка повтора.",
  de: "Ändert sich nach {s} s nichts, erscheint eine Wiederholen-Option.",
  pt: "Se nada mudar após {s} s, aparecerá uma opção de repetir.",
  ja: "{s} 秒経っても変わらない場合は、再試行ボタンが表示されます。",
};

export function getShadowCopy(lang: string): ShadowCopy | undefined {
  const copy = BY_LANG[lang];
  if (!copy) return undefined;
  return {
    shadow: copy,
    boot: { slowHint: SLOW_HINT[lang] ?? SLOW_HINT.fr },
  };
}
