package tn.pedago.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.DocumentSuggestion;

public interface DocumentSuggestionRepository extends JpaRepository<DocumentSuggestion, UUID> {
    List<DocumentSuggestion> findByDocumentIdAndTenantIdAndStatus(UUID documentId, UUID tenantId, String status);
    Optional<DocumentSuggestion> findByIdAndDocumentIdAndTenantIdAndStatus(
            UUID id, UUID documentId, UUID tenantId, String status);
}
