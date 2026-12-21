CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE tenants (
    id UUID PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE users (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id),
    email VARCHAR(320) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    display_name VARCHAR(120) NOT NULL,
    role_type VARCHAR(24) NOT NULL,
    cycle VARCHAR(32) NOT NULL,
    grade VARCHAR(64) NOT NULL,
    subject VARCHAR(120) NOT NULL,
    preferred_language VARCHAR(2) NOT NULL DEFAULT 'ar',
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subscriptions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    status VARCHAR(32) NOT NULL,
    credits_remaining INTEGER NOT NULL,
    trial_ends_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE referral_codes (
    id UUID PRIMARY KEY,
    owner_user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    code VARCHAR(24) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE referrals (
    id UUID PRIMARY KEY,
    referrer_user_id UUID NOT NULL REFERENCES users(id),
    referred_user_id UUID NOT NULL UNIQUE REFERENCES users(id),
    status VARCHAR(24) NOT NULL DEFAULT 'pending',
    qualified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE usage_ledger (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    counts_for_referral BOOLEAN NOT NULL DEFAULT FALSE,
    reason VARCHAR(120) NOT NULL,
    idempotency_key VARCHAR(128) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_usage_user_idempotency UNIQUE (user_id, idempotency_key)
);
CREATE INDEX ix_usage_user_created ON usage_ledger(user_id, created_at DESC);

CREATE TABLE teacher_documents (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    owner_user_id UUID NOT NULL REFERENCES users(id),
    parent_id UUID REFERENCES teacher_documents(id),
    title VARCHAR(240) NOT NULL,
    document_type VARCHAR(32) NOT NULL,
    language VARCHAR(2) NOT NULL,
    content TEXT NOT NULL,
    source_filename VARCHAR(255),
    source_media_type VARCHAR(120),
    source_bytes BYTEA,
    change_reason TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    is_original BOOLEAN NOT NULL DEFAULT TRUE,
    request_key VARCHAR(128),
    request_hash VARCHAR(64),
    generation_mode VARCHAR(24) NOT NULL DEFAULT 'local_template',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_document_owner_request UNIQUE (owner_user_id, request_key)
);
CREATE INDEX ix_document_tenant_created ON teacher_documents(tenant_id, created_at DESC);

CREATE TABLE document_suggestions (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL REFERENCES tenants(id),
    document_id UUID NOT NULL REFERENCES teacher_documents(id),
    finding VARCHAR(1000) NOT NULL,
    proposed_text TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE teacher_style_profiles (
    id UUID PRIMARY KEY,
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id),
    style_json TEXT NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE curriculum_sources (
    id UUID PRIMARY KEY,
    country VARCHAR(2) NOT NULL DEFAULT 'TN',
    cycle VARCHAR(32) NOT NULL,
    grade VARCHAR(64) NOT NULL,
    subject VARCHAR(120) NOT NULL,
    language VARCHAR(2) NOT NULL,
    source_trust VARCHAR(24) NOT NULL,
    access_scope VARCHAR(24) NOT NULL DEFAULT 'public',
    exam_track VARCHAR(32) NOT NULL DEFAULT 'none',
    title VARCHAR(240) NOT NULL,
    body TEXT NOT NULL,
    citation_url VARCHAR(1000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE feedback_items (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    email VARCHAR(320) NOT NULL,
    display_name VARCHAR(120),
    category VARCHAR(40) NOT NULL,
    message TEXT NOT NULL,
    context_meta TEXT NOT NULL DEFAULT '{}',
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    verification_code_hash VARCHAR(128),
    verification_expires_at TIMESTAMPTZ,
    status VARCHAR(24) NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE email_verifications (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    code_hash VARCHAR(128) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    consumed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE webhook_events (
    id UUID PRIMARY KEY,
    provider VARCHAR(32) NOT NULL,
    event_id VARCHAR(160) NOT NULL,
    payload_hash VARCHAR(64) NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_webhook_provider_event UNIQUE (provider, event_id)
);

CREATE TABLE rate_limit_attempts (
    id UUID PRIMARY KEY,
    bucket VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_rate_limit_bucket_created ON rate_limit_attempts(bucket, created_at);
