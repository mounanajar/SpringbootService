package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "curriculum_units")
public class CurriculumUnit {
    @Id
    public UUID id;
    @Column(name = "track_id", nullable = false)
    public UUID trackId;
    @Column(nullable = false, length = 2)
    public String trimester;
    @Column(name = "order_index", nullable = false)
    public int orderIndex;
    @Column(nullable = false, length = 240)
    public String title;
}
