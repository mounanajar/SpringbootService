package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class UserAccount {
    @Id
    public UUID id;
    @Column(name = "tenant_id", nullable = false, unique = true)
    public UUID tenantId;
    @Column(nullable = false, unique = true, length = 320)
    public String email;
    @Column(name = "password_hash", nullable = false)
    public String passwordHash;
    @Column(name = "display_name", nullable = false, length = 120)
    public String displayName;
    @Column(name = "role_type", nullable = false, length = 24)
    public String roleType;
    @Column(nullable = false, length = 32)
    public String cycle;
    @Column(nullable = false, length = 64)
    public String grade;
    @Column(nullable = false, length = 120)
    public String subject;
    @Column(name = "preferred_language", nullable = false, length = 2)
    public String preferredLanguage;
    @Column(name = "email_verified", nullable = false)
    public boolean emailVerified;
    @Column(name = "is_admin", nullable = false)
    public boolean admin;
    @Column(name = "active_assignment_id")
    public UUID activeAssignmentId;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
