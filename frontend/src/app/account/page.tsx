"use client";

import Link from "next/link";
import { ChangeEvent, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

type Account = { user: { display_name: string; role_type: string; cycle: string; grade: string; subject: string; email_verified: boolean }; subscription_status: string; credits_remaining: number; trial_ends_at: string | null; referral_code: string; referrals_pending: number; referrals_qualified: number; referral_reward_credits: number; referral_reward_cap: number };
type Usage = { id: string; delta: number; balance_after: number; reason: string; created_at: string };
type Referral = { status: string; created_at: string; qualified_at: string | null };
type AccountOverview = { account: Account; usage: Usage[]; referrals: Referral[] };
const backgroundStorageKey = "pedago-background-image";
const backgroundChangeEvent = "pedago-background-change";

const copy: Record<Language, Record<string, string>> = {
  fr: {
    intro: "Transparence du compte", title: "Mon compte et abonnement",
    description: "Consultez votre solde, votre période d'essai, vos parrainages et les options saisonnières.",
    loading: "Chargement de votre compte…", loadError: "Impossible de charger votre compte. Réessayez.",
    login: "Connectez-vous pour consulter votre compte.", codeSent: "Un code de vérification a été envoyé à votre adresse e-mail.",
    enterCode: "Saisissez le code reçu par e-mail :", emailConfirmed: "Votre adresse e-mail est vérifiée.",
    profile: "Votre profil", teacher: "Instituteur", professor: "Professeur", email: "E-mail",
    confirmed: "confirmé", unconfirmed: "non confirmé", confirmEmail: "Vérifier l'e-mail", subscription: "Votre abonnement",
    credits: "crédits disponibles", trialEnds: "Fin de la période d'essai", daysLeft: "jours restants",
    paymentUnavailable: "Le paiement via Flouci/Konnect n'est pas encore connecté ; aucun paiement ne sera prélevé depuis cette page.",
    referrals: "Parrainages", shareCode: "Partagez votre code", pending: "En attente", qualified: "Validés",
    referralRules: "Un parrainage est validé après confirmation de l'e-mail et trois générations effectives. Récompense : {credits} crédits par parrainage, jusqu'à {cap} crédits par compte.",
    balanceHistory: "Historique du solde", usageRewards: "Utilisation et récompenses", noActivity: "Aucune activité pour le moment.",
    schoolYear: "Année scolaire", annualPlan: "Forfait annuel", annualDescription: "Le forfait annuel couvre septembre à juin. Le mode pause estivale conserve la lecture et l'export des archives, et suspend les générations coûteuses.",
    freezeStatus: "summer_freeze : pris en charge dans le modèle d'abonnement ; aucune facturation automatique pour l'instant",
    openLibrary: "Ouvrir vos archives et exports →",
    appearance: "Arrière-plan personnalisé", appearanceDescription: "Choisissez une photo sur cet appareil. Elle est compressée et conservée uniquement dans ce navigateur.",
    choosePhoto: "Choisir une photo", removePhoto: "Retirer la photo", photoError: "Image invalide ou trop volumineuse. Choisissez une image de 20 Mo maximum.",
    photoPreview: "Aperçu de votre arrière-plan", photoProcessing: "Préparation de la photo…",
  },
  ar: {
    intro: "شفافية الحساب", title: "حسابي والاشتراك",
    description: "عرض الرصيد، حالة التجربة، الإحالات، وخيارات الاستخدام الموسمي.",
    loading: "جارٍ تحميل حسابك…", loadError: "تعذّر تحميل حسابك. حاول مجدداً.",
    login: "سجّل الدخول لعرض حسابك.", codeSent: "أُرسل رمز التأكيد إلى بريدك الإلكتروني.",
    enterCode: "أدخل رمز التأكيد الذي وصلك بالبريد:", emailConfirmed: "تم تأكيد بريدك الإلكتروني.",
    profile: "ملفك", teacher: "معلّم", professor: "أستاذ", email: "البريد",
    confirmed: "مؤكد", unconfirmed: "غير مؤكد", confirmEmail: "تأكيد البريد", subscription: "اشتراكك",
    credits: "وحدة متاحة", trialEnds: "نهاية التجربة", daysLeft: "يوماً متبقياً",
    paymentUnavailable: "الدفع المباشر عبر Flouci/Konnect غير موصول بعد؛ لن يتم تحصيل أي مبلغ من هذه الصفحة.",
    referrals: "الإحالات", shareCode: "شارك رمزك", pending: "معلّقة", qualified: "مؤهلة",
    referralRules: "تُؤهّل الإحالة بعد تأكيد البريد وثلاث عمليات توليد فعلية. مكافأة الرصيد: {credits} وحدات لكل إحالة، وبحد أقصى {cap} وحدة للحساب.",
    balanceHistory: "سجل الرصيد", usageRewards: "حركات الاستخدام والمكافآت", noActivity: "لا توجد حركات بعد.",
    schoolYear: "العام الدراسي", annualPlan: "باقة العام الدراسي", annualDescription: "الباقة السنوية المستهدفة تغطي سبتمبر–جوان. وضع التجميد الصيفي يبقي القراءة وتصدير الأرشيف، مع إيقاف التوليد المكلف.",
    freezeStatus: "summer_freeze: مدعوم في نموذج الاشتراك؛ لا يوجد تحصيل فوترة آلي بعد",
    openLibrary: "افتح أرشيفك وتصديراته ←",
    appearance: "خلفية مخصصة", appearanceDescription: "اختر صورة من هذا الجهاز. سيتم ضغطها وحفظها في هذا المتصفح فقط.",
    choosePhoto: "اختر صورة", removePhoto: "إزالة الصورة", photoError: "الصورة غير صالحة أو كبيرة جداً. اختر صورة لا تتجاوز 20 ميغابايت.",
    photoPreview: "معاينة الخلفية", photoProcessing: "جارٍ تجهيز الصورة…",
  },
  en: {
    intro: "Account transparency", title: "My account and subscription",
    description: "View your balance, trial status, referrals, and seasonal-use options.",
    loading: "Loading your account…", loadError: "Could not load your account. Please try again.",
    login: "Sign in to view your account.", codeSent: "A verification code was sent to your email.",
    enterCode: "Enter the verification code sent to your email:", emailConfirmed: "Your email address has been verified.",
    profile: "Your profile", teacher: "Primary teacher", professor: "Teacher", email: "Email",
    confirmed: "verified", unconfirmed: "not verified", confirmEmail: "Verify email", subscription: "Your subscription",
    credits: "credits available", trialEnds: "Trial ends", daysLeft: "days remaining",
    paymentUnavailable: "Flouci/Konnect payments are not connected yet; no payment will be charged from this page.",
    referrals: "Referrals", shareCode: "Share your code", pending: "Pending", qualified: "Qualified",
    referralRules: "A referral qualifies after email verification and three completed generations. Reward: {credits} credits per referral, up to {cap} credits per account.",
    balanceHistory: "Balance history", usageRewards: "Usage and rewards", noActivity: "No activity yet.",
    schoolYear: "School year", annualPlan: "School-year plan", annualDescription: "The annual plan is intended to cover September through June. Summer freeze keeps archive reading and exports available while pausing costly generation.",
    freezeStatus: "summer_freeze: supported in the subscription model; automatic billing is not implemented yet",
    openLibrary: "Open your library and exports →",
    appearance: "Custom background", appearanceDescription: "Choose a photo from this device. It is resized and stored only in this browser.",
    choosePhoto: "Choose a photo", removePhoto: "Remove photo", photoError: "Invalid or oversized image. Choose an image up to 20 MB.",
    photoPreview: "Background preview", photoProcessing: "Preparing photo…",
  },
};

export default function AccountPage() {
  const language = useLanguage();
  const text = copy[language];
  const [account, setAccount] = useState<Account | null>(null);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [backgroundImage, setBackgroundImage] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [processingPhoto, setProcessingPhoto] = useState(false);
  useEffect(() => {
    try {
      setBackgroundImage(window.localStorage.getItem(backgroundStorageKey) ?? "");
    } catch {
      setPhotoError(text.photoError);
    }
    fetch(`${api}/api/account/overview`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) {
          setMessage(response.status === 401 ? text.login : text.loadError);
          return;
        }
        const overview: AccountOverview = await response.json();
        setAccount(overview.account);
        setUsage(overview.usage);
        setReferrals(overview.referrals);
      })
      .catch(() => setMessage(text.loadError))
      .finally(() => setLoading(false));
  }, [text.login, text.loadError, text.photoError]);

  async function chooseBackground(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setPhotoError("");
    setProcessingPhoto(true);
    let bitmap: ImageBitmap | null = null;
    try {
      if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024) {
        throw new Error("Unsupported image");
      }
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image processing is unavailable");
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const compressedImage = canvas.toDataURL("image/jpeg", 0.82);
      window.localStorage.setItem(backgroundStorageKey, compressedImage);
      setBackgroundImage(compressedImage);
      window.dispatchEvent(new Event(backgroundChangeEvent));
    } catch {
      setPhotoError(text.photoError);
    } finally {
      bitmap?.close();
      setProcessingPhoto(false);
    }
  }

  function removeBackground() {
    try {
      window.localStorage.removeItem(backgroundStorageKey);
      setBackgroundImage("");
      setPhotoError("");
      window.dispatchEvent(new Event(backgroundChangeEvent));
    } catch {
      setPhotoError(text.photoError);
    }
  }

  async function verifyEmail() {
    const response = await fetch(`${api}/api/auth/email-verification/request`, { method: "POST", credentials: "include" });
    const result = await response.json();
    setMessage(response.ok ? text.codeSent : result.detail);
    if (response.ok) {
      const code = window.prompt(text.enterCode);
      if (code) {
        const confirmation = await fetch(`${api}/api/auth/email-verification/confirm`, {
          method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const answer = await confirmation.json();
        setMessage(confirmation.ok ? text.emailConfirmed : answer.detail);
      }
    }
  }

  const dateLocale = language === "fr" ? "fr-FR" : language === "ar" ? "ar-TN" : "en";
  return <main className="page-wrap" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
    <section className="page-intro"><p className="eyebrow">{text.intro}</p><h1>{text.title}</h1><p>{text.description}</p></section>
    {message && <p className="notice">{message}</p>}
    {loading && <p className="notice" role="status">{text.loading}</p>}
    {account && <div className="account-grid">
      <section className="card account-panel"><p className="eyebrow">{text.profile}</p><h2>{account.user.display_name}</h2><p>{account.user.role_type === "instituteur" ? text.teacher : text.professor} · {account.user.cycle} · {account.user.grade} · {account.user.subject}</p><p>{text.email} {account.user.email_verified ? text.confirmed : text.unconfirmed}</p>{!account.user.email_verified && <button className="secondary-button" onClick={verifyEmail}>{text.confirmEmail}</button>}</section>
      <section className="card account-panel"><p className="eyebrow">{text.subscription}</p><h2>{account.subscription_status}</h2><p className="balance-large">{account.credits_remaining} <small>{text.credits}</small></p><p>{text.trialEnds}: {account.trial_ends_at ? new Date(account.trial_ends_at).toLocaleDateString(dateLocale) : "—"} · {account.trial_ends_at ? Math.max(0, Math.ceil((new Date(account.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0} {text.daysLeft}</p><p className="muted">{text.paymentUnavailable}</p></section>
      <section className="card account-panel"><p className="eyebrow">{text.referrals}</p><h2>{text.shareCode}</h2><code className="referral-code">{account.referral_code}</code><p>{text.pending}: {account.referrals_pending} · {text.qualified}: {account.referrals_qualified}</p><p className="muted">{text.referralRules.replace("{credits}", String(account.referral_reward_credits)).replace("{cap}", String(account.referral_reward_cap))}</p><div className="history-list">{referrals.map((item, index) => <span key={`${item.created_at}-${index}`}>{item.status} · {new Date(item.created_at).toLocaleDateString(dateLocale)}</span>)}</div></section>
      <section className="card account-panel"><p className="eyebrow">{text.balanceHistory}</p><h2>{text.usageRewards}</h2><div className="history-list">{usage.length ? usage.map((item) => <span key={item.id}>{item.reason} · {item.delta > 0 ? "+" : ""}{item.delta} · {text.balanceHistory} {item.balance_after}</span>) : <span>{text.noActivity}</span>}</div></section>
      <section className="card account-panel season-panel"><p className="eyebrow">{text.schoolYear}</p><h2>{text.annualPlan}</h2><p>{text.annualDescription}</p><span className="status-tag">{text.freezeStatus}</span><Link href="/library">{text.openLibrary}</Link></section>
      <section className="card account-panel appearance-panel"><p className="eyebrow">{text.appearance}</p><h2>{text.appearance}</h2><p>{text.appearanceDescription}</p><label className="secondary-button photo-picker">{processingPhoto ? text.photoProcessing : text.choosePhoto}<input type="file" accept="image/*" onChange={chooseBackground} disabled={processingPhoto} /></label>{backgroundImage && <><div className="background-preview" role="img" aria-label={text.photoPreview} style={{ backgroundImage: `url("${backgroundImage}")` }} /><button className="secondary-button" type="button" onClick={removeBackground}>{text.removePhoto}</button></>}{photoError && <p className="error" role="alert">{photoError}</p>}</section>
    </div>}
  </main>;
}
