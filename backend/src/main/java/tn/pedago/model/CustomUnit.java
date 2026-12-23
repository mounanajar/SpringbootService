package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "custom_units")
public class CustomUnit {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false)
    public UUID userId;
    @Column(name = "assignment_id", nullable = false)
    public UUID assignmentId;
    @Column(nullable = false, length = 2)
    public String trimester;
    @Column(name = "order_index", nullable = false)
    public int orderIndex;
    @Column(nullable = false, length = 240)
    public String title;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    public Instant updatedAt;
}
