package service

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"github.com/alfian/lumora/backend/internal/domain"
)

type CollabDB interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Begin(ctx context.Context) (pgx.Tx, error)
}

type CollaborationService struct {
	db       CollabDB
	notifSvc *NotificationService
}

func NewCollaborationService(db CollabDB, notifSvc *NotificationService) *CollaborationService {
	return &CollaborationService{db: db, notifSvc: notifSvc}
}

// -----------------------------------------------------------------------------
// 1. CREATE COLLABORATION REQUEST
// -----------------------------------------------------------------------------

func (s *CollaborationService) CreateRequest(ctx context.Context, sender domain.User, in domain.CreateCollaborationRequestInput) (domain.CollaborationRequest, error) {
	if err := in.Validate(); err != nil {
		return domain.CollaborationRequest{}, err
	}

	var businessID, partnerProfileID *string

	// If created from an existing conversation, resolve authoritative business_id server-side
	if in.ConversationID != "" && in.BusinessID == "" {
		var convBizID *string
		err := s.db.QueryRow(ctx, `
			SELECT c.business_id::text
			FROM conversations c
			JOIN conversation_participants cp ON cp.conversation_id = c.id AND cp.user_id = $1::uuid
			WHERE c.id = $2::uuid`, sender.ID, in.ConversationID).Scan(&convBizID)
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Percakapan tidak ditemukan."}
		}
		if err != nil {
			return domain.CollaborationRequest{}, fmt.Errorf("resolve conversation business: %w", err)
		}
		if convBizID != nil && *convBizID != "" {
			in.BusinessID = *convBizID
		}
	}

	// Enforce directional integrity & auto-resolve target participants
	if in.Direction == domain.CollabDirectionPartnerToUMKM {
		if sender.Role != domain.RoleMitra {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya akun Mitra yang dapat mengajukan arah kemitraan ke UMKM."}
		}
		if in.BusinessID == "" {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Bisnis UMKM tujuan wajib dipilih."}
		}

		// Verify target business exists, is published, and resolve owner
		var bizOwnerID *string
		err := s.db.QueryRow(ctx, "SELECT owner_user_id FROM businesses WHERE id = $1 AND status = 'published'", in.BusinessID).Scan(&bizOwnerID)
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Profil bisnis UMKM tujuan tidak ditemukan atau belum dipublikasikan."}
		}
		if err != nil {
			return domain.CollaborationRequest{}, fmt.Errorf("check business: %w", err)
		}

		if bizOwnerID != nil && *bizOwnerID != "" {
			in.ReceiverUserID = *bizOwnerID
		} else {
			// Demo seed business fallback: assign to first registered UMKM/admin
			var fallbackID string
			_ = s.db.QueryRow(ctx, "SELECT id FROM users WHERE role = 'umkm' OR role = 'admin' ORDER BY created_at ASC LIMIT 1").Scan(&fallbackID)
			in.ReceiverUserID = fallbackID
		}
		businessID = &in.BusinessID

		// Auto-resolve sender partner profile ID
		var pID string
		err = s.db.QueryRow(ctx, "SELECT id FROM partner_profiles WHERE user_id = $1", sender.ID).Scan(&pID)
		if err == nil && pID != "" {
			partnerProfileID = &pID
		}
	} else if in.Direction == domain.CollabDirectionUMKMToPartner {
		if sender.Role != domain.RoleUMKM {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya akun UMKM yang dapat mengajukan arah kemitraan ke Mitra."}
		}

		if in.ReceiverUserID == "" && in.PartnerProfileID != "" {
			var pUserID string
			err := s.db.QueryRow(ctx, "SELECT user_id FROM partner_profiles WHERE id = $1", in.PartnerProfileID).Scan(&pUserID)
			if err == nil && pUserID != "" {
				in.ReceiverUserID = pUserID
			}
		}

		// Auto-resolve receiver partner profile ID
		var pID string
		err := s.db.QueryRow(ctx, "SELECT id FROM partner_profiles WHERE user_id = $1", in.ReceiverUserID).Scan(&pID)
		if errors.Is(err, pgx.ErrNoRows) {
			return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Profil organisasi Mitra tujuan belum dikonfigurasi."}
		}
		if err != nil {
			return domain.CollaborationRequest{}, fmt.Errorf("check partner profile: %w", err)
		}
		partnerProfileID = &pID

		// Auto-resolve sender's published business
		if in.BusinessID != "" {
			var bOwnerID string
			err := s.db.QueryRow(ctx, "SELECT owner_user_id FROM businesses WHERE id = $1 AND status = 'published'", in.BusinessID).Scan(&bOwnerID)
			if err == nil && bOwnerID == sender.ID {
				businessID = &in.BusinessID
			}
		}
		if businessID == nil {
			var bID string
			err := s.db.QueryRow(ctx, "SELECT id FROM businesses WHERE owner_user_id = $1 AND status = 'published' ORDER BY created_at DESC LIMIT 1", sender.ID).Scan(&bID)
			if err == nil && bID != "" {
				businessID = &bID
			}
		}
	}

	if sender.ID == in.ReceiverUserID {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Anda tidak dapat mengajukan kolaborasi ke akun Anda sendiri."}
	}

	// Verify receiver user exists and role
	var receiverRole, receiverName string
	err := s.db.QueryRow(ctx, "SELECT role, name FROM users WHERE id = $1", in.ReceiverUserID).Scan(&receiverRole, &receiverName)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Akun tujuan tidak ditemukan."}
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("check receiver: %w", err)
	}

	// Check for active pending request
	var pendingExists bool
	err = s.db.QueryRow(ctx, `
		SELECT EXISTS (
			SELECT 1 FROM collaboration_requests
			WHERE sender_user_id = $1
			  AND receiver_user_id = $2
			  AND collaboration_type = $3
			  AND status = 'pending'
		)`, sender.ID, in.ReceiverUserID, in.CollaborationType).Scan(&pendingExists)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("check duplicate: %w", err)
	}
	if pendingExists {
		return domain.CollaborationRequest{}, &domain.ValidationError{
			Message: "Anda sudah memiliki pengajuan kolaborasi aktif untuk jenis kemitraan ini yang sedang menunggu respons.",
		}
	}

	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var reqID string
	var createdAt, updatedAt, expiresAt time.Time

	err = tx.QueryRow(ctx, `
		INSERT INTO collaboration_requests (
			sender_user_id, sender_role, receiver_user_id, receiver_role,
			business_id, partner_profile_id, direction, collaboration_type,
			title, message, proposal_detail, status, expires_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pending', now() + interval '30 days')
		RETURNING id, created_at, updated_at, expires_at`,
		sender.ID,
		sender.Role,
		in.ReceiverUserID,
		receiverRole,
		businessID,
		partnerProfileID,
		in.Direction,
		in.CollaborationType,
		in.Title,
		in.Message,
		in.ProposalDetail,
	).Scan(&reqID, &createdAt, &updatedAt, &expiresAt)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert collaboration request: %w", err)
	}

	// Insert event audit
	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, '', 'pending', 'Pengajuan kolaborasi dikirimkan')`,
		reqID, sender.ID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	// Link to an existing partner-business conversation (if one exists) and append
	// a live collaboration event card inside the thread.
	partnerUID := sender.ID
	umkmUID := in.ReceiverUserID
	if sender.Role == domain.RoleUMKM {
		partnerUID = in.ReceiverUserID
		umkmUID = sender.ID
	}
	if _, err := linkCollaborationToConversationTx(
		ctx, tx, reqID, sender.ID, partnerUID, umkmUID, businessID, in.ConversationID, in.Title, false,
	); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("link collaboration conversation: %w", err)
	}

	// Trigger Notification to Receiver
	if s.notifSvc != nil {
		_ = s.notifSvc.Create(ctx, tx, in.ReceiverUserID, &sender.ID,
			domain.NotifTypeCollabCreated,
			"Pengajuan Kolaborasi Baru",
			fmt.Sprintf("%s mengirimkan pengajuan kolaborasi: \"%s\"", sender.Name, in.Title),
			domain.NotifTargetCollab, reqID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, sender.ID, reqID)
}

// -----------------------------------------------------------------------------
// 2. LIST INCOMING & OUTGOING REQUESTS
// -----------------------------------------------------------------------------

func (s *CollaborationService) ListIncoming(ctx context.Context, userID, status, search string, page, limit int) (domain.CollaborationRequestList, error) {
	return s.listRequests(ctx, userID, true, status, search, page, limit)
}

func (s *CollaborationService) ListOutgoing(ctx context.Context, userID, status, search string, page, limit int) (domain.CollaborationRequestList, error) {
	return s.listRequests(ctx, userID, false, status, search, page, limit)
}

func (s *CollaborationService) listRequests(ctx context.Context, userID string, isIncoming bool, status, search string, page, limit int) (domain.CollaborationRequestList, error) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	}
	if limit > 50 {
		limit = 50
	}

	baseWhere := "r.receiver_user_id = $1"
	if !isIncoming {
		baseWhere = "r.sender_user_id = $1"
	}

	query := `
		SELECT r.id, r.sender_user_id, us.name AS sender_name, r.sender_role,
		       r.receiver_user_id, ur.name AS receiver_name, r.receiver_role,
		       COALESCE(r.business_id::text, ''), COALESCE(b.name, ''), COALESCE(b.slug, ''),
		       COALESCE(b.category, ''), COALESCE(b.location, ''), COALESCE(b.cover_image, ''),
		       COALESCE(r.partner_profile_id::text, ''), COALESCE(p.company_name, ''),
		       COALESCE(p.partner_type, ''), COALESCE(p.logo, ''), COALESCE(p.location, ''),
		       r.direction, r.collaboration_type, r.title, r.message, r.proposal_detail,
		       r.status, COALESCE(r.conversation_id::text, c.id::text, ''), r.responded_at, r.expires_at,
		       r.created_at, r.updated_at
		FROM collaboration_requests r
		JOIN users us ON us.id = r.sender_user_id
		JOIN users ur ON ur.id = r.receiver_user_id
		LEFT JOIN businesses b ON b.id = r.business_id
		LEFT JOIN partner_profiles p ON p.id = r.partner_profile_id
		LEFT JOIN conversations c ON c.collaboration_request_id = r.id
		WHERE ` + baseWhere

	countQuery := `
		SELECT count(*)
		FROM collaboration_requests r
		JOIN users us ON us.id = r.sender_user_id
		JOIN users ur ON ur.id = r.receiver_user_id
		LEFT JOIN businesses b ON b.id = r.business_id
		LEFT JOIN partner_profiles p ON p.id = r.partner_profile_id
		WHERE ` + baseWhere

	args := []any{userID}
	argIdx := 2

	if status == domain.CollabStatusCancelled {
		// Align with GetHistoryStats where "Dibatalkan" aggregates cancelled and withdrawn requests.
		query += " AND (r.status = 'cancelled' OR r.status = 'withdrawn')"
		countQuery += " AND (r.status = 'cancelled' OR r.status = 'withdrawn')"
	} else if status != "" && domain.ValidCollabStatus(status) {
		query += fmt.Sprintf(" AND r.status = $%d", argIdx)
		countQuery += fmt.Sprintf(" AND r.status = $%d", argIdx)
		args = append(args, status)
		argIdx++
	}

	search = strings.TrimSpace(search)
	if search != "" {
		pattern := "%" + search + "%"
		searchClause := fmt.Sprintf(` AND (r.title ILIKE $%d OR us.name ILIKE $%d OR ur.name ILIKE $%d OR b.name ILIKE $%d OR p.company_name ILIKE $%d)`,
			argIdx, argIdx, argIdx, argIdx, argIdx)
		query += searchClause
		countQuery += searchClause
		args = append(args, pattern)
		argIdx++
	}

	var total int64
	if err := s.db.QueryRow(ctx, countQuery, args...).Scan(&total); err != nil {
		return domain.CollaborationRequestList{}, fmt.Errorf("count requests: %w", err)
	}

	query += fmt.Sprintf(" ORDER BY r.created_at DESC LIMIT $%d OFFSET $%d", argIdx, argIdx+1)
	offset := (page - 1) * limit
	args = append(args, limit, offset)

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return domain.CollaborationRequestList{}, fmt.Errorf("query requests: %w", err)
	}
	defer rows.Close()

	items := make([]domain.CollaborationRequest, 0)
	for rows.Next() {
		var req domain.CollaborationRequest
		err := rows.Scan(
			&req.ID, &req.SenderUserID, &req.SenderName, &req.SenderRole,
			&req.ReceiverUserID, &req.ReceiverName, &req.ReceiverRole,
			&req.BusinessID, &req.BusinessName, &req.BusinessSlug,
			&req.BusinessCategory, &req.BusinessLocation, &req.BusinessCoverImage,
			&req.PartnerProfileID, &req.PartnerCompanyName,
			&req.PartnerType, &req.PartnerLogo, &req.PartnerLocation,
			&req.Direction, &req.CollaborationType, &req.Title, &req.Message, &req.ProposalDetail,
			&req.Status, &req.ConversationID, &req.RespondedAt, &req.ExpiresAt,
			&req.CreatedAt, &req.UpdatedAt,
		)
		if err != nil {
			return domain.CollaborationRequestList{}, fmt.Errorf("scan request: %w", err)
		}
		if meta, ok := domain.MasterTaxonomyRegistry[req.CollaborationType]; ok {
			req.CollaborationTypeLabel = meta.PartnerSeek
		} else {
			req.CollaborationTypeLabel = req.CollaborationType
		}
		items = append(items, req)
	}

	return domain.CollaborationRequestList{
		Items: items,
		Total: total,
		Page:  page,
		Limit: limit,
	}, nil
}

// -----------------------------------------------------------------------------
// 3. STATS & DETAIL
// -----------------------------------------------------------------------------

func (s *CollaborationService) GetStats(ctx context.Context, userID string) (domain.CollaborationStats, error) {
	var stats domain.CollaborationStats
	err := s.db.QueryRow(ctx, `
		SELECT 
			count(*),
			count(*) FILTER (WHERE status = 'pending'),
			count(*) FILTER (WHERE status = 'accepted'),
			count(*) FILTER (WHERE status = 'rejected')
		FROM collaboration_requests
		WHERE receiver_user_id = $1 OR sender_user_id = $1`, userID).Scan(
		&stats.Total,
		&stats.Pending,
		&stats.Accepted,
		&stats.Rejected,
	)
	if err != nil {
		return domain.CollaborationStats{}, fmt.Errorf("query stats: %w", err)
	}
	return stats, nil
}

func (s *CollaborationService) GetRequestByID(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error) {
	var req domain.CollaborationRequest
	err := s.db.QueryRow(ctx, `
		SELECT r.id, r.sender_user_id, us.name, r.sender_role,
		       r.receiver_user_id, ur.name, r.receiver_role,
		       COALESCE(r.business_id::text, ''), COALESCE(b.name, ''), COALESCE(b.slug, ''),
		       COALESCE(b.category, ''), COALESCE(b.location, ''), COALESCE(b.cover_image, ''),
		       COALESCE(r.partner_profile_id::text, ''), COALESCE(p.company_name, ''),
		       COALESCE(p.partner_type, ''), COALESCE(p.logo, ''), COALESCE(p.location, ''),
		       r.direction, r.collaboration_type, r.title, r.message, r.proposal_detail,
		       r.status, COALESCE(r.conversation_id::text, c.id::text, ''), r.responded_at, r.expires_at,
		       r.created_at, r.updated_at
		FROM collaboration_requests r
		JOIN users us ON us.id = r.sender_user_id
		JOIN users ur ON ur.id = r.receiver_user_id
		LEFT JOIN businesses b ON b.id = r.business_id
		LEFT JOIN partner_profiles p ON p.id = r.partner_profile_id
		LEFT JOIN conversations c ON c.collaboration_request_id = r.id
		WHERE r.id = $1`, requestID).Scan(
		&req.ID, &req.SenderUserID, &req.SenderName, &req.SenderRole,
		&req.ReceiverUserID, &req.ReceiverName, &req.ReceiverRole,
		&req.BusinessID, &req.BusinessName, &req.BusinessSlug,
		&req.BusinessCategory, &req.BusinessLocation, &req.BusinessCoverImage,
		&req.PartnerProfileID, &req.PartnerCompanyName,
		&req.PartnerType, &req.PartnerLogo, &req.PartnerLocation,
		&req.Direction, &req.CollaborationType, &req.Title, &req.Message, &req.ProposalDetail,
		&req.Status, &req.ConversationID, &req.RespondedAt, &req.ExpiresAt,
		&req.CreatedAt, &req.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("get request: %w", err)
	}

	// Authorization: only sender or receiver may view
	if req.SenderUserID != userID && req.ReceiverUserID != userID {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}

	if meta, ok := domain.MasterTaxonomyRegistry[req.CollaborationType]; ok {
		req.CollaborationTypeLabel = meta.PartnerSeek
	} else {
		req.CollaborationTypeLabel = req.CollaborationType
	}

	return req, nil
}

// -----------------------------------------------------------------------------
// 4. STATUS TRANSITIONS & INBOX CREATION
// -----------------------------------------------------------------------------

func (s *CollaborationService) AcceptRequest(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, senderRole, status, title string
	var bizID, existingConvID *string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id::text, receiver_user_id::text, sender_role, business_id::text, conversation_id::text, status, title
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &senderRole, &bizID, &existingConvID, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	// Authorization: only receiver may accept
	if receiverID != userID {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya penerima pengajuan yang berhak menerima kolaborasi."}
	}
	if status != domain.CollabStatusPending {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Permintaan kolaborasi tidak dapat diterima karena status sudah bukan menunggu."}
	}

	// Update status to accepted
	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'accepted', responded_at = now(), updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	// Record audit event
	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, 'pending', 'accepted', 'Pengajuan kolaborasi diterima')`,
		requestID, userID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	// Link to existing (partner, business) conversation or create one cleanly without duplicates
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
		return domain.CollaborationRequest{}, fmt.Errorf("link accepted conversation: %w", err)
	}

	// Trigger Notification to Sender
	if s.notifSvc != nil {
		var receiverName string
		_ = tx.QueryRow(ctx, "SELECT name FROM users WHERE id = $1", userID).Scan(&receiverName)
		targetType := domain.NotifTargetCollab
		targetID := requestID
		if convID != "" {
			targetType = domain.NotifTargetConversation
			targetID = convID
		}
		_ = s.notifSvc.Create(ctx, tx, senderID, &userID,
			domain.NotifTypeCollabAccepted,
			"Pengajuan Kolaborasi Diterima",
			fmt.Sprintf("Pengajuan kolaborasi \"%s\" telah disetujui oleh %s.", title, receiverName),
			targetType, targetID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

func (s *CollaborationService) RejectRequest(ctx context.Context, userID, requestID, reason string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, status, title string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id, receiver_user_id, status, title
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	// Authorization: only receiver may reject
	if receiverID != userID {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya penerima pengajuan yang berhak menolak kolaborasi."}
	}
	if status != domain.CollabStatusPending {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Permintaan kolaborasi tidak dapat ditolak karena status sudah bukan menunggu."}
	}

	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'rejected', responded_at = now(), updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, 'pending', 'rejected', $3)`,
		requestID, userID, strings.TrimSpace(reason))
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE conversations SET updated_at = now()
		WHERE id = (SELECT conversation_id FROM collaboration_requests WHERE id = $1)`, requestID)

	// Trigger Notification to Sender
	if s.notifSvc != nil {
		var receiverName string
		_ = tx.QueryRow(ctx, "SELECT name FROM users WHERE id = $1", userID).Scan(&receiverName)
		_ = s.notifSvc.Create(ctx, tx, senderID, &userID,
			domain.NotifTypeCollabRejected,
			"Pengajuan Kolaborasi Ditolak",
			fmt.Sprintf("Pengajuan kolaborasi \"%s\" ditolak oleh %s.", title, receiverName),
			domain.NotifTargetCollab, requestID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

func (s *CollaborationService) WithdrawRequest(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, status string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id, status
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &status)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	// Authorization: only sender may withdraw
	if senderID != userID {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya pengirim pengajuan yang berhak menarik kolaborasi."}
	}
	if status != domain.CollabStatusPending {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Permintaan kolaborasi tidak dapat ditarik karena status sudah bukan menunggu."}
	}

	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'withdrawn', updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, 'pending', 'withdrawn', 'Pengajuan ditarik oleh pengirim')`,
		requestID, userID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE conversations SET updated_at = now()
		WHERE id = (SELECT conversation_id FROM collaboration_requests WHERE id = $1)`, requestID)

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

// -----------------------------------------------------------------------------
// 5. PARTNERSHIP PROGRESS LIFECYCLE (Start, Complete, Cancel)
// -----------------------------------------------------------------------------

func (s *CollaborationService) StartPartnership(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, status, title string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id, receiver_user_id, status, title
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	if senderID != userID && receiverID != userID {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if status != domain.CollabStatusAccepted {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya pengajuan yang telah disetujui yang dapat dimulai kemitraannya."}
	}

	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'in_progress', updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, 'accepted', 'in_progress', 'Pelaksanaan kemitraan resmi dimulai')`,
		requestID, userID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE conversations SET updated_at = now()
		WHERE id = (SELECT conversation_id FROM collaboration_requests WHERE id = $1)`, requestID)

	// Notify other party
	otherID := senderID
	if userID == senderID {
		otherID = receiverID
	}
	if s.notifSvc != nil {
		var actorName string
		_ = tx.QueryRow(ctx, "SELECT name FROM users WHERE id = $1", userID).Scan(&actorName)
		_ = s.notifSvc.Create(ctx, tx, otherID, &userID,
			domain.NotifTypeCollabStarted,
			"Kemitraan Resmi Dimulai",
			fmt.Sprintf("Pelaksanaan kemitraan \"%s\" resmi dimulai bersama %s.", title, actorName),
			domain.NotifTargetHistory, requestID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

func (s *CollaborationService) CompletePartnership(ctx context.Context, userID, requestID, notes string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, status, title string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id, receiver_user_id, status, title
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	if senderID != userID && receiverID != userID {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if status != domain.CollabStatusInProgress && status != domain.CollabStatusAccepted {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya kemitraan yang sedang berlangsung atau disetujui yang dapat diselesaikan."}
	}

	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'completed', updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	reason := "Kemitraan telah selesai dijalankan dengan sukses"
	if strings.TrimSpace(notes) != "" {
		reason = strings.TrimSpace(notes)
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, $3, 'completed', $4)`,
		requestID, userID, status, reason)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE conversations SET updated_at = now()
		WHERE id = (SELECT conversation_id FROM collaboration_requests WHERE id = $1)`, requestID)

	otherID := senderID
	if userID == senderID {
		otherID = receiverID
	}
	if s.notifSvc != nil {
		var actorName string
		_ = tx.QueryRow(ctx, "SELECT name FROM users WHERE id = $1", userID).Scan(&actorName)
		_ = s.notifSvc.Create(ctx, tx, otherID, &userID,
			domain.NotifTypeCollabCompleted,
			"Kemitraan Telah Selesai",
			fmt.Sprintf("Kemitraan \"%s\" telah dinyatakan selesai oleh %s.", title, actorName),
			domain.NotifTargetHistory, requestID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

func (s *CollaborationService) CancelPartnership(ctx context.Context, userID, requestID, reason string) (domain.CollaborationRequest, error) {
	tx, err := s.db.Begin(ctx)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback(ctx)

	var senderID, receiverID, status, title string
	err = tx.QueryRow(ctx, `
		SELECT sender_user_id, receiver_user_id, status, title
		FROM collaboration_requests
		WHERE id = $1
		FOR UPDATE`, requestID).Scan(&senderID, &receiverID, &status, &title)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("lock request: %w", err)
	}

	if senderID != userID && receiverID != userID {
		return domain.CollaborationRequest{}, domain.ErrNotFound
	}
	if status != domain.CollabStatusAccepted && status != domain.CollabStatusInProgress {
		return domain.CollaborationRequest{}, &domain.ValidationError{Message: "Hanya kemitraan yang telah disetujui atau sedang berlangsung yang dapat dibatalkan."}
	}

	_, err = tx.Exec(ctx, `
		UPDATE collaboration_requests
		SET status = 'cancelled', updated_at = now()
		WHERE id = $1`, requestID)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("update status: %w", err)
	}

	cancelReason := "Kemitraan dibatalkan"
	if strings.TrimSpace(reason) != "" {
		cancelReason = strings.TrimSpace(reason)
	}
	_, err = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason)
		VALUES ($1, $2, $3, 'cancelled', $4)`,
		requestID, userID, status, cancelReason)
	if err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("insert event: %w", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE conversations SET updated_at = now()
		WHERE id = (SELECT conversation_id FROM collaboration_requests WHERE id = $1)`, requestID)

	otherID := senderID
	if userID == senderID {
		otherID = receiverID
	}
	if s.notifSvc != nil {
		var actorName string
		_ = tx.QueryRow(ctx, "SELECT name FROM users WHERE id = $1", userID).Scan(&actorName)
		_ = s.notifSvc.Create(ctx, tx, otherID, &userID,
			domain.NotifTypeCollabCancelled,
			"Kemitraan Dibatalkan",
			fmt.Sprintf("Kemitraan \"%s\" telah dibatalkan oleh %s.", title, actorName),
			domain.NotifTargetHistory, requestID)
	}

	if err := tx.Commit(ctx); err != nil {
		return domain.CollaborationRequest{}, fmt.Errorf("commit tx: %w", err)
	}

	return s.GetRequestByID(ctx, userID, requestID)
}

// -----------------------------------------------------------------------------
// 6. PARTNERSHIP HISTORY & TIMELINE QUERIES
// -----------------------------------------------------------------------------

func (s *CollaborationService) ListHistory(ctx context.Context, userID, status, search, startDate, endDate string, page, limit int) (domain.CollaborationRequestList, error) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 10
	}
	if limit > 50 {
		limit = 50
	}

	baseWhere := "(r.sender_user_id = $1 OR r.receiver_user_id = $1)"

	query := `
		SELECT r.id, r.sender_user_id, us.name AS sender_name, r.sender_role,
		       r.receiver_user_id, ur.name AS receiver_name, r.receiver_role,
		       COALESCE(r.business_id::text, ''), COALESCE(b.name, ''), COALESCE(b.slug, ''),
		       COALESCE(b.category, ''), COALESCE(b.location, ''), COALESCE(b.cover_image, ''),
		       COALESCE(r.partner_profile_id::text, ''), COALESCE(p.company_name, ''),
		       COALESCE(p.partner_type, ''), COALESCE(p.logo, ''), COALESCE(p.location, ''),
		       r.direction, r.collaboration_type, r.title, r.message, r.proposal_detail,
		       r.status, COALESCE(r.conversation_id::text, c.id::text, ''), r.responded_at, r.expires_at,
		       r.created_at, r.updated_at
		FROM collaboration_requests r
		JOIN users us ON us.id = r.sender_user_id
		JOIN users ur ON ur.id = r.receiver_user_id
		LEFT JOIN businesses b ON b.id = r.business_id
		LEFT JOIN partner_profiles p ON p.id = r.partner_profile_id
		LEFT JOIN conversations c ON c.collaboration_request_id = r.id
		WHERE ` + baseWhere

	countQuery := `
		SELECT count(*)
		FROM collaboration_requests r
		JOIN users us ON us.id = r.sender_user_id
		JOIN users ur ON ur.id = r.receiver_user_id
		LEFT JOIN businesses b ON b.id = r.business_id
		LEFT JOIN partner_profiles p ON p.id = r.partner_profile_id
		WHERE ` + baseWhere

	args := []any{userID}
	argIdx := 2

	if status == domain.CollabStatusCancelled {
		// Align with GetHistoryStats where "Dibatalkan" aggregates cancelled and withdrawn requests.
		query += " AND (r.status = 'cancelled' OR r.status = 'withdrawn')"
		countQuery += " AND (r.status = 'cancelled' OR r.status = 'withdrawn')"
	} else if status != "" && domain.ValidCollabStatus(status) {
		query += fmt.Sprintf(" AND r.status = $%d", argIdx)
		countQuery += fmt.Sprintf(" AND r.status = $%d", argIdx)
		args = append(args, status)
		argIdx++
	}

	search = strings.TrimSpace(search)
	if search != "" {
		pattern := "%" + search + "%"
		clause := fmt.Sprintf(` AND (r.title ILIKE $%d OR us.name ILIKE $%d OR ur.name ILIKE $%d OR b.name ILIKE $%d OR p.company_name ILIKE $%d)`,
			argIdx, argIdx, argIdx, argIdx, argIdx)
		query += clause
		countQuery += clause
		args = append(args, pattern)
		argIdx++
	}

	if startDate != "" {
		if t, err := time.Parse("2006-01-02", startDate); err == nil {
			query += fmt.Sprintf(" AND r.created_at >= $%d", argIdx)
			countQuery += fmt.Sprintf(" AND r.created_at >= $%d", argIdx)
			args = append(args, t)
			argIdx++
		}
	}

	if endDate != "" {
		if t, err := time.Parse("2006-01-02", endDate); err == nil {
			// end of day
			t = t.Add(24 * time.Hour)
			query += fmt.Sprintf(" AND r.created_at < $%d", argIdx)
			countQuery += fmt.Sprintf(" AND r.created_at < $%d", argIdx)
			args = append(args, t)
			argIdx++
		}
	}

	var total int64
	if err := s.db.QueryRow(ctx, countQuery, args...).Scan(&total); err != nil {
		return domain.CollaborationRequestList{}, fmt.Errorf("count history: %w", err)
	}

	query += fmt.Sprintf(" ORDER BY r.updated_at DESC, r.created_at DESC LIMIT $%d OFFSET $%d", argIdx, argIdx+1)
	offset := (page - 1) * limit
	args = append(args, limit, offset)

	rows, err := s.db.Query(ctx, query, args...)
	if err != nil {
		return domain.CollaborationRequestList{}, fmt.Errorf("query history: %w", err)
	}
	defer rows.Close()

	items := make([]domain.CollaborationRequest, 0)
	for rows.Next() {
		var req domain.CollaborationRequest
		err := rows.Scan(
			&req.ID, &req.SenderUserID, &req.SenderName, &req.SenderRole,
			&req.ReceiverUserID, &req.ReceiverName, &req.ReceiverRole,
			&req.BusinessID, &req.BusinessName, &req.BusinessSlug,
			&req.BusinessCategory, &req.BusinessLocation, &req.BusinessCoverImage,
			&req.PartnerProfileID, &req.PartnerCompanyName,
			&req.PartnerType, &req.PartnerLogo, &req.PartnerLocation,
			&req.Direction, &req.CollaborationType, &req.Title, &req.Message, &req.ProposalDetail,
			&req.Status, &req.ConversationID, &req.RespondedAt, &req.ExpiresAt,
			&req.CreatedAt, &req.UpdatedAt,
		)
		if err != nil {
			return domain.CollaborationRequestList{}, fmt.Errorf("scan history item: %w", err)
		}
		if meta, ok := domain.MasterTaxonomyRegistry[req.CollaborationType]; ok {
			req.CollaborationTypeLabel = meta.PartnerSeek
		} else {
			req.CollaborationTypeLabel = req.CollaborationType
		}
		items = append(items, req)
	}

	return domain.CollaborationRequestList{
		Items: items,
		Total: total,
		Page:  page,
		Limit: limit,
	}, nil
}

func (s *CollaborationService) GetHistoryStats(ctx context.Context, userID string) (domain.CollaborationHistoryStats, error) {
	var stats domain.CollaborationHistoryStats
	err := s.db.QueryRow(ctx, `
		SELECT 
			count(*),
			count(*) FILTER (WHERE status = 'pending'),
			count(*) FILTER (WHERE status = 'accepted'),
			count(*) FILTER (WHERE status = 'in_progress'),
			count(*) FILTER (WHERE status = 'completed'),
			count(*) FILTER (WHERE status = 'rejected'),
			count(*) FILTER (WHERE status = 'cancelled' OR status = 'withdrawn')
		FROM collaboration_requests
		WHERE receiver_user_id = $1 OR sender_user_id = $1`, userID).Scan(
		&stats.Total,
		&stats.Pending,
		&stats.Accepted,
		&stats.InProgress,
		&stats.Completed,
		&stats.Rejected,
		&stats.Cancelled,
	)
	if err != nil {
		return domain.CollaborationHistoryStats{}, fmt.Errorf("query history stats: %w", err)
	}
	return stats, nil
}

func (s *CollaborationService) GetHistoryDetail(ctx context.Context, userID, requestID string) (domain.CollaborationHistoryDetail, error) {
	req, err := s.GetRequestByID(ctx, userID, requestID)
	if err != nil {
		return domain.CollaborationHistoryDetail{}, err
	}

	query := `
		SELECT e.id, e.request_id, e.actor_user_id, COALESCE(u.name, ''), COALESCE(u.role, ''),
		       e.from_status, e.to_status, e.reason, e.created_at
		FROM collaboration_request_events e
		LEFT JOIN users u ON u.id = e.actor_user_id
		WHERE e.request_id = $1
		ORDER BY e.created_at ASC`

	rows, err := s.db.Query(ctx, query, requestID)
	if err != nil {
		return domain.CollaborationHistoryDetail{}, fmt.Errorf("query events: %w", err)
	}
	defer rows.Close()

	events := make([]domain.CollaborationEvent, 0)
	for rows.Next() {
		var ev domain.CollaborationEvent
		err := rows.Scan(
			&ev.ID, &ev.RequestID, &ev.ActorUserID, &ev.ActorName, &ev.ActorRole,
			&ev.FromStatus, &ev.ToStatus, &ev.Reason, &ev.CreatedAt,
		)
		if err != nil {
			return domain.CollaborationHistoryDetail{}, fmt.Errorf("scan event: %w", err)
		}
		events = append(events, ev)
	}

	return domain.CollaborationHistoryDetail{
		Request: req,
		Events:  events,
	}, nil
}
