package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "subscriptions")
public class Subscription {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false, unique = true)
    public UUID userId;
    @Column(nullable = false, length = 32)
    public String status;
    @Column(name = "credits_remaining", nullable = false)
    public int creditsRemaining;
    @Column(name = "trial_ends_at")
    public Instant trialEndsAt;
    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;
}
