package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/alfian/lumora/backend/internal/domain"
)

func isValidUUID(raw string) bool {
	_, err := uuid.Parse(strings.TrimSpace(raw))
	return err == nil
}

func taxonomyLabel(code string) string {
	if code == "" {
		return ""
	}
	if meta, ok := domain.MasterTaxonomyRegistry[code]; ok {
		return meta.PartnerSeek
	}
	return code
}

func resolveBusinessOwner(ctx context.Context, db CollabDB, businessID, businessSlug string) (domain.DirectTargetBusiness, string, error) {
	var target domain.DirectTargetBusiness
	var ownerUserID *string

	whereClause := "b.id = $1::uuid"
	arg := businessID
	if businessID != "" {
		if !isValidUUID(businessID) {
			return domain.DirectTargetBusiness{}, "", domain.ErrNotFound
		}
	} else {
		whereClause = "b.slug = $1"
		arg = businessSlug
	}

	query := `
		SELECT b.id::text, b.slug, b.name, b.category, b.location,
		       COALESCE(b.logo, ''), COALESCE(b.cover_image, ''),
		       b.owner_name, b.owner_role, b.owner_user_id::text
		FROM businesses b
		WHERE ` + whereClause + ` AND b.status = 'published'`
	err := db.QueryRow(ctx, query, arg).Scan(
		&target.ID, &target.Slug, &target.Name, &target.Category, &target.Location,
		&target.Logo, &target.CoverImage, &target.OwnerName, &target.OwnerRole, &ownerUserID,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.DirectTargetBusiness{}, "", domain.ErrNotFound
	}
	if err != nil {
		return domain.DirectTargetBusiness{}, "", fmt.Errorf("lookup target business: %w", err)
	}

	var resolvedOwnerID string
	if ownerUserID != nil && *ownerUserID != "" {
		resolvedOwnerID = *ownerUserID
	} else {
		// Seeded demo profiles without an explicit owner fall back to the earliest UMKM account
		_ = db.QueryRow(ctx, `SELECT id::text FROM users WHERE role = 'umkm' ORDER BY created_at ASC LIMIT 1`).Scan(&resolvedOwnerID)
	}

	if resolvedOwnerID == "" {
		return domain.DirectTargetBusiness{}, "", &domain.ValidationError{Message: "Pemilik usaha belum tersedia untuk menerima pesan."}
	}

	return target, resolvedOwnerID, nil
}

// LookupDirectConversation locates an existing partner <-> business conversation
// without creating a new empty conversation row.
func (s *CollaborationService) LookupDirectConversation(ctx context.Context, sender domain.User, businessSlug, businessID string) (domain.DirectConversationLookup, error) {
	if sender.Role != domain.RoleMitra {
		return domain.DirectConversationLookup{}, domain.ErrForbidden
	}
	if strings.TrimSpace(businessSlug) == "" && strings.TrimSpace(businessID) == "" {
		return domain.DirectConversationLookup{}, &domain.ValidationError{Message: "Bisnis tujuan wajib ditentukan."}
	}

	target, ownerID, err := resolveBusinessOwner(ctx, s.db, strings.TrimSpace(businessID), strings.TrimSpace(businessSlug))
	if err != nil {
		return domain.DirectConversationLookup{}, err
	}
	if sender.ID == ownerID {
		return domain.DirectConversationLookup{}, &domain.ValidationError{Message: "Anda tidak dapat mengirim pesan ke bisnis Anda sendiri."}
	}

	var existingConvID string
	err = s.db.QueryRow(ctx, `
		SELECT c.id::text
		FROM conversations c
		JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
		WHERE c.partner_user_id = $1::uuid AND c.business_id = $2::uuid
		LIMIT 1`, sender.ID, target.ID).Scan(&existingConvID)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return domain.DirectConversationLookup{}, fmt.Errorf("lookup direct conversation: %w", err)
	}

	result := domain.DirectConversationLookup{Business: target}
	if existingConvID != "" {
		conv, err := s.getConversationByID(ctx, sender.ID, existingConvID)
		if err == nil {
			result.Conversation = &conv
		}
	}

	return result, nil
}

// SendDirectFirstMessage atomically finds or creates the unique (partner, business)
// conversation and persists the first message in a single transaction.
func (s *CollaborationService) SendDirectFirstMessage(ctx context.Context, sender domain.User, in domain.StartDirectMessageInput) (domain.Conversation, domain.Message, error) {
	if sender.Role != domain.RoleMitra {
		return domain.Conversation{}, domain.Message{}, domain.ErrForbidden
	}
	if err := in.Validate(); err != nil {
		return domain.Conversation{}, domain.Message{}, err
	}

	target, ownerID, err := resolveBusinessOwner(ctx, s.db, in.BusinessID, in.BusinessSlug)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, err
	}
	if sender.ID == ownerID {
		return domain.Conversation{}, domain.Message{}, &domain.ValidationError{Message: "Anda tidak dapat mengirim pesan ke bisnis Anda sendiri."}
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var convID string
	var blockedBy *string
	err = tx.QueryRow(ctx, `
		INSERT INTO conversations (business_id, partner_user_id, umkm_user_id, created_at, updated_at)
		VALUES ($1::uuid, $2::uuid, $3::uuid, now(), now())
		ON CONFLICT (partner_user_id, business_id) WHERE partner_user_id IS NOT NULL AND business_id IS NOT NULL
		DO UPDATE SET updated_at = now()
		RETURNING id::text, blocked_by_user_id::text`,
		target.ID, sender.ID, ownerID,
	).Scan(&convID, &blockedBy)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, fmt.Errorf("upsert direct conversation: %w", err)
	}

	if blockedBy != nil && *blockedBy != "" {
		return domain.Conversation{}, domain.Message{}, &domain.ValidationError{Message: "Percakapan ini sedang diblokir sehingga pesan baru tidak dapat dikirim."}
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO conversation_participants (conversation_id, user_id, last_read_at)
		VALUES ($1::uuid, $2::uuid, now()), ($1::uuid, $3::uuid, NULL)
		ON CONFLICT (conversation_id, user_id) DO NOTHING`,
		convID, sender.ID, ownerID,
	)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, fmt.Errorf("add direct participants: %w", err)
	}

	msg, inserted, err := insertTextMessageTx(ctx, tx, convID, sender, in.Content, in.ClientMessageID)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, err
	}

	if inserted && s.notifSvc != nil {
		snippet := messageSnippet(in.Content)
		_ = s.notifSvc.Create(ctx, tx, ownerID, &sender.ID,
			domain.NotifTypeNewMessage,
			fmt.Sprintf("Pesan Baru untuk %s", target.Name),
			fmt.Sprintf("%s: %s", sender.Name, snippet),
			domain.NotifTargetConversation, convID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.Conversation{}, domain.Message{}, fmt.Errorf("commit tx: %w", err)
	}

	conv, err := s.getConversationByID(ctx, sender.ID, convID)
	if err != nil {
		return domain.Conversation{}, domain.Message{}, err
	}
	return conv, msg, nil
}

func messageSnippet(content string) string {
	trimmed := strings.TrimSpace(content)
	runes := []rune(trimmed)
	if len(runes) > 90 {
		return string(runes[:90]) + "..."
	}
	return trimmed
}

func insertTextMessageTx(ctx context.Context, tx pgx.Tx, convID string, sender domain.User, content, clientMsgID string) (domain.Message, bool, error) {
	if clientMsgID != "" {
		var existing domain.Message
		err := tx.QueryRow(ctx, `
			SELECT m.id::text, m.conversation_id::text, m.sender_id::text, u.name,
			       m.content, m.message_type, COALESCE(m.client_message_id, ''), m.read_at, m.created_at
			FROM messages m
			JOIN users u ON u.id = m.sender_id
			WHERE m.conversation_id = $1::uuid AND m.sender_id = $2::uuid AND m.client_message_id = $3
			LIMIT 1`, convID, sender.ID, clientMsgID).Scan(
			&existing.ID, &existing.ConversationID, &existing.SenderID, &existing.SenderName,
			&existing.Content, &existing.MessageType, &existing.ClientMessageID, &existing.ReadAt, &existing.CreatedAt,
		)
		if err == nil && existing.ID != "" {
			return existing, false, nil
		}
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return domain.Message{}, false, fmt.Errorf("check client_message_id: %w", err)
		}
	}

	var clientIDArg *string
	if clientMsgID != "" {
		clientIDArg = &clientMsgID
	}

	var msgID string
	var createdAt time.Time
	err := tx.QueryRow(ctx, `
		INSERT INTO messages (conversation_id, sender_id, content, message_type, client_message_id)
		VALUES ($1::uuid, $2::uuid, $3, 'text', $4)
		RETURNING id::text, created_at`,
		convID, sender.ID, content, clientIDArg,
	).Scan(&msgID, &createdAt)
	if err != nil {
		return domain.Message{}, false, fmt.Errorf("insert message: %w", err)
	}

	_, _ = tx.Exec(ctx, `UPDATE conversations SET updated_at = now() WHERE id = $1::uuid`, convID)
	_, _ = tx.Exec(ctx, `UPDATE conversation_participants SET last_read_at = now() WHERE conversation_id = $1::uuid AND user_id = $2::uuid`, convID, sender.ID)

	return domain.Message{
		ID:              msgID,
		ConversationID:  convID,
		SenderID:        sender.ID,
		SenderName:      sender.Name,
		Content:         content,
		MessageType:     domain.MessageTypeText,
		ClientMessageID: clientMsgID,
		CreatedAt:       createdAt,
	}, true, nil
}

const conversationSelectBase = `
	SELECT c.id::text,
	       COALESCE(cr_latest.id::text, c.collaboration_request_id::text, ''),
	       COALESCE(cr_latest.title, ''),
	       COALESCE(cr_latest.collaboration_type, ''),
	       COALESCE(c.business_id::text, ''),
	       COALESCE(b.name, ''),
	       COALESCE(b.slug, ''),
	       COALESCE(b.category, ''),
	       COALESCE(b.location, ''),
	       COALESCE(b.logo, ''),
	       COALESCE(b.cover_image, ''),
	       COALESCE(p.company_name, ''),
	       COALESCE(p.partner_type, ''),
	       u_other.id::text,
	       u_other.name,
	       u_other.role,
	       CASE
	           WHEN u_other.role = 'mitra' THEN COALESCE(p.logo, '')
	           ELSE COALESCE(NULLIF(b.logo, ''), b.cover_image, '')
	       END AS other_avatar,
	       COALESCE(c.blocked_by_user_id::text, ''),
	       c.blocked_at,
	       c.created_at,
	       c.updated_at,
	       (SELECT count(*) FROM messages m
	        WHERE m.conversation_id = c.id
	          AND m.sender_id != $1::uuid
	          AND m.read_at IS NULL) AS unread_count,
	       cr_latest.id::text,
	       cr_latest.title,
	       cr_latest.collaboration_type,
	       cr_latest.status,
	       cr_latest.direction,
	       cr_latest.sender_user_id::text,
	       cr_latest.receiver_user_id::text,
	       cr_latest.created_at,
	       cr_latest.updated_at,
	       m_last.id::text,
	       m_last.sender_id::text,
	       u_sender.name,
	       m_last.content,
	       m_last.message_type,
	       m_last.read_at,
	       m_last.created_at
	FROM conversations c
	JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
	JOIN conversation_participants cp_other ON cp_other.conversation_id = c.id AND cp_other.user_id != $1::uuid
	JOIN users u_other ON u_other.id = cp_other.user_id
	LEFT JOIN businesses b ON b.id = c.business_id
	LEFT JOIN partner_profiles p ON p.user_id = COALESCE(c.partner_user_id, CASE WHEN u_other.role = 'mitra' THEN u_other.id ELSE $1::uuid END)
	LEFT JOIN LATERAL (
		SELECT r.id, r.title, r.collaboration_type, r.status, r.direction,
		       r.sender_user_id, r.receiver_user_id, r.created_at, r.updated_at
		FROM collaboration_requests r
		WHERE r.conversation_id = c.id OR r.id = c.collaboration_request_id
		ORDER BY r.updated_at DESC, r.created_at DESC
		LIMIT 1
	) cr_latest ON true
	LEFT JOIN LATERAL (
		SELECT m.id, m.sender_id, m.content, m.message_type, m.read_at, m.created_at
		FROM messages m
		WHERE m.conversation_id = c.id
		ORDER BY m.created_at DESC
		LIMIT 1
	) m_last ON true
	LEFT JOIN users u_sender ON u_sender.id = m_last.sender_id
`

func scanConversationRow(row pgx.Row) (domain.Conversation, error) {
	var conv domain.Conversation
	var crID, crTitle, crType, crStatus, crDir, crSenderID, crReceiverID *string
	var crCreatedAt, crUpdatedAt *time.Time
	var lastID, lastSenderID, lastSenderName, lastContent, lastType *string
	var lastReadAt, lastCreatedAt *time.Time

	err := row.Scan(
		&conv.ID,
		&conv.CollaborationRequestID,
		&conv.RequestTitle,
		&conv.CollaborationType,
		&conv.BusinessID,
		&conv.BusinessName,
		&conv.BusinessSlug,
		&conv.BusinessCategory,
		&conv.BusinessLocation,
		&conv.BusinessLogo,
		&conv.BusinessCoverImage,
		&conv.PartnerCompanyName,
		&conv.PartnerType,
		&conv.OtherParticipantID,
		&conv.OtherParticipantName,
		&conv.OtherParticipantRole,
		&conv.OtherParticipantAvatar,
		&conv.BlockedByUserID,
		&conv.BlockedAt,
		&conv.CreatedAt,
		&conv.UpdatedAt,
		&conv.UnreadCount,
		&crID, &crTitle, &crType, &crStatus, &crDir, &crSenderID, &crReceiverID, &crCreatedAt, &crUpdatedAt,
		&lastID, &lastSenderID, &lastSenderName, &lastContent, &lastType, &lastReadAt, &lastCreatedAt,
	)
	if err != nil {
		return domain.Conversation{}, err
	}

	conv.CollaborationTypeLabel = taxonomyLabel(conv.CollaborationType)

	if crID != nil && *crID != "" && crTitle != nil && crStatus != nil {
		cType := ""
		if crType != nil {
			cType = *crType
		}
		dir := ""
		if crDir != nil {
			dir = *crDir
		}
		sID := ""
		if crSenderID != nil {
			sID = *crSenderID
		}
		rID := ""
		if crReceiverID != nil {
			rID = *crReceiverID
		}
		card := &domain.CollaborationCard{
			ID:                     *crID,
			Title:                  *crTitle,
			CollaborationType:      cType,
			CollaborationTypeLabel: taxonomyLabel(cType),
			Status:                 *crStatus,
			Direction:              dir,
			SenderUserID:           sID,
			ReceiverUserID:         rID,
		}
		if crCreatedAt != nil {
			card.CreatedAt = *crCreatedAt
		}
		if crUpdatedAt != nil {
			card.UpdatedAt = *crUpdatedAt
		}
		conv.LatestCollaboration = card
	}

	if lastID != nil && lastContent != nil {
		mType := domain.MessageTypeText
		if lastType != nil && *lastType != "" {
			mType = *lastType
		}
		conv.LastMessage = &domain.Message{
			ID:             *lastID,
			ConversationID: conv.ID,
			SenderID:       *lastSenderID,
			SenderName:     *lastSenderName,
			Content:        *lastContent,
			MessageType:    mType,
			ReadAt:         lastReadAt,
			CreatedAt:      *lastCreatedAt,
		}
	}

	return conv, nil
}

func (s *CollaborationService) getConversationByID(ctx context.Context, userID, convID string) (domain.Conversation, error) {
	if !isValidUUID(convID) {
		return domain.Conversation{}, domain.ErrNotFound
	}
	query := conversationSelectBase + ` WHERE c.id = $2::uuid`
	row := s.db.QueryRow(ctx, query, userID, convID)
	conv, err := scanConversationRow(row)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Conversation{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Conversation{}, fmt.Errorf("get conversation: %w", err)
	}
	return conv, nil
}

func (s *CollaborationService) ListConversations(ctx context.Context, userID, search string) ([]domain.Conversation, error) {
	query := conversationSelectBase
	args := []any{userID}

	search = strings.TrimSpace(search)
	if search != "" {
		pattern := "%" + search + "%"
		query += ` WHERE (
			u_other.name ILIKE $2 OR
			COALESCE(b.name, '') ILIKE $2 OR
			COALESCE(p.company_name, '') ILIKE $2 OR
			COALESCE(cr_latest.title, '') ILIKE $2 OR
			COALESCE(m_last.content, '') ILIKE $2
		)`
		args = append(args, pattern)
	}

	query += ` ORDER BY COALESCE(m_last.created_at, c.updated_at) DESC, c.created_at DESC`

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query conversations: %w", err)
	}
	defer rows.Close()

	items := make([]domain.Conversation, 0)
	for rows.Next() {
		conv, err := scanConversationRow(rows)
		if err != nil {
			return nil, fmt.Errorf("scan conversation: %w", err)
		}
		items = append(items, conv)
	}

	return items, nil
}

func (s *CollaborationService) GetInboxUnreadSummary(ctx context.Context, userID string) (domain.InboxUnreadSummary, error) {
	var summary domain.InboxUnreadSummary
	err := s.db.QueryRow(ctx, `
		SELECT
			COALESCE(count(m.id), 0),
			COALESCE(count(DISTINCT m.conversation_id), 0)
		FROM messages m
		JOIN conversation_participants cp
		  ON cp.conversation_id = m.conversation_id AND cp.user_id = $1::uuid
		WHERE m.sender_id != $1::uuid
		  AND m.read_at IS NULL`, userID).Scan(&summary.UnreadCount, &summary.UnreadConversations)
	if err != nil {
		return domain.InboxUnreadSummary{}, fmt.Errorf("query inbox unread summary: %w", err)
	}
	return summary, nil
}

func (s *CollaborationService) MarkConversationRead(ctx context.Context, userID, conversationID string) error {
	if !isValidUUID(conversationID) {
		return domain.ErrNotFound
	}
	var isParticipant bool
	err := s.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM conversation_participants
			WHERE conversation_id = $1::uuid AND user_id = $2::uuid
		)`, conversationID, userID).Scan(&isParticipant)
	if err != nil {
		return fmt.Errorf("check participant: %w", err)
	}
	if !isParticipant {
		return domain.ErrNotFound
	}

	_, err = s.db.Exec(ctx, `
		UPDATE messages
		SET read_at = now()
		WHERE conversation_id = $1::uuid AND sender_id != $2::uuid AND read_at IS NULL`,
		conversationID, userID)
	if err != nil {
		return fmt.Errorf("mark messages read: %w", err)
	}

	_, _ = s.db.Exec(ctx, `
		UPDATE conversation_participants
		SET last_read_at = now()
		WHERE conversation_id = $1::uuid AND user_id = $2::uuid`,
		conversationID, userID)

	return nil
}

func (s *CollaborationService) GetMessages(ctx context.Context, userID, conversationID, beforeCursor string, page, limit int, markRead bool) (domain.MessageList, error) {
	if !isValidUUID(conversationID) {
		return domain.MessageList{}, domain.ErrNotFound
	}
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 40
	}
	if limit > 100 {
		limit = 100
	}

	var isParticipant bool
	err := s.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM conversation_participants
			WHERE conversation_id = $1::uuid AND user_id = $2::uuid
		)`, conversationID, userID).Scan(&isParticipant)
	if err != nil {
		return domain.MessageList{}, fmt.Errorf("check participant: %w", err)
	}
	if !isParticipant {
		return domain.MessageList{}, domain.ErrNotFound
	}

	if markRead {
		_, _ = s.db.Exec(ctx, `
			UPDATE messages
			SET read_at = now()
			WHERE conversation_id = $1::uuid AND sender_id != $2::uuid AND read_at IS NULL`,
			conversationID, userID)
		_, _ = s.db.Exec(ctx, `
			UPDATE conversation_participants
			SET last_read_at = now()
			WHERE conversation_id = $1::uuid AND user_id = $2::uuid`,
			conversationID, userID)
	}

	var total int64
	if err := s.db.QueryRow(ctx, `SELECT count(*) FROM messages WHERE conversation_id = $1::uuid`, conversationID).Scan(&total); err != nil {
		return domain.MessageList{}, fmt.Errorf("count messages: %w", err)
	}

	// Query newest messages first (or messages strictly older than beforeCursor),
	// fetching limit+1 rows to determine hasMore accurately, then reverse into ASC order.
	baseSelect := `
		SELECT m.id::text, m.conversation_id::text, m.sender_id::text, u.name,
		       m.content, m.message_type, COALESCE(m.collaboration_request_id::text, ''),
		       COALESCE(m.client_message_id, ''), m.read_at, m.created_at,
		       cr.id::text, cr.title, cr.collaboration_type, cr.status, cr.direction,
		       cr.sender_user_id::text, cr.receiver_user_id::text, cr.created_at, cr.updated_at
		FROM messages m
		JOIN users u ON u.id = m.sender_id
		LEFT JOIN collaboration_requests cr ON cr.id = m.collaboration_request_id
		WHERE m.conversation_id = $1::uuid`

	args := []any{conversationID}
	argIdx := 2

	if strings.TrimSpace(beforeCursor) != "" {
		if ts, err := time.Parse(time.RFC3339Nano, strings.TrimSpace(beforeCursor)); err == nil {
			baseSelect += fmt.Sprintf(" AND m.created_at < $%d", argIdx)
			args = append(args, ts)
			argIdx++
		}
	}

	fetchLimit := limit + 1
	offset := 0
	if strings.TrimSpace(beforeCursor) == "" && page > 1 {
		offset = (page - 1) * limit
	}

	baseSelect += fmt.Sprintf(" ORDER BY m.created_at DESC LIMIT $%d OFFSET $%d", argIdx, argIdx+1)
	args = append(args, fetchLimit, offset)

	rows, err := s.db.Query(ctx, baseSelect, args...)
	if err != nil {
		return domain.MessageList{}, fmt.Errorf("query messages: %w", err)
	}
	defer rows.Close()

	descItems := make([]domain.Message, 0, fetchLimit)
	for rows.Next() {
		var m domain.Message
		var crID, crTitle, crType, crStatus, crDir, crSenderID, crReceiverID *string
		var crCreatedAt, crUpdatedAt *time.Time

		err := rows.Scan(
			&m.ID, &m.ConversationID, &m.SenderID, &m.SenderName,
			&m.Content, &m.MessageType, &m.CollaborationRequestID,
			&m.ClientMessageID, &m.ReadAt, &m.CreatedAt,
			&crID, &crTitle, &crType, &crStatus, &crDir, &crSenderID, &crReceiverID, &crCreatedAt, &crUpdatedAt,
		)
		if err != nil {
			return domain.MessageList{}, fmt.Errorf("scan message: %w", err)
		}

		if crID != nil && *crID != "" && crTitle != nil && crStatus != nil {
			cType := ""
			if crType != nil {
				cType = *crType
			}
			dir := ""
			if crDir != nil {
				dir = *crDir
			}
			sID := ""
			if crSenderID != nil {
				sID = *crSenderID
			}
			rID := ""
			if crReceiverID != nil {
				rID = *crReceiverID
			}
			card := &domain.CollaborationCard{
				ID:                     *crID,
				Title:                  *crTitle,
				CollaborationType:      cType,
				CollaborationTypeLabel: taxonomyLabel(cType),
				Status:                 *crStatus,
				Direction:              dir,
				SenderUserID:           sID,
				ReceiverUserID:         rID,
			}
			if crCreatedAt != nil {
				card.CreatedAt = *crCreatedAt
			}
			if crUpdatedAt != nil {
				card.UpdatedAt = *crUpdatedAt
			}
			m.Collaboration = card
		}

		descItems = append(descItems, m)
	}

	hasMore := len(descItems) > limit
	if hasMore {
		descItems = descItems[:limit]
	}

	// Reverse into chronological order (oldest -> newest) for chat display
	items := make([]domain.Message, len(descItems))
	for i := range descItems {
		items[i] = descItems[len(descItems)-1-i]
	}

	oldestCursor := ""
	if len(items) > 0 {
		oldestCursor = items[0].CreatedAt.UTC().Format(time.RFC3339Nano)
	}

	var convPtr *domain.Conversation
	if conv, err := s.getConversationByID(ctx, userID, conversationID); err == nil {
		convPtr = &conv
	}

	return domain.MessageList{
		Items:        items,
		Total:        total,
		Page:         page,
		Limit:        limit,
		HasMore:      hasMore,
		OldestCursor: oldestCursor,
		Conversation: convPtr,
	}, nil
}

// SendMessage sends a text message in any conversation the authenticated user
// participates in (direct or collaboration-linked), regardless of proposal status,
// as long as the conversation is not blocked.
func (s *CollaborationService) SendMessage(ctx context.Context, sender domain.User, conversationID string, in domain.SendMessageInput) (domain.Message, error) {
	if !isValidUUID(conversationID) {
		return domain.Message{}, domain.ErrNotFound
	}
	if err := in.Validate(); err != nil {
		return domain.Message{}, err
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.Message{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var blockedBy *string
	var businessName string
	err = tx.QueryRow(ctx, `
		SELECT c.blocked_by_user_id::text, COALESCE(b.name, '')
		FROM conversations c
		JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
		LEFT JOIN businesses b ON b.id = c.business_id
		WHERE c.id = $2::uuid`, sender.ID, conversationID).Scan(&blockedBy, &businessName)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Message{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Message{}, fmt.Errorf("verify conversation: %w", err)
	}

	if blockedBy != nil && *blockedBy != "" {
		return domain.Message{}, &domain.ValidationError{Message: "Percakapan ini sedang diblokir sehingga pesan baru tidak dapat dikirim."}
	}

	msg, inserted, err := insertTextMessageTx(ctx, tx, conversationID, sender, in.Content, in.ClientMessageID)
	if err != nil {
		return domain.Message{}, err
	}

	if inserted && s.notifSvc != nil {
		var recipientID string
		_ = tx.QueryRow(ctx, `
			SELECT user_id::text
			FROM conversation_participants
			WHERE conversation_id = $1::uuid AND user_id != $2::uuid
			LIMIT 1`, conversationID, sender.ID).Scan(&recipientID)
		if recipientID != "" {
			title := fmt.Sprintf("Pesan Baru dari %s", sender.Name)
			if businessName != "" && sender.Role == domain.RoleMitra {
				title = fmt.Sprintf("Pesan Baru untuk %s", businessName)
			}
			_ = s.notifSvc.Create(ctx, tx, recipientID, &sender.ID,
				domain.NotifTypeNewMessage,
				title,
				messageSnippet(in.Content),
				domain.NotifTargetConversation, conversationID)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.Message{}, fmt.Errorf("commit tx: %w", err)
	}

	return msg, nil
}

func (s *CollaborationService) SetConversationBlocked(ctx context.Context, userID, conversationID string, blocked bool) (domain.Conversation, error) {
	if !isValidUUID(conversationID) {
		return domain.Conversation{}, domain.ErrNotFound
	}
	var existingBlocker *string
	err := s.db.QueryRow(ctx, `
		SELECT c.blocked_by_user_id::text
		FROM conversations c
		JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
		WHERE c.id = $2::uuid`, userID, conversationID).Scan(&existingBlocker)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.Conversation{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.Conversation{}, fmt.Errorf("check conversation block state: %w", err)
	}

	if blocked {
		if existingBlocker != nil && *existingBlocker != "" && *existingBlocker != userID {
			return domain.Conversation{}, &domain.ValidationError{Message: "Percakapan ini sudah diblokir oleh pihak lain."}
		}
		_, err = s.db.Exec(ctx, `
			UPDATE conversations
			SET blocked_by_user_id = $1::uuid, blocked_at = now(), updated_at = now()
			WHERE id = $2::uuid`, userID, conversationID)
		if err != nil {
			return domain.Conversation{}, fmt.Errorf("block conversation: %w", err)
		}
	} else {
		if existingBlocker == nil || *existingBlocker == "" {
			return s.getConversationByID(ctx, userID, conversationID)
		}
		if *existingBlocker != userID {
			return domain.Conversation{}, domain.ErrForbidden
		}
		_, err = s.db.Exec(ctx, `
			UPDATE conversations
			SET blocked_by_user_id = NULL, blocked_at = NULL, updated_at = now()
			WHERE id = $1::uuid`, conversationID)
		if err != nil {
			return domain.Conversation{}, fmt.Errorf("unblock conversation: %w", err)
		}
	}

	return s.getConversationByID(ctx, userID, conversationID)
}

func (s *CollaborationService) ReportConversation(ctx context.Context, userID, conversationID string, in domain.ReportConversationInput) error {
	if !isValidUUID(conversationID) {
		return domain.ErrNotFound
	}
	if err := in.Validate(); err != nil {
		return err
	}

	var isParticipant bool
	err := s.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM conversation_participants
			WHERE conversation_id = $1::uuid AND user_id = $2::uuid
		)`, conversationID, userID).Scan(&isParticipant)
	if err != nil {
		return fmt.Errorf("check participant: %w", err)
	}
	if !isParticipant {
		return domain.ErrNotFound
	}

	_, err = s.db.Exec(ctx, `
		INSERT INTO conversation_reports (conversation_id, reporter_user_id, reason, details)
		VALUES ($1::uuid, $2::uuid, $3, $4)`,
		conversationID, userID, in.Reason, in.Details)
	if err != nil {
		return fmt.Errorf("insert conversation report: %w", err)
	}
	return nil
}

// EnsureCollaborationConversation locates or creates the unique shared conversation
// for a collaboration request without mutating the request's approval status.
// Only the sender or receiver of the request may call this method.
func (s *CollaborationService) EnsureCollaborationConversation(ctx context.Context, userID, requestID string) (string, error) {
	if !isValidUUID(requestID) {
		return "", domain.ErrNotFound
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return "", fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, senderRole, title string
	var bizID, existingConvID *string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id::text, receiver_user_id::text, sender_role, business_id::text, conversation_id::text, title
		FROM collaboration_requests
		WHERE id = $1::uuid
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &senderRole, &bizID, &existingConvID, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", domain.ErrNotFound
	}
	if err != nil {
		return "", fmt.Errorf("lock collaboration request: %w", err)
	}

	if senderID != userID && receiverID != userID {
		return "", domain.ErrNotFound
	}

	partnerUID := senderID
	umkmUID := receiverID
	if senderRole == domain.RoleUMKM {
		partnerUID = receiverID
		umkmUID = senderID
	}

	explicitConv := ""
	if existingConvID != nil {
		explicitConv = *existingConvID
	}

	convID, err := linkCollaborationToConversationTx(
		ctx, tx, requestID, userID, partnerUID, umkmUID, bizID, explicitConv, title, true,
	)
	if err != nil {
		return "", fmt.Errorf("ensure collaboration conversation: %w", err)
	}

	if err := tx.Commit(ctx); err != nil {
		return "", fmt.Errorf("commit tx: %w", err)
	}

	return convID, nil
}

// linkCollaborationToConversationTx ensures a collaboration request is linked
// to the business-specific conversation (creating it if createIfMissing is true)
// and appends a single collaboration_event message when not already present.
func linkCollaborationToConversationTx(
	ctx context.Context,
	tx pgx.Tx,
	reqID string,
	actorUserID string,
	partnerUserID string,
	umkmUserID string,
	businessID *string,
	explicitConvID string,
	title string,
	createIfMissing bool,
) (string, error) {
	var convID string

	if explicitConvID != "" {
		err := tx.QueryRow(ctx, `
			SELECT c.id::text
			FROM conversations c
			JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
			WHERE c.id = $2::uuid`, actorUserID, explicitConvID).Scan(&convID)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return "", fmt.Errorf("verify explicit conversation: %w", err)
		}
	}

	if convID == "" && partnerUserID != "" && businessID != nil && *businessID != "" {
		err := tx.QueryRow(ctx, `
			SELECT id::text
			FROM conversations
			WHERE partner_user_id = $1::uuid AND business_id = $2::uuid
			LIMIT 1`, partnerUserID, *businessID).Scan(&convID)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return "", fmt.Errorf("find existing partner-business conversation: %w", err)
		}
	}

	if convID == "" {
		err := tx.QueryRow(ctx, `
			SELECT id::text
			FROM conversations
			WHERE collaboration_request_id = $1::uuid
			LIMIT 1`, reqID).Scan(&convID)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return "", fmt.Errorf("find legacy conversation: %w", err)
		}
	}

	if convID == "" && createIfMissing {
		if partnerUserID != "" && businessID != nil && *businessID != "" {
			err := tx.QueryRow(ctx, `
				INSERT INTO conversations (collaboration_request_id, business_id, partner_user_id, umkm_user_id, created_at, updated_at)
				VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, now(), now())
				ON CONFLICT (partner_user_id, business_id) WHERE partner_user_id IS NOT NULL AND business_id IS NOT NULL
				DO UPDATE SET updated_at = now()
				RETURNING id::text`,
				reqID, *businessID, partnerUserID, umkmUserID,
			).Scan(&convID)
			if err != nil {
				return "", fmt.Errorf("upsert collaboration conversation: %w", err)
			}
		} else {
			err := tx.QueryRow(ctx, `
				INSERT INTO conversations (collaboration_request_id, business_id, partner_user_id, umkm_user_id, created_at, updated_at)
				VALUES ($1::uuid, $2, NULLIF($3, '')::uuid, NULLIF($4, '')::uuid, now(), now())
				ON CONFLICT (collaboration_request_id) DO UPDATE SET updated_at = now()
				RETURNING id::text`,
				reqID, businessID, partnerUserID, umkmUserID,
			).Scan(&convID)
			if err != nil {
				return "", fmt.Errorf("create collaboration conversation: %w", err)
			}
		}
	}

	if convID == "" {
		return "", nil
	}

	if partnerUserID != "" && umkmUserID != "" {
		_, err := tx.Exec(ctx, `
			INSERT INTO conversation_participants (conversation_id, user_id)
			VALUES ($1::uuid, $2::uuid), ($1::uuid, $3::uuid)
			ON CONFLICT (conversation_id, user_id) DO NOTHING`,
			convID, partnerUserID, umkmUserID)
		if err != nil {
			return "", fmt.Errorf("ensure participants: %w", err)
		}
	}

	_, err := tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET conversation_id = $1::uuid
		WHERE id = $2::uuid`, convID, reqID)
	if err != nil {
		return "", fmt.Errorf("link request to conversation: %w", err)
	}

	_, _ = tx.Exec(ctx, `UPDATE conversations SET updated_at = now() WHERE id = $1::uuid`, convID)

	// Append a single collaboration_event message if one for this request does not yet exist
	var eventExists bool
	_ = tx.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM messages
			WHERE conversation_id = $1::uuid
			  AND collaboration_request_id = $2::uuid
			  AND message_type = 'collaboration_event'
		)`, convID, reqID).Scan(&eventExists)

	if !eventExists {
		eventContent := fmt.Sprintf("Proposal kolaborasi: %s", title)
		_, err = tx.Exec(ctx, `
			INSERT INTO messages (conversation_id, sender_id, content, message_type, collaboration_request_id)
			VALUES ($1::uuid, $2::uuid, $3, 'collaboration_event', $4::uuid)`,
			convID, actorUserID, eventContent, reqID)
		if err != nil {
			return "", fmt.Errorf("insert collaboration event message: %w", err)
		}
	}

	return convID, nil
}
