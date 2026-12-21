package tn.pedago.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.TeacherDocument;

public interface TeacherDocumentRepository extends JpaRepository<TeacherDocument, UUID> {
    List<TeacherDocument> findByTenantIdAndOriginalTrueOrderByCreatedAtDesc(UUID tenantId);
    Optional<TeacherDocument> findByIdAndTenantId(UUID id, UUID tenantId);
    Optional<TeacherDocument> findByOwnerUserIdAndRequestKey(UUID userId, String requestKey);
    List<TeacherDocument> findByParentIdAndTenantIdOrderByVersion(UUID parentId, UUID tenantId);
    List<TeacherDocument> findByTenantIdAndParentIdOrderByVersion(UUID tenantId, UUID parentId);
    Optional<TeacherDocument> findFirstByTenantIdAndParentIdInOrderByVersionDesc(UUID tenantId, List<UUID> parentIds);
}
