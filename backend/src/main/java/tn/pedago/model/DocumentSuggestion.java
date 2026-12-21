package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "document_suggestions")
public class DocumentSuggestion {
    @Id
    public UUID id;
    @Column(name = "tenant_id", nullable = false)
    public UUID tenantId;
    @Column(name = "document_id", nullable = false)
    public UUID documentId;
    @Column(nullable = false, length = 1000)
    public String finding;
    @Column(name = "proposed_text", nullable = false, columnDefinition = "text")
    public String proposedText;
    @Column(nullable = false, length = 20)
    public String status;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
