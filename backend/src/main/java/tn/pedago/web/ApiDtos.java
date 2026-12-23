package tn.pedago.web;

import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.annotation.JsonNaming;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.pedago.model.TeacherDocument;
import tn.pedago.model.UserAccount;

public final class ApiDtos {
    private ApiDtos() {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record SignupRequest(
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @Size(min = 12, max = 128) String password,
            @NotBlank @Size(min = 2, max = 120) String displayName,
            @NotBlank @Pattern(regexp = "instituteur|professeur") String roleType,
            @NotBlank @Size(min = 2, max = 32) String cycle,
            @NotBlank @Size(max = 64) String grade,
            @NotBlank @Size(min = 2, max = 120) String subject,
            @Pattern(regexp = "ar|fr|en") String preferredLanguage,
            @Size(max = 24) String referralCode
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record LoginRequest(
            @NotBlank @Email @Size(max = 320) String email,
            @NotBlank @Size(max = 128) String password
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record EmailCode(
            @NotBlank @Pattern(regexp = "[0-9]{6}") String code
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record FeedbackCreate(
            @NotBlank @Email @Size(max = 320) String email,
            @Size(max = 120) String displayName,
            @NotBlank @Pattern(regexp = "bug|pedagogy_error|feature_request|ux|suggestion|problem|billing|other") String category,
            @NotBlank @Size(min = 15, max = 5000) String message,
            @Size(max = 200) String honeypot
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record FeedbackVerify(
            @jakarta.validation.constraints.NotNull UUID feedbackId,
            @NotBlank @Pattern(regexp = "[0-9]{6}") String code
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CurriculumQuery(
            @NotBlank @Size(min = 2, max = 1000) String query,
            @NotBlank @Size(min = 2, max = 32) String cycle,
            @NotBlank @Size(max = 64) String grade,
            @NotBlank @Size(min = 2, max = 120) String subject,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @Pattern(regexp = "none|sixieme_concours|neuvieme_base|bac") String examTrack
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CurriculumSourceCreate(
            @NotBlank @Size(min = 2, max = 32) String cycle,
            @NotBlank @Size(max = 64) String grade,
            @NotBlank @Size(min = 2, max = 120) String subject,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Pattern(regexp = "official|reference|teacher_verified") String sourceTrust,
            @Pattern(regexp = "none|sixieme_concours|neuvieme_base|bac") String examTrack,
            @NotBlank @Size(max = 240) String title,
            @NotBlank @Size(min = 10, max = 50_000) String body,
            @Size(max = 1000) String citationUrl
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record UserResponse(
            UUID id, String email, String displayName, String roleType, String cycle,
            String grade, String subject, String preferredLanguage, boolean emailVerified
    ) {
        public static UserResponse from(UserAccount user) {
            return new UserResponse(user.id, user.email, user.displayName, user.roleType,
                    user.cycle, user.grade, user.subject, user.preferredLanguage, user.emailVerified);
        }
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AccountResponse(
            UserResponse user, String subscriptionStatus, int creditsRemaining, Instant trialEndsAt,
            String referralCode, long referralsPending, long referralsQualified,
            int referralRewardCredits, int referralRewardCap
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AccountUsageResponse(
            UUID id, int delta, int balanceAfter, String reason, Instant createdAt
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AccountReferralResponse(
            String status, Instant createdAt, Instant qualifiedAt
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AccountOverviewResponse(
            AccountResponse account, List<AccountUsageResponse> usage, List<AccountReferralResponse> referrals
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record ConsumeCreditsRequest(
            @Min(1) @Max(100) int amount,
            @NotBlank @Size(min = 3, max = 120) String reason,
            @NotBlank @Size(min = 8, max = 128) String idempotencyKey
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CreditsResponse(int creditsRemaining, UUID ledgerEntryId) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record DocumentCreate(
            @NotBlank @Size(max = 240) String title,
            @Pattern(regexp = "explanation|lesson|activity|assessment|report|notes") String documentType,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Size(max = 50_000) String content
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record EditDocumentRequest(
            @NotBlank @Size(max = 50_000) String content,
            @NotBlank @Size(min = 3, max = 1000) String reason
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record DocumentResponse(
            UUID id, String title, String documentType, String language, String content,
            String changeReason, int version, boolean isOriginal, UUID parentId, Instant createdAt
    ) {
        public static DocumentResponse from(TeacherDocument document) {
            return new DocumentResponse(document.id, document.title, document.documentType,
                    document.language, document.content, document.changeReason, document.version,
                    document.original, document.parentId, document.createdAt);
        }
    }

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record Question(
            @NotBlank @Size(max = 3000) String prompt,
            @Min(0) @Max(100) double points,
            @Size(max = 3000) String correction
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AssessmentDraft(
            @NotBlank @Size(max = 240) String title,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotEmpty @Size(max = 100) List<@Valid Question> questions,
            @Min(1) @Max(1000) double totalPoints
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AgentDraftRequest(
            @NotBlank @Pattern(regexp = "explanation|lesson|activity|assessment|report") String task,
            @NotBlank @Size(min = 2, max = 240) String topic,
            @Size(max = 12) List<@NotBlank @Size(max = 500) String> objectives,
            @Min(10) @Max(240) int durationMinutes,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Pattern(regexp = "none|sixieme_concours|neuvieme_base|bac") String examTrack,
            @Min(1) @Max(1000) double totalPoints,
            @Valid AssessmentDraft assessmentDraft,
            @NotBlank @Size(min = 8, max = 128) String idempotencyKey
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AgentRefineRequest(
            @NotNull UUID documentId,
            @NotBlank @Size(max = 30000) String currentContent,
            @NotBlank @Size(min = 3, max = 2000) String instruction,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Size(min = 8, max = 128) String idempotencyKey
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AgentChatMessage(
            @NotBlank @Pattern(regexp = "user|assistant") String role,
            @NotBlank @Size(max = 4000) String content
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record AgentChatRequest(
            @NotEmpty @Size(max = 12) List<@Valid AgentChatMessage> messages,
            @NotBlank @Pattern(regexp = "explanation|activity|assessment|conversation") String intent,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Size(min = 8, max = 128) String idempotencyKey,
            @Pattern(regexp = "none|sixieme_concours|neuvieme_base|bac") String examTrack
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record TeachingAssignmentCreate(
            @NotBlank @Pattern(regexp = "instituteur|professeur") String roleType,
            @NotBlank @Pattern(regexp = "primary|middle|secondary|university") String cycle,
            @NotBlank @Size(max = 64) String grade,
            @NotBlank @Size(max = 80) String track,
            @NotBlank @Size(min = 2, max = 120) String subject,
            @NotBlank @Pattern(regexp = "ar|fr|en") String preferredLanguage
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record TeachingAssignmentResponse(
            UUID id, String roleType, String cycle, String grade, String track,
            String subject, String preferredLanguage, boolean active
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record CustomUnitRequest(
            @NotNull UUID assignmentId,
            @NotBlank @Pattern(regexp = "T1|T2|T3") String trimester,
            @NotBlank @Size(min = 2, max = 240) String title
    ) {}

    @JsonNaming(PropertyNamingStrategies.SnakeCaseStrategy.class)
    public record PatchItemRequest(
            @NotNull UUID documentId,
            @NotBlank @Pattern(regexp = "paragraph|question") String itemType,
            @NotBlank @Size(min = 2, max = 5000) String itemText,
            @NotBlank @Size(min = 3, max = 1000) String instruction,
            @NotBlank @Pattern(regexp = "ar|fr|en") String language,
            @NotBlank @Size(min = 8, max = 128) String idempotencyKey
    ) {}
}
