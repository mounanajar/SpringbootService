package tn.pedago.repository;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.Referral;

public interface ReferralRepository extends JpaRepository<Referral, UUID> {
    long countByReferrerUserIdAndStatus(UUID userId, String status);
    List<Referral> findTop100ByReferrerUserIdOrderByCreatedAtDesc(UUID userId);
    java.util.Optional<Referral> findByReferredUserIdAndStatus(UUID userId, String status);
}
