package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "curriculum_tracks")
public class CurriculumTrack {
    @Id
    public UUID id;
    @Column(name = "role_type", nullable = false, length = 24)
    public String roleType;
    @Column(nullable = false, length = 64)
    public String grade;
    @Column(nullable = false, length = 80)
    public String track;
    @Column(nullable = false, length = 120)
    public String subject;
    @Column(name = "exam_track", nullable = false, length = 32)
    public String examTrack;
}
