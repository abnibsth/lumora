package handler

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"

	"github.com/alfian/lumora/backend/internal/domain"
	"github.com/alfian/lumora/backend/internal/http/middleware"
)

type CollabService interface {
	CreateRequest(ctx context.Context, sender domain.User, in domain.CreateCollaborationRequestInput) (domain.CollaborationRequest, error)
	ListIncoming(ctx context.Context, userID, status, search string, page, limit int) (domain.CollaborationRequestList, error)
	ListOutgoing(ctx context.Context, userID, status, search string, page, limit int) (domain.CollaborationRequestList, error)
	GetStats(ctx context.Context, userID string) (domain.CollaborationStats, error)
	GetRequestByID(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error)
	AcceptRequest(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error)
	RejectRequest(ctx context.Context, userID, requestID, reason string) (domain.CollaborationRequest, error)
	WithdrawRequest(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error)
	EnsureCollaborationConversation(ctx context.Context, userID, requestID string) (string, error)

	StartPartnership(ctx context.Context, userID, requestID string) (domain.CollaborationRequest, error)
	CompletePartnership(ctx context.Context, userID, requestID, notes string) (domain.CollaborationRequest, error)
	CancelPartnership(ctx context.Context, userID, requestID, reason string) (domain.CollaborationRequest, error)

	ListHistory(ctx context.Context, userID, status, search, startDate, endDate string, page, limit int) (domain.CollaborationRequestList, error)
	GetHistoryStats(ctx context.Context, userID string) (domain.CollaborationHistoryStats, error)
	GetHistoryDetail(ctx context.Context, userID, requestID string) (domain.CollaborationHistoryDetail, error)

	ListConversations(ctx context.Context, userID, search string) ([]domain.Conversation, error)
	GetInboxUnreadSummary(ctx context.Context, userID string) (domain.InboxUnreadSummary, error)
	LookupDirectConversation(ctx context.Context, sender domain.User, businessSlug, businessID string) (domain.DirectConversationLookup, error)
	SendDirectFirstMessage(ctx context.Context, sender domain.User, in domain.StartDirectMessageInput) (domain.Conversation, domain.Message, error)
	GetMessages(ctx context.Context, userID, conversationID, beforeCursor string, page, limit int, markRead bool) (domain.MessageList, error)
	MarkConversationRead(ctx context.Context, userID, conversationID string) error
	SendMessage(ctx context.Context, sender domain.User, conversationID string, in domain.SendMessageInput) (domain.Message, error)
	SetConversationBlocked(ctx context.Context, userID, conversationID string, blocked bool) (domain.Conversation, error)
	ReportConversation(ctx context.Context, userID, conversationID string, in domain.ReportConversationInput) error
}

type CollaborationHandler struct {
	svc CollabService
}

func NewCollaborationHandler(svc CollabService) *CollaborationHandler {
	return &CollaborationHandler{svc: svc}
}

// -----------------------------------------------------------------------------
// COLLABORATION REQUESTS HANDLERS
// -----------------------------------------------------------------------------

func (h *CollaborationHandler) Create(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	var input domain.CreateCollaborationRequestInput
	if err := c.ShouldBindJSON(&input); err != nil {
		writeError(c, http.StatusBadRequest, "invalid_body", "Format permintaan tidak valid.")
		return
	}

	req, err := h.svc.CreateRequest(c.Request.Context(), user, input)
	switch {
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("create collaboration request failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusCreated, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) ListIncoming(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	page, limit, ok := paginationParams(c)
	if !ok {
		return
	}

	status := c.Query("status")
	search := c.Query("q")

	list, err := h.svc.ListIncoming(c.Request.Context(), user.ID, status, search, page, limit)
	if err != nil {
		slog.Error("list incoming collaborations failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, list)
}

func (h *CollaborationHandler) ListOutgoing(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	page, limit, ok := paginationParams(c)
	if !ok {
		return
	}

	status := c.Query("status")
	search := c.Query("q")

	list, err := h.svc.ListOutgoing(c.Request.Context(), user.ID, status, search, page, limit)
	if err != nil {
		slog.Error("list outgoing collaborations failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, list)
}

func (h *CollaborationHandler) GetStats(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	stats, err := h.svc.GetStats(c.Request.Context(), user.ID)
	if err != nil {
		slog.Error("get collaboration stats failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, gin.H{"stats": stats})
}

func (h *CollaborationHandler) GetDetail(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	req, err := h.svc.GetRequestByID(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Permintaan kolaborasi tidak ditemukan.")
	case err != nil:
		slog.Error("get collaboration detail failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) Accept(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	req, err := h.svc.AcceptRequest(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Permintaan kolaborasi tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("accept collaboration failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) Reject(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	var body domain.RespondCollaborationInput
	_ = c.ShouldBindJSON(&body)

	req, err := h.svc.RejectRequest(c.Request.Context(), user.ID, reqID, body.Reason)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Permintaan kolaborasi tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("reject collaboration failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) Withdraw(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	req, err := h.svc.WithdrawRequest(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Permintaan kolaborasi tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("withdraw collaboration failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) EnsureConversation(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	convID, err := h.svc.EnsureCollaborationConversation(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Permintaan kolaborasi tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("ensure collaboration conversation failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"conversationId": convID})
	}
}

// -----------------------------------------------------------------------------
// PARTNERSHIP LIFECYCLE (Start, Complete, Cancel)
// -----------------------------------------------------------------------------

func (h *CollaborationHandler) Start(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	req, err := h.svc.StartPartnership(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Kemitraan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("start partnership failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) Complete(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	var body struct {
		Notes string `json:"notes"`
	}
	_ = c.ShouldBindJSON(&body)

	req, err := h.svc.CompletePartnership(c.Request.Context(), user.ID, reqID, body.Notes)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Kemitraan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("complete partnership failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

func (h *CollaborationHandler) Cancel(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	var body struct {
		Reason string `json:"reason"`
	}
	_ = c.ShouldBindJSON(&body)

	req, err := h.svc.CancelPartnership(c.Request.Context(), user.ID, reqID, body.Reason)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Kemitraan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("cancel partnership failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"request": req})
	}
}

// -----------------------------------------------------------------------------
// PARTNERSHIP HISTORY & TIMELINE HANDLERS
// -----------------------------------------------------------------------------

func (h *CollaborationHandler) ListHistory(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	page, limit, ok := paginationParams(c)
	if !ok {
		return
	}

	status := c.Query("status")
	search := c.Query("q")
	startDate := c.Query("startDate")
	endDate := c.Query("endDate")

	list, err := h.svc.ListHistory(c.Request.Context(), user.ID, status, search, startDate, endDate, page, limit)
	if err != nil {
		slog.Error("list partnership history failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, list)
}

func (h *CollaborationHandler) GetHistoryStats(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	stats, err := h.svc.GetHistoryStats(c.Request.Context(), user.ID)
	if err != nil {
		slog.Error("get history stats failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, gin.H{"stats": stats})
}

func (h *CollaborationHandler) GetHistoryDetail(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	reqID := c.Param("id")
	detail, err := h.svc.GetHistoryDetail(c.Request.Context(), user.ID, reqID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Riwayat kemitraan tidak ditemukan.")
	case err != nil:
		slog.Error("get history detail failed", "req_id", reqID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, detail)
	}
}

// -----------------------------------------------------------------------------
// INBOX & DIRECT MESSAGING HANDLERS
// -----------------------------------------------------------------------------

func (h *CollaborationHandler) ListConversations(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	search := c.Query("q")
	convs, err := h.svc.ListConversations(c.Request.Context(), user.ID, search)
	if err != nil {
		slog.Error("list conversations failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, gin.H{"conversations": convs})
}

func (h *CollaborationHandler) InboxUnreadSummary(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	summary, err := h.svc.GetInboxUnreadSummary(c.Request.Context(), user.ID)
	if err != nil {
		slog.Error("get inbox unread summary failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}

	c.JSON(http.StatusOK, summary)
}

func (h *CollaborationHandler) LookupDirectConversation(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	businessSlug := c.Query("businessSlug")
	businessID := c.Query("businessId")

	lookup, err := h.svc.LookupDirectConversation(c.Request.Context(), user, businessSlug, businessID)
	switch {
	case errors.Is(err, domain.ErrForbidden):
		writeError(c, http.StatusForbidden, "forbidden", "Hanya akun Mitra Bisnis yang dapat memulai percakapan langsung ke UMKM.")
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Profil bisnis tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("lookup direct conversation failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, lookup)
	}
}

func (h *CollaborationHandler) SendDirectFirstMessage(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	var input domain.StartDirectMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		writeError(c, http.StatusBadRequest, "invalid_body", "Format pesan tidak valid.")
		return
	}

	conv, msg, err := h.svc.SendDirectFirstMessage(c.Request.Context(), user, input)
	switch {
	case errors.Is(err, domain.ErrForbidden):
		writeError(c, http.StatusForbidden, "forbidden", "Hanya akun Mitra Bisnis yang dapat memulai percakapan langsung ke UMKM.")
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Profil bisnis tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("send direct first message failed", "user_id", user.ID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusCreated, gin.H{"conversation": conv, "message": msg})
	}
}

func (h *CollaborationHandler) GetMessages(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	before := c.Query("before")
	markRead := c.Query("markRead") != "false"
	page := 1
	if pStr := c.Query("page"); pStr != "" {
		if p, err := strconv.Atoi(pStr); err == nil && p > 0 {
			page = p
		}
	}
	limit := 40
	if lStr := c.Query("limit"); lStr != "" {
		if l, err := strconv.Atoi(lStr); err == nil && l > 0 && l <= 100 {
			limit = l
		}
	}

	msgs, err := h.svc.GetMessages(c.Request.Context(), user.ID, convID, before, page, limit, markRead)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case err != nil:
		slog.Error("get messages failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, msgs)
	}
}

func (h *CollaborationHandler) MarkConversationRead(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	err := h.svc.MarkConversationRead(c.Request.Context(), user.ID, convID)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case err != nil:
		slog.Error("mark conversation read failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	}
}

func (h *CollaborationHandler) SendMessage(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	var input domain.SendMessageInput
	if err := c.ShouldBindJSON(&input); err != nil {
		writeError(c, http.StatusBadRequest, "invalid_body", "Format pesan tidak valid.")
		return
	}

	msg, err := h.svc.SendMessage(c.Request.Context(), user, convID, input)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("send message failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusCreated, gin.H{"message": msg})
	}
}

func (h *CollaborationHandler) BlockConversation(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	conv, err := h.svc.SetConversationBlocked(c.Request.Context(), user.ID, convID, true)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("block conversation failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"conversation": conv})
	}
}

func (h *CollaborationHandler) UnblockConversation(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	conv, err := h.svc.SetConversationBlocked(c.Request.Context(), user.ID, convID, false)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case errors.Is(err, domain.ErrForbidden):
		writeError(c, http.StatusForbidden, "forbidden", "Hanya pihak yang memblokir yang dapat membuka blokir percakapan.")
	case err != nil:
		slog.Error("unblock conversation failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, gin.H{"conversation": conv})
	}
}

func (h *CollaborationHandler) ReportConversation(c *gin.Context) {
	user, ok := middleware.CurrentUser(c)
	if !ok {
		writeError(c, http.StatusUnauthorized, "unauthenticated", "Silakan masuk terlebih dahulu.")
		return
	}

	convID := c.Param("id")
	var input domain.ReportConversationInput
	if err := c.ShouldBindJSON(&input); err != nil {
		writeError(c, http.StatusBadRequest, "invalid_body", "Format laporan tidak valid.")
		return
	}

	err := h.svc.ReportConversation(c.Request.Context(), user.ID, convID, input)
	switch {
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Percakapan tidak ditemukan.")
	case isValidationError(err):
		writeError(c, http.StatusBadRequest, "validation_failed", validationMessage(err))
	case err != nil:
		slog.Error("report conversation failed", "conv_id", convID, "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusCreated, gin.H{"status": "reported"})
	}
}
