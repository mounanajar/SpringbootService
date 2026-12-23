package tn.pedago.web;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.pedago.model.CurriculumSource;
import tn.pedago.model.CurriculumLesson;
import tn.pedago.model.CurriculumTrack;
import tn.pedago.model.CurriculumUnit;
import tn.pedago.model.CustomUnit;
import tn.pedago.model.TeachingAssignment;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.CurriculumLessonRepository;
import tn.pedago.repository.CurriculumSourceRepository;
import tn.pedago.repository.CurriculumTrackRepository;
import tn.pedago.repository.CurriculumUnitRepository;
import tn.pedago.repository.CustomUnitRepository;
import tn.pedago.repository.TeachingAssignmentRepository;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.RateLimitService;
import tn.pedago.web.ApiDtos.CurriculumQuery;
import tn.pedago.web.ApiDtos.CurriculumSourceCreate;
import tn.pedago.web.ApiDtos.CustomUnitRequest;

@RestController
@RequestMapping("/api/curriculum")
public class CurriculumController {
    private static final String WARNING =
            "مراجع استئناسية ومطابقة لمنهجية المناظرات الوطنية — وليست بديلاً عن النصوص الرسمية لوزارة التربية";
    private static final Pattern TOKENS = Pattern.compile("[\\p{L}\\p{N}]+");
    private final CurrentUserService currentUser;
    private final CurriculumSourceRepository sources;
    private final RateLimitService rateLimits;
    private final TeachingAssignmentRepository assignments;
    private final CurriculumTrackRepository tracks;
    private final CurriculumUnitRepository units;
    private final CurriculumLessonRepository lessons;
    private final CustomUnitRepository customUnits;

    public CurriculumController(
            CurrentUserService currentUser, CurriculumSourceRepository sources, RateLimitService rateLimits,
            TeachingAssignmentRepository assignments, CurriculumTrackRepository tracks,
            CurriculumUnitRepository units, CurriculumLessonRepository lessons, CustomUnitRepository customUnits) {
        this.currentUser = currentUser;
        this.sources = sources;
        this.rateLimits = rateLimits;
        this.assignments = assignments;
        this.tracks = tracks;
        this.units = units;
        this.lessons = lessons;
        this.customUnits = customUnits;
    }

    @GetMapping("/units")
    public Map<String, Object> curriculumUnits(
            @RequestParam(defaultValue = "T1") String trimester,
            @RequestParam(name = "assignment_id", required = false) UUID assignmentId,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        if (!Set.of("T1", "T2", "T3").contains(trimester)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "trimester must be T1, T2, or T3");
        }
        UUID selectedId = assignmentId == null ? user.activeAssignmentId : assignmentId;
        TeachingAssignment assignment = selectedId == null ? null : assignments.findByIdAndUserId(selectedId, user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Teaching assignment not found"));
        List<Map<String, Object>> catalog = List.of();
        String selectedExamTrack = "none";
        if (assignment != null) {
            CurriculumTrack track = tracks.findByRoleTypeAndGradeAndTrackAndSubjectAndExamTrack(
                            assignment.roleType, assignment.grade, assignment.track, assignment.subject, "none")
                    .or(() -> tracks.findByRoleTypeAndGradeAndTrackAndSubjectAndExamTrack(
                            assignment.roleType, assignment.grade, assignment.track, assignment.subject, "bac"))
                    .orElse(null);
            if (track != null) {
                selectedExamTrack = track.examTrack;
                List<CurriculumUnit> foundUnits =
                        units.findByTrackIdAndTrimesterOrderByOrderIndexAsc(track.id, trimester);
                List<UUID> unitIds = foundUnits.stream().map(unit -> unit.id).toList();
                Map<UUID, List<CurriculumLesson>> lessonsByUnit = unitIds.isEmpty()
                        ? Map.of()
                        : lessons.findByUnitIdInOrderByUnitIdAscOrderIndexAsc(unitIds).stream()
                                .collect(java.util.stream.Collectors.groupingBy(lesson -> lesson.unitId));
                catalog = foundUnits.stream().map(unit -> Map.<String, Object>of(
                        "id", unit.id,
                        "order_index", unit.orderIndex,
                        "title", unit.title,
                        "lessons", lessonsByUnit.getOrDefault(unit.id, List.of()).stream()
                                .map(lesson -> Map.of("id", lesson.id, "order_index", lesson.orderIndex,
                                        "title", lesson.title))
                                .toList())).toList();
            }
        }
        List<Map<String, Object>> custom = assignment == null ? List.of()
                : customUnits.findByAssignmentIdAndUserIdAndTrimesterOrderByOrderIndexAscCreatedAtAsc(
                        assignment.id, user.id, trimester).stream().map(item -> Map.<String, Object>of(
                                "id", item.id,
                                "order_index", item.orderIndex,
                                "title", item.title,
                                "custom", true)).toList();
        return Map.of(
                "assignment_id", assignment == null ? "" : assignment.id,
                "trimester", trimester,
                "units", catalog,
                "custom_units", custom,
                "exam_track", selectedExamTrack);
    }

    @PostMapping("/custom-units")
    @org.springframework.transaction.annotation.Transactional
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createCustomUnit(
            @Valid @RequestBody CustomUnitRequest request, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeachingAssignment assignment = requireAssignment(request.assignmentId(), user);
        CustomUnit item = new CustomUnit();
        item.id = UUID.randomUUID();
        item.userId = user.id;
        item.assignmentId = assignment.id;
        item.trimester = request.trimester();
        item.title = request.title().trim();
        item.createdAt = java.time.Instant.now();
        item.updatedAt = item.createdAt;
        customUnits.save(item);
        return customUnitResponse(item);
    }

    @PutMapping("/custom-units/{id}")
    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> updateCustomUnit(
            @PathVariable UUID id, @Valid @RequestBody CustomUnitRequest request, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        requireAssignment(request.assignmentId(), user);
        CustomUnit item = customUnits.findByIdAndAssignmentIdAndUserId(id, request.assignmentId(), user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Custom curriculum unit not found"));
        item.trimester = request.trimester();
        item.title = request.title().trim();
        item.updatedAt = java.time.Instant.now();
        return customUnitResponse(item);
    }

    @DeleteMapping("/custom-units/{id}")
    @org.springframework.transaction.annotation.Transactional
    public void deleteCustomUnit(
            @PathVariable UUID id, @RequestParam(name = "assignment_id") UUID assignmentId,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        requireAssignment(assignmentId, user);
        CustomUnit item = customUnits.findByIdAndAssignmentIdAndUserId(id, assignmentId, user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Custom curriculum unit not found"));
        customUnits.delete(item);
    }

    @PostMapping("/search")
    public Map<String, Object> search(
            @Valid @RequestBody CurriculumQuery request,
            Authentication authentication, HttpServletRequest servletRequest) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(servletRequest, "curriculum-search", 30, 3600);
        if (!request.cycle().equals(user.cycle) || !request.grade().equals(user.grade)
                || !request.subject().equals(user.subject)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Curriculum filters must match your profile");
        }
        String examTrack = request.examTrack() == null ? "none" : request.examTrack();
        List<CurriculumSource> candidates = sources
                .findTop5000ByCountryAndCycleAndGradeAndSubjectAndLanguageAndAccessScopeAndExamTrackInOrderByCreatedAtDesc(
                        "TN", request.cycle(), request.grade(), request.subject(), request.language(),
                        "public", List.of(examTrack, "none"));
        Set<String> terms = tokens(request.query());
        List<Map<String, Object>> results = new ArrayList<>();
        for (CurriculumSource source : candidates) {
            Set<String> sourceTerms = tokens(source.title + " " + source.body);
            if (sourceTerms.isEmpty()) continue;
            long matches = terms.stream().filter(sourceTerms::contains).count();
            if (matches == 0) continue;
            double confidence = Math.min(0.99, Math.round((matches / (double) Math.max(terms.size(), 1)) * 100.0) / 100.0);
            Map<String, Object> item = new java.util.LinkedHashMap<>();
            item.put("title", source.title);
            item.put("excerpt", source.body.substring(0, Math.min(1200, source.body.length())));
            item.put("citation", source.citationUrl);
            item.put("source_trust", source.sourceTrust);
            item.put("confidence", confidence);
            item.put("exam_track", source.examTrack);
            results.add(item);
        }
        results.sort(Comparator.comparingDouble(item -> -((Number) item.get("confidence")).doubleValue()));
        List<Map<String, Object>> top = results.stream().limit(5).toList();
        double confidence = top.stream().mapToDouble(item -> ((Number) item.get("confidence")).doubleValue()).max().orElse(0);
        Map<String, Object> response = new java.util.LinkedHashMap<>();
        response.put("country", "TN");
        response.put("exam_track", examTrack);
        response.put("citations", top);
        response.put("reference_confidence", confidence);
        response.put("concours_warning", "none".equals(examTrack) ? null : WARNING);
        return response;
    }

    @PostMapping("/sources")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> addSource(
            @Valid @RequestBody CurriculumSourceCreate request,
            Authentication authentication, HttpServletRequest servletRequest) {
        UserAccount user = currentUser.require(authentication);
        if (!user.admin) throw new ApiException(HttpStatus.FORBIDDEN, "Administrator access required");
        enforceLimit(servletRequest, "curriculum-ingest", 20, 3600);
        CurriculumSource source = new CurriculumSource();
        source.id = UUID.randomUUID();
        source.country = "TN";
        source.cycle = request.cycle();
        source.grade = request.grade();
        source.subject = request.subject();
        source.language = request.language();
        source.sourceTrust = request.sourceTrust();
        source.accessScope = "public";
        source.examTrack = request.examTrack() == null ? "none" : request.examTrack();
        source.title = request.title();
        source.body = request.body();
        source.citationUrl = request.citationUrl();
        source.createdAt = java.time.Instant.now();
        sources.save(source);
        return Map.of("id", source.id, "status", "indexed");
    }

    private Set<String> tokens(String text) {
        Set<String> result = new HashSet<>();
        var matcher = TOKENS.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find()) result.add(matcher.group());
        return result;
    }

    private void enforceLimit(HttpServletRequest request, String scope, int limit, long seconds) {
        if (!rateLimits.record(scope + ":" + request.getRemoteAddr(), limit, seconds)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
    }

    private TeachingAssignment requireAssignment(UUID id, UserAccount user) {
        return assignments.findByIdAndUserId(id, user.id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Teaching assignment not found"));
    }

    private Map<String, Object> customUnitResponse(CustomUnit item) {
        return Map.of("id", item.id, "assignment_id", item.assignmentId, "trimester", item.trimester,
                "order_index", item.orderIndex, "title", item.title, "custom", true);
    }
}
