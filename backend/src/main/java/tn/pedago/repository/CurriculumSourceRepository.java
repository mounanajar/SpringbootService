package tn.pedago.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.CurriculumSource;

public interface CurriculumSourceRepository extends JpaRepository<CurriculumSource, UUID> {
    List<CurriculumSource> findTop5000ByCountryAndCycleAndGradeAndSubjectAndLanguageAndAccessScopeAndExamTrackInOrderByCreatedAtDesc(
            String country, String cycle, String grade, String subject, String language,
            String accessScope, List<String> examTracks);
}
