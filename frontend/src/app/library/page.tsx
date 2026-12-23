"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

type Doc = { id: string; title: string; document_type: string; language: string; content: string; version: number; parent_id?: string | null };
type Suggestion = { id: string; finding: string; proposed_text: string };

const copy: Record<Language, Record<string, string>> = {
  fr: {
    intro: "Archives privées", title: "Ma bibliothèque pédagogique",
    description: "Vos documents ne sont pas partagés. Ajoutez vos fichiers et examinez les suggestions avant d'enregistrer une version améliorée.",
    login: "Connectez-vous pour accéder à votre bibliothèque.", reviewFailed: "La révision a échoué.",
    decisionFailed: "Impossible d'enregistrer votre décision.", accepted: "Suggestion acceptée et nouvelle version enregistrée.",
    saveFailed: "Impossible d'enregistrer la version.", saved: "Version v{version} enregistrée dans votre espace privé.",
    uploadFailed: "Impossible de téléverser le document.", added: "Document ajouté à votre bibliothèque.",
    styleUpdated: "Profil stylistique mis à jour à partir de {count} documents.", sourceMissing: "Aucun fichier original n'est disponible pour ce document.",
    myDocuments: "Mes documents", documentTitle: "Titre du document", optionalName: "Titre facultatif",
    documentLanguage: "Langue du document", fileLabel: "PDF, DOCX ou image nette", add: "Ajouter à ma bibliothèque",
    uploadLimit: "10 Mo maximum. L'OCR des images nécessite Tesseract et les données de langue sur le serveur.",
    styleProfile: "Créer mon profil de style", chooseDocument: "Choisissez un document à réviser",
    reviewNote: "La révision automatique fournit des suggestions indicatives ; vous gardez la décision finale.",
    compare: "Comparer et réviser", download: "Télécharger l'original", review: "Proposer une révision",
    acceptedVersion: "Accepter et enregistrer une version", reject: "Refuser", recordedDiffs: "Modifications enregistrées",
    original: "Original", editable: "Votre version modifiable", saveImproved: "Enregistrer la version améliorée",
    print: "Imprimer / PDF",
    patchTitle: "Modifier un seul passage", patchItem: "Passage exact à modifier", patchInstruction: "Modification souhaitée",
    patchTypeLabel: "Élément", patchAction: "Appliquer une modification ciblée", patchSaved: "Le passage a été modifié et enregistré dans une nouvelle version.",
  },
  ar: {
    intro: "أرشيف خاص ومعزول", title: "مكتبتي البيداغوجية",
    description: "مستنداتك لا تُشارك مع مستخدمين آخرين. أضف مستنداتك وراجع المقترحات قبل إنشاء نسخة محسّنة.",
    login: "سجّل الدخول لفتح مكتبتك الخاصة.", reviewFailed: "تعذّرت المراجعة.",
    decisionFailed: "تعذّر حفظ القرار.", accepted: "قُبل الاقتراح وحُفظت نسخة جديدة.",
    saveFailed: "تعذّر حفظ النسخة.", saved: "حُفظت النسخة v{version} ضمن مساحتك الخاصة.",
    uploadFailed: "تعذّر رفع المستند.", added: "أضيف المستند إلى مكتبتك الخاصة.",
    styleUpdated: "تم تحديث ملف الأسلوب من {count} مستندات.", sourceMissing: "لا يوجد ملف أصلي مرفوع لهذا المستند.",
    myDocuments: "مستنداتي", documentTitle: "عنوان المستند", optionalName: "اسم اختياري",
    documentLanguage: "لغة المستند", fileLabel: "PDF أو DOCX أو صورة واضحة", add: "إضافة إلى مكتبتي",
    uploadLimit: "10 MB كحد أقصى. OCR للصور يحتاج تثبيت Tesseract وبيانات اللغة المختارة على الخادم.",
    styleProfile: "استخراج ملف أسلوبي", chooseDocument: "اختر مستنداً للمراجعة",
    reviewNote: "المراجعة الآلية تقدم ملاحظات أولية فقط، وتترك قرار التعديل لك.",
    compare: "مقارنة ومراجعة يدوية", download: "تنزيل الأصل", review: "اقتراح مراجعة",
    acceptedVersion: "قبول وحفظ نسخة", reject: "رفض", recordedDiffs: "الفروقات المسجلة",
    original: "الأصل", editable: "نسختك القابلة للتعديل", saveImproved: "حفظ نسخة محسّنة",
    print: "طباعة / PDF",
    patchTitle: "تعديل فقرة أو سؤال واحد", patchItem: "النص المحدد كما يظهر في النسخة", patchInstruction: "التعديل المطلوب",
    patchTypeLabel: "نوع العنصر", patchAction: "تطبيق تعديل موضعي", patchSaved: "تم تعديل المقطع وحفظ نسخة جديدة.",
  },
  en: {
    intro: "Private archive", title: "My teaching library",
    description: "Your documents are private. Add files and review suggestions before saving an improved version.",
    login: "Sign in to open your private library.", reviewFailed: "Review failed.",
    decisionFailed: "Could not save your decision.", accepted: "Suggestion accepted and a new version was saved.",
    saveFailed: "Could not save the version.", saved: "Version v{version} saved to your private workspace.",
    uploadFailed: "Could not upload the document.", added: "Document added to your library.",
    styleUpdated: "Style profile updated from {count} documents.", sourceMissing: "No original uploaded file exists for this document.",
    myDocuments: "My documents", documentTitle: "Document title", optionalName: "Optional title",
    documentLanguage: "Document language", fileLabel: "PDF, DOCX, or clear image", add: "Add to my library",
    uploadLimit: "10 MB maximum. Image OCR requires Tesseract and the selected language data on the server.",
    styleProfile: "Build my style profile", chooseDocument: "Select a document to review",
    reviewNote: "Automated review provides preliminary suggestions; you make the final editing decisions.",
    compare: "Compare and review", download: "Download original", review: "Suggest review",
    acceptedVersion: "Accept and save version", reject: "Reject", recordedDiffs: "Recorded changes",
    original: "Original", editable: "Your editable version", saveImproved: "Save improved version",
    print: "Print / PDF",
    patchTitle: "Edit one passage", patchItem: "Exact text to change", patchInstruction: "Requested change",
    patchTypeLabel: "Item type", patchAction: "Apply surgical edit", patchSaved: "The passage was revised and saved as a new version.",
  },
};

export default function LibraryPage() {
  const language = useLanguage();
  const text = copy[language];
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [selected, setSelected] = useState<Doc | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [edited, setEdited] = useState("");
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [uploadLanguage, setUploadLanguage] = useState("fr");
  const [uploadLanguageManuallySelected, setUploadLanguageManuallySelected] = useState(false);
  const [unifiedDiff, setUnifiedDiff] = useState<string[]>([]);
  const [patchSourceId, setPatchSourceId] = useState("");
  const [patchText, setPatchText] = useState("");
  const [patchInstruction, setPatchInstruction] = useState("");
  const [patchType, setPatchType] = useState<"paragraph" | "question">("paragraph");

  async function load() {
    const response = await fetch(`${api}/api/library`, { credentials: "include" });
    if (!response.ok) { setMessage(text.login); return; }
    setDocuments(await response.json());
  }
  useEffect(() => {
    if (!uploadLanguageManuallySelected) setUploadLanguage(language);
  }, [language, uploadLanguageManuallySelected]);
  useEffect(() => { void load(); }, []);

  async function review() {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/review`, { method: "POST", credentials: "include" });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? text.reviewFailed); return; }
    setSuggestions(result);
  }

  async function decide(suggestion: Suggestion, accept: boolean) {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/suggestions/${suggestion.id}/decision?accept=${accept}`, {
      method: "POST", credentials: "include",
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? text.decisionFailed); return; }
    setSuggestions((items) => items.filter((item) => item.id !== suggestion.id));
    if (accept) {
      setMessage(text.accepted);
      const versionNumber = result.version?.version;
      if (versionNumber) {
        setPatchSourceId(result.version.id);
        const diffResponse = await fetch(`${api}/api/library/${selected.id}/diff?version=${versionNumber}`, { credentials: "include" });
        if (diffResponse.ok) setUnifiedDiff((await diffResponse.json()).diff);
        if (result.version.content) setEdited(result.version.content);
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
    if (!response.ok) { setMessage(result.detail ?? text.saveFailed); return; }
    setPatchSourceId(result.id);
    setMessage(text.saved.replace("{version}", String(result.version)));
    const diffResponse = await fetch(`${api}/api/library/${selected.id}/diff?version=${result.version}`, { credentials: "include" });
    if (diffResponse.ok) setUnifiedDiff((await diffResponse.json()).diff);
    await load();
  }

  async function patchOneItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !patchSourceId) return;
    const key = crypto.randomUUID();
    const response = await fetch(`${api}/api/agent/patch-item`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({
        document_id: patchSourceId,
        item_type: patchType,
        item_text: patchText,
        instruction: patchInstruction,
        language: selected.language,
        idempotency_key: key,
      }),
    });
    const result = await response.json();
    if (!response.ok) { setMessage(result.detail ?? text.reviewFailed); return; }
    setEdited(result.content);
    setPatchSourceId(result.document.id);
    setMessage(text.patchSaved);
    const diffResponse = await fetch(`${api}/api/library/${selected.id}/diff?version=${result.document.version}`, { credentials: "include" });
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
    if (!response.ok) { setMessage(result.detail ?? text.uploadFailed); return; }
    setMessage(text.added);
    setFile(null);
    await load();
  }

  async function buildStyle() {
    const response = await fetch(`${api}/api/library/style/rebuild`, { method: "POST", credentials: "include" });
    const result = await response.json();
    setMessage(response.ok ? text.styleUpdated.replace("{count}", String(result.sample_count)) : result.detail);
  }

  async function downloadSource() {
    if (!selected) return;
    const response = await fetch(`${api}/api/library/${selected.id}/source`, { credentials: "include" });
    if (!response.ok) { setMessage(text.sourceMissing); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = selected.title;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <main className="page-wrap" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
    <section className="page-intro"><p className="eyebrow">{text.intro}</p><h1>{text.title}</h1><p>{text.description}</p></section>
    <div className="library-grid">
      <aside className="card library-sidebar">
        <h2>{text.myDocuments}</h2>
        <form className="upload-form" onSubmit={upload}>
          <label>{text.documentTitle}<input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={text.optionalName} /></label>
          <label>{text.documentLanguage}<select value={uploadLanguage} onChange={(event) => { setUploadLanguage(event.target.value); setUploadLanguageManuallySelected(true); }}><option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option></select></label>
          <label>{text.fileLabel}<input type="file" accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required /></label>
          <button className="secondary-button">{text.add}</button>
          <small className="muted">{text.uploadLimit}</small>
        </form>
        <button className="secondary-button full-width" onClick={buildStyle}>{text.styleProfile}</button>
        <div className="document-list">{documents.map((document) => <button key={document.id} className={`document-item ${selected?.id === document.id ? "selected" : ""}`} onClick={() => { setSelected(document); setEdited(document.content); setPatchSourceId(document.id); setPatchText(""); setPatchInstruction(""); setSuggestions([]); setUnifiedDiff([]); }}><strong>{document.title}</strong><small>{document.document_type} · v{document.version}</small></button>)}</div>
      </aside>
      <section className="card editor-card">
        {!selected ? <div className="empty-output"><div className="empty-icon">▤</div><h2>{text.chooseDocument}</h2><p>{text.reviewNote}</p></div> : <>
          <div className="form-top"><div><p className="eyebrow">{text.compare}</p><h2>{selected.title}</h2></div><div className="output-actions"><button className="secondary-button" onClick={downloadSource}>{text.download}</button><button className="secondary-button" onClick={review}>{text.review}</button></div></div>
          {message && <p className="notice">{message}</p>}
          {suggestions.map((suggestion) => <article className="suggestion" key={suggestion.id}><strong>{suggestion.finding}</strong><p>{suggestion.proposed_text}</p><div className="suggestion-actions"><button className="primary" onClick={() => decide(suggestion, true)}>{text.acceptedVersion}</button><button className="secondary-button" onClick={() => decide(suggestion, false)}>{text.reject}</button></div></article>)}
          {unifiedDiff.length > 0 && <div className="unified-diff"><h3>{text.recordedDiffs}</h3><pre>{unifiedDiff.join("\n")}</pre></div>}
          <div className="diff-columns"><div><h3>{text.original}</h3><pre>{selected.content}</pre></div><div><h3>{text.editable}</h3><textarea value={edited} onChange={(event) => setEdited(event.target.value)} rows={22} /></div></div>
          <form className="surgical-edit" onSubmit={patchOneItem}>
            <h3>{text.patchTitle}</h3>
            <label>{text.patchTypeLabel}<select value={patchType} onChange={(event) => setPatchType(event.target.value as "paragraph" | "question")}><option value="paragraph">{language === "ar" ? "فقرة" : language === "fr" ? "Paragraphe" : "Paragraph"}</option><option value="question">{language === "ar" ? "سؤال" : language === "fr" ? "Question" : "Question"}</option></select></label>
            <label>{text.patchItem}<textarea value={patchText} onChange={(event) => setPatchText(event.target.value)} rows={3} required /></label>
            <label>{text.patchInstruction}<textarea value={patchInstruction} onChange={(event) => setPatchInstruction(event.target.value)} rows={2} minLength={3} maxLength={1000} required /></label>
            <button className="secondary-button" type="submit">{text.patchAction}</button>
          </form>
          <div className="output-actions"><button className="primary" onClick={saveEdit}>{text.saveImproved}</button><button className="secondary-button" onClick={() => window.print()}>{text.print}</button></div>
        </>}
      </section>
    </div>
  </main>;
}
