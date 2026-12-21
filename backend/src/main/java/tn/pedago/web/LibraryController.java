package tn.pedago.web;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.poi.xwpf.usermodel.ParagraphAlignment;
import org.apache.poi.xwpf.usermodel.XWPFDocument;
import org.apache.poi.xwpf.usermodel.XWPFParagraph;
import org.apache.poi.xwpf.usermodel.XWPFRun;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import tn.pedago.model.DocumentSuggestion;
import tn.pedago.model.TeacherDocument;
import tn.pedago.model.TeacherStyleProfile;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.DocumentSuggestionRepository;
import tn.pedago.repository.TeacherDocumentRepository;
import tn.pedago.repository.TeacherStyleProfileRepository;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.RateLimitService;
import tn.pedago.web.ApiDtos.DocumentCreate;
import tn.pedago.web.ApiDtos.DocumentResponse;
import tn.pedago.web.ApiDtos.EditDocumentRequest;

@RestController
@RequestMapping("/api/library")
public class LibraryController {
    private static final String DOCX_TYPE =
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    private final CurrentUserService currentUser;
    private final TeacherDocumentRepository documents;
    private final DocumentSuggestionRepository suggestions;
    private final TeacherStyleProfileRepository styles;
    private final ObjectMapper objectMapper;
    private final RateLimitService rateLimits;

    public LibraryController(
            CurrentUserService currentUser, TeacherDocumentRepository documents,
            DocumentSuggestionRepository suggestions, TeacherStyleProfileRepository styles,
            ObjectMapper objectMapper, RateLimitService rateLimits) {
        this.currentUser = currentUser;
        this.documents = documents;
        this.suggestions = suggestions;
        this.styles = styles;
        this.objectMapper = objectMapper;
        this.rateLimits = rateLimits;
    }

    @GetMapping
    public List<DocumentResponse> list(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        return documents.findByTenantIdAndOriginalTrueOrderByCreatedAtDesc(user.tenantId).stream()
                .map(DocumentResponse::from).toList();
    }

    @PostMapping
    public ResponseEntity<DocumentResponse> create(
            @jakarta.validation.Valid @RequestBody DocumentCreate request, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument document = newDocument(user, request.title(), request.documentType(),
                request.language(), request.content());
        return ResponseEntity.status(HttpStatus.CREATED).body(DocumentResponse.from(documents.save(document)));
    }

    @PostMapping("/upload")
    public ResponseEntity<DocumentResponse> upload(
            @RequestParam("file") MultipartFile file,
            @RequestParam("title") String title,
            @RequestParam(defaultValue = "lesson") String documentType,
            @RequestParam(defaultValue = "ar") String language,
            HttpServletRequest servletRequest,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        enforceLimit(servletRequest, "library-upload", 10, 3600);
        if (file.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Select a file to upload");
        if (file.getSize() > 10_000_000) throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "File is larger than 10 MB");
        String mediaType = file.getContentType();
        if (mediaType == null || !List.of("application/pdf", DOCX_TYPE, "image/jpeg", "image/png", "image/webp").contains(mediaType)) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Only PDF, DOCX, JPEG, PNG, and WebP files are supported");
        }
        try {
            byte[] raw = file.getBytes();
            String text;
            if ("application/pdf".equals(mediaType)) {
                try (var pdf = Loader.loadPDF(raw)) {
                    if (pdf.getNumberOfPages() > 100) {
                        throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PDF is limited to 100 pages");
                    }
                    text = new PDFTextStripper().getText(pdf);
                }
            } else if (DOCX_TYPE.equals(mediaType)) {
                try (XWPFDocument word = new XWPFDocument(new java.io.ByteArrayInputStream(raw))) {
                    text = word.getParagraphs().stream().map(XWPFParagraph::getText)
                            .collect(java.util.stream.Collectors.joining("\n"));
                }
            } else {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Image OCR is not yet available in the Spring Boot comparison backend.");
            }
            if (text.isBlank()) throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "No readable text found in the uploaded document");
            TeacherDocument document = newDocument(user, title, documentType, language, text.substring(0, Math.min(50_000, text.length())));
            String filename = file.getOriginalFilename() == null ? "document" : file.getOriginalFilename();
            document.sourceFilename = filename.substring(0, Math.min(255, filename.length()));
            document.sourceMediaType = mediaType;
            document.sourceBytes = raw;
            return ResponseEntity.status(HttpStatus.CREATED).body(DocumentResponse.from(documents.save(document)));
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read the uploaded document");
        }
    }

    @GetMapping("/{id}/source")
    public ResponseEntity<byte[]> source(@PathVariable UUID id, Authentication authentication) {
        TeacherDocument document = requireDocument(id, currentUser.require(authentication));
        if (document.sourceBytes == null) throw new ApiException(HttpStatus.NOT_FOUND, "Original uploaded file not found");
        String filename = safeFilename(document.sourceFilename == null ? "document" : document.sourceFilename);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(document.sourceMediaType == null
                        ? MediaType.APPLICATION_OCTET_STREAM_VALUE : document.sourceMediaType))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString())
                .body(document.sourceBytes);
    }

    @GetMapping("/{id}/export.docx")
    public ResponseEntity<byte[]> export(@PathVariable UUID id, Authentication authentication) throws IOException {
        TeacherDocument document = requireDocument(id, currentUser.require(authentication));
        byte[] content;
        try (XWPFDocument word = new XWPFDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            word.createParagraph().createRun().setText(document.title);
            for (String line : document.content.split("\\R", -1)) {
                XWPFParagraph paragraph = word.createParagraph();
                paragraph.setAlignment("ar".equals(document.language) ? ParagraphAlignment.RIGHT : ParagraphAlignment.LEFT);
                XWPFRun run = paragraph.createRun();
                run.setText(line);
                if ("ar".equals(document.language)) run.getCTR().addNewRPr().addNewRtl();
            }
            word.write(output);
            content = output.toByteArray();
        }
        String filename = safeFilename(document.title) + ".docx";
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(DOCX_TYPE))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString())
                .body(content);
    }

    @GetMapping("/{id}/versions")
    public List<DocumentResponse> versions(@PathVariable UUID id, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument original = requireOriginal(id, user);
        List<DocumentResponse> result = new ArrayList<>();
        result.add(DocumentResponse.from(original));
        result.addAll(documents.findByTenantIdAndParentIdOrderByVersion(user.tenantId, original.id).stream()
                .map(DocumentResponse::from).toList());
        return result;
    }

    @PostMapping("/{id}/versions")
    @Transactional
    public ResponseEntity<DocumentResponse> createVersion(
            @PathVariable UUID id, @jakarta.validation.Valid @RequestBody EditDocumentRequest request,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument original = requireOriginal(id, user);
        int nextVersion = documents.findByTenantIdAndParentIdOrderByVersion(user.tenantId, id).stream()
                .mapToInt(item -> item.version).max().orElse(1) + 1;
        TeacherDocument version = newDocument(user, original.title, original.documentType, original.language, request.content());
        version.parentId = original.id;
        version.version = nextVersion;
        version.original = false;
        version.changeReason = request.reason();
        return ResponseEntity.status(HttpStatus.CREATED).body(DocumentResponse.from(documents.save(version)));
    }

    @PostMapping("/{id}/review")
    @Transactional
    public List<Map<String, Object>> review(@PathVariable UUID id, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument document = requireOriginal(id, user);
        List<DocumentSuggestion> existing = suggestions.findByDocumentIdAndTenantIdAndStatus(id, user.tenantId, "pending");
        if (!existing.isEmpty()) return existing.stream().map(this::suggestionDto).toList();
        String text = document.content.toLowerCase(java.util.Locale.ROOT);
        List<Map.Entry<String, String>> findings = new ArrayList<>();
        if (List.of("lesson", "activity").contains(document.documentType)
                && !List.of("objective", "objectif", "هدف", "أهداف", "competence", "كفاية").stream().anyMatch(text::contains)) {
            findings.add(Map.entry(
                    "No explicit learning objective was found; verify alignment with the intended learning outcome.",
                    "Learning objectives: [add one observable objective aligned with the curriculum]."));
        }
        if (List.of("lesson", "activity").contains(document.documentType)
                && !List.of("support", "soutien", "دعم", "enrichment", "إثراء").stream().anyMatch(text::contains)) {
            findings.add(Map.entry("Differentiated support and enrichment are not explicit.",
                    "Differentiation: [add a support activity] / [add an enrichment activity]."));
        }
        if (findings.isEmpty()) findings.add(Map.entry(
                "No automatic structural issue was detected; a teacher should still verify curriculum fit and clarity.",
                "Teacher review: confirm the learning objective, timing, clarity and level are suitable."));
        List<DocumentSuggestion> records = findings.stream().map(finding -> {
            DocumentSuggestion suggestion = new DocumentSuggestion();
            suggestion.id = UUID.randomUUID();
            suggestion.tenantId = user.tenantId;
            suggestion.documentId = document.id;
            suggestion.finding = finding.getKey();
            suggestion.proposedText = finding.getValue();
            suggestion.status = "pending";
            suggestion.createdAt = Instant.now();
            return suggestion;
        }).toList();
        return suggestions.saveAll(records).stream().map(this::suggestionDto).toList();
    }

    @PostMapping("/{id}/suggestions/{suggestionId}/decision")
    @Transactional
    public Map<String, Object> decide(
            @PathVariable UUID id, @PathVariable UUID suggestionId, @RequestParam boolean accept,
            Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument original = requireOriginal(id, user);
        DocumentSuggestion suggestion = suggestions
                .findByIdAndDocumentIdAndTenantIdAndStatus(suggestionId, id, user.tenantId, "pending")
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Pending suggestion not found"));
        suggestion.status = accept ? "accepted" : "rejected";
        TeacherDocument version = null;
        if (accept) {
            List<TeacherDocument> previous = documents.findByTenantIdAndParentIdOrderByVersion(user.tenantId, id);
            TeacherDocument latest = previous.isEmpty() ? original : previous.get(previous.size() - 1);
            version = newDocument(user, original.title, original.documentType, original.language,
                    latest.content + "\n\n" + suggestion.proposedText);
            version.parentId = original.id;
            version.version = latest.version + 1;
            version.original = false;
            version.changeReason = suggestion.finding;
            documents.save(version);
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", suggestion.status);
        result.put("version", version == null ? null : DocumentResponse.from(version));
        return result;
    }

    @GetMapping("/{id}/diff")
    public Map<String, Object> diff(
            @PathVariable UUID id, @RequestParam int version, Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        TeacherDocument original = requireOriginal(id, user);
        TeacherDocument candidate = documents.findByTenantIdAndParentIdOrderByVersion(user.tenantId, id).stream()
                .filter(item -> item.version == version).findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document version not found"));
        List<String> changes = new ArrayList<>();
        changes.add("--- v" + original.version);
        changes.add("+++ v" + candidate.version);
        if (!original.content.equals(candidate.content)) {
            changes.addAll(java.util.Arrays.stream(original.content.split("\\R", -1)).map(line -> "-" + line).toList());
            changes.addAll(java.util.Arrays.stream(candidate.content.split("\\R", -1)).map(line -> "+" + line).toList());
        }
        return Map.of("original", original.content, "proposed", candidate.content, "diff", changes,
                "reason", "Teacher-edited revision; review and approve before use.");
    }

    @PostMapping("/style/rebuild")
    @Transactional
    public Map<String, Object> rebuildStyle(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        List<TeacherDocument> all = documents.findByTenantIdAndOriginalTrueOrderByCreatedAtDesc(user.tenantId);
        if (all.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST, "Add a sample document before creating a style profile");
        long paragraphs = all.stream().flatMap(doc -> java.util.Arrays.stream(doc.content.split("\\R")))
                .filter(line -> !line.isBlank()).count();
        double average = all.stream().flatMap(doc -> java.util.Arrays.stream(doc.content.split("\\R")))
                .filter(line -> !line.isBlank()).mapToInt(line -> line.trim().split("\\s+").length).sum()
                / (double) Math.max(1, paragraphs);
        int headings = all.stream().mapToInt(doc -> (int) doc.content.lines()
                .filter(line -> line.matches("^\\s*(#{1,6}\\s|[0-9]+[.)]).*")).count()).sum();
        Map<String, Object> profile = Map.of(
                "sample_count", all.size(),
                "average_paragraph_words", Math.round(average * 10) / 10.0,
                "structured_headings", headings > 0,
                "language", user.preferredLanguage,
                "privacy", "tenant_private");
        TeacherStyleProfile entity = styles.findByTenantId(user.tenantId).orElseGet(TeacherStyleProfile::new);
        if (entity.id == null) {
            entity.id = UUID.randomUUID();
            entity.tenantId = user.tenantId;
        }
        try {
            entity.styleJson = objectMapper.writeValueAsString(profile);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Could not save teacher style profile", ex);
        }
        entity.updatedAt = Instant.now();
        styles.save(entity);
        return profile;
    }

    @GetMapping("/style")
    public Object style(Authentication authentication) {
        UserAccount user = currentUser.require(authentication);
        return styles.findByTenantId(user.tenantId)
                .map(entity -> {
                    try {
                        return objectMapper.readValue(entity.styleJson, Map.class);
                    } catch (JsonProcessingException ex) {
                        throw new IllegalStateException("Stored teacher style profile is invalid", ex);
                    }
                }).orElse(null);
    }

    private TeacherDocument newDocument(UserAccount user, String title, String type, String language, String content) {
        if (!List.of("explanation", "lesson", "activity", "assessment", "report", "notes").contains(type)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid document type");
        }
        if (!List.of("ar", "fr", "en").contains(language)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid document language");
        }
        if (title == null || title.isBlank() || title.length() > 240) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Title must contain 1 to 240 characters");
        }
        TeacherDocument document = new TeacherDocument();
        document.id = UUID.randomUUID();
        document.tenantId = user.tenantId;
        document.ownerUserId = user.id;
        document.title = title.trim();
        document.documentType = type;
        document.language = language;
        document.content = content;
        document.version = 1;
        document.original = true;
        document.generationMode = "local_template";
        document.createdAt = Instant.now();
        return document;
    }

    private TeacherDocument requireOriginal(UUID id, UserAccount user) {
        TeacherDocument document = requireDocument(id, user);
        if (!document.original) throw new ApiException(HttpStatus.NOT_FOUND, "Document not found");
        return document;
    }

    private TeacherDocument requireDocument(UUID id, UserAccount user) {
        return documents.findByIdAndTenantId(id, user.tenantId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Document not found"));
    }

    private Map<String, Object> suggestionDto(DocumentSuggestion suggestion) {
        return Map.of("id", suggestion.id, "finding", suggestion.finding,
                "proposed_text", suggestion.proposedText, "status", suggestion.status);
    }

    private String safeFilename(String filename) {
        return filename.replaceAll("[^A-Za-z0-9._-]+", "-");
    }

    private void enforceLimit(HttpServletRequest request, String scope, int limit, long seconds) {
        if (!rateLimits.record(scope + ":" + request.getRemoteAddr(), limit, seconds)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
    }
}
