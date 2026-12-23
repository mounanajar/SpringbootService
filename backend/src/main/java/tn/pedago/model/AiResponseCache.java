package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "ai_response_cache")
public class AiResponseCache {
    @Id
    @Column(name = "cache_key", nullable = false, length = 64)
    public String cacheKey;
    @Column(name = "response_content", nullable = false, columnDefinition = "text")
    public String responseContent;
    @Column(name = "tokens_in", nullable = false)
    public int tokensIn;
    @Column(name = "tokens_out", nullable = false)
    public int tokensOut;
    @Column(name = "expires_at", nullable = false)
    public Instant expiresAt;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
