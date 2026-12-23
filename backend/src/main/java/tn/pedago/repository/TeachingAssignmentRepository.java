package tn.pedago.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.TeachingAssignment;

public interface TeachingAssignmentRepository extends JpaRepository<TeachingAssignment, UUID> {
    List<TeachingAssignment> findByUserIdOrderByCreatedAtAsc(UUID userId);
    Optional<TeachingAssignment> findByIdAndUserId(UUID id, UUID userId);
}
