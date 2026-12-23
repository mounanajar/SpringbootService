package tn.pedago.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.CurriculumLesson;

public interface CurriculumLessonRepository extends JpaRepository<CurriculumLesson, UUID> {
    List<CurriculumLesson> findByUnitIdInOrderByUnitIdAscOrderIndexAsc(List<UUID> unitIds);
}
