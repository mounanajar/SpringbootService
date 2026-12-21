package tn.pedago.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.ReferralCode;

public interface ReferralCodeRepository extends JpaRepository<ReferralCode, UUID> {
    Optional<ReferralCode> findByCodeIgnoreCase(String code);
    Optional<ReferralCode> findByOwnerUserId(UUID ownerUserId);
}
