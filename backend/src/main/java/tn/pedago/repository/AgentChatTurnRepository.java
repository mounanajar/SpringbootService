package tn.pedago.repository;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import tn.pedago.model.AgentChatTurn;

public interface AgentChatTurnRepository extends JpaRepository<AgentChatTurn, UUID> {
    Optional<AgentChatTurn> findByUserIdAndRequestKey(UUID userId, String requestKey);
}
