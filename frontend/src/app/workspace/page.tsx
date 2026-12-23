"use client";

import { FormEvent, useEffect, useState } from "react";
import { api } from "../../lib/api";
import { useLanguage, type Language } from "../../lib/language";

type Citation = { title: string; citation: string | null; source_trust: string; confidence: number };
type Profile = { user: { role_type: string; cycle: string; grade: string; subject: string; preferred_language: string }; credits_remaining: number };
type DraftTask = "conversation" | "explanation" | "activity" | "assessment";
type QuickAction = "conversation" | "lesson" | "exercises" | "midterm" | "control" | "summative" | "concours";
type Assignment = { id: string; role_type: string; cycle: string; grade: string; track: string; subject: string; preferred_language: Language; active: boolean };
type CurriculumItem = { id: string; order_index: number; title: string; lessons?: CurriculumItem[]; custom?: boolean };
type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  responseId?: string;
  intent?: DraftTask;
  references?: Citation[];
  grounded?: boolean;
  concoursWarning?: string | null;
};

const copy: Record<Language, Record<string, string>> = {
  fr: {
    loginRequired: "Connectez-vous pour continuer.", intro: "Votre atelier pédagogique avec l'IA", title: "Créons ensemble",
    description: "Décrivez votre idée, obtenez une première proposition de l'IA, puis demandez-lui des modifications avant d'enregistrer votre version.",
    whatToday: "Que voulez-vous préparer ?", units: "crédits", draftType: "Votre objectif",
    conversation: "Conversation libre", conversationHint: "Échangez directement avec l'assistant",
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
    chatHeading: "Discutez avec votre assistant pédagogique", chatPlaceholder: "Expliquez ce que vous voulez préparer ou demandez une modification…",
    sendMessage: "Envoyer", teacherLabel: "Vous", assistantLabel: "Assistant IA", chatWelcome: "Bonjour ! Que souhaitez-vous expliquer, préparer ou évaluer aujourd'hui ?",
    chatSources: "Références du programme tunisien", sourceGrounded: "Réponse appuyée sur les références retrouvées pour votre niveau et votre matière.",
    sourceUnavailable: "Aucune référence du programme tunisien n'a été indexée pour cette demande. L'assistant ne peut donc pas confirmer l'alignement officiel.",
    saveAnswer: "Enregistrer dans ma bibliothèque", answerSaved: "Réponse enregistrée dans votre bibliothèque.", saveAnswerFailed: "Impossible d'enregistrer la réponse.",
    startExplanation: "Explique une notion", startExercises: "Propose des exercices", startAssessment: "Prépare une évaluation",
    trimester: "Trimestre", lessonSheet: "Fiche de leçon", exercisesQuick: "Exercices", midterm: "Mi-trimestre",
    controlExam: "Devoir de contrôle", summativeExam: "Devoir de synthèse", concoursPrep: "Préparer un concours",
    topics: "Choisir les axes et leçons", noTopics: "Aucun axe proposé pour ce niveau ; ajoutez un axe personnalisé ou indiquez un sujet.",
    optionalInstruction: "Précision facultative", selectedTopics: "Axes sélectionnés", selectTopic: "Sélectionner un axe",
    concoursNotice: "Les références de concours sont indicatives, ne constituent pas des documents officiels et ne remplacent pas le programme officiel.",
    addUnit: "Ajouter un axe personnalisé", unitPlaceholder: "Nom du nouvel axe", unitAdded: "Axe ajouté.",
    catalogCoverage: "{percent}% des éléments de catalogue disponibles sont sélectionnés.", editUnit: "Modifier",
    deleteUnit: "Supprimer", editUnitPrompt: "Modifier le titre de l'axe",
  },
  ar: {
    loginRequired: "سجّل الدخول أولاً للمتابعة.", intro: "ورشتك التربوية بالتعاون مع الذكاء الاصطناعي", title: "لنُنشئ المحتوى معاً",
    description: "اشرح فكرتك، واحصل على اقتراح أولي من الذكاء الاصطناعي، ثم اطلب تعديله قبل حفظ نسختك.",
    whatToday: "ماذا تريد أن تُحضّر؟", units: "وحدة", draftType: "هدفك",
    conversation: "محادثة مفتوحة", conversationHint: "تواصل مباشرة مع المساعد",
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
    chatHeading: "تحدّث مع المساعد التربوي", chatPlaceholder: "اشرح ما تريد تحضيره أو اطلب تعديل مسودة…",
    sendMessage: "إرسال", teacherLabel: "أنت", assistantLabel: "مساعد الذكاء الاصطناعي", chatWelcome: "مرحباً! ماذا تريد أن نشرح أو نُحضّر أو نُقيّم اليوم؟",
    chatSources: "مراجع البرنامج التونسي", sourceGrounded: "الإجابة مستندة إلى المراجع المتاحة لمستواك ومادتك.",
    sourceUnavailable: "لم تُفهرس مراجع من البرنامج التونسي لهذا الطلب؛ لذلك لا يمكن للمساعد تأكيد المطابقة الرسمية.",
    saveAnswer: "حفظ في مكتبتي", answerSaved: "حُفظت الإجابة في مكتبتك.", saveAnswerFailed: "تعذّر حفظ الإجابة.",
    startExplanation: "اشرح مفهوماً", startExercises: "اقترح تمارين", startAssessment: "حضّر تقييماً",
    trimester: "الثلاثي", lessonSheet: "جذاذة درس", exercisesQuick: "تمارين", midterm: "نصف الثلاثي",
    controlExam: "فرض مراقبة", summativeExam: "فرض تأليفي", concoursPrep: "تحضير مناظرة",
    topics: "اختر المحاور والدروس", noTopics: "لا توجد محاور لهذا المستوى؛ أضف محوراً مخصصاً أو اكتب موضوعاً.",
    optionalInstruction: "تعليمات إضافية اختيارية", selectedTopics: "المحاور المختارة", selectTopic: "اختيار محور",
    concoursNotice: "مراجع المناظرات استئناسية وليست وثائق رسمية ولا تعوّض البرنامج الرسمي.",
    addUnit: "إضافة محور مخصص", unitPlaceholder: "عنوان المحور الجديد", unitAdded: "تمت إضافة المحور.",
    catalogCoverage: "تم اختيار {percent}% من عناصر الفهرس المتاحة.", editUnit: "تعديل",
    deleteUnit: "حذف", editUnitPrompt: "عدّل عنوان المحور",
  },
  en: {
    loginRequired: "Sign in first to continue.", intro: "Your AI-assisted teaching studio", title: "Create it together",
    description: "Describe what you need, get an AI-generated first draft, then ask for changes before saving your version.",
    whatToday: "What would you like to create?", units: "credits", draftType: "Choose your goal",
    conversation: "Open conversation", conversationHint: "Talk directly with the assistant",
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
    chatHeading: "Chat with your teaching assistant", chatPlaceholder: "Tell it what you want to prepare or ask it to revise something…",
    sendMessage: "Send", teacherLabel: "You", assistantLabel: "AI assistant", chatWelcome: "Hello! What would you like to explain, prepare, or assess today?",
    chatSources: "Tunisian curriculum references", sourceGrounded: "This answer uses references found for your grade and subject.",
    sourceUnavailable: "No Tunisian curriculum references are indexed for this request, so official alignment cannot be confirmed.",
    saveAnswer: "Save to my library", answerSaved: "Answer saved to your library.", saveAnswerFailed: "Could not save the answer.",
    startExplanation: "Explain a concept", startExercises: "Suggest exercises", startAssessment: "Prepare an assessment",
    trimester: "Term", lessonSheet: "Lesson plan", exercisesQuick: "Exercises", midterm: "Mid-term",
    controlExam: "Control exam", summativeExam: "Summative exam", concoursPrep: "Concours preparation",
    topics: "Choose units and lessons", noTopics: "No units are listed for this level; add a custom unit or enter a topic.",
    optionalInstruction: "Optional extra instruction", selectedTopics: "Selected topics", selectTopic: "Select a topic",
    concoursNotice: "Concours references are illustrative, not official documents, and do not replace the official curriculum.",
    addUnit: "Add custom unit", unitPlaceholder: "New unit title", unitAdded: "Custom unit added.",
    catalogCoverage: "{percent}% of the available catalog items are selected.", editUnit: "Edit",
    deleteUnit: "Delete", editUnitPrompt: "Edit the unit title",
  },
};

export default function WorkspacePage() {
  const uiLanguage = useLanguage();
  const text = copy[uiLanguage];
  const [profile, setProfile] = useState<Profile | null>(null);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [curriculumItems, setCurriculumItems] = useState<CurriculumItem[]>([]);
  const [trimester, setTrimester] = useState("T1");
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [quickAction, setQuickAction] = useState<QuickAction>("lesson");
  const [customUnitTitle, setCustomUnitTitle] = useState("");
  const [selectionMessage, setSelectionMessage] = useState("");
  const [savingUnit, setSavingUnit] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState("");
  const [savedResponses, setSavedResponses] = useState<string[]>([]);
  const [language, setLanguage] = useState<Language>("fr");
  const quickActions: { id: QuickAction; title: string; intent: DraftTask }[] = [
    { id: "conversation", title: text.conversation, intent: "conversation" },
    { id: "lesson", title: text.lessonSheet, intent: "explanation" },
    { id: "exercises", title: text.exercisesQuick, intent: "activity" },
    { id: "midterm", title: text.midterm, intent: "assessment" },
    { id: "control", title: text.controlExam, intent: "assessment" },
    { id: "summative", title: text.summativeExam, intent: "assessment" },
    { id: "concours", title: text.concoursPrep, intent: "assessment" },
  ];
  const topicChoices = curriculumItems.flatMap((unit) => [
    { id: `u:${unit.id}`, title: unit.title, custom: unit.custom ?? false },
    ...(unit.lessons ?? []).map((lesson) => ({
      id: `l:${lesson.id}`, title: `${unit.title} — ${lesson.title}`, custom: false,
    })),
  ]);
  const chosenTopics = topicChoices.filter((topic) => selectedTopicIds.includes(topic.id));
  const examTrack = assignment?.cycle === "primary" ? "sixieme_concours"
    : assignment?.cycle === "middle" ? "neuvieme_base"
      : assignment?.cycle === "secondary" ? "bac" : "none";
  const catalogCoverage = topicChoices.length
    ? Math.round((chosenTopics.length / topicChoices.length) * 100)
    : 0;

  function toggleTopic(id: string) {
    setSelectedTopicIds((current) => current.includes(id)
      ? current.filter((value) => value !== id)
      : [...current, id]);
  }

  async function addCustomUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!assignment || !customUnitTitle.trim() || savingUnit) return;
    setSavingUnit(true);
    setSelectionMessage("");
    try {
      const response = await fetch(`${api}/api/curriculum/custom-units`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignment_id: assignment.id, trimester, title: customUnitTitle.trim() }),
      });
      if (!response.ok) throw new Error("Could not save this custom curriculum unit");
      const created: CurriculumItem = await response.json();
      setCurriculumItems((current) => [...current, created]);
      setCustomUnitTitle("");
      setSelectionMessage(text.unitAdded);
    } catch (error) {
      setSelectionMessage(error instanceof Error ? error.message : text.connectionError);
    } finally {
      setSavingUnit(false);
    }
  }

  async function editCustomUnit(id: string, currentTitle: string) {
    if (!assignment) return;
    const title = window.prompt(text.editUnitPrompt, currentTitle)?.trim();
    if (!title || title === currentTitle) return;
    const response = await fetch(`${api}/api/curriculum/custom-units/${id}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assignment_id: assignment.id, trimester, title }),
    });
    if (!response.ok) {
      setSelectionMessage(text.connectionError);
      return;
    }
    const updated: CurriculumItem = await response.json();
    setCurriculumItems((items) => items.map((item) => item.id === id ? updated : item));
  }

  async function deleteCustomUnit(id: string) {
    if (!assignment) return;
    const params = new URLSearchParams({ assignment_id: assignment.id });
    const response = await fetch(`${api}/api/curriculum/custom-units/${id}?${params}`, {
      method: "DELETE", credentials: "include",
    });
    if (!response.ok) {
      setSelectionMessage(text.connectionError);
      return;
    }
    setCurriculumItems((items) => items.filter((item) => item.id !== id));
    setSelectedTopicIds((ids) => ids.filter((value) => value !== `u:${id}`));
  }

  async function sendChat(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const instruction = chatInput.trim();
    const selectedTitles = chosenTopics.map((topic) => topic.title);
    const content = [
      assignment && `Teaching context: ${assignment.role_type}, ${assignment.grade}, ${assignment.subject}, ${assignment.track}, ${trimester}.`,
      selectedTitles.length ? `Selected curriculum topics: ${selectedTitles.join("; ")}.` : "",
      `Requested work: ${quickActions.find((item) => item.id === quickAction)?.title ?? text.explanation}.`,
      instruction,
    ].filter(Boolean).join("\n");
    if ((!instruction && selectedTitles.length === 0) || chatSending) return;
    const teacherMessage: ChatMessage = { role: "user", content };
    const history = [...chatMessages.slice(-10), teacherMessage];
    setChatSending(true);
    setChatError("");
    try {
      const idempotencyKey = crypto.randomUUID();
      const response = await fetch(`${api}/api/agent/chat`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
        body: JSON.stringify({
          messages: history.map(({ role, content: messageContent }) => ({ role, content: messageContent })),
          intent: quickActions.find((item) => item.id === quickAction)?.intent ?? "explanation",
          language,
          exam_track: quickAction === "concours" ? examTrack : "none",
          idempotency_key: idempotencyKey,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : text.draftFailed);
      setChatMessages([
        ...history,
        {
          role: "assistant",
          content: result.answer,
          responseId: result.response_id,
          intent: quickActions.find((item) => item.id === quickAction)?.intent ?? "explanation",
          references: result.references ?? [],
          grounded: result.curriculum_grounded,
          concoursWarning: result.concours_warning,
        },
      ]);
      setChatInput("");
      await refreshCredits();
    } catch (error) {
      setChatError(error instanceof Error ? error.message : text.connectionError);
    } finally {
      setChatSending(false);
    }
  }

  async function saveChatAnswer(answer: ChatMessage) {
    const responseId = answer.responseId;
    if (!responseId || savedResponses.includes(responseId)) return;
    const answerIndex = chatMessages.indexOf(answer);
    const title = chatMessages[answerIndex - 1]?.content.slice(0, 120) ?? text.chatHeading;
    const response = await fetch(`${api}/api/library`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        document_type: answer.intent === "conversation" ? "explanation" : answer.intent ?? "explanation",
        language,
        content: answer.content,
      }),
    });
    if (!response.ok) {
      setChatError(text.saveAnswerFailed);
      return;
    }
    setSavedResponses((current) => [...current, responseId]);
  }

  useEffect(() => {
    fetch(`${api}/api/account`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error(text.loginRequired);
        const value = await response.json();
        setProfile(value);
      })
      .catch(() => setChatError(text.loginRequired));
  }, [text.loginRequired]);

  useEffect(() => {
    fetch(`${api}/api/account/assignments`, { credentials: "include" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((result: { active_assignment_id: string; assignments: Assignment[] } | null) => {
        if (!result) return;
        const active = result.assignments.find((item) => item.active)
          ?? result.assignments.find((item) => item.id === result.active_assignment_id);
        setAssignment(active ?? null);
      })
      .catch(() => undefined);
    const onAssignmentChange = (event: Event) => {
      const selected = (event as CustomEvent<Assignment>).detail;
      if (selected?.id) {
        setAssignment(selected);
        setProfile((current) => current ? { ...current, user: { ...current.user,
          role_type: selected.role_type, cycle: selected.cycle, grade: selected.grade,
          subject: selected.subject, preferred_language: selected.preferred_language } } : current);
      }
    };
    window.addEventListener("pedago-assignment-change", onAssignmentChange);
    return () => window.removeEventListener("pedago-assignment-change", onAssignmentChange);
  }, []);

  useEffect(() => {
    if (!assignment) {
      setCurriculumItems([]);
      return;
    }
    const params = new URLSearchParams({ trimester, assignment_id: assignment.id });
    fetch(`${api}/api/curriculum/units?${params}`, { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load curriculum units");
        return response.json();
      })
      .then((result: { units: CurriculumItem[]; custom_units: CurriculumItem[] }) => {
        setCurriculumItems([...result.units, ...result.custom_units]);
        setSelectedTopicIds([]);
      })
      .catch(() => setCurriculumItems([]));
  }, [assignment, trimester]);

  useEffect(() => setLanguage(uiLanguage), [uiLanguage]);

  async function refreshCredits() {
    const response = await fetch(`${api}/api/account`, { credentials: "include" });
    if (response.ok) setProfile(await response.json());
  }

  return (
    <main className="page-wrap" lang={uiLanguage} dir={uiLanguage === "ar" ? "rtl" : "ltr"}>
      <section className="page-intro">
        <p className="eyebrow">{text.intro}</p>
        <h1>{text.title}</h1>
        <p>{text.description}</p>
      </section>
      <section className="card ai-chat">
        <header className="ai-chat-header">
          <div>
            <p className="eyebrow">{text.yourProfile}</p>
            <h2>{text.chatHeading}</h2>
            <p>{profile?.user ? `${profile.user.grade} · ${profile.user.subject}` : text.profileMissing}</p>
          </div>
          <span className="credit-pill">{profile?.credits_remaining ?? "—"} {text.units}</span>
        </header>
        <section className="curriculum-selection" aria-label={text.topics}>
          <div className="curriculum-selection-header">
            <h3>{text.topics}</h3>
            <label>{text.trimester}
              <select value={trimester} onChange={(event) => setTrimester(event.target.value)}>
                <option value="T1">T1</option><option value="T2">T2</option><option value="T3">T3</option>
              </select>
            </label>
          </div>
          <div className="quick-actions" role="group" aria-label={text.whatToday}>
            {quickActions.map((action) => (
              <button type="button" key={action.id} className={quickAction === action.id ? "selected" : ""}
                aria-pressed={quickAction === action.id} onClick={() => setQuickAction(action.id)}>
                {action.title}
              </button>
            ))}
          </div>
          {curriculumItems.length === 0
            ? <p className="muted">{text.noTopics}</p>
            : <div className="curriculum-topics">
              {topicChoices.map((topic) => (
                <div key={topic.id} className="topic-choice">
                  <label className="topic-chip">
                    <input type="checkbox" checked={selectedTopicIds.includes(topic.id)}
                      onChange={() => toggleTopic(topic.id)} />
                    <span>{topic.title}</span>
                  </label>
                  {topic.custom && <>
                    <button type="button" className="text-button" onClick={() => void editCustomUnit(topic.id.slice(2), topic.title)}>{text.editUnit}</button>
                    <button type="button" className="text-button" onClick={() => void deleteCustomUnit(topic.id.slice(2))}>{text.deleteUnit}</button>
                  </>}
                </div>
              ))}
            </div>}
          {assignment && <form className="custom-unit-form" onSubmit={addCustomUnit}>
            <input value={customUnitTitle} onChange={(event) => setCustomUnitTitle(event.target.value)}
              maxLength={240} placeholder={text.unitPlaceholder} aria-label={text.unitPlaceholder} required />
            <button type="submit" disabled={savingUnit}>{savingUnit ? text.preparing : text.addUnit}</button>
          </form>}
          {selectionMessage && <p className="notice" role="status">{selectionMessage}</p>}
          {quickAction === "concours" && <>
            <p className="concours-notice">{text.concoursNotice}</p>
            <small className="muted">{text.catalogCoverage.replace("{percent}", String(catalogCoverage))}</small>
          </>}
        </section>
        <div className="ai-chat-messages" aria-live="polite">
          {chatMessages.length === 0 && (
            <div className="ai-chat-empty">
              <span className="empty-icon" aria-hidden="true">✦</span>
              <p>{text.chatWelcome}</p>
            </div>
          )}
          {chatMessages.map((chatMessage, index) => (
            <article className={`chat-message ${chatMessage.role}`} key={chatMessage.responseId ?? `${chatMessage.role}-${index}`}>
              <strong>{chatMessage.role === "user" ? text.teacherLabel : text.assistantLabel}</strong>
              <div className="chat-message-content">{chatMessage.content}</div>
              {chatMessage.role === "assistant" && (
                <>
                  {chatMessage.concoursWarning && <p className="concours-notice">{chatMessage.concoursWarning}</p>}
                  {chatMessage.grounded && chatMessage.references && chatMessage.references.length > 0 ? (
                    <aside className="chat-references">
                      <strong>{text.chatSources}</strong>
                      {chatMessage.references.map((reference, referenceIndex) => (
                        <p key={`${reference.title}-${referenceIndex}`}>
                          {reference.citation
                            ? <a href={reference.citation} target="_blank" rel="noreferrer">{reference.title}</a>
                            : reference.title}
                          {" · "}{reference.source_trust}
                        </p>
                      ))}
                      <small>{text.sourceGrounded}</small>
                    </aside>
                  ) : <p className="chat-source-warning">{text.sourceUnavailable}</p>}
                  {chatMessage.responseId && (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={savedResponses.includes(chatMessage.responseId)}
                      onClick={() => void saveChatAnswer(chatMessage)}
                    >
                      {savedResponses.includes(chatMessage.responseId) ? text.answerSaved : text.saveAnswer}
                    </button>
                  )}
                </>
              )}
            </article>
          ))}
          {chatSending && <p className="chat-pending">{text.preparing}</p>}
        </div>
        <form className="ai-chat-composer" onSubmit={sendChat}>
          <label htmlFor="ai-chat-input">{text.optionalInstruction}</label>
          <textarea
            id="ai-chat-input"
            value={chatInput}
            onChange={(event) => setChatInput(event.target.value)}
            rows={3}
            maxLength={4000}
            placeholder={text.chatPlaceholder}
          />
          {chatError && <p className="error" role="alert">{chatError}</p>}
          <div className="ai-chat-footer">
            <small className="muted">{text.privacy}</small>
            <button className="primary" type="submit" disabled={chatSending || (!chatInput.trim() && chosenTopics.length === 0)}>
              {chatSending ? text.preparing : text.sendMessage}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}
