package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "feedback_items")
public class FeedbackItem {
    @Id
    public UUID id;
    @Column(name = "user_id")
    public UUID userId;
    @Column(nullable = false, length = 320)
    public String email;
    @Column(name = "display_name", length = 120)
    public String displayName;
    @Column(nullable = false, length = 40)
    public String category;
    @Column(nullable = false, columnDefinition = "text")
    public String message;
    @Column(name = "context_meta", nullable = false, columnDefinition = "text")
    public String contextMeta;
    @Column(nullable = false)
    public boolean verified;
    @Column(name = "verification_code_hash", length = 128)
    public String verificationCodeHash;
    @Column(name = "verification_expires_at")
    public Instant verificationExpiresAt;
    @Column(nullable = false, length = 24)
    public String status;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
