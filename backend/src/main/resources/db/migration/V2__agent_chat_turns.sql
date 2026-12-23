CREATE TABLE agent_chat_turns (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    request_key VARCHAR(128) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_content TEXT NOT NULL,
    references_json TEXT NOT NULL DEFAULT '[]',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_agent_chat_turn_user_request UNIQUE (user_id, request_key)
);

CREATE INDEX ix_agent_chat_turn_user_created ON agent_chat_turns(user_id, created_at DESC);
