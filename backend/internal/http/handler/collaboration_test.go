package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/alfian/lumora/backend/internal/domain"
	"github.com/alfian/lumora/backend/internal/http/middleware"
)

type stubCollabService struct {
	lookupFn      func(ctx context.Context, sender domain.User, slug, id string) (domain.DirectConversationLookup, error)
	sendFirstFn   func(ctx context.Context, sender domain.User, in domain.StartDirectMessageInput) (domain.Conversation, domain.Message, error)
	getMessagesFn func(ctx context.Context, userID, convID, before string, page, limit int, markRead bool) (domain.MessageList, error)
	sendMsgFn     func(ctx context.Context, sender domain.User, convID string, in domain.SendMessageInput) (domain.Message, error)
	blockFn       func(ctx context.Context, userID, convID string, blocked bool) (domain.Conversation, error)
	reportFn      func(ctx context.Context, userID, convID string, in domain.ReportConversationInput) error
	unreadFn      func(ctx context.Context, userID string) (domain.InboxUnreadSummary, error)
	ensureConvFn  func(ctx context.Context, userID, reqID string) (string, error)
}

func (s *stubCollabService) CreateRequest(context.Context, domain.User, domain.CreateCollaborationRequestInput) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) ListIncoming(context.Context, string, string, string, int, int) (domain.CollaborationRequestList, error) {
	return domain.CollaborationRequestList{}, nil
}
func (s *stubCollabService) ListOutgoing(context.Context, string, string, string, int, int) (domain.CollaborationRequestList, error) {
	return domain.CollaborationRequestList{}, nil
}
func (s *stubCollabService) GetStats(context.Context, string) (domain.CollaborationStats, error) {
	return domain.CollaborationStats{}, nil
}
func (s *stubCollabService) GetRequestByID(context.Context, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) AcceptRequest(context.Context, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) RejectRequest(context.Context, string, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) WithdrawRequest(context.Context, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) EnsureCollaborationConversation(ctx context.Context, userID, reqID string) (string, error) {
	if s.ensureConvFn != nil {
		return s.ensureConvFn(ctx, userID, reqID)
	}
	return "conv-ensured-1", nil
}
func (s *stubCollabService) StartPartnership(context.Context, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) CompletePartnership(context.Context, string, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) CancelPartnership(context.Context, string, string, string) (domain.CollaborationRequest, error) {
	return domain.CollaborationRequest{}, nil
}
func (s *stubCollabService) ListHistory(context.Context, string, string, string, string, string, int, int) (domain.CollaborationRequestList, error) {
	return domain.CollaborationRequestList{}, nil
}
func (s *stubCollabService) GetHistoryStats(context.Context, string) (domain.CollaborationHistoryStats, error) {
	return domain.CollaborationHistoryStats{}, nil
}
func (s *stubCollabService) GetHistoryDetail(context.Context, string, string) (domain.CollaborationHistoryDetail, error) {
	return domain.CollaborationHistoryDetail{}, nil
}
func (s *stubCollabService) ListConversations(context.Context, string, string) ([]domain.Conversation, error) {
	return []domain.Conversation{}, nil
}
func (s *stubCollabService) GetInboxUnreadSummary(ctx context.Context, userID string) (domain.InboxUnreadSummary, error) {
	if s.unreadFn != nil {
		return s.unreadFn(ctx, userID)
	}
	return domain.InboxUnreadSummary{UnreadCount: 3, UnreadConversations: 2}, nil
}
func (s *stubCollabService) LookupDirectConversation(ctx context.Context, sender domain.User, slug, id string) (domain.DirectConversationLookup, error) {
	if s.lookupFn != nil {
		return s.lookupFn(ctx, sender, slug, id)
	}
	return domain.DirectConversationLookup{}, nil
}
func (s *stubCollabService) SendDirectFirstMessage(ctx context.Context, sender domain.User, in domain.StartDirectMessageInput) (domain.Conversation, domain.Message, error) {
	if s.sendFirstFn != nil {
		return s.sendFirstFn(ctx, sender, in)
	}
	return domain.Conversation{}, domain.Message{}, nil
}
func (s *stubCollabService) GetMessages(ctx context.Context, userID, convID, before string, page, limit int, markRead bool) (domain.MessageList, error) {
	if s.getMessagesFn != nil {
		return s.getMessagesFn(ctx, userID, convID, before, page, limit, markRead)
	}
	return domain.MessageList{}, nil
}
func (s *stubCollabService) MarkConversationRead(context.Context, string, string) error {
	return nil
}
func (s *stubCollabService) SendMessage(ctx context.Context, sender domain.User, convID string, in domain.SendMessageInput) (domain.Message, error) {
	if s.sendMsgFn != nil {
		return s.sendMsgFn(ctx, sender, convID, in)
	}
	return domain.Message{}, nil
}
func (s *stubCollabService) SetConversationBlocked(ctx context.Context, userID, convID string, blocked bool) (domain.Conversation, error) {
	if s.blockFn != nil {
		return s.blockFn(ctx, userID, convID, blocked)
	}
	return domain.Conversation{}, nil
}
func (s *stubCollabService) ReportConversation(ctx context.Context, userID, convID string, in domain.ReportConversationInput) error {
	if s.reportFn != nil {
		return s.reportFn(ctx, userID, convID, in)
	}
	return nil
}

type staticUserResolver struct {
	user *domain.User
}

func (r staticUserResolver) UserByToken(context.Context, string) (domain.User, error) {
	if r.user == nil {
		return domain.User{}, domain.ErrUnauthenticated
	}
	return *r.user, nil
}

func newTestMessagingRouter(svc CollabService, user *domain.User) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewCollaborationHandler(svc)
	v1 := r.Group("/api/v1", middleware.AttachSession(staticUserResolver{user: user}))
	v1.GET("/inbox/unread-count", middleware.RequireSession(), h.InboxUnreadSummary)
	v1.GET("/inbox/direct/lookup", middleware.RequireSession(), h.LookupDirectConversation)
	v1.POST("/inbox/direct/messages", middleware.RequireSession(), h.SendDirectFirstMessage)
	v1.GET("/inbox/conversations/:id/messages", middleware.RequireSession(), h.GetMessages)
	v1.POST("/inbox/conversations/:id/messages", middleware.RequireSession(), h.SendMessage)
	v1.DELETE("/inbox/conversations/:id/block", middleware.RequireSession(), h.UnblockConversation)
	v1.POST("/inbox/conversations/:id/report", middleware.RequireSession(), h.ReportConversation)
	v1.POST("/collaborations/:id/conversation", middleware.RequireSession(), h.EnsureConversation)
	return r
}

func withSessionCookie(req *http.Request) *http.Request {
	req.AddCookie(&http.Cookie{Name: domain.SessionCookieName, Value: "test-token"})
	return req
}

func TestMessagingHandlersAuthAndPermissions(t *testing.T) {
	t.Parallel()

	partner := &domain.User{ID: "u-mitra-1", Name: "Budi", Email: "mitra@lumora.id", Role: domain.RoleMitra}
	umkm := &domain.User{ID: "u-umkm-1", Name: "Raka", Email: "umkm@lumora.id", Role: domain.RoleUMKM}

	t.Run("unauthenticated requests are rejected with 401", func(t *testing.T) {
		r := newTestMessagingRouter(&stubCollabService{}, nil)
		w := httptest.NewRecorder()
		req := httptest.NewRequest(http.MethodGet, "/api/v1/inbox/unread-count", nil)
		r.ServeHTTP(w, req)
		if w.Code != http.StatusUnauthorized {
			t.Fatalf("expected 401, got %d", w.Code)
		}
	})

	t.Run("non-partner receives 403 on direct lookup", func(t *testing.T) {
		svc := &stubCollabService{
			lookupFn: func(context.Context, domain.User, string, string) (domain.DirectConversationLookup, error) {
				return domain.DirectConversationLookup{}, domain.ErrForbidden
			},
		}
		r := newTestMessagingRouter(svc, umkm)
		w := httptest.NewRecorder()
		req := withSessionCookie(httptest.NewRequest(http.MethodGet, "/api/v1/inbox/direct/lookup?businessSlug=arunika-bakery", nil))
		r.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("expected 403, got %d", w.Code)
		}
	})

	t.Run("unauthorized non-participant receives 404 on GetMessages", func(t *testing.T) {
		svc := &stubCollabService{
			getMessagesFn: func(context.Context, string, string, string, int, int, bool) (domain.MessageList, error) {
				return domain.MessageList{}, domain.ErrNotFound
			},
		}
		r := newTestMessagingRouter(svc, partner)
		w := httptest.NewRecorder()
		req := withSessionCookie(httptest.NewRequest(http.MethodGet, "/api/v1/inbox/conversations/other-conv/messages", nil))
		r.ServeHTTP(w, req)
		if w.Code != http.StatusNotFound {
			t.Fatalf("expected 404, got %d", w.Code)
		}
	})

	t.Run("partner starts direct conversation without prior collaboration approval", func(t *testing.T) {
		now := time.Now().UTC()
		svc := &stubCollabService{
			sendFirstFn: func(_ context.Context, sender domain.User, in domain.StartDirectMessageInput) (domain.Conversation, domain.Message, error) {
				if sender.ID != partner.ID {
					t.Fatalf("expected authenticated sender %s, got %s", partner.ID, sender.ID)
				}
				conv := domain.Conversation{
					ID:           "conv-1",
					BusinessID:   "biz-1",
					BusinessName: "Arunika Bakery",
					CreatedAt:    now,
					UpdatedAt:    now,
				}
				msg := domain.Message{
					ID:             "msg-1",
					ConversationID: "conv-1",
					SenderID:       sender.ID,
					SenderName:     sender.Name,
					Content:        in.Content,
					MessageType:    domain.MessageTypeText,
					CreatedAt:      now,
				}
				return conv, msg, nil
			},
		}
		r := newTestMessagingRouter(svc, partner)
		body, _ := json.Marshal(map[string]string{
			"businessSlug": "arunika-bakery",
			"content":      "Halo, boleh berdiskusi mengenai distribusi roti?",
		})
		w := httptest.NewRecorder()
		req := withSessionCookie(httptest.NewRequest(http.MethodPost, "/api/v1/inbox/direct/messages", bytes.NewReader(body)))
		req.Header.Set("Content-Type", "application/json")
		r.ServeHTTP(w, req)
		if w.Code != http.StatusCreated {
			t.Fatalf("expected 201, got %d: %s", w.Code, w.Body.String())
		}
	})

	t.Run("unblock by non-blocker returns 403", func(t *testing.T) {
		svc := &stubCollabService{
			blockFn: func(context.Context, string, string, bool) (domain.Conversation, error) {
				return domain.Conversation{}, domain.ErrForbidden
			},
		}
		r := newTestMessagingRouter(svc, umkm)
		w := httptest.NewRecorder()
		req := withSessionCookie(httptest.NewRequest(http.MethodDelete, "/api/v1/inbox/conversations/conv-1/block", nil))
		r.ServeHTTP(w, req)
		if w.Code != http.StatusForbidden {
			t.Fatalf("expected 403, got %d", w.Code)
		}
	})

	t.Run("authorized participant ensures conversation for pending request", func(t *testing.T) {
		svc := &stubCollabService{
			ensureConvFn: func(_ context.Context, userID, reqID string) (string, error) {
				if userID != umkm.ID || reqID != "req-1" {
					t.Fatalf("unexpected args user=%s req=%s", userID, reqID)
				}
				return "conv-shared-1", nil
			},
		}
		r := newTestMessagingRouter(svc, umkm)
		w := httptest.NewRecorder()
		req := withSessionCookie(httptest.NewRequest(http.MethodPost, "/api/v1/collaborations/req-1/conversation", nil))
		r.ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d: %s", w.Code, w.Body.String())
		}
		var payload struct {
			ConversationID string `json:"conversationId"`
		}
		if err := json.Unmarshal(w.Body.Bytes(), &payload); err != nil {
			t.Fatalf("unmarshal response: %v", err)
		}
		if payload.ConversationID != "conv-shared-1" {
			t.Fatalf("expected conv-shared-1, got %s", payload.ConversationID)
		}
	})
}
