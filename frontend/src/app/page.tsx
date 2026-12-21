"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "../lib/api";

type Account = {
  user: { display_name: string; email: string; role_type: string; cycle: string; grade: string; subject: string };
  subscription_status: string;
  credits_remaining: number;
  trial_ends_at: string | null;
  referral_code: string;
  referrals_pending: number;
  referrals_qualified: number;
};

type Language = "fr" | "ar" | "en";

const translations: Record<Language, {
  brand: string;
  tagline: string;
  privacy: string;
  eyebrow: string;
  headline: string;
  headlineEmphasis: string;
  lead: string;
  account: string;
  welcome: string;
  logout: string;
  balance: string;
  subscription: string;
  referrals: string;
  role: string;
  teacher: string;
  professor: string;
  invitation: string;
  pending: string;
  startFree: string;
  welcomeBack: string;
  createSpace: string;
  login: string;
  secureAccount: string;
  displayName: string;
  displayNamePlaceholder: string;
  cycle: string;
  primary: string;
  middle: string;
  secondary: string;
  university: string;
  grade: string;
  gradePlaceholder: string;
  subject: string;
  subjectPlaceholder: string;
  referralCode: string;
  email: string;
  password: string;
  passwordHint: string;
  createAccount: string;
  signIn: string;
  haveAccount: string;
  needAccount: string;
  footer: string;
  serverError: string;
  accountError: string;
  connectionError: string;
  logoutMessage: string;
  language: string;
  selectGrade: string;
  selectSubject: string;
  other: string;
}> = {
  fr: {
    brand: "Compagnon pédagogique",
    tagline: "Plateforme pédagogique tunisienne",
    privacy: "Vos données restent privées",
    eyebrow: "Un espace de travail pédagogique complet",
    headline: "Chaque jour de classe,",
    headlineEmphasis: "votre compagnon est là.",
    lead: "Préparez vos cours, activités et évaluations dans un espace privé, adapté à votre fonction et aux programmes tunisiens.",
    account: "Espace du compte",
    welcome: "Bienvenue",
    logout: "Se déconnecter",
    balance: "Crédits disponibles",
    subscription: "Abonnement",
    referrals: "Parrainages qualifiés",
    role: "Fonction",
    teacher: "Instituteur",
    professor: "Professeur",
    invitation: "Code de parrainage",
    pending: "En attente",
    startFree: "Commencez gratuitement",
    welcomeBack: "Ravi de vous revoir",
    createSpace: "Créer votre espace",
    login: "Connexion",
    secureAccount: "01 / Compte sécurisé",
    displayName: "Nom affiché",
    displayNamePlaceholder: "Le nom que vous souhaitez utiliser",
    cycle: "Cycle",
    primary: "Primaire",
    middle: "Collège",
    secondary: "Secondaire",
    university: "Université",
    grade: "Niveau",
    gradePlaceholder: "Ex. : sixième année",
    subject: "Matière",
    subjectPlaceholder: "Ex. : mathématiques",
    referralCode: "Code de parrainage (facultatif)",
    email: "Adresse e-mail",
    password: "Mot de passe",
    passwordHint: "12 caractères minimum",
    createAccount: "Créer un compte",
    signIn: "Se connecter",
    haveAccount: "Vous avez déjà un compte ? Connectez-vous",
    needAccount: "Nouveau ? Créez un compte",
    footer: "Les contenus générés sont des brouillons à vérifier. N’ajoutez pas de données personnelles concernant des élèves ou des mineurs.",
    serverError: "Le serveur a renvoyé une erreur (HTTP {status}). Référence : {requestId}",
    accountError: "Connexion réussie, mais le compte n’a pas pu être chargé.",
    connectionError: "Impossible de joindre le serveur. Vérifiez qu’il est démarré puis réessayez.",
    logoutMessage: "Vous êtes déconnecté(e).",
    language: "Langue",
    selectGrade: "Choisir un niveau",
    selectSubject: "Choisir une matière",
    other: "Autre",
  },
  ar: {
    brand: "رفيق المعلّم والأستاذ",
    tagline: "منصّة بيداغوجية تونسية",
    privacy: "بياناتك خاصة وآمنة",
    eyebrow: "فضاء عمل تربوي متكامل",
    headline: "كل يوم دراسي،",
    headlineEmphasis: "رفيقك حاضر.",
    lead: "حضّر دروسك وأنشطتك وتقييماتك في مساحة خاصة بك، ملائمة لرتبتك وبرامج التعليم في تونس.",
    account: "فضاء الحساب",
    welcome: "أهلاً",
    logout: "تسجيل الخروج",
    balance: "الرصيد المتاح",
    subscription: "نوع الاشتراك",
    referrals: "الإحالات المؤهلة",
    role: "الرتبة",
    teacher: "معلّم",
    professor: "أستاذ",
    invitation: "رمز الدعوة",
    pending: "قيد الانتظار",
    startFree: "ابدأ مجاناً",
    welcomeBack: "مرحباً بعودتك",
    createSpace: "أنشئ فضاءك",
    login: "تسجيل الدخول",
    secureAccount: "01 / حساب آمن",
    displayName: "الاسم الظاهر",
    displayNamePlaceholder: "الاسم الذي تفضّل استخدامه",
    cycle: "السلك",
    primary: "ابتدائي",
    middle: "إعدادي",
    secondary: "ثانوي",
    university: "جامعي",
    grade: "المستوى",
    gradePlaceholder: "مثال: السادسة",
    subject: "المادة",
    subjectPlaceholder: "مثال: رياضيات",
    referralCode: "رمز دعوة (اختياري)",
    email: "البريد الإلكتروني",
    password: "كلمة المرور",
    passwordHint: "12 حرفاً على الأقل",
    createAccount: "إنشاء الحساب",
    signIn: "الدخول الآمن",
    haveAccount: "لديك حساب؟ سجّل الدخول",
    needAccount: "مستخدم جديد؟ أنشئ حساباً",
    footer: "التوليدات مسودّات قابلة للمراجعة. لا تُدخل بيانات شخصية عن التلاميذ أو القُصّر.",
    serverError: "أعاد الخادم خطأ (HTTP {status}). رقم المرجع: {requestId}",
    accountError: "تم تسجيل الدخول، لكن تعذّر تحميل الحساب.",
    connectionError: "تعذّر الاتصال بالخادم. تحقق من تشغيل الخدمة وحاول مجدداً.",
    logoutMessage: "تم تسجيل الخروج.",
    language: "اللغة",
    selectGrade: "اختر المستوى",
    selectSubject: "اختر المادة",
    other: "أخرى",
  },
  en: {
    brand: "Teacher's Pedagogical Companion",
    tagline: "A Tunisian educational platform",
    privacy: "Your data stays private",
    eyebrow: "A complete teaching workspace",
    headline: "Every school day,",
    headlineEmphasis: "your companion is here.",
    lead: "Prepare lessons, activities, and assessments in your own private space, tailored to your role and Tunisia's curriculum.",
    account: "Your account",
    welcome: "Welcome",
    logout: "Sign out",
    balance: "Available credits",
    subscription: "Subscription",
    referrals: "Qualified referrals",
    role: "Role",
    teacher: "Primary teacher",
    professor: "Teacher",
    invitation: "Referral code",
    pending: "Pending",
    startFree: "Get started for free",
    welcomeBack: "Welcome back",
    createSpace: "Create your account",
    login: "Sign in",
    secureAccount: "01 / Secure account",
    displayName: "Display name",
    displayNamePlaceholder: "The name you'd like to use",
    cycle: "Teaching cycle",
    primary: "Primary",
    middle: "Middle school",
    secondary: "Secondary",
    university: "University",
    grade: "Grade",
    gradePlaceholder: "For example: sixth grade",
    subject: "Subject",
    subjectPlaceholder: "For example: mathematics",
    referralCode: "Referral code (optional)",
    email: "Email address",
    password: "Password",
    passwordHint: "At least 12 characters",
    createAccount: "Create account",
    signIn: "Sign in securely",
    haveAccount: "Already have an account? Sign in",
    needAccount: "New here? Create an account",
    footer: "Generated content is a draft and must be reviewed. Do not enter personal information about pupils or minors.",
    serverError: "The server returned an error (HTTP {status}). Reference: {requestId}",
    accountError: "Signed in, but we couldn't load your account.",
    connectionError: "Couldn't connect to the server. Check that it is running and try again.",
    logoutMessage: "You have signed out.",
    language: "Language",
    selectGrade: "Select a grade",
    selectSubject: "Select a subject",
    other: "Other",
  },
};

type EducationOption = { value: string; labels: Record<Language, string> };

const gradesByCycle: Record<string, EducationOption[]> = {
  primary: [
    { value: "1ère année primaire", labels: { fr: "1ère année primaire", ar: "السنة الأولى ابتدائي", en: "1st year primary" } },
    { value: "2ème année primaire", labels: { fr: "2ème année primaire", ar: "السنة الثانية ابتدائي", en: "2nd year primary" } },
    { value: "3ème année primaire", labels: { fr: "3ème année primaire", ar: "السنة الثالثة ابتدائي", en: "3rd year primary" } },
    { value: "4ème année primaire", labels: { fr: "4ème année primaire", ar: "السنة الرابعة ابتدائي", en: "4th year primary" } },
    { value: "5ème année primaire", labels: { fr: "5ème année primaire", ar: "السنة الخامسة ابتدائي", en: "5th year primary" } },
    { value: "6ème année primaire", labels: { fr: "6ème année primaire", ar: "السنة السادسة ابتدائي", en: "6th year primary" } },
  ],
  middle: [
    { value: "7ème année de base", labels: { fr: "7ème année de base", ar: "السنة السابعة أساسي", en: "7th year basic education" } },
    { value: "8ème année de base", labels: { fr: "8ème année de base", ar: "السنة الثامنة أساسي", en: "8th year basic education" } },
    { value: "9ème année de base", labels: { fr: "9ème année de base", ar: "السنة التاسعة أساسي", en: "9th year basic education" } },
  ],
  secondary: [
    { value: "1ère année secondaire", labels: { fr: "1ère année secondaire", ar: "السنة الأولى ثانوي", en: "1st year secondary" } },
    { value: "2ème année secondaire", labels: { fr: "2ème année secondaire", ar: "السنة الثانية ثانوي", en: "2nd year secondary" } },
    { value: "3ème année secondaire", labels: { fr: "3ème année secondaire", ar: "السنة الثالثة ثانوي", en: "3rd year secondary" } },
    { value: "4ème année secondaire", labels: { fr: "4ème année secondaire", ar: "السنة الرابعة ثانوي", en: "4th year secondary" } },
  ],
  university: [
    { value: "Cycle préparatoire – 1ère année", labels: { fr: "Cycle préparatoire – 1ère année", ar: "السنة الأولى تحضيري", en: "Preparatory cycle – year 1" } },
    { value: "Cycle préparatoire – 2ème année", labels: { fr: "Cycle préparatoire – 2ème année", ar: "السنة الثانية تحضيري", en: "Preparatory cycle – year 2" } },
    { value: "Licence – L1", labels: { fr: "Licence – L1", ar: "إجازة – السنة الأولى", en: "Bachelor's – year 1" } },
    { value: "Licence – L2", labels: { fr: "Licence – L2", ar: "إجازة – السنة الثانية", en: "Bachelor's – year 2" } },
    { value: "Licence – L3", labels: { fr: "Licence – L3", ar: "إجازة – السنة الثالثة", en: "Bachelor's – year 3" } },
    { value: "Cycle ingénieur – 1ère année", labels: { fr: "Cycle ingénieur – 1ère année", ar: "هندسة – السنة الأولى", en: "Engineering cycle – year 1" } },
    { value: "Cycle ingénieur – 2ème année", labels: { fr: "Cycle ingénieur – 2ème année", ar: "هندسة – السنة الثانية", en: "Engineering cycle – year 2" } },
    { value: "Cycle ingénieur – 3ème année", labels: { fr: "Cycle ingénieur – 3ème année", ar: "هندسة – السنة الثالثة", en: "Engineering cycle – year 3" } },
    { value: "Master – M1", labels: { fr: "Master – M1", ar: "ماجستير – السنة الأولى", en: "Master's – year 1" } },
    { value: "Master – M2", labels: { fr: "Master – M2", ar: "ماجستير – السنة الثانية", en: "Master's – year 2" } },
  ],
};

const subjects: EducationOption[] = [
  { value: "Arabe", labels: { fr: "Arabe", ar: "العربية", en: "Arabic" } },
  { value: "Français", labels: { fr: "Français", ar: "الفرنسية", en: "French" } },
  { value: "Anglais", labels: { fr: "Anglais", ar: "الإنجليزية", en: "English" } },
  { value: "Mathématiques", labels: { fr: "Mathématiques", ar: "الرياضيات", en: "Mathematics" } },
  { value: "Sciences de la vie et de la Terre", labels: { fr: "Sciences de la vie et de la Terre", ar: "علوم الحياة والأرض", en: "Life and earth sciences" } },
  { value: "Physique-chimie", labels: { fr: "Physique-chimie", ar: "الفيزياء والكيمياء", en: "Physics and chemistry" } },
  { value: "Technologie", labels: { fr: "Technologie", ar: "التكنولوجيا", en: "Technology" } },
  { value: "Histoire-géographie", labels: { fr: "Histoire-géographie", ar: "التاريخ والجغرافيا", en: "History and geography" } },
  { value: "Informatique", labels: { fr: "Informatique", ar: "الإعلامية", en: "Computer science" } },
  { value: "Éducation islamique", labels: { fr: "Éducation islamique", ar: "التربية الإسلامية", en: "Islamic education" } },
  { value: "Éducation civique", labels: { fr: "Éducation civique", ar: "التربية المدنية", en: "Civic education" } },
  { value: "Éducation physique", labels: { fr: "Éducation physique", ar: "التربية البدنية", en: "Physical education" } },
  { value: "Philosophie", labels: { fr: "Philosophie", ar: "الفلسفة", en: "Philosophy" } },
  { value: "Économie et gestion", labels: { fr: "Économie et gestion", ar: "الاقتصاد والتصرف", en: "Economics and management" } },
];

const subjectsByCycle: Record<string, string[]> = {
  primary: [
    "Arabe", "Français", "Mathématiques", "Sciences de la vie et de la Terre",
    "Histoire-géographie", "Éducation islamique", "Éducation civique", "Éducation physique",
  ],
  middle: [
    "Arabe", "Français", "Anglais", "Mathématiques", "Sciences de la vie et de la Terre",
    "Physique-chimie", "Technologie", "Histoire-géographie", "Informatique",
    "Éducation islamique", "Éducation civique", "Éducation physique",
  ],
  secondary: [
    "Arabe", "Français", "Anglais", "Mathématiques", "Sciences de la vie et de la Terre",
    "Physique-chimie", "Technologie", "Histoire-géographie", "Informatique",
    "Éducation islamique", "Éducation civique", "Éducation physique", "Philosophie",
    "Économie et gestion",
  ],
  university: subjects.map(({ value }) => value),
};

function getRequestedReturnPath() {
  const requestedPath = new URLSearchParams(window.location.search).get("next");
  if (!requestedPath?.startsWith("/") || requestedPath.startsWith("//")) return null;
  const target = new URL(requestedPath, window.location.origin);
  return target.origin === window.location.origin
    ? `${target.pathname}${target.search}${target.hash}`
    : null;
}

export default function Home() {
  const router = useRouter();
  const [account, setAccount] = useState<Account | null>(null);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [roleType, setRoleType] = useState<"instituteur" | "professeur">("instituteur");
  const [cycle, setCycle] = useState("primary");
  const [grade, setGrade] = useState("");
  const [subject, setSubject] = useState("");
  const [customGrade, setCustomGrade] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [language, setLanguage] = useState<Language>("fr");
  const text = translations[language];

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem("pedago-language");
    if (savedLanguage === "fr" || savedLanguage === "ar" || savedLanguage === "en") {
      setLanguage(savedLanguage);
    }
    const returnPath = getRequestedReturnPath();
    if (returnPath) setMode("login");
    void loadAccount(returnPath);
  }, []);

  function changeLanguage(value: Language) {
    setLanguage(value);
    window.localStorage.setItem("pedago-language", value);
    window.dispatchEvent(new CustomEvent("pedago-language-change", { detail: value }));
  }

  function changeRole(value: "instituteur" | "professeur") {
    const nextCycle = value === "instituteur" ? "primary" : "middle";
    setRoleType(value);
    setCycle(nextCycle);
    setGrade("");
    setCustomGrade("");
    setSubject("");
    setCustomSubject("");
  }

  function changeCycle(value: string) {
    setCycle(value);
    setGrade("");
    setCustomGrade("");
    setSubject("");
    setCustomSubject("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(form.entries());
    if (typeof data.referral_code === "string" && !data.referral_code.trim()) {
      delete data.referral_code;
    }
    try {
      const response = await fetch(`${api}/api/auth/${mode}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const responseBody = await response.text();
        let error: { detail?: unknown; message?: unknown; request_id?: unknown } | null = null;
        try {
          error = JSON.parse(responseBody);
        } catch {
          // Non-JSON proxy and CORS errors are useful diagnostics too.
        }
        const detail = typeof error?.detail === "string"
          ? error.detail
          : typeof error?.message === "string" ? error.message : null;
        const requestId = typeof error?.request_id === "string" ? error.request_id : "n/a";
        const plainTextError = response.headers.get("content-type")?.includes("text/plain")
          ? responseBody.trim().slice(0, 300)
          : null;
        setMessage(detail ?? plainTextError ?? text.serverError
          .replace("{status}", String(response.status))
          .replace("{requestId}", requestId));
        return;
      }
      window.dispatchEvent(new CustomEvent("pedago-auth-change", { detail: true }));
      await loadAccount(getRequestedReturnPath());
    } catch {
      setMessage(text.connectionError);
    }
  }

  async function loadAccount(returnPath: string | null = null) {
    try {
      const response = await fetch(`${api}/api/account`, { credentials: "include" });
      if (response.status === 401) return;
      if (!response.ok) {
        setMessage(text.accountError);
        return;
      }
      setAccount(await response.json());
      if (returnPath) router.replace(returnPath);
    } catch {
      setMessage(text.connectionError);
    }
  }

  async function logout() {
    await fetch(`${api}/api/auth/logout`, { method: "POST", credentials: "include" });
    window.dispatchEvent(new CustomEvent("pedago-auth-change", { detail: false }));
    setAccount(null);
    setMessage(text.logoutMessage);
  }

  return (
    <main className="shell" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
      <header className="top"><div className="brand-mark">م</div><div><strong>{text.brand}</strong><small>{text.tagline}</small></div><label className="language-picker">{text.language}<select aria-label={text.language} value={language} onChange={(event) => changeLanguage(event.target.value as Language)}><option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option></select></label><span className="secure">{text.privacy}</span></header>
      <section className="hero">
        <p className="eyebrow">{text.eyebrow}</p>
        <h1>{text.headline} <em>{text.headlineEmphasis}</em></h1>
        <p className="lead">{text.lead}</p>
      </section>
      {account ? (
        <section className="card account" aria-live="polite">
          <div className="card-head"><div><p className="eyebrow">{text.account}</p><h2>{text.welcome}, {account.user.display_name}</h2></div><button className="quiet" onClick={logout}>{text.logout}</button></div>
          <div className="stats">
            <div><small>{text.balance}</small><strong>{account.credits_remaining}</strong></div>
            <div><small>{text.subscription}</small><strong>{account.subscription_status}</strong></div>
            <div><small>{text.referrals}</small><strong>{account.referrals_qualified}</strong></div>
          </div>
          <p>{text.role}: {account.user.role_type === "instituteur" ? text.teacher : text.professor} · {account.user.cycle} · {account.user.grade} · {account.user.subject}</p>
          <div className="referral">{text.invitation} <code>{account.referral_code}</code><span>{text.pending}: {account.referrals_pending}</span></div>
        </section>
      ) : (
        <section className="card form-card">
          <div className="card-head"><div><p className="eyebrow">{mode === "signup" ? text.startFree : text.welcomeBack}</p><h2>{mode === "signup" ? text.createSpace : text.login}</h2></div><span className="steps">{text.secureAccount}</span></div>
          <form onSubmit={submit}>
            {mode === "signup" && <>
              <label>{text.displayName}<input name="display_name" required minLength={2} placeholder={text.displayNamePlaceholder} /></label>
              <label>{text.role}<select name="role_type" required value={roleType} onChange={(event) => changeRole(event.target.value as "instituteur" | "professeur")}><option value="instituteur">{text.teacher}</option><option value="professeur">{text.professor}</option></select></label>
              <div className="row">
                <label>{text.cycle}<select name="cycle" required value={cycle} onChange={(event) => changeCycle(event.target.value)}>{roleType === "instituteur" ? <option value="primary">{text.primary}</option> : <><option value="middle">{text.middle}</option><option value="secondary">{text.secondary}</option><option value="university">{text.university}</option></>}</select></label>
                <label>{text.grade}
                  <select value={grade} required onChange={(event) => setGrade(event.target.value)}>
                    <option value="">{text.selectGrade}</option>
                    {gradesByCycle[cycle].map((option) => <option key={option.value} value={option.value}>{option.labels[language]}</option>)}
                    <option value="__other__">{text.other}</option>
                  </select>
                  {grade === "__other__"
                    ? <input name="grade" required value={customGrade} onChange={(event) => setCustomGrade(event.target.value)} placeholder={text.gradePlaceholder} />
                    : <input type="hidden" name="grade" value={grade} />}
                </label>
              </div>
              <input type="hidden" name="preferred_language" value={language} />
              <div className="row"><label>{text.subject}
                <select value={subject} required onChange={(event) => setSubject(event.target.value)}>
                  <option value="">{text.selectSubject}</option>
                  {subjects.filter((option) => subjectsByCycle[cycle].includes(option.value)).map((option) => <option key={option.value} value={option.value}>{option.labels[language]}</option>)}
                  <option value="__other__">{text.other}</option>
                </select>
                {subject === "__other__"
                  ? <input name="subject" required value={customSubject} onChange={(event) => setCustomSubject(event.target.value)} placeholder={text.subjectPlaceholder} />
                  : <input type="hidden" name="subject" value={subject} />}
              </label></div>
              <label>{text.referralCode}<input name="referral_code" /></label>
            </>}
            <label>{text.email}<input name="email" type="email" autoComplete="email" required /></label>
            <label>{text.password}<input name="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 12 : 1} required />{mode === "signup" && <small className="hint">{text.passwordHint}</small>}</label>
            {message && <p className="error" role="alert">{message}</p>}
            <button className="primary" type="submit">{mode === "signup" ? text.createAccount : text.signIn} <span>←</span></button>
          </form>
          <button className="switch" onClick={() => { setMode(mode === "signup" ? "login" : "signup"); setMessage(""); }}>{mode === "signup" ? text.haveAccount : text.needAccount}</button>
        </section>
      )}
      <footer>{text.footer}</footer>
    </main>
  );
}
