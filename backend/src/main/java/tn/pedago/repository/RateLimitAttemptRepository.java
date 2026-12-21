package tn.pedago.repository;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.RateLimitAttempt;

public interface RateLimitAttemptRepository extends JpaRepository<RateLimitAttempt, UUID> {
    long countByBucketAndCreatedAtAfter(String bucket, Instant since);
    long deleteByCreatedAtBefore(Instant before);
}
