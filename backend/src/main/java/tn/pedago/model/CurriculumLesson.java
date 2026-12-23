package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "curriculum_lessons")
public class CurriculumLesson {
    @Id
    public UUID id;
    @Column(name = "unit_id", nullable = false)
    public UUID unitId;
    @Column(nullable = false, length = 2)
    public String trimester;
    @Column(name = "order_index", nullable = false)
    public int orderIndex;
    @Column(nullable = false, length = 240)
    public String title;
}
