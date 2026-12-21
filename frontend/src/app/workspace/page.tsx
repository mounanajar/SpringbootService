"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

type Question = { prompt: string; points: number; correction: string };
type Draft = { id: string; title: string; content: string; language: string; version: number };
type Citation = { title: string; citation: string | null; source_trust: string; confidence: number };
type Profile = { user: { cycle: string; grade: string; subject: string; preferred_language: string }; credits_remaining: number };
type DraftTask = "lesson" | "activity" | "assessment" | "report";

const copy: Record<Language, Record<string, string>> = {
  fr: {
    loginRequired: "Connectez-vous pour continuer.", intro: "Votre espace de travail quotidien", title: "Préparez votre brouillon",
    description: "Créez une leçon, une activité ou une évaluation, puis relisez-la et modifiez-la avant de l'utiliser.",
    whatToday: "Que préparons-nous aujourd'hui ?", units: "crédits", draftType: "Type de brouillon",
    lesson: "Leçon / fiche pédagogique", activity: "Activité et différenciation", assessment: "Évaluation", report: "Note pédagogique générale",
    lessonHint: "Préparer une séance structurée", activityHint: "Adapter une activité aux besoins", assessmentHint: "Construire un contrôle équilibré", reportHint: "Rédiger une observation utile",
    yourProfile: "Votre contexte pédagogique", profileMissing: "Complétez votre niveau et votre matière dans votre compte.",
    topic: "Sujet", topicPlaceholder: "Ex. : addition des fractions", objectives: "Objectifs ou compétences (un par ligne)",
    objectivePlaceholder: "Résoudre un problème...", duration: "Durée en minutes", examTrack: "Concours",
    noSimulation: "Sans simulation", sixth: "Sixième année primaire", ninth: "Neuvième année de base", bac: "Baccalauréat",
    totalPoints: "Total des points", questionsRubric: "Questions et barème", question: "Question", points: "Points",
    correction: "Corrigé type", deleteQuestion: "Supprimer la question", addQuestion: "+ Ajouter une question",
    draftLanguage: "Langue du brouillon", preparing: "Préparation…", createDraft: "Créer un brouillon à vérifier",
    privacy: "N'indiquez pas les noms des élèves ni de données personnelles sur des mineurs.",
    draftAppears: "Votre brouillon apparaîtra ici", reviewNote: "Les documents générés sont des modèles à vérifier et ne remplacent pas la consultation du programme.",
    editable: "Version modifiable", print: "PDF / Imprimer", editor: "Éditeur du brouillon", references: "Références trouvées",
    retrievalConfidence: "Fiabilité de la recherche", saveVersion: "Enregistrer une nouvelle version", export: "Exporter en DOCX",
    createVariants: "Créer 3 variantes équivalentes", pointsMismatch: "Le total actuel est {sum} et doit être égal à {total}.",
    fillQuestions: "Rédigez chaque question avant de créer l'évaluation.", draftFailed: "Impossible de créer le brouillon.",
    localGenerated: "Modèle local créé ; vérifiez le contenu et ajoutez votre expertise et vos sources.",
    ollamaGenerated: "Créé avec un modèle Ollama local ; vérifiez la précision, la durée et le contenu avant utilisation.",
    connectionError: "Impossible de joindre le serveur.", saveFailed: "Impossible d'enregistrer la version.",
    versionSaved: "Version v{version} enregistrée dans votre bibliothèque privée.", exportFailed: "Impossible d'exporter en DOCX.",
    variantFailed: "Impossible de créer les variantes.", variantsCreated: "{count} variantes avec un ordre différent des questions ont été créées ; vérifiez leur équivalence.",
  },
  ar: {
    loginRequired: "سجّل الدخول أولاً للمتابعة.", intro: "مساحة عملك اليومية", title: "حضّر مسودتك",
    description: "أنشئ جذاذة أو نشاطاً أو فرضاً، ثم راجعه وعدّله قبل استخدامه.",
    whatToday: "ماذا نعدّ اليوم؟", units: "وحدة", draftType: "نوع المسودة",
    lesson: "جذاذة / درس", activity: "نشاط وتمايز", assessment: "فرض أو تقييم", report: "ملاحظة تربوية عامة",
    lessonHint: "إعداد حصة منظمة", activityHint: "تكييف نشاط حسب الاحتياجات", assessmentHint: "إعداد تقييم متوازن", reportHint: "صياغة ملاحظة تربوية مفيدة",
    yourProfile: "سياقك التربوي", profileMissing: "أكمل المستوى والمادة في صفحة حسابك.",
    topic: "الموضوع", topicPlaceholder: "مثال: جمع الكسور", objectives: "الأهداف أو المهارات (كل هدف في سطر)",
    objectivePlaceholder: "حلّ وضعية مسألة...", duration: "المدة بالدقائق", examTrack: "سلك المناظرة",
    noSimulation: "بدون محاكاة", sixth: "السادسة ابتدائي", ninth: "التاسعة أساسي", bac: "البكالوريا",
    totalPoints: "مجموع الفرض", questionsRubric: "الأسئلة وسلم الإسناد", question: "السؤال", points: "النقاط",
    correction: "الإصلاح النموذجي", deleteQuestion: "حذف السؤال", addQuestion: "+ إضافة سؤال",
    draftLanguage: "لغة المسودة", preparing: "جارٍ التحضير...", createDraft: "إنشاء مسودة للمراجعة",
    privacy: "لا تُدخل أسماء التلاميذ أو بيانات شخصية عن القُصّر.",
    draftAppears: "مسودتك ستظهر هنا", reviewNote: "كل المخرجات قوالب أولية تحت إشرافك وليست بديلاً عن مراجعة المنهج.",
    editable: "نسخة قابلة للتعديل", print: "PDF / طباعة", editor: "محرر المسودة", references: "المراجع المسترجعة",
    retrievalConfidence: "ثقة الاسترجاع", saveVersion: "حفظ نسخة جديدة", export: "تصدير DOCX",
    createVariants: "إنشاء 3 نسخ متكافئة", pointsMismatch: "مجموع النقاط الحالي {sum} ويجب أن يساوي {total}.",
    fillQuestions: "اكتب نص كل سؤال قبل إنشاء الفرض.", draftFailed: "تعذّر إنشاء المسودة.",
    localGenerated: "أُنشئت مسودة قالب محلي؛ راجع محتواها وأضف خبرتك ومصادرك.",
    ollamaGenerated: "أُنشئت بمساعدة نموذج Ollama محلي؛ راجع الدقة والمدة والمحتوى قبل الاستخدام.",
    connectionError: "تعذّر الاتصال بالخادم.", saveFailed: "لم يتم حفظ النسخة.",
    versionSaved: "حُفظت نسخة v{version} في مكتبتك الخاصة.", exportFailed: "تعذّر تصدير DOCX.",
    variantFailed: "تعذّر إنشاء النسخ المتكافئة.", variantsCreated: "أُنشئت {count} نسخ بترتيب أسئلة مختلف؛ راجع تكافؤها قبل اعتمادها.",
  },
  en: {
    loginRequired: "Sign in first to continue.", intro: "Your daily workspace", title: "Prepare your draft",
    description: "Create a lesson, activity, or assessment, then review and edit it before use.",
    whatToday: "What are we preparing today?", units: "credits", draftType: "Draft type",
    lesson: "Lesson plan", activity: "Activity and differentiation", assessment: "Assessment", report: "General teaching note",
    lessonHint: "Plan a structured lesson", activityHint: "Adapt an activity to learner needs", assessmentHint: "Build a balanced assessment", reportHint: "Write a useful teaching note",
    yourProfile: "Your teaching context", profileMissing: "Add your grade and subject in your account.",
    topic: "Topic", topicPlaceholder: "For example: adding fractions", objectives: "Objectives or skills (one per line)",
    objectivePlaceholder: "Solve a word problem...", duration: "Duration in minutes", examTrack: "Exam track",
    noSimulation: "No simulation", sixth: "Sixth year primary", ninth: "Ninth year basic", bac: "Baccalaureate",
    totalPoints: "Total points", questionsRubric: "Questions and grading rubric", question: "Question", points: "Points",
    correction: "Suggested answer", deleteQuestion: "Delete question", addQuestion: "+ Add question",
    draftLanguage: "Draft language", preparing: "Preparing…", createDraft: "Create draft for review",
    privacy: "Do not enter pupils' names or personal information about minors.",
    draftAppears: "Your draft will appear here", reviewNote: "Generated content is a template for you to review, not a substitute for checking the curriculum.",
    editable: "Editable version", print: "PDF / Print", editor: "Draft editor", references: "Retrieved references",
    retrievalConfidence: "Retrieval confidence", saveVersion: "Save new version", export: "Export DOCX",
    createVariants: "Create 3 equivalent variants", pointsMismatch: "The current total is {sum}; it must equal {total}.",
    fillQuestions: "Enter every question before creating the assessment.", draftFailed: "Could not create the draft.",
    localGenerated: "A local template draft was created; review it and add your expertise and sources.",
    ollamaGenerated: "Created with a local Ollama model; check accuracy, duration, and content before use.",
    connectionError: "Could not connect to the server.", saveFailed: "Could not save the version.",
    versionSaved: "Version v{version} saved to your private library.", exportFailed: "Could not export DOCX.",
    variantFailed: "Could not create variants.", variantsCreated: "{count} variants with reordered questions were created; check equivalence before using them.",
  },
};

export default function WorkspacePage() {
  const uiLanguage = useLanguage();
  const text = copy[uiLanguage];
  const [profile, setProfile] = useState<Profile | null>(null);
  const [task, setTask] = useState<DraftTask>("lesson");
  const [topic, setTopic] = useState("");
  const [objectives, setObjectives] = useState("");
  const [minutes, setMinutes] = useState(50);
  const [language, setLanguage] = useState<Language>("fr");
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
  const taskOptions: { id: DraftTask; icon: string; title: string; hint: string }[] = [
    { id: "lesson", icon: "▤", title: text.lesson, hint: text.lessonHint },
    { id: "activity", icon: "✦", title: text.activity, hint: text.activityHint },
    { id: "assessment", icon: "✓", title: text.assessment, hint: text.assessmentHint },
    { id: "report", icon: "☷", title: text.report, hint: text.reportHint },
  ];

  useEffect(() => {
    fetch(`${api}/api/account`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error(text.loginRequired);
        const value = await response.json();
        setProfile(value);
      })
      .catch(() => setMessage(text.loginRequired));
  }, [text.loginRequired]);

  useEffect(() => setLanguage(uiLanguage), [uiLanguage]);

  function updateQuestion(index: number, field: keyof Question, value: string) {
    setQuestions((current) => current.map((item, position) => position === index
      ? { ...item, [field]: field === "points" ? Number(value) : value }
      : item));
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    if (task === "assessment" && Math.round(pointsSum * 100) !== Math.round(totalPoints * 100)) {
      setMessage(text.pointsMismatch.replace("{sum}", String(pointsSum)).replace("{total}", String(totalPoints)));
      return;
    }
    if (task === "assessment" && questions.some((question) => !question.prompt.trim())) {
      setMessage(text.fillQuestions);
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
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : text.draftFailed);
      setDraft(result.document);
      setExportId(result.document.id);
      setCitations(result.citations ?? []);
      setConcoursWarning(result.concours_warning ?? null);
      setEdited(result.document.content);
      setMessage(result.generation_mode === "ollama_local" ? text.ollamaGenerated : text.localGenerated);
      await refreshCredits();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : text.connectionError);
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
      setMessage(typeof result.detail === "string" ? result.detail : text.saveFailed);
      return;
    }
    setExportId(result.id);
    setMessage(text.versionSaved.replace("{version}", String(result.version)));
  }

  async function exportDocx() {
    if (!draft) return;
    const response = await fetch(`${api}/api/library/${exportId || draft.id}/export.docx`, { credentials: "include" });
    if (!response.ok) {
      setMessage(text.exportFailed);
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
      setMessage(result.detail ?? text.variantFailed);
      return;
    }
    setMessage(text.variantsCreated.replace("{count}", String(result.variants.length)));
    await refreshCredits();
  }

  return (
    <main className="page-wrap" lang={uiLanguage} dir={uiLanguage === "ar" ? "rtl" : "ltr"}>
      <section className="page-intro"><p className="eyebrow">{text.intro}</p><h1>{text.title}</h1><p>{text.description}</p></section>
      <div className="workspace-grid">
        <form className="card workspace-form" onSubmit={generate}>
          <div className="form-top"><div><p className="eyebrow">{text.draftType}</p><h2>{text.whatToday}</h2></div><span className="credit-pill">{profile?.credits_remaining ?? "—"} {text.units}</span></div>
          <div className="profile-context">
            <span>{text.yourProfile}</span>
            <strong>{profile?.user ? `${profile.user.grade} · ${profile.user.subject}` : text.profileMissing}</strong>
          </div>
          <div className="task-options" role="group" aria-label={text.draftType}>
            {taskOptions.map((option) => (
              <button
                type="button"
                key={option.id}
                className={`task-option${task === option.id ? " selected" : ""}`}
                aria-pressed={task === option.id}
                onClick={() => setTask(option.id)}
              >
                <span className="task-option-icon" aria-hidden="true">{option.icon}</span>
                <span className="task-option-copy"><strong>{option.title}</strong><small>{option.hint}</small></span>
              </button>
            ))}
          </div>
          <label>{text.topic}<input value={topic} onChange={(event) => setTopic(event.target.value)} required minLength={2} placeholder={text.topicPlaceholder} /></label>
          <label>{text.objectives}<textarea value={objectives} onChange={(event) => setObjectives(event.target.value)} rows={3} placeholder={text.objectivePlaceholder} /></label>
          {task !== "assessment" && <label>{text.duration}<input type="number" min={10} max={240} value={minutes} onChange={(event) => setMinutes(Number(event.target.value))} /></label>}
          {task === "assessment" && <>
            <label>{text.examTrack}<select value={examTrack} onChange={(event) => setExamTrack(event.target.value)}><option value="none">{text.noSimulation}</option><option value="sixieme_concours">{text.sixth}</option><option value="neuvieme_base">{text.ninth}</option><option value="bac">{text.bac}</option></select></label>
            <label>{text.totalPoints}<input type="number" min={1} value={totalPoints} onChange={(event) => setTotalPoints(Number(event.target.value))} /></label>
            <div className="question-editor"><div className="form-top"><h3>{text.questionsRubric}</h3><span>{pointsSum} / {totalPoints}</span></div>
              {questions.map((question, index) => <div className="question-row" key={index}>
                <label>{text.question} {index + 1}<textarea value={question.prompt} onChange={(event) => updateQuestion(index, "prompt", event.target.value)} rows={2} /></label>
                <div className="row"><label>{text.points}<input type="number" min={0} step="0.25" value={question.points} onChange={(event) => updateQuestion(index, "points", event.target.value)} /></label><label>{text.correction}<input value={question.correction} onChange={(event) => updateQuestion(index, "correction", event.target.value)} /></label></div>
                {questions.length > 1 && <button type="button" className="text-button" onClick={() => setQuestions((items) => items.filter((_, position) => position !== index))}>{text.deleteQuestion}</button>}
              </div>)}
              <button type="button" className="secondary-button" onClick={() => setQuestions((items) => [...items, { prompt: "", points: 0, correction: "" }])}>{text.addQuestion}</button>
            </div>
          </>}
          <label>{text.draftLanguage}<select value={language} onChange={(event) => setLanguage(event.target.value as Language)}><option value="fr">Français</option><option value="ar">العربية</option><option value="en">English</option></select></label>
          {message && <p className="notice" role="status">{message}</p>}
          <button className="primary" disabled={busy}>{busy ? text.preparing : text.createDraft}</button>
          <small className="muted">{text.privacy}</small>
        </form>
        <section className="card output-card">
          {!draft ? <div className="empty-output"><div className="empty-icon">✦</div><h2>{text.draftAppears}</h2><p>{text.reviewNote}</p></div> : <>
            <div className="form-top"><div><p className="eyebrow">{text.editable} · v{draft.version}</p><h2>{draft.title}</h2></div><button className="quiet" onClick={() => window.print()}>{text.print}</button></div>
            <textarea className="draft-editor" value={edited} onChange={(event) => setEdited(event.target.value)} rows={24} aria-label={text.editor} />
            {concoursWarning && <p className="notice">{concoursWarning}</p>}
            {citations.length > 0 && <aside className="citation-box"><strong>{text.references}</strong>{citations.map((citation, index) => <p key={`${citation.title}-${index}`}>{citation.citation ? <a href={citation.citation} target="_blank" rel="noreferrer">{citation.title}</a> : citation.title} · {text.retrievalConfidence} {citation.confidence} · {citation.source_trust}</p>)}</aside>}
            <div className="output-actions"><button className="primary" onClick={saveVersion}>{text.saveVersion}</button><button className="secondary-button" onClick={exportDocx}>{text.export}</button>{task === "assessment" && <button className="secondary-button" onClick={createVariants}>{text.createVariants}</button>}</div>
          </>}
        </section>
      </div>
    </main>
  );
}
