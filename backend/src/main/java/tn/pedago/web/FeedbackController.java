package tn.pedago.web;

import jakarta.validation.Valid;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.security.SecureRandom;
import org.springframework.http.HttpStatus;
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
import jakarta.servlet.http.HttpServletRequest;
import tn.pedago.model.FeedbackItem;
import tn.pedago.model.UserAccount;
import tn.pedago.repository.FeedbackItemRepository;
import tn.pedago.service.CodeDigestService;
import tn.pedago.service.CurrentUserService;
import tn.pedago.service.EmailService;
import tn.pedago.service.RateLimitService;
import tn.pedago.web.ApiDtos.FeedbackCreate;
import tn.pedago.web.ApiDtos.FeedbackVerify;

@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final java.util.Set<String> STATUSES = java.util.Set.of("new", "in_review", "resolved", "spam");
    private static final java.util.Set<String> CATEGORIES = java.util.Set.of(
            "bug", "pedagogy_error", "feature_request", "ux", "suggestion", "problem", "billing", "other");
    private final FeedbackItemRepository feedback;
    private final CurrentUserService currentUser;
    private final RateLimitService rateLimits;
    private final CodeDigestService codeDigest;
    private final EmailService emailService;

    public FeedbackController(
            FeedbackItemRepository feedback, CurrentUserService currentUser, RateLimitService rateLimits,
            CodeDigestService codeDigest, EmailService emailService) {
        this.feedback = feedback;
        this.currentUser = currentUser;
        this.rateLimits = rateLimits;
        this.codeDigest = codeDigest;
        this.emailService = emailService;
    }

    @PostMapping
    @Transactional
    public org.springframework.http.ResponseEntity<Map<String, Object>> submit(
            @Valid @RequestBody FeedbackCreate request, Authentication authentication, HttpServletRequest servletRequest) {
        enforceLimit(servletRequest, "feedback", 5, 3600);
        if (request.honeypot() != null && !request.honeypot().isBlank()) {
            return org.springframework.http.ResponseEntity.accepted().body(Map.of("status", "accepted"));
        }
        UserAccount user = authentication == null ? null : currentUser.require(authentication);
        String email = request.email().trim().toLowerCase(java.util.Locale.ROOT);
        if (user != null && !email.equals(user.email)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Use the email address on your account");
        }
        boolean verified = user != null && user.emailVerified;
        String code = verified ? null : String.format("%06d", RANDOM.nextInt(1_000_000));
        if (code != null) emailService.send(email, "Verify your feedback", verificationMessage(code));
        FeedbackItem item = new FeedbackItem();
        item.id = UUID.randomUUID();
        item.userId = user == null ? null : user.id;
        item.email = email;
        item.displayName = request.displayName() == null && user != null ? user.displayName : request.displayName();
        item.category = request.category();
        item.message = request.message().trim();
        item.contextMeta = "{\"surface\":\"feedback_form\"}";
        item.verified = verified;
        item.verificationCodeHash = code == null ? null : codeDigest.digest(code);
        item.verificationExpiresAt = code == null ? null : Instant.now().plus(15, ChronoUnit.MINUTES);
        item.status = verified ? "new" : "pending_verification";
        item.createdAt = Instant.now();
        feedback.save(item);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", verified ? "verified" : "verification_sent");
        response.put("feedback_id", item.id);
        return org.springframework.http.ResponseEntity.accepted().body(response);
    }

    @PostMapping("/verify")
    @Transactional
    public Map<String, String> verify(
            @Valid @RequestBody FeedbackVerify request, HttpServletRequest servletRequest) {
        enforceLimit(servletRequest, "feedback-verify", 10, 900);
        FeedbackItem item = feedback.findById(request.feedbackId()).orElse(null);
        if (item == null || item.verified || item.verificationExpiresAt == null
                || !item.verificationExpiresAt.isAfter(Instant.now())
                || !codeDigest.matches(item.verificationCodeHash, request.code())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid or expired verification code");
        }
        item.verified = true;
        item.status = "new";
        item.verificationCodeHash = null;
        item.verificationExpiresAt = null;
        return Map.of("status", "verified");
    }

    @GetMapping("/admin")
    public List<Map<String, Object>> list(
            @RequestParam(name = "status_filter", required = false) String statusFilter,
            @RequestParam(name = "category_filter", required = false) String categoryFilter,
            Authentication authentication) {
        requireAdmin(authentication);
        if (statusFilter != null && !STATUSES.contains(statusFilter)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid feedback status");
        }
        if (categoryFilter != null && !CATEGORIES.contains(categoryFilter)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid feedback category");
        }
        List<FeedbackItem> items;
        if (statusFilter != null && categoryFilter != null) {
            items = feedback.findTop200ByVerifiedTrueAndStatusAndCategoryOrderByCreatedAtDesc(statusFilter, categoryFilter);
        } else if (statusFilter != null) {
            items = feedback.findTop200ByVerifiedTrueAndStatusOrderByCreatedAtDesc(statusFilter);
        } else if (categoryFilter != null) {
            items = feedback.findTop200ByVerifiedTrueAndCategoryOrderByCreatedAtDesc(categoryFilter);
        } else {
            items = feedback.findTop200ByVerifiedTrueOrderByCreatedAtDesc();
        }
        return items.stream().map(this::feedbackDto).toList();
    }

    @PatchMapping("/admin/{id}")
    public Map<String, Object> updateStatus(
            @PathVariable UUID id, @RequestParam String status, Authentication authentication) {
        requireAdmin(authentication);
        if (!STATUSES.contains(status)) throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Invalid feedback status");
        FeedbackItem item = feedback.findById(id).filter(value -> value.verified)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Feedback not found"));
        item.status = status;
        return Map.of("id", item.id, "status", item.status);
    }

    @PostMapping("/admin/{id}/reply")
    public Map<String, String> reply(
            @PathVariable UUID id, @RequestParam String message, Authentication authentication) {
        requireAdmin(authentication);
        if (message == null || message.isBlank() || message.length() > 5000) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "Reply must contain 1 to 5000 characters");
        }
        FeedbackItem item = feedback.findById(id).filter(value -> value.verified)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Feedback not found"));
        emailService.send(item.email, "Reply to your pedagogical assistant feedback", message.trim());
        return Map.of("status", "sent");
    }

    private void requireAdmin(Authentication authentication) {
        if (!currentUser.require(authentication).admin) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Administrator access required");
        }
    }

    private Map<String, Object> feedbackDto(FeedbackItem item) {
        return Map.of(
                "id", item.id,
                "email", item.email,
                "display_name", item.displayName == null ? "" : item.displayName,
                "category", item.category,
                "message", item.message,
                "status", item.status,
                "created_at", item.createdAt);
    }

    private void enforceLimit(HttpServletRequest request, String scope, int limit, long seconds) {
        if (!rateLimits.record(scope + ":" + request.getRemoteAddr(), limit, seconds)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "Too many requests; try again later");
        }
    }

    private String verificationMessage(String code) {
        return "Your verification code is " + code + ". It expires in 15 minutes.";
    }
}
