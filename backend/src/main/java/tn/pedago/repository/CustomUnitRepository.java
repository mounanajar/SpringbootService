package tn.pedago.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.CustomUnit;

public interface CustomUnitRepository extends JpaRepository<CustomUnit, UUID> {
    List<CustomUnit> findByAssignmentIdAndUserIdAndTrimesterOrderByOrderIndexAscCreatedAtAsc(
            UUID assignmentId, UUID userId, String trimester);
    Optional<CustomUnit> findByIdAndAssignmentIdAndUserId(UUID id, UUID assignmentId, UUID userId);
    void deleteByIdAndAssignmentIdAndUserId(UUID id, UUID assignmentId, UUID userId);
}
