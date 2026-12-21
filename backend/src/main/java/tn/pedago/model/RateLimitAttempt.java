package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "rate_limit_attempts")
public class RateLimitAttempt {
    @Id
    public UUID id;
    @Column(nullable = false, length = 200)
    public String bucket;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
