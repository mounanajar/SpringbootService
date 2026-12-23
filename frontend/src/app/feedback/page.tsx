"use client";

import { FormEvent, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

const copy: Record<Language, Record<string, string>> = {
  fr: {
    intro: "Votre avis compte", title: "Une remarque ou un problème ?",
    description: "Une adresse e-mail est nécessaire. N'envoyez pas de données personnelles concernant des mineurs. Les visiteurs doivent confirmer leur adresse.",
    sendFailed: "Impossible d'envoyer votre commentaire.", verificationSent: "Un code de vérification a été envoyé à votre adresse. Saisissez-le pour confirmer votre commentaire.",
    thanks: "Merci pour votre retour. Il nous aide à améliorer le service.", verified: "Commentaire confirmé. Merci.",
    email: "Adresse e-mail", displayName: "Nom affiché (facultatif)", category: "Catégorie",
    bug: "Bug", pedagogyError: "Erreur pédagogique", featureRequest: "Demande de fonctionnalité", ux: "Expérience utilisateur",
    message: "Votre message", messagePlaceholder: "Saisissez au moins 15 caractères…", leaveBlank: "Laissez ce champ vide",
    submit: "Envoyer en toute sécurité", code: "Code de vérification", verify: "Confirmer l'adresse e-mail",
  },
  ar: {
    intro: "نسمع رأيك", title: "ملاحظة أو مشكلة؟",
    description: "البريد مطلوب، ولا تُرسل بيانات شخصية تخص القُصّر. رسائل الزوار تحتاج تأكيد البريد.",
    sendFailed: "تعذّر إرسال الملاحظة.", verificationSent: "أُرسل رمز تحقق إلى بريدك. أدخله لتأكيد الملاحظة.",
    thanks: "وصلتنا ملاحظتك. شكراً لمساعدتنا على التحسين.", verified: "تم تأكيد الملاحظة. شكراً لك.",
    email: "البريد الإلكتروني", displayName: "الاسم الظاهر (اختياري)", category: "التصنيف",
    bug: "خلل تقني", pedagogyError: "خطأ تربوي", featureRequest: "طلب ميزة", ux: "تجربة الاستخدام",
    message: "رسالتك", messagePlaceholder: "اكتب 15 حرفاً على الأقل...", leaveBlank: "اترك هذا الحقل فارغاً",
    submit: "إرسال بأمان", code: "رمز التحقق", verify: "تأكيد البريد",
  },
  en: {
    intro: "We value your feedback", title: "A comment or a problem?",
    description: "An email address is required. Do not send personal information about minors. Visitors must verify their email.",
    sendFailed: "Could not send your feedback.", verificationSent: "A verification code was sent to your email. Enter it to confirm your feedback.",
    thanks: "We received your feedback. Thank you for helping us improve.", verified: "Feedback verified. Thank you.",
    email: "Email address", displayName: "Display name (optional)", category: "Category",
    bug: "Bug", pedagogyError: "Pedagogy error", featureRequest: "Feature request", ux: "User experience",
    message: "Your message", messagePlaceholder: "Enter at least 15 characters…", leaveBlank: "Leave this field empty",
    submit: "Send securely", code: "Verification code", verify: "Verify email",
  },
};

export default function FeedbackPage() {
  const language = useLanguage();
  const text = copy[language];
  const [feedbackId, setFeedbackId] = useState("");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${api}/api/feedback`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? text.sendFailed); return; }
    if (result.status === "verification_sent") {
      setFeedbackId(result.feedback_id);
      setMessage(text.verificationSent);
    } else {
      setMessage(text.thanks);
    }
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch(`${api}/api/feedback/verify`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedback_id: feedbackId, code: form.get("code") }),
    });
    const result = await response.json();
    setMessage(response.ok ? text.verified : result.detail);
    if (response.ok) setFeedbackId("");
  }

  return <main className="page-wrap narrow-page" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
    <section className="page-intro"><p className="eyebrow">{text.intro}</p><h1>{text.title}</h1><p>{text.description}</p></section>
    <section className="card feedback-card">
      {!feedbackId ? <form onSubmit={submit}>
        <label>{text.email}<input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>{text.displayName}<input name="display_name" maxLength={120} /></label>
        <label>{text.category}<select name="category"><option value="bug">{text.bug}</option><option value="pedagogy_error">{text.pedagogyError}</option><option value="feature_request">{text.featureRequest}</option><option value="ux">{text.ux}</option></select></label>
        <label>{text.message}<textarea name="message" minLength={15} maxLength={5000} rows={7} required placeholder={text.messagePlaceholder} /></label>
        <label className="honeypot" aria-hidden="true">{text.leaveBlank}<input name="honeypot" tabIndex={-1} autoComplete="off" /></label>
        <button className="primary">{text.submit}</button>
      </form> : <form onSubmit={verify}>
        <label>{text.code}<input name="code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></label>
        <button className="primary">{text.verify}</button>
      </form>}
      {message && <p className="notice" role="status">{message}</p>}
    </section>
  </main>;
}
