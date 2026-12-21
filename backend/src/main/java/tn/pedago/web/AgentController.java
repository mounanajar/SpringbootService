package tn.pedago.web;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Locale;
import java.util.HashSet;
import java.util.Random;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.pedago.model.Subscription;
import tn.pedago.model.CurriculumSource;
import tn.pedago.model.TeacherDocument;
import tn.pedago.model.UsageLedger;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.SubscriptionRepository;
import tn.pedago.repository.CurriculumSourceRepository;
import tn.pedago.repository.TeacherDocumentRepository;
import tn.pedago.repository.UsageLedgerRepository;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.RateLimitService;
import tn.pedago.service.ReferralQualificationService;
import tn.pedago.web.ApiDtos.AgentDraftRequest;
import tn.pedago.web.ApiDtos.AssessmentDraft;
import tn.pedago.web.ApiDtos.DocumentResponse;
import tn.pedago.web.ApiDtos.Question;

@RestController
@RequestMapping("/api/agent")
public class AgentController {
    private static final String CONCOURS_WARNING =
            "مراجع استئناسية ومطابقة لمنهجية المناظرات الوطنية — وليست بديلاً عن النصوص الرسمية لوزارة التربية";
    private final CurrentUserService currentUser;
    private final SubscriptionRepository subscriptions;
    private final TeacherDocumentRepository documents;
    private final UsageLedgerRepository ledger;
    private final ObjectMapper objectMapper;
    private final RateLimitService rateLimits;
    private final CurriculumSourceRepository curriculumSources;
    private final ReferralQualificationService referralQualification;

    public AgentController(
            CurrentUserService currentUser, SubscriptionRepository subscriptions,
            TeacherDocumentRepository documents, UsageLedgerRepository ledger, ObjectMapper objectMapper,
            RateLimitService rateLimits, CurriculumSourceRepository curriculumSources,
            ReferralQualificationService referralQualification) {
        this.currentUser = currentUser;
        this.subscriptions = subscriptions;
        this.documents = documents;
        this.ledger = ledger;
        this.objectMapper = objectMapper;
        this.rateLimits = rateLimits;
        this.curriculumSources = curriculumSources;
        this.referralQualification = referralQualification;
    }

    private List<Map<String, Object>> findCitations(AgentDraftRequest request, UserAccount user) {
        List<CurriculumSource> candidates = curriculumSources
                .findTop5000ByCountryAndCycleAndGradeAndSubjectAndLanguageAndAccessScopeAndExamTrackInOrderByCreatedAtDesc(
                        "TN", user.cycle, user.grade, user.subject, request.language(), "public",
                        List.of(request.examTrack(), "none"));
        Set<String> query = tokenize(request.topic());
        return candidates.stream()
                .map(source -> {
                    Set<String> terms = tokenize(source.title + " " + source.body);
                    long matches = query.stream().filter(terms::contains).count();
                    if (matches == 0) return null;
                    double confidence = Math.min(0.99,
                            Math.round(matches / (double) Math.max(query.size(), 1) * 100.0) / 100.0);
                    return Map.<String, Object>of(
                            "title", source.title,
                            "excerpt", source.body.substring(0, Math.min(1200, source.body.length())),
                            "citation", source.citationUrl == null ? "" : source.citationUrl,
                            "source_trust", source.sourceTrust,
                            "confidence", confidence,
                            "exam_track", source.examTrack);
                })
                .filter(java.util.Objects::nonNull)
                .sorted(java.util.Comparator.comparingDouble(item -> -((Number) item.get("confidence")).doubleValue()))
                .limit(5)
                .toList();
    }

    private Set<String> tokenize(String text) {
        Set<String> tokens = new HashSet<>();
        var matcher = java.util.regex.Pattern.compile("[\\p{L}\\p{N}]+").matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find()) tokens.add(matcher.group());
        return tokens;
    }

    @PostMapping("/draft")
    @Transactional
    public Map<String, Object> draft(
            @Valid @RequestBody AgentDraftRequest request,
            @RequestHeader(value = "Idempotency-Key", required = false) String header,
            HttpServletRequest servletRequest,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(servletRequest, "agent-draft", 20, 3600);
        checkIdempotencyHeader(header, request.idempotencyKey());
        validateDraftForUser(request, user);
        String hash = fingerprint(request);
        TeacherDocument existing = documents.findByOwnerUserIdAndRequestKey(user.id, request.idempotencyKey()).orElse(null);
        if (existing != null) {
            if (!hash.equals(existing.requestHash)) {
                throw new ApiException(HttpStatus.CONFLICT, "Idempotency key was already used for a different request");
            }
            List<Map<String, Object>> citations = "assessment".equals(request.task())
                    ? findCitations(request, user) : List.of();
            return draftResponse(existing, request.examTrack(), citations);
        }

        Subscription subscription = subscriptions.lockByUserId(user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Subscription not found"));
        existing = documents.findByOwnerUserIdAndRequestKey(user.id, request.idempotencyKey()).orElse(null);
        if (existing != null) {
            if (!hash.equals(existing.requestHash)) {
                throw new ApiException(HttpStatus.CONFLICT, "Idempotency key was already used for a different request");
            }
            return draftResponse(existing, request.examTrack(),
                    "assessment".equals(request.task()) ? findCitations(request, user) : List.of());
        }
        ensureCanGenerate(subscription);
        if (subscription.creditsRemaining < 1) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "Insufficient credits");
        }

        String type = request.task();
        String content = draftContent(request);
        List<Map<String, Object>> citations = "assessment".equals(request.task())
                ? findCitations(request, user) : List.of();
        if ("assessment".equals(request.task()) && !citations.isEmpty()) {
            content += "\n\n## Sources de référence\n" + citations.stream()
                    .map(item -> "- " + item.get("title") + " (confiance " + item.get("confidence") + ")")
                    .collect(java.util.stream.Collectors.joining("\n"));
        }
        if (!"none".equals(request.examTrack())) content += "\n\n> " + CONCOURS_WARNING;
        TeacherDocument document = new TeacherDocument();
        document.id = UUID.randomUUID();
        document.tenantId = user.tenantId;
        document.ownerUserId = user.id;
        document.title = request.topic();
        document.documentType = type;
        document.language = request.language();
        document.content = content;
        document.version = 1;
        document.original = true;
        document.requestKey = request.idempotencyKey();
        document.requestHash = hash;
        document.generationMode = "local_template";
        document.createdAt = Instant.now();
        documents.save(document);
        spendCredit(subscription, user.id, 1, "agent draft: " + type, "agent-" + request.idempotencyKey(), true);
        referralQualification.qualifyIfEligible(user);
        return draftResponse(document, request.examTrack(), citations);
    }

    @PostMapping("/assessment/validate")
    public Map<String, Object> validateAssessment(@Valid @RequestBody AssessmentDraft assessment) {
        double calculated = total(assessment.questions());
        ensureTotalMatches(calculated, assessment.totalPoints());
        return Map.of("valid", true, "calculated_total", calculated, "declared_total", assessment.totalPoints());
    }

    @PostMapping("/assessment/variants")
    @Transactional
    public Map<String, Object> variants(
            @Valid @RequestBody AssessmentDraft assessment,
            @RequestParam(defaultValue = "3") int count,
            @RequestHeader(value = "Idempotency-Key", required = false) String key,
            HttpServletRequest servletRequest,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(servletRequest, "assessment-variants", 5, 3600);
        ensureTotalMatches(total(assessment.questions()), assessment.totalPoints());
        if (count < 2 || count > 5) throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Choose between 2 and 5 variants");
        if (key == null || key.length() < 8 || key.length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Idempotency-Key header is required");
        }
        String hash = fingerprint(fingerprint(assessment) + ":" + count);
        List<TeacherDocument> found = new ArrayList<>();
        for (int i = 1; i <= count; i++) {
            TeacherDocument previous = documents.findByOwnerUserIdAndRequestKey(user.id, key + "-variant-" + i).orElse(null);
            if (previous != null) found.add(previous);
        }
        if (!found.isEmpty()) {
            if (found.size() != count || found.stream().anyMatch(item -> !hash.equals(item.requestHash))) {
                throw new ApiException(HttpStatus.CONFLICT, "Idempotency key already used for a different request");
            }
            return Map.of("variants", found.stream().map(DocumentResponse::from).toList(),
                    "total_points", assessment.totalPoints());
        }
        Subscription subscription = subscriptions.lockByUserId(user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Subscription not found"));
        found.clear();
        for (int i = 1; i <= count; i++) {
            TeacherDocument previous = documents.findByOwnerUserIdAndRequestKey(user.id, key + "-variant-" + i).orElse(null);
            if (previous != null) found.add(previous);
        }
        if (!found.isEmpty()) {
            if (found.size() != count || found.stream().anyMatch(item -> !hash.equals(item.requestHash))) {
                throw new ApiException(HttpStatus.CONFLICT, "Idempotency key already used for a different request");
            }
            return Map.of("variants", found.stream().map(DocumentResponse::from).toList(),
                    "total_points", assessment.totalPoints());
        }
        ensureCanGenerate(subscription);
        if (subscription.creditsRemaining < count) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "Insufficient credits");
        }
        List<List<Integer>> orders = chooseOrders(assessment.questions().size(), count, key.hashCode());
        List<TeacherDocument> variants = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            List<Question> questions = orders.get(i).stream().map(assessment.questions()::get).toList();
            TeacherDocument document = new TeacherDocument();
            document.id = UUID.randomUUID();
            document.tenantId = user.tenantId;
            document.ownerUserId = user.id;
            document.title = assessment.title() + " — Version " + (i + 1);
            document.documentType = "assessment";
            document.language = assessment.language();
            document.content = assessmentContent(assessment.title(), questions, assessment.totalPoints(), assessment.language(), i + 1);
            document.version = 1;
            document.original = true;
            document.requestKey = key + "-variant-" + (i + 1);
            document.requestHash = hash;
            document.generationMode = "local_template";
            document.createdAt = Instant.now();
            variants.add(document);
            spendCredit(subscription, user.id, 1, "equivalent assessment variant",
                    "agent-" + key + "-variant-" + (i + 1), true);
        }
        documents.saveAll(variants);
        referralQualification.qualifyIfEligible(user);
        return Map.of("variants", variants.stream().map(DocumentResponse::from).toList(),
                "total_points", assessment.totalPoints());
    }

    private void validateDraftForUser(AgentDraftRequest request, UserAccount user) {
        String examTrack = request.examTrack();
        if (!"none".equals(examTrack) && !"assessment".equals(request.task())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Exam-track reference is only available for assessments");
        }
        String expectedCycle = switch (examTrack) {
            case "sixieme_concours" -> "primary";
            case "neuvieme_base" -> "middle";
            case "bac" -> "secondary";
            default -> null;
        };
        if (expectedCycle != null && !expectedCycle.equals(user.cycle)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Exam track does not match your teaching cycle");
        }
        if (request.assessmentDraft() != null && !"assessment".equals(request.task())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Assessment structure is only available for assessment tasks");
        }
        if (request.assessmentDraft() != null) {
            ensureTotalMatches(total(request.assessmentDraft().questions()), request.assessmentDraft().totalPoints());
            if (Math.round(request.assessmentDraft().totalPoints() * 100) != Math.round(request.totalPoints() * 100)) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Assessment total does not match the requested total");
            }
        }
    }

    private Map<String, Object> draftResponse(
            TeacherDocument document, String examTrack, List<Map<String, Object>> citations) {
        Map<String, Object> result = new java.util.LinkedHashMap<>();
        result.put("document", DocumentResponse.from(document));
        result.put("citations", citations);
        result.put("concours_warning", "none".equals(examTrack) ? null : CONCOURS_WARNING);
        result.put("generation_mode", document.generationMode);
        return result;
    }

    private String draftContent(AgentDraftRequest request) {
        if (request.assessmentDraft() != null) {
            return assessmentContent(request.assessmentDraft().title(), request.assessmentDraft().questions(),
                    request.assessmentDraft().totalPoints(), request.assessmentDraft().language(), 0);
        }
        List<String> objectives = request.objectives() == null || request.objectives().isEmpty()
                ? List.of(request.topic()) : request.objectives();
        String language = request.language();
        String draft = label(language, "مسودة للمراجعة", "Brouillon à réviser", "Draft for teacher review");
        String minutes = label(language, "دقيقة", "minutes", "minutes");
        StringBuilder text = new StringBuilder("# ").append(request.topic()).append("\n\n**").append(draft).append("**\n\n");
        if ("lesson".equals(request.task())) {
            int preparation = Math.max(1, request.durationMinutes() * 20 / 100);
            int construction = Math.max(1, request.durationMinutes() * 45 / 100);
            int practice = Math.max(1, request.durationMinutes() * 25 / 100);
            int summary = request.durationMinutes() - preparation - construction - practice;
            text.append("## ").append(label(language, "الأهداف التعليمية", "Objectifs pédagogiques", "Learning objectives"))
                    .append("\n");
            objectives.forEach(item -> text.append("- ").append(item).append("\n"));
            text.append("\n## ").append(label(language, "مراحل التعلّم", "Étapes d’apprentissage", "Learning stages"))
                    .append("\n1. ").append(label(language, "تمهيد واستحضار المكتسبات السابقة", "Rappel des acquis", "Recall prior learning"))
                    .append(" — ").append(preparation).append(" ").append(minutes)
                    .append("\n2. ").append(label(language, "بناء التعلمات حول", "Construction autour de", "Build understanding around"))
                    .append(" ").append(request.topic()).append(" — ").append(construction).append(" ").append(minutes)
                    .append("\n3. ").append(label(language, "تطبيق فردي أو جماعي", "Application individuelle ou collective", "Individual or group practice"))
                    .append(" — ").append(practice).append(" ").append(minutes)
                    .append("\n4. ").append(label(language, "تقويم تكويني وخلاصة", "Évaluation formative et synthèse", "Formative check and summary"))
                    .append(" — ").append(summary).append(" ").append(minutes)
                    .append("\n\n## ").append(label(language, "المدة", "Durée", "Duration"))
                    .append("\n").append(request.durationMinutes()).append(" ").append(minutes);
        } else if ("activity".equals(request.task())) {
            text.append("## ").append(label(language, "دعم", "Soutien", "Support")).append("\n")
                    .append(request.topic()).append("\n\n## ").append(label(language, "أساسي", "Essentiel", "Core"))
                    .append("\n").append(String.join(", ", objectives))
                    .append("\n\n## ").append(label(language, "إثراء", "Enrichissement", "Enrichment"))
                    .append("\nطبّق ").append(request.topic()).append(" في سياق جديد.")
                    .append("\n\n## ").append(label(language, "المدة", "Durée", "Duration"))
                    .append("\n").append(request.durationMinutes()).append(" ").append(minutes);
        } else if ("assessment".equals(request.task())) {
            int count = 4;
            double points = Math.round(request.totalPoints() / count * 100.0) / 100.0;
            List<Question> questions = new ArrayList<>();
            for (int i = 0; i < count; i++) {
                double each = i == count - 1
                        ? Math.round((request.totalPoints() - points * (count - 1)) * 100.0) / 100.0 : points;
                questions.add(new Question(request.topic(), each, ""));
            }
            return assessmentContent(request.topic(), questions, request.totalPoints(), language, 0);
        } else {
            text.append("## ").append(label(language, "ملاحظة تربوية عامة", "Note pédagogique générale", "General pedagogical note"))
                    .append("\nعنصر ملاحظ: ").append(request.topic())
                    .append("\nمسار متابعة: ").append(String.join(", ", objectives))
                    .append("\nلا تضف أسماء التلاميذ أو بياناتهم الشخصية.");
        }
        return text.toString();
    }

    private String assessmentContent(String title, List<Question> questions, double total, String language, int variant) {
        String labelQuestion = label(language, "سؤال", "Question", "Question");
        String questionsLabel = label(language, "الأسئلة", "Questions", "Questions");
        String rubricLabel = label(language, "سلم الإسناد", "Barème", "Marking rubric");
        String correctionLabel = label(language, "الإصلاح النموذجي", "Corrigé indicatif", "Model correction");
        StringBuilder content = new StringBuilder("# ").append(title);
        if (variant > 0) content.append(" — ").append(labelQuestion).append(" ").append(variant);
        content.append("\n\n## ").append(questionsLabel).append("\n");
        for (int i = 0; i < questions.size(); i++) content.append(i + 1).append(". ").append(questions.get(i).prompt()).append("\n");
        content.append("\n## ").append(rubricLabel).append("\n");
        for (int i = 0; i < questions.size(); i++) content.append("- ").append(labelQuestion).append(" ")
                .append(i + 1).append(": ").append(questions.get(i).points()).append("\n");
        content.append(label(language, "المجموع", "Total", "Total")).append(": ").append(total)
                .append("\n\n## ").append(correctionLabel).append("\n");
        for (int i = 0; i < questions.size(); i++) {
            String correction = questions.get(i).correction() == null || questions.get(i).correction().isBlank()
                    ? label(language, "يُستكمل ويُراجع من قبل المدرّس.", "À compléter et vérifier par l’enseignant.", "To be completed and reviewed by the teacher.")
                    : questions.get(i).correction();
            content.append("- ").append(labelQuestion).append(" ").append(i + 1).append(": ").append(correction).append("\n");
        }
        return content.toString();
    }

    private void ensureCanGenerate(Subscription subscription) {
        if ("summer_freeze".equals(subscription.status)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Generation is paused during summer freeze");
        }
    }

    private void spendCredit(Subscription subscription, UUID userId, int amount, String reason, String key, boolean referralUsage) {
        subscription.creditsRemaining -= amount;
        subscription.updatedAt = Instant.now();
        UsageLedger entry = new UsageLedger();
        entry.id = UUID.randomUUID();
        entry.userId = userId;
        entry.delta = -amount;
        entry.balanceAfter = subscription.creditsRemaining;
        entry.countsForReferral = referralUsage;
        entry.reason = reason;
        entry.idempotencyKey = key;
        entry.createdAt = Instant.now();
        ledger.save(entry);
    }

    private List<List<Integer>> chooseOrders(int size, int count, int seed) {
        List<Integer> original = new ArrayList<>();
        for (int i = 0; i < size; i++) original.add(i);
        Set<List<Integer>> selected = new LinkedHashSet<>();
        Random random = new Random(seed);
        for (int attempt = 0; selected.size() < count && attempt < count * 200; attempt++) {
            List<Integer> order = new ArrayList<>(original);
            Collections.shuffle(order, random);
            if (!order.equals(original)) selected.add(List.copyOf(order));
        }
        if (selected.size() < count) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Add more questions to create distinct reordered variants");
        }
        return new ArrayList<>(selected);
    }

    private void checkIdempotencyHeader(String header, String bodyKey) {
        if (header != null && !header.equals(bodyKey)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Idempotency key mismatch");
        }
    }

    private double total(List<Question> questions) {
        return Math.round(questions.stream().mapToDouble(Question::points).sum() * 100.0) / 100.0;
    }

    private void ensureTotalMatches(double actual, double expected) {
        if (Math.round(actual * 100) != Math.round(expected * 100)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "The sum of question points must equal total_points");
        }
    }

    private String fingerprint(Object value) {
        try {
            byte[] bytes = MessageDigest.getInstance("SHA-256")
                    .digest(objectMapper.writeValueAsString(value).getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(bytes);
        } catch (NoSuchAlgorithmException | JsonProcessingException ex) {
            throw new IllegalStateException("Could not calculate request fingerprint", ex);
        }
    }

    private String label(String language, String ar, String fr, String en) {
        return switch (language) {
            case "fr" -> fr;
            case "en" -> en;
            default -> ar;
        };
    }

    private void enforceLimit(HttpServletRequest request, String scope, int limit, long seconds) {
        if (!rateLimits.record(scope + ":" + request.getRemoteAddr(), limit, seconds)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
    }
}
