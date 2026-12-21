package tn.pedago.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.pedago.model.UsageLedger;

public interface UsageLedgerRepository extends JpaRepository<UsageLedger, UUID> {
    Optional<UsageLedger> findByUserIdAndIdempotencyKey(UUID userId, String key);
    List<UsageLedger> findTop100ByUserIdOrderByCreatedAtDesc(UUID userId);
    long countByUserIdAndCountsForReferralTrue(UUID userId);

    @Query("select coalesce(sum(entry.delta), 0) from UsageLedger entry "
            + "where entry.userId = :userId and entry.reason = 'qualified referral reward' and entry.delta > 0")
    long sumReferralRewards(@Param("userId") UUID userId);
}
