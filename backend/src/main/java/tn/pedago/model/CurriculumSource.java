package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "curriculum_sources")
public class CurriculumSource {
    @Id
    public UUID id;
    @Column(nullable = false, length = 2)
    public String country;
    @Column(nullable = false, length = 32)
    public String cycle;
    @Column(nullable = false, length = 64)
    public String grade;
    @Column(nullable = false, length = 120)
    public String subject;
    @Column(nullable = false, length = 2)
    public String language;
    @Column(name = "source_trust", nullable = false, length = 24)
    public String sourceTrust;
    @Column(name = "access_scope", nullable = false, length = 24)
    public String accessScope;
    @Column(name = "exam_track", nullable = false, length = 32)
    public String examTrack;
    @Column(nullable = false, length = 240)
    public String title;
    @Column(nullable = false, columnDefinition = "text")
    public String body;
    @Column(name = "citation_url", length = 1000)
    public String citationUrl;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
