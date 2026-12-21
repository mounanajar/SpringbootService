package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "teacher_documents")
public class TeacherDocument {
    @Id
    public UUID id;
    @Column(name = "tenant_id", nullable = false)
    public UUID tenantId;
    @Column(name = "owner_user_id", nullable = false)
    public UUID ownerUserId;
    @Column(name = "parent_id")
    public UUID parentId;
    @Column(nullable = false, length = 240)
    public String title;
    @Column(name = "document_type", nullable = false, length = 32)
    public String documentType;
    @Column(nullable = false, length = 2)
    public String language;
    @Column(nullable = false, columnDefinition = "text")
    public String content;
    @Column(name = "source_filename")
    public String sourceFilename;
    @Column(name = "source_media_type", length = 120)
    public String sourceMediaType;
    @Column(name = "source_bytes", columnDefinition = "bytea")
    public byte[] sourceBytes;
    @Column(name = "change_reason", columnDefinition = "text")
    public String changeReason;
    @Column(nullable = false)
    public int version;
    @Column(name = "is_original", nullable = false)
    public boolean original;
    @Column(name = "request_key", length = 128)
    public String requestKey;
    @Column(name = "request_hash", length = 64)
    public String requestHash;
    @Column(name = "generation_mode", nullable = false, length = 24)
    public String generationMode;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
