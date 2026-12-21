package tn.pedago.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.TeacherStyleProfile;

public interface TeacherStyleProfileRepository extends JpaRepository<TeacherStyleProfile, UUID> {
    Optional<TeacherStyleProfile> findByTenantId(UUID tenantId);
}
