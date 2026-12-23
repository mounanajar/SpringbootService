package tn.pedago.repository;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.AiResponseCache;

public interface AiResponseCacheRepository extends JpaRepository<AiResponseCache, String> {
    Optional<AiResponseCache> findByCacheKey(String cacheKey);
}
