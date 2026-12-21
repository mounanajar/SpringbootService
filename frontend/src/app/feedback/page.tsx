"use client";

import { FormEvent, useState } from "react";
import { api } from "../../lib/api";
export default function FeedbackPage() {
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
    if (!response.ok) { setMessage(result.detail ?? "تعذّر إرسال الملاحظة."); return; }
    if (result.status === "verification_sent") {
      setFeedbackId(result.feedback_id);
      setMessage("أُرسل رمز تحقق إلى بريدك. أدخله لتأكيد الملاحظة.");
    } else {
      setMessage("وصلتنا ملاحظتك. شكراً لمساعدتنا على التحسين.");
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
    setMessage(response.ok ? "تم تأكيد الملاحظة. شكراً لك." : result.detail);
    if (response.ok) setFeedbackId("");
  }

  return <main className="page-wrap narrow-page">
    <section className="page-intro"><p className="eyebrow">نسمع رأيك</p><h1>ملاحظة أو مشكلة؟</h1><p>البريد مطلوب، ولا تُرسل بيانات شخصية تخص القُصّر. رسائل الزوار تحتاج تأكيد البريد.</p></section>
    <section className="card feedback-card">
      {!feedbackId ? <form onSubmit={submit}>
        <label>البريد الإلكتروني<input type="email" name="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label>الاسم الظاهر (اختياري)<input name="display_name" maxLength={120} /></label>
        <label>التصنيف<select name="category"><option value="suggestion">اقتراح</option><option value="problem">مشكلة تقنية</option><option value="billing">الاشتراك والفوترة</option><option value="other">أخرى</option></select></label>
        <label>رسالتك<textarea name="message" minLength={15} maxLength={5000} rows={7} required placeholder="اكتب 15 حرفاً على الأقل..." /></label>
        <label className="honeypot" aria-hidden="true">اترك هذا الحقل فارغاً<input name="honeypot" tabIndex={-1} autoComplete="off" /></label>
        <button className="primary">إرسال بأمان</button>
      </form> : <form onSubmit={verify}>
        <label>رمز التحقق<input name="code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} required /></label>
        <button className="primary">تأكيد البريد</button>
      </form>}
      {message && <p className="notice" role="status">{message}</p>}
    </section>
  </main>;
}
