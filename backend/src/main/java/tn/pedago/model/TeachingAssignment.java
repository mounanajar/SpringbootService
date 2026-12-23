package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "teaching_assignments")
public class TeachingAssignment {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false)
    public UUID userId;
    @Column(name = "role_type", nullable = false, length = 24)
    public String roleType;
    @Column(nullable = false, length = 32)
    public String cycle;
    @Column(nullable = false, length = 64)
    public String grade;
    @Column(nullable = false, length = 80)
    public String track;
    @Column(nullable = false, length = 120)
    public String subject;
    @Column(name = "preferred_language", nullable = false, length = 2)
    public String preferredLanguage;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;
}
