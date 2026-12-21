"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

type Question = { prompt: string; points: number; correction: string };
type Draft = { id: string; title: string; content: string; language: string; version: number };
type Citation = { title: string; citation: string | null; source_trust: string; confidence: number };
type Profile = { user: { cycle: string; grade: string; subject: string; preferred_language: string }; credits_remaining: number };
type DraftTask = "explanation" | "activity" | "assessment";

const copy: Record<Language, Record<string, string>> = {
  fr: {
    loginRequired: "Connectez-vous pour continuer.", intro: "Votre atelier pédagogique avec l'IA", title: "Créons ensemble",
    description: "Décrivez votre idée, obtenez une première proposition de l'IA, puis demandez-lui des modifications avant d'enregistrer votre version.",
    whatToday: "Que voulez-vous préparer ?", units: "crédits", draftType: "Votre objectif",
    explanation: "Explication pédagogique", activity: "Exercices et activités", assessment: "Examen ou évaluation",
    explanationHint: "Expliquer une notion pas à pas", activityHint: "Créer des exercices avec corrigé", assessmentHint: "Générer un sujet et son barème",
    yourProfile: "Votre contexte pédagogique", profileMissing: "Complétez votre niveau et votre matière dans votre compte.",
    topic: "Sujet ou consigne", topicPlaceholder: "Ex. : expliquer l'addition des fractions avec un exemple", objectives: "Objectifs ou précisions (un par ligne)",
    objectivePlaceholder: "Résoudre un problème...", duration: "Durée en minutes", examTrack: "Concours",
    noSimulation: "Aucun concours", sixth: "Sixième année primaire", ninth: "Neuvième année de base", bac: "Baccalauréat",
    totalPoints: "Note totale", questionsRubric: "Questions de départ (facultatif)", question: "Question", points: "Points",
    correction: "Réponse attendue (facultatif)", deleteQuestion: "Supprimer la question", addQuestion: "+ Ajouter une idée de question",
    questionSeedHelp: "Laissez cette zone vide pour que l'IA propose toutes les questions.",
    draftLanguage: "Langue du contenu", preparing: "L'IA prépare…", createDraft: "Demander une première proposition (1 crédit)",
    refineLabel: "Que souhaitez-vous modifier avec l'IA ?", refinePlaceholder: "Ex. : simplifie le vocabulaire et ajoute deux exemples progressifs.",
    refineAction: "Demander cette modification à l'IA (1 crédit)", refining: "L'IA révise…", aiGenerated: "Première proposition de l'IA créée. Relisez-la, modifiez-la et demandez des ajustements si besoin.",
    revisionSaved: "Nouvelle proposition de l'IA enregistrée comme version v{version}.",
    privacy: "N'indiquez pas les noms des élèves ni de données personnelles sur des mineurs.",
    draftAppears: "Votre échange avec l'IA apparaîtra ici", reviewNote: "Choisissez un objectif et décrivez votre besoin. Vous gardez la main sur chaque proposition de l'IA.",
    editable: "Proposition modifiable", print: "PDF / Imprimer", editor: "Éditeur du brouillon", references: "Références trouvées",
    retrievalConfidence: "Fiabilité de la recherche", saveVersion: "Enregistrer une nouvelle version", export: "Exporter en DOCX",
    createVariants: "Créer 3 variantes équivalentes", pointsMismatch: "Le total actuel est {sum} et doit être égal à {total}.",
    fillQuestions: "Complétez ou supprimez les questions de départ incomplètes.", draftFailed: "Impossible de créer le brouillon.",
    connectionError: "Impossible de joindre le serveur.", saveFailed: "Impossible d'enregistrer la version.",
    versionSaved: "Version v{version} enregistrée dans votre bibliothèque privée.", exportFailed: "Impossible d'exporter en DOCX.",
    variantFailed: "Impossible de créer les variantes.", variantsCreated: "{count} variantes avec un ordre différent des questions ont été créées ; vérifiez leur équivalence.",
  },
  ar: {
    loginRequired: "سجّل الدخول أولاً للمتابعة.", intro: "ورشتك التربوية بالتعاون مع الذكاء الاصطناعي", title: "لنُنشئ المحتوى معاً",
    description: "اشرح فكرتك، واحصل على اقتراح أولي من الذكاء الاصطناعي، ثم اطلب تعديله قبل حفظ نسختك.",
    whatToday: "ماذا تريد أن تُحضّر؟", units: "وحدة", draftType: "هدفك",
    explanation: "شرح تربوي", activity: "تمارين وأنشطة", assessment: "اختبار أو تقييم",
    explanationHint: "شرح مفهوم خطوة بخطوة", activityHint: "إنشاء تمارين مع الإصلاح", assessmentHint: "إعداد اختبار وسلم تقييم",
    yourProfile: "سياقك التربوي", profileMissing: "أكمل المستوى والمادة في صفحة حسابك.",
    topic: "الموضوع أو المطلوب", topicPlaceholder: "مثال: شرح جمع الكسور مع مثال", objectives: "الأهداف أو تفاصيل إضافية (كل عنصر في سطر)",
    objectivePlaceholder: "حلّ وضعية مسألة...", duration: "المدة بالدقائق", examTrack: "سلك المناظرة",
    noSimulation: "دون محاكاة", sixth: "السادسة ابتدائي", ninth: "التاسعة أساسي", bac: "البكالوريا",
    totalPoints: "العلامة النهائية", questionsRubric: "أسئلة أولية (اختياري)", question: "السؤال", points: "النقاط",
    correction: "الإجابة المتوقعة (اختياري)", deleteQuestion: "حذف السؤال", addQuestion: "+ إضافة فكرة سؤال",
    questionSeedHelp: "اترك هذه الخانة فارغة ليقترح الذكاء الاصطناعي جميع الأسئلة.",
    draftLanguage: "لغة المحتوى", preparing: "الذكاء الاصطناعي يُعدّ المحتوى...", createDraft: "طلب اقتراح أولي (وحدة واحدة)",
    refineLabel: "ما التعديل الذي تريده من الذكاء الاصطناعي؟", refinePlaceholder: "مثال: بسّط المفردات وأضف مثالين متدرجين.",
    refineAction: "طلب هذا التعديل (وحدة واحدة)", refining: "جارٍ التعديل بالذكاء الاصطناعي...", aiGenerated: "أُنشئ اقتراح أولي بالذكاء الاصطناعي. راجعه وعدّله واطلب تحسينات عند الحاجة.",
    revisionSaved: "حُفظ اقتراح جديد من الذكاء الاصطناعي كنسخة v{version}.",
    privacy: "لا تُدخل أسماء التلاميذ أو بيانات شخصية عن القُصّر.",
    draftAppears: "ستظهر هنا مسودتك وحوارك مع الذكاء الاصطناعي", reviewNote: "اختر هدفاً واشرح حاجتك. القرار النهائي لك في كل ما يقترحه الذكاء الاصطناعي.",
    editable: "اقتراح قابل للتعديل", print: "PDF / طباعة", editor: "محرر المسودة", references: "المراجع المسترجعة",
    retrievalConfidence: "ثقة الاسترجاع", saveVersion: "حفظ نسخة جديدة", export: "تصدير DOCX",
    createVariants: "إنشاء 3 نسخ متكافئة", pointsMismatch: "مجموع النقاط الحالي {sum} ويجب أن يساوي {total}.",
    fillQuestions: "أكمل الأسئلة الأولية أو احذف الأسئلة غير المكتملة.", draftFailed: "تعذّر إنشاء المسودة.",
    connectionError: "تعذّر الاتصال بالخادم.", saveFailed: "لم يتم حفظ النسخة.",
    versionSaved: "حُفظت نسخة v{version} في مكتبتك الخاصة.", exportFailed: "تعذّر تصدير DOCX.",
    variantFailed: "تعذّر إنشاء النسخ المتكافئة.", variantsCreated: "أُنشئت {count} نسخ بترتيب أسئلة مختلف؛ راجع تكافؤها قبل اعتمادها.",
  },
  en: {
    loginRequired: "Sign in first to continue.", intro: "Your AI-assisted teaching studio", title: "Create it together",
    description: "Describe what you need, get an AI-generated first draft, then ask for changes before saving your version.",
    whatToday: "What would you like to create?", units: "credits", draftType: "Choose your goal",
    explanation: "Teaching explanation", activity: "Exercises and activities", assessment: "Exam or assessment",
    explanationHint: "Explain a concept step by step", activityHint: "Create exercises with answers", assessmentHint: "Generate an exam and marking rubric",
    yourProfile: "Your teaching context", profileMissing: "Add your grade and subject in your account.",
    topic: "Topic", topicPlaceholder: "For example: adding fractions", objectives: "Objectives or skills (one per line)",
    objectivePlaceholder: "Solve a word problem...", duration: "Duration in minutes", examTrack: "Exam track",
    noSimulation: "No simulation", sixth: "Sixth year primary", ninth: "Ninth year basic", bac: "Baccalaureate",
    totalPoints: "Total marks", questionsRubric: "Seed questions (optional)", question: "Question", points: "Points",
    correction: "Expected answer (optional)", deleteQuestion: "Delete question", addQuestion: "+ Add a question idea",
    questionSeedHelp: "Leave this empty for AI to propose all the questions.",
    draftLanguage: "Content language", preparing: "The AI is creating…", createDraft: "Ask for a first draft (1 credit)",
    refineLabel: "What should the AI change?", refinePlaceholder: "For example: simplify the wording and add two examples with increasing difficulty.",
    refineAction: "Ask the AI to make this change (1 credit)", refining: "The AI is revising…", aiGenerated: "The AI created a first draft. Review it, edit it, and request changes as needed.",
    revisionSaved: "A revised AI draft was saved as version v{version}.",
    privacy: "Do not enter pupils' names or personal information about minors.",
    draftAppears: "Your draft and AI collaboration will appear here", reviewNote: "Choose a goal and describe what you need. You stay in control of every AI suggestion.",
    editable: "Editable AI draft", print: "PDF / Print", editor: "Draft editor", references: "Retrieved references",
    retrievalConfidence: "Retrieval confidence", saveVersion: "Save new version", export: "Export DOCX",
    createVariants: "Create 3 equivalent variants", pointsMismatch: "The current total is {sum}; it must equal {total}.",
    fillQuestions: "Complete or remove any unfinished seed questions.", draftFailed: "Could not create the draft.",
    connectionError: "Could not connect to the server.", saveFailed: "Could not save the version.",
    versionSaved: "Version v{version} saved to your private library.", exportFailed: "Could not export DOCX.",
    variantFailed: "Could not create variants.", variantsCreated: "{count} variants with reordered questions were created; check equivalence before using them.",
  },
};

export default function WorkspacePage() {
  const uiLanguage = useLanguage();
  const text = copy[uiLanguage];
  const [profile, setProfile] = useState<Profile | null>(null);
  const [task, setTask] = useState<DraftTask>("explanation");
  const [topic, setTopic] = useState("");
  const [objectives, setObjectives] = useState("");
  const [minutes, setMinutes] = useState(50);
  const [language, setLanguage] = useState<Language>("fr");
  const [examTrack, setExamTrack] = useState("none");
  const [totalPoints, setTotalPoints] = useState(20);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [exportId, setExportId] = useState("");
  const [citations, setCitations] = useState<Citation[]>([]);
  const [concoursWarning, setConcoursWarning] = useState<string | null>(null);
  const [edited, setEdited] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refinementInstruction, setRefinementInstruction] = useState("");
  const pointsSum = useMemo(() => questions.reduce((sum, question) => sum + Number(question.points || 0), 0), [questions]);
  const taskOptions: { id: DraftTask; icon: string; title: string; hint: string }[] = [
    { id: "explanation", icon: "▤", title: text.explanation, hint: text.explanationHint },
    { id: "activity", icon: "✦", title: text.activity, hint: text.activityHint },
    { id: "assessment", icon: "✓", title: text.assessment, hint: text.assessmentHint },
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
    if (task === "assessment" && questions.length > 0
      && Math.round(pointsSum * 100) !== Math.round(totalPoints * 100)) {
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
        ...(task === "assessment" && questions.length > 0 ? {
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
      setRefinementInstruction("");
      setMessage(text.aiGenerated);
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
    setDraft((current) => current ? { ...current, version: result.version } : current);
    setMessage(text.versionSaved.replace("{version}", String(result.version)));
  }

  async function refineDraft() {
    if (!draft || refinementInstruction.trim().length < 3) return;
    setBusy(true);
    setMessage("");
    const idempotencyKey = crypto.randomUUID();
    try {
      const response = await fetch(`${api}/api/agent/refine`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          document_id: draft.id,
          current_content: edited,
          instruction: refinementInstruction.trim(),
          language,
          idempotency_key: idempotencyKey,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : text.draftFailed);
      setEdited(result.content);
      setExportId(result.document.id);
      setDraft((current) => current ? { ...current, version: result.document.version } : current);
      setRefinementInstruction("");
      setMessage(text.revisionSaved.replace("{version}", String(result.document.version)));
      await refreshCredits();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : text.connectionError);
    } finally {
      setBusy(false);
    }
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
            <div className="question-editor"><div className="form-top"><h3>{text.questionsRubric}</h3>{questions.length > 0 && <span>{pointsSum} / {totalPoints}</span>}</div>
              <small className="muted">{text.questionSeedHelp}</small>
              {questions.map((question, index) => <div className="question-row" key={index}>
                <label>{text.question} {index + 1}<textarea value={question.prompt} onChange={(event) => updateQuestion(index, "prompt", event.target.value)} rows={2} /></label>
                <div className="row"><label>{text.points}<input type="number" min={0} step="0.25" value={question.points} onChange={(event) => updateQuestion(index, "points", event.target.value)} /></label><label>{text.correction}<input value={question.correction} onChange={(event) => updateQuestion(index, "correction", event.target.value)} /></label></div>
                <button type="button" className="text-button" onClick={() => setQuestions((items) => items.filter((_, position) => position !== index))}>{text.deleteQuestion}</button>
              </div>)}
              <button type="button" className="secondary-button" onClick={() => setQuestions((items) => [...items, { prompt: "", points: items.length === 0 ? totalPoints : 0, correction: "" }])}>{text.addQuestion}</button>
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
            <div className="refinement-panel">
              <label>{text.refineLabel}<textarea value={refinementInstruction} onChange={(event) => setRefinementInstruction(event.target.value)} rows={3} maxLength={2000} placeholder={text.refinePlaceholder} /></label>
              <button className="secondary-button" type="button" disabled={busy || refinementInstruction.trim().length < 3} onClick={refineDraft}>{busy ? text.refining : text.refineAction}</button>
            </div>
            {concoursWarning && <p className="notice">{concoursWarning}</p>}
            {citations.length > 0 && <aside className="citation-box"><strong>{text.references}</strong>{citations.map((citation, index) => <p key={`${citation.title}-${index}`}>{citation.citation ? <a href={citation.citation} target="_blank" rel="noreferrer">{citation.title}</a> : citation.title} · {text.retrievalConfidence} {citation.confidence} · {citation.source_trust}</p>)}</aside>}
            <div className="output-actions"><button className="primary" onClick={saveVersion}>{text.saveVersion}</button><button className="secondary-button" onClick={exportDocx}>{text.export}</button>{task === "assessment" && <button className="secondary-button" onClick={createVariants}>{text.createVariants}</button>}</div>
          </>}
        </section>
      </div>
    </main>
  );
}
