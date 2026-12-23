package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "usage_ledger")
public class UsageLedger {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false)
    public UUID userId;
    @Column(nullable = false)
    public int delta;
    @Column(name = "balance_after", nullable = false)
    public int balanceAfter;
    @Column(name = "counts_for_referral", nullable = false)
    public boolean countsForReferral;
    @Column(nullable = false, length = 120)
    public String reason;
    @Column(name = "idempotency_key", nullable = false, length = 128)
    public String idempotencyKey;
    @Column(name = "tokens_in", nullable = false)
    public int tokensIn;
    @Column(name = "tokens_out", nullable = false)
    public int tokensOut;
    @Column(name = "cached_hit", nullable = false)
    public boolean cachedHit;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
