package tn.pedago.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.CurriculumUnit;

public interface CurriculumUnitRepository extends JpaRepository<CurriculumUnit, UUID> {
    List<CurriculumUnit> findByTrackIdAndTrimesterOrderByOrderIndexAsc(UUID trackId, String trimester);
}
