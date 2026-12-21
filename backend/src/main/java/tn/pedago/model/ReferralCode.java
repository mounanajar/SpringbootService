package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "referral_codes")
public class ReferralCode {
    @Id
    public UUID id;
    @Column(name = "owner_user_id", nullable = false, unique = true)
    public UUID ownerUserId;
    @Column(nullable = false, unique = true, length = 24)
    public String code;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
