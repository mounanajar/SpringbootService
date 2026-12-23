"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { api } from "../../../lib/api";
import { useLanguage, type Language } from "../../../lib/language";

const copy: Record<Language, Record<string, string>> = {
  fr: {
    protected: "Administration protégée", title: "Sources du programme tunisien",
    description: "Ajoutez des extraits de programme qui pourront servir de références au chat IA. Utilisez « officiel » uniquement pour un document officiel vérifié.",
    cycle: "Cycle", grade: "Niveau scolaire", subject: "Matière", language: "Langue du document",
    trust: "Fiabilité de la source", official: "Document officiel vérifié", reference: "Référence complémentaire",
    teacherVerified: "Vérifié par un enseignant", exam: "Parcours d'examen", none: "Aucun parcours particulier",
    sixieme: "Concours de 6e", neuvieme: "Examen de 9e", bac: "Baccalauréat",
    titleLabel: "Titre de la source", url: "Lien de référence (facultatif)", content: "Contenu du programme",
    submit: "Indexer la source", saving: "Indexation…", saved: "Source indexée. Elle pourra être utilisée par le chat pour le niveau et la matière indiqués.",
    adminRequired: "Connectez-vous avec un compte administrateur pour ajouter des sources.",
    failed: "Impossible d'indexer la source.", connection: "Impossible de joindre le serveur. Réessayez.",
    back: "Retour à l'administration", required: "Champ obligatoire",
  },
  ar: {
    protected: "إدارة محمية", title: "مصادر البرنامج التونسي",
    description: "أضف مقتطفات من البرنامج ليستعين بها مساعد الذكاء الاصطناعي. اختر «مصدر رسمي» فقط لوثيقة رسمية تم التحقق منها.",
    cycle: "المرحلة", grade: "المستوى الدراسي", subject: "المادة", language: "لغة الوثيقة",
    trust: "موثوقية المصدر", official: "وثيقة رسمية موثّقة", reference: "مرجع إضافي",
    teacherVerified: "تم التحقق منه من قبل مدرس", exam: "مسار الامتحان", none: "بدون مسار محدد",
    sixieme: "مناظرة الدخول إلى الإعدادية", neuvieme: "امتحان السنة التاسعة", bac: "البكالوريا",
    titleLabel: "عنوان المصدر", url: "رابط مرجعي (اختياري)", content: "محتوى البرنامج",
    submit: "فهرسة المصدر", saving: "جارٍ الفهرسة…", saved: "تمت فهرسة المصدر. يمكن للمساعد استخدامه للمستوى والمادة المحددين.",
    adminRequired: "سجّل الدخول بحساب مدير لإضافة المصادر.",
    failed: "تعذّرت فهرسة المصدر.", connection: "تعذّر الاتصال بالخادم. حاول مجدداً.",
    back: "العودة إلى الإدارة", required: "حقل مطلوب",
  },
  en: {
    protected: "Protected administration", title: "Tunisian curriculum sources",
    description: "Add curriculum excerpts for the AI chat to use as references. Select “Official” only for a verified official document.",
    cycle: "Cycle", grade: "School grade", subject: "Subject", language: "Document language",
    trust: "Source reliability", official: "Verified official document", reference: "Supplementary reference",
    teacherVerified: "Teacher verified", exam: "Exam track", none: "No specific exam track",
    sixieme: "Sixth-grade entrance exam", neuvieme: "Ninth-grade exam", bac: "Baccalaureate",
    titleLabel: "Source title", url: "Reference link (optional)", content: "Curriculum content",
    submit: "Index source", saving: "Indexing…", saved: "Source indexed. The chat can use it for the selected grade and subject.",
    adminRequired: "Sign in with an administrator account to add sources.",
    failed: "Could not index the source.", connection: "Could not connect to the server. Try again.",
    back: "Back to administration", required: "Required field",
  },
};

export default function AdminCurriculumPage() {
  const language = useLanguage();
  const text = copy[language];
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function addSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const body = Object.fromEntries(form.entries());
    try {
      const response = await fetch(`${api}/api/curriculum/sources`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) {
        setMessage(response.status === 401 || response.status === 403
          ? text.adminRequired
          : result.detail ?? text.failed);
        return;
      }
      formElement.reset();
      setMessage(text.saved);
    } catch {
      setMessage(text.connection);
    } finally {
      setBusy(false);
    }
  }

  return <main className="page-wrap" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
    <section className="page-intro">
      <p className="eyebrow">{text.protected}</p>
      <h1>{text.title}</h1>
      <p>{text.description}</p>
      <Link className="secondary-button" href="/admin">{text.back}</Link>
    </section>
    {message && <p className="notice" role="status">{message}</p>}
    <form className="card admin-detail" onSubmit={addSource}>
      <div className="row">
        <label>{text.cycle}<input name="cycle" required maxLength={32} placeholder="secondary" /></label>
        <label>{text.grade}<input name="grade" required maxLength={64} placeholder="2e année" /></label>
        <label>{text.subject}<input name="subject" required maxLength={120} placeholder="Mathématiques" /></label>
        <label>{text.language}
          <select name="language" defaultValue={language}>
            <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
          </select>
        </label>
        <label>{text.trust}
          <select name="source_trust" defaultValue="reference">
            <option value="official">{text.official}</option>
            <option value="reference">{text.reference}</option>
            <option value="teacher_verified">{text.teacherVerified}</option>
          </select>
        </label>
        <label>{text.exam}
          <select name="exam_track" defaultValue="none">
            <option value="none">{text.none}</option>
            <option value="sixieme_concours">{text.sixieme}</option>
            <option value="neuvieme_base">{text.neuvieme}</option>
            <option value="bac">{text.bac}</option>
          </select>
        </label>
      </div>
      <label>{text.titleLabel}<input name="title" required maxLength={240} /></label>
      <label>{text.url}<input name="citation_url" type="url" maxLength={1000} /></label>
      <label>{text.content}<textarea name="body" required minLength={10} maxLength={50000} rows={16} /></label>
      <button className="primary" type="submit" disabled={busy}>{busy ? text.saving : text.submit}</button>
    </form>
  </main>;
}
