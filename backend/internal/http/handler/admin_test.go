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
)

type fakeAdminService struct {
	overview       domain.AdminOverview
	businessList   domain.AdminBusinessList
	businessDetail domain.AdminBusinessDetail
	verifyResult   domain.AdminVerifyBusinessResult
	userList       domain.AdminUserList
	err            error
	lastBizParams  domain.AdminBusinessListParams
	lastUserParams domain.AdminUserListParams
	lastVerifyID   string
	lastVerifyFlag bool
}

func (f *fakeAdminService) Overview(context.Context) (domain.AdminOverview, error) {
	return f.overview, f.err
}

func (f *fakeAdminService) ListBusinesses(_ context.Context, p domain.AdminBusinessListParams) (domain.AdminBusinessList, error) {
	f.lastBizParams = p
	return f.businessList, f.err
}

func (f *fakeAdminService) BusinessDetail(_ context.Context, _ string) (domain.AdminBusinessDetail, error) {
	return f.businessDetail, f.err
}

func (f *fakeAdminService) SetBusinessVerified(_ context.Context, id string, verified bool) (domain.AdminVerifyBusinessResult, error) {
	f.lastVerifyID = id
	f.lastVerifyFlag = verified
	return f.verifyResult, f.err
}

func (f *fakeAdminService) ListUsers(_ context.Context, p domain.AdminUserListParams) (domain.AdminUserList, error) {
	f.lastUserParams = p
	return f.userList, f.err
}

func newAdminTestRouter(svc AdminService) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewAdminHandler(svc)
	r.GET("/api/v1/admin/businesses", h.ListBusinesses)
	r.GET("/api/v1/admin/businesses/:id", h.BusinessDetail)
	r.PATCH("/api/v1/admin/businesses/:id/verify", h.SetBusinessVerified)
	r.GET("/api/v1/admin/users", h.ListUsers)
	return r
}

func TestAdminHandlerListBusinessesForwardsFilters(t *testing.T) {
	svc := &fakeAdminService{
		businessList: domain.AdminBusinessList{
			Items: []domain.AdminBusinessItem{
				{ID: "b-1", Name: "Kopi Senja", Status: "published", Verified: false},
			},
			Total: 5,
			Page:  1,
			Limit: 10,
		},
	}
	r := newAdminTestRouter(svc)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/businesses?status=published&verified=unverified&category=F%26B&q=kopi&page=1&limit=10", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	if svc.lastBizParams.Status != "published" || svc.lastBizParams.Verified != "unverified" || svc.lastBizParams.Category != "F&B" || svc.lastBizParams.Query != "kopi" {
		t.Fatalf("unexpected params: %+v", svc.lastBizParams)
	}
}

func TestAdminHandlerSetBusinessVerifiedValidatesBody(t *testing.T) {
	svc := &fakeAdminService{
		verifyResult: domain.AdminVerifyBusinessResult{
			ID:        "00000000-0000-0000-0000-000000000001",
			Status:    "published",
			Verified:  true,
			UpdatedAt: time.Now(),
		},
	}
	r := newAdminTestRouter(svc)

	badReq := httptest.NewRequest(http.MethodPatch, "/api/v1/admin/businesses/00000000-0000-0000-0000-000000000001/verify", bytes.NewBufferString(`{}`))
	badReq.Header.Set("Content-Type", "application/json")
	badRec := httptest.NewRecorder()
	r.ServeHTTP(badRec, badReq)
	if badRec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing verified field, got %d", badRec.Code)
	}

	okReq := httptest.NewRequest(http.MethodPatch, "/api/v1/admin/businesses/00000000-0000-0000-0000-000000000001/verify", bytes.NewBufferString(`{"verified":true}`))
	okReq.Header.Set("Content-Type", "application/json")
	okRec := httptest.NewRecorder()
	r.ServeHTTP(okRec, okReq)
	if okRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", okRec.Code, okRec.Body.String())
	}
	if !svc.lastVerifyFlag || svc.lastVerifyID != "00000000-0000-0000-0000-000000000001" {
		t.Fatalf("unexpected verify call: id=%s verified=%v", svc.lastVerifyID, svc.lastVerifyFlag)
	}
}

func TestAdminHandlerListUsersForwardsFilters(t *testing.T) {
	svc := &fakeAdminService{
		userList: domain.AdminUserList{
			Items: []domain.AdminUserItem{
				{ID: "u-1", Name: "Nadia", Email: "nadia@example.com", Role: "umkm", EmailVerified: true},
			},
			Total: 1,
			Page:  1,
			Limit: 10,
		},
	}
	r := newAdminTestRouter(svc)

	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/users?role=umkm&verified=verified&q=nadia&page=1&limit=10", nil)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	var payload domain.AdminUserList
	if err := json.Unmarshal(rec.Body.Bytes(), &payload); err != nil {
		t.Fatalf("unmarshal response: %v", err)
	}
	if payload.Total != 1 || len(payload.Items) != 1 || svc.lastUserParams.Role != "umkm" {
		t.Fatalf("unexpected payload/params: %+v / %+v", payload, svc.lastUserParams)
	}
}
