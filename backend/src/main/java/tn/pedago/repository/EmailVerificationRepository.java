package tn.pedago.repository;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.EmailVerification;

public interface EmailVerificationRepository extends JpaRepository<EmailVerification, UUID> {
    List<EmailVerification> findByUserIdAndConsumedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(
            UUID userId, Instant now);
}
