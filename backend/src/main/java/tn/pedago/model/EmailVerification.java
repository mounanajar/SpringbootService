package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "email_verifications")
public class EmailVerification {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false)
    public UUID userId;
    @Column(name = "code_hash", nullable = false, length = 128)
    public String codeHash;
    @Column(name = "expires_at", nullable = false)
    public Instant expiresAt;
    @Column(name = "consumed_at")
    public Instant consumedAt;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
