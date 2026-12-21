package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "referrals")
public class Referral {
    @Id
    public UUID id;
    @Column(name = "referrer_user_id", nullable = false)
    public UUID referrerUserId;
    @Column(name = "referred_user_id", nullable = false, unique = true)
    public UUID referredUserId;
    @Column(nullable = false, length = 24)
    public String status;
    @Column(name = "qualified_at")
    public Instant qualifiedAt;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
