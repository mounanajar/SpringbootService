"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";

type Question = { prompt: string; points: number; correction: string };
type Draft = { id: string; title: string; content: string; language: string; version: number };
type Citation = { title: string; citation: string | null; source_trust: string; confidence: number };
type Profile = { user: { cycle: string; grade: string; subject: string; preferred_language: string }; credits_remaining: number };

export default function WorkspacePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [task, setTask] = useState("lesson");
  const [topic, setTopic] = useState("");
  const [objectives, setObjectives] = useState("");
  const [minutes, setMinutes] = useState(50);
  const [language, setLanguage] = useState("ar");
  const [examTrack, setExamTrack] = useState("none");
  const [totalPoints, setTotalPoints] = useState(20);
  const [questions, setQuestions] = useState<Question[]>([
    { prompt: "", points: 10, correction: "" },
    { prompt: "", points: 10, correction: "" },
  ]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [exportId, setExportId] = useState("");
  const [citations, setCitations] = useState<Citation[]>([]);
  const [concoursWarning, setConcoursWarning] = useState<string | null>(null);
  const [edited, setEdited] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const pointsSum = useMemo(() => questions.reduce((sum, question) => sum + Number(question.points || 0), 0), [questions]);

  useEffect(() => {
    fetch(`${api}/api/account`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("سجّل الدخول أولاً للمتابعة.");
        const value = await response.json();
        setProfile(value);
        setLanguage(value.user.preferred_language);
      })
      .catch((error: Error) => setMessage(error.message));
  }, []);

  function updateQuestion(index: number, field: keyof Question, value: string) {
    setQuestions((current) => current.map((item, position) => position === index
      ? { ...item, [field]: field === "points" ? Number(value) : value }
      : item));
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (task === "assessment" && Math.round(pointsSum * 100) !== Math.round(totalPoints * 100)) {
      setMessage(`مجموع النقاط الحالي ${pointsSum} ويجب أن يساوي ${totalPoints}.`);
      return;
    }
    if (task === "assessment" && questions.some((question) => !question.prompt.trim())) {
      setMessage("اكتب نص كل سؤال قبل إنشاء الفرض.");
      return;
    }
    setBusy(true);
    try {
      const request = {
        task, topic, objectives: objectives.split("\n").map((item) => item.trim()).filter(Boolean),
        duration_minutes: minutes, language, exam_track: task === "assessment" ? examTrack : "none",
        total_points: totalPoints, idempotency_key: crypto.randomUUID(),
        ...(task === "assessment" ? {
          assessment_draft: { title: topic, language, questions, total_points: totalPoints },
        } : {}),
      };
      const response = await fetch(`${api}/api/agent/draft`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": request.idempotency_key },
        body: JSON.stringify(request),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "تعذّر إنشاء المسودة.");
      setDraft(result.document);
      setExportId(result.document.id);
      setCitations(result.citations ?? []);
      setConcoursWarning(result.concours_warning ?? null);
      setEdited(result.document.content);
      setMessage(result.generation_mode === "ollama_local"
        ? "أُنشئت بمساعدة نموذج Ollama محلي؛ راجع الدقة والمدة والمحتوى قبل الاستخدام."
        : "أُنشئت مسودة قالب محلي؛ راجع محتواها وأضف خبرتك ومصادرك.");
      await refreshCredits();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تعذّر الاتصال بالخادم.");
    } finally {
      setBusy(false);
    }
  }

  async function refreshCredits() {
    const response = await fetch(`${api}/api/account`, { credentials: "include" });
    if (response.ok) setProfile(await response.json());
  }

  async function saveVersion() {
    if (!draft) return;
    const response = await fetch(`${api}/api/library/${draft.id}/versions`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: edited, reason: "Teacher-edited workspace draft" }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(typeof result.detail === "string" ? result.detail : "لم يتم حفظ النسخة.");
      return;
    }
    setExportId(result.id);
    setMessage(`حُفظت نسخة v${result.version} في مكتبتك الخاصة.`);
  }

  async function exportDocx() {
    if (!draft) return;
    const response = await fetch(`${api}/api/library/${exportId || draft.id}/export.docx`, { credentials: "include" });
    if (!response.ok) {
      setMessage("تعذّر تصدير DOCX.");
      return;
    }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `${draft.title}.docx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function createVariants() {
    if (!draft || task !== "assessment") return;
    setMessage("");
    const key = crypto.randomUUID();
    const response = await fetch(`${api}/api/agent/assessment/variants?count=3`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ title: topic, language, questions, total_points: totalPoints }),
    });
    const result = await response.json();
    if (!response.ok) {
      setMessage(result.detail ?? "تعذّر إنشاء النسخ المتكافئة.");
      return;
    }
    setMessage(`أُنشئت ${result.variants.length} نسخ بترتيب أسئلة مختلف؛ راجع تكافؤها قبل اعتمادها.`);
    await refreshCredits();
  }

  return (
    <main className="page-wrap">
      <section className="page-intro"><p className="eyebrow">مساحة عملك اليومية</p><h1>حضّر مسودتك</h1><p>أنشئ جذاذة أو نشاطاً أو فرضاً، ثم راجعه وعدّله قبل استخدامه.</p></section>
      <div className="workspace-grid">
        <form className="card workspace-form" onSubmit={generate}>
          <div className="form-top"><h2>ماذا نعدّ اليوم؟</h2><span className="credit-pill">{profile?.credits_remaining ?? "—"} وحدة</span></div>
          <label>نوع المسودة<select value={task} onChange={(event) => setTask(event.target.value)}><option value="lesson">جذاذة / درس</option><option value="activity">نشاط وتمايز</option><option value="assessment">فرض أو تقييم</option><option value="report">ملاحظة تربوية عامة</option></select></label>
          <label>الموضوع<input value={topic} onChange={(event) => setTopic(event.target.value)} required minLength={2} placeholder="مثال: جمع الكسور" /></label>
          <label>الأهداف أو المهارات (كل هدف في سطر)<textarea value={objectives} onChange={(event) => setObjectives(event.target.value)} rows={3} placeholder="حلّ وضعية مسألة..." /></label>
          {task !== "assessment" && <label>المدة بالدقائق<input type="number" min={10} max={240} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></label>}
          {task === "assessment" && <>
            <label>سلك المناظرة<select value={examTrack} onChange={(event) => setExamTrack(event.target.value)}><option value="none">بدون محاكاة</option><option value="sixieme_concours">السادسة ابتدائي</option><option value="neuvieme_base">التاسعة أساسي</option><option value="bac">البكالوريا</option></select></label>
            <label>مجموع الفرض<input type="number" min={1} value={totalPoints} onChange={(event) => setTotalPoints(Number(event.target.value))} /></label>
            <div className="question-editor"><div className="form-top"><h3>الأسئلة وسلم الإسناد</h3><span>{pointsSum} / {totalPoints}</span></div>
              {questions.map((question, index) => <div className="question-row" key={index}>
                <label>السؤال {index + 1}<textarea value={question.prompt} onChange={(event) => updateQuestion(index, "prompt", event.target.value)} rows={2} /></label>
                <div className="row"><label>النقاط<input type="number" min={0} step="0.25" value={question.points} onChange={(event) => updateQuestion(index, "points", event.target.value)} /></label><label>الإصلاح النموذجي<input value={question.correction} onChange={(event) => updateQuestion(index, "correction", event.target.value)} /></label></div>
                {questions.length > 1 && <button type="button" className="text-button" onClick={() => setQuestions((items) => items.filter((_, position) => position !== index))}>حذف السؤال</button>}
              </div>)}
              <button type="button" className="secondary-button" onClick={() => setQuestions((items) => [...items, { prompt: "", points: 0, correction: "" }])}>+ إضافة سؤال</button>
            </div>
          </>}
          <label>لغة المسودة<select value={language} onChange={(event) => setLanguage(event.target.value)}><option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option></select></label>
          {message && <p className="notice" role="status">{message}</p>}
          <button className="primary" disabled={busy}>{busy ? "جارٍ التحضير..." : "إنشاء مسودة للمراجعة"}</button>
          <small className="muted">لا تُدخل أسماء التلاميذ أو بيانات شخصية عن القُصّر.</small>
        </form>
        <section className="card output-card">
          {!draft ? <div className="empty-output"><div className="empty-icon">✦</div><h2>مسودتك ستظهر هنا</h2><p>كل المخرجات قوالب أولية تحت إشرافك وليست بديلاً عن مراجعة المنهج.</p></div> : <>
            <div className="form-top"><div><p className="eyebrow">نسخة قابلة للتعديل · v{draft.version}</p><h2>{draft.title}</h2></div><button className="quiet" onClick={() => window.print()}>PDF / طباعة</button></div>
            <textarea className="draft-editor" value={edited} onChange={(event) => setEdited(event.target.value)} rows={24} aria-label="محرر المسودة" />
            {concoursWarning && <p className="notice">{concoursWarning}</p>}
            {citations.length > 0 && <aside className="citation-box"><strong>المراجع المسترجعة</strong>{citations.map((citation, index) => <p key={`${citation.title}-${index}`}>{citation.citation ? <a href={citation.citation} target="_blank" rel="noreferrer">{citation.title}</a> : citation.title} · ثقة الاسترجاع {citation.confidence} · {citation.source_trust}</p>)}</aside>}
            <div className="output-actions"><button className="primary" onClick={saveVersion}>حفظ نسخة جديدة</button><button className="secondary-button" onClick={exportDocx}>تصدير DOCX</button>{task === "assessment" && <button className="secondary-button" onClick={createVariants}>إنشاء 3 نسخ متكافئة</button>}</div>
          </>}
        </section>
      </div>
    </main>
  );
}
