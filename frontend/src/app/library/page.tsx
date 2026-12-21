"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";

type Doc = { id: string; title: string; document_type: string; language: string; content: string; version: number };
type Suggestion = { id: string; finding: string; proposed_text: string };

export default function LibraryPage() {
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [selected, setSelected] = useState<Doc | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [edited, setEdited] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [uploadLanguage, setUploadLanguage] = useState("ar");
  const [unifiedDiff, setUnifiedDiff] = useState<string[]>([]);

  async function load() {
    const response = await fetch(`${api}/api/library`, { credentials: "include" });
    if (!response.ok) { setMessage("سجّل الدخول لفتح مكتبتك الخاصة."); return; }
    setDocuments(await response.json());
  }
  useEffect(() => { void load(); }, []);

  async function review() {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/review`, { method: "POST", credentials: "include" });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? "تعذّرت المراجعة."); return; }
    setSuggestions(result);
  }

  async function decide(suggestion: Suggestion, accept: boolean) {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/suggestions/${suggestion.id}/decision?accept=${accept}`, {
      method: "POST", credentials: "include",
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? "تعذّر حفظ القرار."); return; }
    setSuggestions((items) => items.filter((item) => item.id !== suggestion.id));
    if (accept) {
      setMessage("قُبل الاقتراح وحُفظت نسخة جديدة.");
      const versionNumber = result.version?.version;
      if (versionNumber) {
        const diffResponse = await fetch(`${api}/api/library/${selected.id}/diff?version=${versionNumber}`, { credentials: "include" });
        if (diffResponse.ok) setUnifiedDiff((await diffResponse.json()).diff);
      }
    }
    await load();
  }

  async function saveEdit() {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/versions`, {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: edited, reason: "Teacher manual edit" }),
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? "تعذّر حفظ النسخة."); return; }
    setMessage(`حُفظت النسخة v${result.version} ضمن مساحتك الخاصة.`);
    const diffResponse = await fetch(`${api}/api/library/${selected.id}/diff?version=${result.version}`, { credentials: "include" });
    if (diffResponse.ok) setUnifiedDiff((await diffResponse.json()).diff);
    await load();
  }

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file) return;
    const data = new FormData();
    data.set("file", file);
    data.set("title", title || file.name);
    data.set("document_type", "lesson");
    data.set("language", uploadLanguage);
    const response = await fetch(`${api}/api/library/upload`, { method: "POST", credentials: "include", body: data });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? "تعذّر رفع المستند."); return; }
    setMessage("أضيف المستند إلى مكتبتك الخاصة.");
    setFile(null);
    await load();
  }

  async function buildStyle() {
    const response = await fetch(`${api}/api/library/style/rebuild`, { method: "POST", credentials: "include" });
    const result = await response.json();
    setMessage(response.ok ? `تم تحديث ملف الأسلوب من ${result.sample_count} مستندات.` : result.detail);
  }

  async function downloadSource() {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/source`, { credentials: "include" });
    if (!response.ok) { setMessage("لا يوجد ملف أصلي مرفوع لهذا المستند."); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = selected.title;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <main className="page-wrap">
    <section className="page-intro"><p className="eyebrow">أرشيف خاص ومعزول</p><h1>مكتبتي البيداغوجية</h1><p>مستنداتك لا تُشارك مع مستخدمين آخرين. أضف مستنداتك وراجع المقترحات قبل إنشاء نسخة محسّنة.</p></section>
    <div className="library-grid">
      <aside className="card library-sidebar">
        <h2>مستنداتي</h2>
        <form className="upload-form" onSubmit={upload}>
          <label>عنوان المستند<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="اسم اختياري" /></label>
          <label>لغة المستند<select value={uploadLanguage} onChange={(event) => setUploadLanguage(event.target.value)}><option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option></select></label>
          <label>PDF أو DOCX أو صورة واضحة<input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required /></label>
          <button className="secondary-button">إضافة إلى مكتبتي</button>
          <small className="muted">10 MB كحد أقصى. OCR للصور يحتاج تثبيت Tesseract وبيانات اللغة المختارة على الخادم.</small>
        </form>
        <button className="secondary-button full-width" onClick={buildStyle}>استخراج ملف أسلوبي</button>
        <div className="document-list">{documents.map((document) => <button key={document.id} className={`document-item ${selected?.id === document.id ? "selected" : ""}`} onClick={() => { setSelected(document); setEdited(document.content); setSuggestions([]); setUnifiedDiff([]); }}><strong>{document.title}</strong><small>{document.document_type} · v{document.version}</small></button>)}</div>
      </aside>
      <section className="card editor-card">
        {!selected ? <div className="empty-output"><div className="empty-icon">▤</div><h2>اختر مستنداً للمراجعة</h2><p>المراجعة الآلية تقدم ملاحظات أولية فقط، وتترك قرار التعديل لك.</p></div> : <>
          <div className="form-top"><div><p className="eyebrow">مقارنة ومراجعة يدوية</p><h2>{selected.title}</h2></div><div className="output-actions"><button className="secondary-button" onClick={downloadSource}>تنزيل الأصل</button><button className="secondary-button" onClick={review}>اقتراح مراجعة</button></div></div>
          {message && <p className="notice">{message}</p>}
          {suggestions.map((suggestion) => <article className="suggestion" key={suggestion.id}><strong>{suggestion.finding}</strong><p>{suggestion.proposed_text}</p><div className="suggestion-actions"><button className="primary" onClick={() => decide(suggestion, true)}>قبول وحفظ نسخة</button><button className="secondary-button" onClick={() => decide(suggestion, false)}>رفض</button></div></article>)}
          {unifiedDiff.length > 0 && <div className="unified-diff"><h3>الفروقات المسجلة</h3><pre>{unifiedDiff.join("\n")}</pre></div>}
          <div className="diff-columns"><div><h3>الأصل</h3><pre>{selected.content}</pre></div><div><h3>نسختك القابلة للتعديل</h3><textarea value={edited} onChange={(event) => setEdited(event.target.value)} rows={22} /></div></div>
          <div className="output-actions"><button className="primary" onClick={saveEdit}>حفظ نسخة محسّنة</button><button className="secondary-button" onClick={() => window.print()}>طباعة / PDF</button></div>
        </>}
      </section>
    </div>
  </main>;
}
