package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "teacher_style_profiles")
public class TeacherStyleProfile {
    @Id
    public UUID id;
    @Column(name = "tenant_id", nullable = false, unique = true)
    public UUID tenantId;
    @Column(name = "style_json", nullable = false, columnDefinition = "text")
    public String styleJson;
    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;
}
