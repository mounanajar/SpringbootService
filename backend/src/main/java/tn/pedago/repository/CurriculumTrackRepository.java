package tn.pedago.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.CurriculumTrack;

public interface CurriculumTrackRepository extends JpaRepository<CurriculumTrack, UUID> {
    Optional<CurriculumTrack> findByRoleTypeAndGradeAndTrackAndSubjectAndExamTrack(
            String roleType, String grade, String track, String subject, String examTrack);
}
