package tn.pedago.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "agent_chat_turns")
public class AgentChatTurn {
    @Id
    public UUID id;
    @Column(name = "user_id", nullable = false)
    public UUID userId;
    @Column(name = "request_key", nullable = false, length = 128)
    public String requestKey;
    @Column(name = "request_hash", nullable = false, length = 64)
    public String requestHash;
    @Column(name = "response_content", nullable = false, columnDefinition = "text")
    public String responseContent;
    @Column(name = "references_json", nullable = false, columnDefinition = "text")
    public String referencesJson;
    @Column(name = "created_at", nullable = false)
    public Instant createdAt;
}
