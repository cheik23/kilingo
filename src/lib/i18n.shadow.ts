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
    volume: string;
    speed: string;
    sessionDone: string;
    done: string;
    newMedia: string;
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
  volume: "Volume",
  speed: "Vitesse de lecture",
  sessionDone: "Session shadowing enregistrée · +XP",
  done: "Terminer la session",
  newMedia: "Nouveau média",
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
  volume: "Volume",
  speed: "Playback speed",
  sessionDone: "Shadowing session saved · +XP",
  done: "End session",
  newMedia: "New media",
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
  volume: "Volumen",
  speed: "Velocidad de reproducción",
  sessionDone: "Sesión de shadowing guardada · +XP",
  done: "Terminar la sesión",
  newMedia: "Nuevo contenido",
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
  volume: "音量",
  speed: "播放速度",
  sessionDone: "跟读练习已保存 · +XP",
  done: "结束练习",
  newMedia: "新媒体",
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
  volume: "مستوى الصوت",
  speed: "سرعة التشغيل",
  sessionDone: "تم حفظ جلسة التكرار · +XP",
  done: "إنهاء الجلسة",
  newMedia: "محتوى جديد",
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
  volume: "Громкость",
  speed: "Скорость воспроизведения",
  sessionDone: "Сессия шэдоуинга сохранена · +XP",
  done: "Завершить сессию",
  newMedia: "Новый материал",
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
  volume: "Lautstärke",
  speed: "Wiedergabegeschwindigkeit",
  sessionDone: "Shadowing-Sitzung gespeichert · +XP",
  done: "Sitzung beenden",
  newMedia: "Neues Medium",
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
  volume: "Volume",
  speed: "Velocidade de reprodução",
  sessionDone: "Sessão de shadowing guardada · +XP",
  done: "Terminar a sessão",
  newMedia: "Novo conteúdo",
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
  volume: "音量",
  speed: "再生速度",
  sessionDone: "シャドーイングを保存しました · +XP",
  done: "セッションを終了",
  newMedia: "新しいメディア",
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
