package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "webhook_events")
public class WebhookEvent {
    @Id
    public UUID id;
    @Column(nullable = false, length = 32)
    public String provider;
    @Column(name = "event_id", nullable = false, length = 160)
    public String eventId;
    @Column(name = "payload_hash", nullable = false, length = 64)
    public String payloadHash;
    @Column(name = "processed_at", nullable = false)
    public Instant processedAt;
}
