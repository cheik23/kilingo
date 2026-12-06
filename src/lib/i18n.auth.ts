/* Copie de la page de connexion.

   /auth est le premier écran après la porte de langue : le laisser en
   français contredisait immédiatement la promesse « utiliser Kɪ́LINGO dans
   cette langue ». Les quinze langues d'interface sont couvertes ; aucune
   page ne mélange plus le français et une autre langue au milieu d'un même
   parcours.

   Aucune valeur dynamique n'est interpolée ici : l'e-mail est rendu comme
   élément à part dans le composant, et les messages d'erreur sont choisis
   par `authErrorMessage`. */

export type AuthCopy = {
  title: string;
  subtitle: string;
  emailLabel: string;
  sendCode: string;
  or: string;
  continueGuest: string;
  checkMailTitle: string;
  codeSentTo: string;
  verifying: string;
  verifyCode: string;
  otherEmail: string;
  backHome: string;
  guestFailed: string;
  invalidCode: string;
  unavailable: string;
  rateLimited: string;
  timeout: string;
  sendFailed: string;
};

const FR: AuthCopy = {
  title: "Entre dans le mouvement",
  subtitle: "Ta progression, ta mémoire et tes contenus t'attendent.",
  emailLabel: "Email",
  sendCode: "Recevoir mon code",
  or: "ou",
  continueGuest: "Continuer en invité",
  checkMailTitle: "Vérifie ta boîte mail",
  codeSentTo: "Code envoyé à",
  verifying: "Vérification…",
  verifyCode: "Vérifier le code",
  otherEmail: "Utiliser une autre adresse",
  backHome: "← Retour à l'accueil",
  guestFailed:
    "Connexion invité impossible pour le moment. Réessaie dans un instant.",
  invalidCode: "Le code de vérification est incorrect.",
  unavailable: "Connexion momentanément indisponible. Réessaie dans un instant.",
  rateLimited:
    "Trop de demandes de code. Patiente une minute avant de réessayer.",
  timeout: "Le serveur met trop de temps à répondre. Réessaie dans un instant.",
  sendFailed: "Impossible d'envoyer le code. Réessaie dans un instant.",
};

const EN: AuthCopy = {
  title: "Step into the movement",
  subtitle: "Your progress, your memory and your content are waiting.",
  emailLabel: "Email",
  sendCode: "Send my code",
  or: "or",
  continueGuest: "Continue as guest",
  checkMailTitle: "Check your inbox",
  codeSentTo: "Code sent to",
  verifying: "Verifying…",
  verifyCode: "Verify code",
  otherEmail: "Use another address",
  backHome: "← Back to home",
  guestFailed: "Guest sign-in is unavailable right now. Try again in a moment.",
  invalidCode: "The verification code is incorrect.",
  unavailable: "Sign-in is temporarily unavailable. Try again in a moment.",
  rateLimited: "Too many code requests. Wait a minute before trying again.",
  timeout: "The server is taking too long to respond. Try again in a moment.",
  sendFailed: "Could not send the code. Try again in a moment.",
};

const ES: AuthCopy = {
  title: "Entra en el movimiento",
  subtitle: "Tu progreso, tu memoria y tus contenidos te esperan.",
  emailLabel: "Correo electrónico",
  sendCode: "Recibir mi código",
  or: "o",
  continueGuest: "Continuar como invitado",
  checkMailTitle: "Revisa tu correo",
  codeSentTo: "Código enviado a",
  verifying: "Verificando…",
  verifyCode: "Verificar el código",
  otherEmail: "Usar otra dirección",
  backHome: "← Volver al inicio",
  guestFailed:
    "No se pudo iniciar sesión como invitado. Inténtalo de nuevo en un momento.",
  invalidCode: "El código de verificación es incorrecto.",
  unavailable:
    "El inicio de sesión no está disponible temporalmente. Inténtalo de nuevo en un momento.",
  rateLimited:
    "Demasiadas solicitudes de código. Espera un minuto antes de reintentar.",
  timeout:
    "El servidor tarda demasiado en responder. Inténtalo de nuevo en un momento.",
  sendFailed:
    "No se pudo enviar el código. Inténtalo de nuevo en un momento.",
};

const DE: AuthCopy = {
  title: "Tritt in die Bewegung ein",
  subtitle: "Dein Fortschritt, dein Gedächtnis und deine Inhalte warten auf dich.",
  emailLabel: "E-Mail",
  sendCode: "Meinen Code erhalten",
  or: "oder",
  continueGuest: "Als Gast fortfahren",
  checkMailTitle: "Prüfe dein Postfach",
  codeSentTo: "Code gesendet an",
  verifying: "Wird geprüft…",
  verifyCode: "Code bestätigen",
  otherEmail: "Andere Adresse verwenden",
  backHome: "← Zurück zur Startseite",
  guestFailed:
    "Gastanmeldung ist gerade nicht möglich. Versuche es gleich noch einmal.",
  invalidCode: "Der Bestätigungscode ist falsch.",
  unavailable:
    "Anmeldung ist vorübergehend nicht verfügbar. Versuche es gleich noch einmal.",
  rateLimited:
    "Zu viele Codeanfragen. Warte eine Minute, bevor du es erneut versuchst.",
  timeout: "Der Server braucht zu lange. Versuche es gleich noch einmal.",
  sendFailed:
    "Der Code konnte nicht gesendet werden. Versuche es gleich noch einmal.",
};

const PT: AuthCopy = {
  title: "Entra no movimento",
  subtitle: "O teu progresso, a tua memória e os teus conteúdos esperam por ti.",
  emailLabel: "E-mail",
  sendCode: "Receber o meu código",
  or: "ou",
  continueGuest: "Continuar como convidado",
  checkMailTitle: "Verifica o teu e-mail",
  codeSentTo: "Código enviado para",
  verifying: "A verificar…",
  verifyCode: "Verificar o código",
  otherEmail: "Usar outro endereço",
  backHome: "← Voltar ao início",
  guestFailed:
    "Não foi possível entrar como convidado. Tenta novamente daqui a pouco.",
  invalidCode: "O código de verificação está incorreto.",
  unavailable:
    "O início de sessão está temporariamente indisponível. Tenta novamente daqui a pouco.",
  rateLimited:
    "Demasiados pedidos de código. Espera um minuto antes de tentar novamente.",
  timeout: "O servidor está a demorar demasiado. Tenta novamente daqui a pouco.",
  sendFailed: "Não foi possível enviar o código. Tenta novamente daqui a pouco.",
};

const JA: AuthCopy = {
  title: "動きの中へ",
  subtitle: "あなたの進歩、記憶、コンテンツが待っています。",
  emailLabel: "メールアドレス",
  sendCode: "コードを受け取る",
  or: "または",
  continueGuest: "ゲストとして続ける",
  checkMailTitle: "メールを確認",
  codeSentTo: "コードの送信先",
  verifying: "確認中…",
  verifyCode: "コードを確認",
  otherEmail: "別のアドレスを使う",
  backHome: "← ホームに戻る",
  guestFailed:
    "ゲストログインは現在できません。少ししてからもう一度お試しください。",
  invalidCode: "確認コードが正しくありません。",
  unavailable:
    "ログインは一時的に利用できません。少ししてからもう一度お試しください。",
  rateLimited:
    "コードのリクエストが多すぎます。1分待ってから再試行してください。",
  timeout:
    "サーバーの応答に時間がかかっています。少ししてからもう一度お試しください。",
  sendFailed:
    "コードを送信できませんでした。少ししてからもう一度お試しください。",
};

const ZH: AuthCopy = {
  title: "加入这场运动",
  subtitle: "你的进度、记忆和内容都在等你。",
  emailLabel: "邮箱",
  sendCode: "获取我的验证码",
  or: "或",
  continueGuest: "以访客身份继续",
  checkMailTitle: "查看你的邮箱",
  codeSentTo: "验证码已发送至",
  verifying: "验证中…",
  verifyCode: "验证验证码",
  otherEmail: "使用其他邮箱",
  backHome: "← 返回首页",
  guestFailed: "访客登录暂时不可用。请稍后再试。",
  invalidCode: "验证码不正确。",
  unavailable: "登录暂时不可用。请稍后再试。",
  rateLimited: "验证码请求过多。请等待一分钟后再试。",
  timeout: "服务器响应时间过长。请稍后再试。",
  sendFailed: "无法发送验证码。请稍后再试。",
};

const AR: AuthCopy = {
  title: "ادخل إلى الحركة",
  subtitle: "تقدمك وذاكرتك ومحتواك في انتظارك.",
  emailLabel: "البريد الإلكتروني",
  sendCode: "استلم رمزي",
  or: "أو",
  continueGuest: "المتابعة كضيف",
  checkMailTitle: "تحقق من بريدك",
  codeSentTo: "أُرسل الرمز إلى",
  verifying: "جارٍ التحقق…",
  verifyCode: "تحقق من الرمز",
  otherEmail: "استخدام عنوان آخر",
  backHome: "← العودة إلى الرئيسية",
  guestFailed: "تعذّر الدخول كضيف الآن. أعد المحاولة بعد قليل.",
  invalidCode: "رمز التحقق غير صحيح.",
  unavailable: "تسجيل الدخول غير متاح مؤقتًا. أعد المحاولة بعد قليل.",
  rateLimited: "طلبات الرمز كثيرة جدًا. انتظر دقيقة قبل المحاولة مجددًا.",
  timeout: "يستغرق الخادم وقتًا طويلًا للرد. أعد المحاولة بعد قليل.",
  sendFailed: "تعذّر إرسال الرمز. أعد المحاولة بعد قليل.",
};

const RU: AuthCopy = {
  title: "Войди в движение",
  subtitle: "Твой прогресс, твоя память и твои материалы ждут тебя.",
  emailLabel: "Эл. почта",
  sendCode: "Получить код",
  or: "или",
  continueGuest: "Продолжить как гость",
  checkMailTitle: "Проверь почту",
  codeSentTo: "Код отправлен на",
  verifying: "Проверка…",
  verifyCode: "Проверить код",
  otherEmail: "Использовать другой адрес",
  backHome: "← На главную",
  guestFailed:
    "Гостевой вход сейчас недоступен. Повтори попытку через мгновение.",
  invalidCode: "Неверный код подтверждения.",
  unavailable:
    "Вход временно недоступен. Повтори попытку через мгновение.",
  rateLimited: "Слишком много запросов кода. Подожди минуту перед повтором.",
  timeout: "Сервер слишком долго отвечает. Повтори попытку через мгновение.",
  sendFailed: "Не удалось отправить код. Повтори попытку через мгновение.",
};

const SW: AuthCopy = {
  title: "Ingia kwenye harakati",
  subtitle: "Maendeleo yako, kumbukumbu yako na maudhui yako yanakungoja.",
  emailLabel: "Barua pepe",
  sendCode: "Pokea msimbo wangu",
  or: "Au",
  continueGuest: "Endelea kama mgeni",
  checkMailTitle: "Angalia kisanduku chako cha barua",
  codeSentTo: "Msimbo umetumwa kwa",
  verifying: "Uthibitishaji…",
  verifyCode: "Angalia msimbo",
  otherEmail: "Tumia anwani nyingine",
  backHome: "← Rudi nyumbani",
  guestFailed: "Kuingia kwa mgeni hakuwezekani kwa sasa. Jaribu tena baada ya muda mfupi.",
  invalidCode: "Msimbo wa kuthibitisha si sahihi.",
  unavailable: "Muunganisho haupatikani kwa sasa. Jaribu tena baada ya muda mfupi.",
  rateLimited: "Maombi mengi ya msimbo. Subiri kidogo kabla ya kujaribu tena.",
  timeout: "Seva inachukua muda mrefu sana kujibu. Jaribu tena baada ya muda mfupi.",
  sendFailed: "Imeshindwa kutuma msimbo. Jaribu tena baada ya muda mfupi.",
};

const LN: AuthCopy = {
  title: "Kota na mouvema ya Kɪ́LINGO",
  subtitle: "Progrès na yo, bokundoli na yo mpe makambo na yo ezali kozela yo.",
  emailLabel: "E-mail",
  sendCode: "Zwa code na ngai",
  or: "to",
  continueGuest: "Koba lokola mopaya",
  checkMailTitle: "Tala boîte mail na yo",
  codeSentTo: "Code etindami na",
  verifying: "Kotala…",
  verifyCode: "Tala code",
  otherEmail: "Salela adresi mosusu",
  backHome: "← Zonga na ndako",
  guestFailed: "Kokota lokola mopaya ekoki te lelo. Meká lisusu na mwa ntango moke.",
  invalidCode: "Code ya kotala ezali malamu te.",
  unavailable: "Kokota ekoki te mpo na mwa ntango. Meká lisusu na mwa ntango moke.",
  rateLimited: "Ba demandes ya code ebele mingi. Zela mwa moke liboso ya komeka lisusu.",
  timeout: "Serveur ezwaka ntango molai mingi mpo na koyanola. Meká lisusu na mwa ntango moke.",
  sendFailed: "Ekoki te kotinda code. Meká lisusu na mwa ntango moke.",
};

const HA: AuthCopy = {
  title: "Shiga cikin motsi",
  subtitle: "Ci gaban ku, ƙwaƙwalwar ajiyar ku da abun ciki suna jiran ku.",
  emailLabel: "Imel",
  sendCode: "Karɓi lambar ta",
  or: "Ko kuma",
  continueGuest: "Ci gaba a matsayin bako",
  checkMailTitle: "Duba akwatin saƙonku",
  codeSentTo: "An aika lambar zuwa",
  verifying: "Tabbatarwa…",
  verifyCode: "Duba lambar",
  otherEmail: "Yi amfani da wani adireshi",
  backHome: "← Komawa gida",
  guestFailed: "Shiga baƙo ba zai yiwu ba a halin yanzu. A sake gwadawa nan da wani lokaci.",
  invalidCode: "Lambar tabbatarwa ba daidai ba ce.",
  unavailable: "Ba a samun haɗin ɗan lokaci. A sake gwadawa nan da wani lokaci.",
  rateLimited: "Buƙatun lamba da yawa. Jira minti ɗaya kafin a sake gwadawa.",
  timeout: "Sabar tana ɗaukar dogon lokaci don amsawa. A sake gwadawa nan da wani lokaci.",
  sendFailed: "An kasa aika lamba. A sake gwadawa nan da wani lokaci.",
};

const YO: AuthCopy = {
  title: "Wọle si ìṣípọ̀pọ̀",
  subtitle: "Ìlọsíwájú rẹ, ìrántí rẹ àti àkóónú rẹ ń dúró de ọ.",
  emailLabel: "Ímeèlì",
  sendCode: "Gbà kóòdù mi",
  or: "Tàbí",
  continueGuest: "Tẹ̀síwájú gẹ́gẹ́ bí àlejò",
  checkMailTitle: "Ṣàyẹ̀wò àpótí ímeèlì rẹ",
  codeSentTo: "Kóòdù ránṣẹ́ sí",
  verifying: "Ìmúdájú…",
  verifyCode: "Ṣàyẹ̀wò kóòdù",
  otherEmail: "Lo àdírẹ́sì mìíràn",
  backHome: "← Padà sí ilé",
  guestFailed: "Ìwọlé àlejò kò ṣeé ṣe ní báyìí. Gbìyànjú lẹ́ẹ̀kan sí i.",
  invalidCode: "Kóòdù ìmúdájú kò tọ̀nà.",
  unavailable: "Ìsopọ̀ kò sí fún ìgbà díẹ̀. Gbìyànjú lẹ́ẹ̀kan sí i.",
  rateLimited: "Ìbéèrè kóòdù pọ̀ jù. Dúró ìṣẹ́jú kan ṣáájú ìgbìyànjú mìíràn.",
  timeout: "Olùpín ń gba àkókò púpọ̀ láti dáhùn. Gbìyànjú lẹ́ẹ̀kan sí i.",
  sendFailed: "Kò lè fi kóòdù ránṣẹ́. Gbìyànjú lẹ́ẹ̀kan sí i.",
};

const ZU: AuthCopy = {
  title: "Ngena ekuhambeni",
  subtitle: "Inqubekelaphambili yakho, inkumbulo yakho nokuqukethwe kwakho kukulindile.",
  emailLabel: "I-imeyili",
  sendCode: "Thola ikhodi yami",
  or: "Noma",
  continueGuest: "Qhubeka njengesivakashi",
  checkMailTitle: "Hlola ibhokisi lakho lemeyili",
  codeSentTo: "Ikhodi ithunyelwe ku",
  verifying: "Ukuqinisekisa…",
  verifyCode: "Hlola ikhodi",
  otherEmail: "Sebenzisa elinye ikheli",
  backHome: "← Emuva ekhaya",
  guestFailed: "Ukungena kwesivakashi akunakwenzeka okwamanje. Zama futhi ngemva kwesikhashana.",
  invalidCode: "Ikhodi yokuqinisekisa ayilungile.",
  unavailable: "Uxhumano alutholakali okwesikhashana. Zama futhi ngemva kwesikhashana.",
  rateLimited: "Izicelo zekhodi eziningi kakhulu. Linda kancane ngaphambi kokuzama futhi.",
  timeout: "Iseva ithatha isikhathi eside kakhulu ukuphendula. Zama futhi ngemva kwesikhashana.",
  sendFailed: "Ayikwazi ukuthumela ikhodi. Zama futhi ngemva kwesikhashana.",
};

const WO: AuthCopy = {
  title: "Duggal ci fenomen bi",
  subtitle: "Sa yokkute, sa fàttaliku ak sa ëmbiit ñu ngi lay xaar.",
  emailLabel: "E-mail",
  sendCode: "Jot sama kode",
  or: "Wala",
  continueGuest: "Wéyal nekk gan",
  checkMailTitle: "Saytu sa boîte mail",
  codeSentTo: "Kode bi ñu yónnee ci",
  verifying: "Saytu…",
  verifyCode: "Saytu kode bi",
  otherEmail: "Jëfandikool beneen adres",
  backHome: "← Dellu ci kër ga",
  guestFailed: "Duggal gu ñu bokk mënatul am ci jamono jii. Jéemaat ci diir bu gàtt.",
  invalidCode: "Kode bi firnde bi jubul.",
  unavailable: "Duggal bi amul ci diir bu gàtt. Jéemaat ci diir bu gàtt.",
  rateLimited: "Laajte kode yu bari lool. Xaaral tuuti balaa ngay jéemaat.",
  timeout: "Serveur bi mingi yàgg lool ngir tontu. Jéemaat ci diir bu gàtt.",
  sendFailed: "Mënu ñu yónnee kode. Jéemaat ci diir bu gàtt.",
};

const COPIES: Record<string, AuthCopy> = {
  fr: FR,
  en: EN,
  es: ES,
  de: DE,
  pt: PT,
  ja: JA,
  zh: ZH,
  ar: AR,
  ru: RU,
  sw: SW,
  ln: LN,
  ha: HA,
  yo: YO,
  zu: ZU,
  wo: WO,
};

/** Copie de /auth ; repli français pour les langues sans bloc dédié. */
export function getAuthCopy(lang: string): AuthCopy {
  return COPIES[lang] ?? FR;
}

export const AUTH_LANGS = Object.keys(COPIES);
