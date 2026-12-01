-- +goose Up
-- LUMORA Direct Messaging & Synchronized Collaboration Communication
-- 1. Decouples conversations from requiring an approved collaboration_request_id.
-- 2. Adds business-specific context (partner_user_id, umkm_user_id, business_id)
--    with DB-level uniqueness per (partner_user_id, business_id) so the same
--    UMKM owner keeps separate threads per business and concurrent requests never
--    create duplicates.
-- 3. Links collaboration_requests to conversations and adds typed messages
--    (text, collaboration_event, system) + client_message_id idempotency.
-- 4. Adds read markers, conversation blocking, and abuse reporting.
--
-- No down section on purpose: sqlc reads migrations/ as its schema source.

-- 1. Evolve conversations to support direct messaging independent of collaboration approval
ALTER TABLE conversations
    ALTER COLUMN collaboration_request_id DROP NOT NULL;

ALTER TABLE conversations
    ADD COLUMN IF NOT EXISTS business_id uuid REFERENCES businesses (id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS partner_user_id uuid REFERENCES users (id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS umkm_user_id uuid REFERENCES users (id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS blocked_by_user_id uuid REFERENCES users (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS blocked_at timestamptz;

-- Backfill existing collaboration-created conversations without losing history
UPDATE conversations c
SET
    business_id = COALESCE(c.business_id, r.business_id),
    partner_user_id = COALESCE(
        c.partner_user_id,
        CASE
            WHEN r.sender_role = 'mitra' THEN r.sender_user_id
            WHEN r.receiver_role = 'mitra' THEN r.receiver_user_id
            ELSE NULL
        END
    ),
    umkm_user_id = COALESCE(
        c.umkm_user_id,
        CASE
            WHEN r.sender_role = 'umkm' THEN r.sender_user_id
            WHEN r.receiver_role = 'umkm' THEN r.receiver_user_id
            ELSE NULL
        END
    )
FROM collaboration_requests r
WHERE c.collaboration_request_id = r.id
  AND (c.business_id IS NULL OR c.partner_user_id IS NULL OR c.umkm_user_id IS NULL);

-- Deduplicate any pre-existing legacy conversations sharing the same (partner_user_id, business_id)
-- by keeping the most recently updated conversation and migrating messages/links into it.
-- +goose StatementBegin
DO $$
DECLARE
    dup RECORD;
    keeper_id uuid;
BEGIN
    FOR dup IN
        SELECT partner_user_id, business_id
        FROM conversations
        WHERE partner_user_id IS NOT NULL AND business_id IS NOT NULL
        GROUP BY partner_user_id, business_id
        HAVING count(*) > 1
    LOOP
        SELECT id INTO keeper_id
        FROM conversations
        WHERE partner_user_id = dup.partner_user_id
          AND business_id = dup.business_id
        ORDER BY updated_at DESC, created_at ASC
        LIMIT 1;

        UPDATE messages
        SET conversation_id = keeper_id
        WHERE conversation_id IN (
            SELECT id FROM conversations
            WHERE partner_user_id = dup.partner_user_id
              AND business_id = dup.business_id
              AND id <> keeper_id
        );

        DELETE FROM conversations
        WHERE partner_user_id = dup.partner_user_id
          AND business_id = dup.business_id
          AND id <> keeper_id;
    END LOOP;
END $$;
-- +goose StatementEnd

-- Enforce one conversation per (partner_user_id, business_id) at the DB level
CREATE UNIQUE INDEX IF NOT EXISTS conversations_partner_business_unique_idx
    ON conversations (partner_user_id, business_id)
    WHERE partner_user_id IS NOT NULL AND business_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS conversations_partner_idx
    ON conversations (partner_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS conversations_umkm_idx
    ON conversations (umkm_user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS conversations_business_idx
    ON conversations (business_id);

-- 2. Link collaboration requests back to conversations (many proposals can reference one thread)
ALTER TABLE collaboration_requests
    ADD COLUMN IF NOT EXISTS conversation_id uuid REFERENCES conversations (id) ON DELETE SET NULL;

UPDATE collaboration_requests r
SET conversation_id = c.id
FROM conversations c
WHERE c.collaboration_request_id = r.id
  AND r.conversation_id IS NULL;

CREATE INDEX IF NOT EXISTS collab_requests_conversation_idx
    ON collaboration_requests (conversation_id)
    WHERE conversation_id IS NOT NULL;

-- 3. Add last_read_at marker to conversation participants
ALTER TABLE conversation_participants
    ADD COLUMN IF NOT EXISTS last_read_at timestamptz;

-- 4. Extend messages for collaboration event cards and duplicate prevention
ALTER TABLE messages
    ADD COLUMN IF NOT EXISTS message_type text NOT NULL DEFAULT 'text'
        CHECK (message_type IN ('text', 'collaboration_event', 'system')),
    ADD COLUMN IF NOT EXISTS collaboration_request_id uuid REFERENCES collaboration_requests (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS client_message_id text;

CREATE UNIQUE INDEX IF NOT EXISTS messages_conv_client_id_unique_idx
    ON messages (conversation_id, sender_id, client_message_id)
    WHERE client_message_id IS NOT NULL AND client_message_id <> '';

CREATE INDEX IF NOT EXISTS messages_collab_req_idx
    ON messages (collaboration_request_id)
    WHERE collaboration_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS messages_conv_created_desc_idx
    ON messages (conversation_id, created_at DESC);

-- 5. Conversation moderation / reporting table
CREATE TABLE IF NOT EXISTS conversation_reports (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id   uuid NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
    reporter_user_id  uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    reason            text NOT NULL CHECK (reason IN ('spam', 'harassment', 'fraud', 'inappropriate', 'other')),
    details           text NOT NULL DEFAULT '',
    status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
    created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS conversation_reports_conv_idx
    ON conversation_reports (conversation_id, created_at DESC);

CREATE INDEX IF NOT EXISTS conversation_reports_reporter_idx
    ON conversation_reports (reporter_user_id, created_at DESC);
