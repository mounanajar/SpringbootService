package tn.pedago.service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tn.pedago.model.RateLimitAttempt;
import tn.pedago.repository.RateLimitAttemptRepository;

@Service
public class RateLimitService {
    private final RateLimitAttemptRepository attempts;

    public RateLimitService(RateLimitAttemptRepository attempts) {
        this.attempts = attempts;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean record(String bucket, int limit, long seconds) {
        Instant now = Instant.now();
        long count = attempts.countByBucketAndCreatedAtAfter(bucket, now.minus(seconds, ChronoUnit.SECONDS));
        if (count >= limit) return false;
        attempts.deleteByCreatedAtBefore(now.minus(1, ChronoUnit.DAYS));
        RateLimitAttempt attempt = new RateLimitAttempt();
        attempt.id = UUID.randomUUID();
        attempt.bucket = bucket;
        attempt.createdAt = now;
        attempts.save(attempt);
        return true;
    }
}
