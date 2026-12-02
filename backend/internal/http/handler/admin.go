package handler

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"

	"github.com/alfian/lumora/backend/internal/domain"
)

type AdminService interface {
	Overview(ctx context.Context) (domain.AdminOverview, error)
	ListBusinesses(ctx context.Context, p domain.AdminBusinessListParams) (domain.AdminBusinessList, error)
	BusinessDetail(ctx context.Context, id string) (domain.AdminBusinessDetail, error)
	SetBusinessVerified(ctx context.Context, id string, verified bool) (domain.AdminVerifyBusinessResult, error)
	ListUsers(ctx context.Context, p domain.AdminUserListParams) (domain.AdminUserList, error)
}

type AdminHandler struct {
	svc AdminService
}

func NewAdminHandler(svc AdminService) *AdminHandler {
	return &AdminHandler{svc: svc}
}

func (h *AdminHandler) Overview(c *gin.Context) {
	overview, err := h.svc.Overview(c.Request.Context())
	if err != nil {
		slog.Error("admin overview failed", "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
		return
	}
	c.JSON(http.StatusOK, overview)
}

func (h *AdminHandler) ListBusinesses(c *gin.Context) {
	page, limit, ok := paginationParams(c)
	if !ok {
		return
	}

	result, err := h.svc.ListBusinesses(c.Request.Context(), domain.AdminBusinessListParams{
		Query:       strings.TrimSpace(c.Query("q")),
		Category:    strings.TrimSpace(c.Query("category")),
		Status:      strings.TrimSpace(c.Query("status")),
		Verified:    strings.TrimSpace(c.Query("verified")),
		Seeking:     strings.TrimSpace(c.Query("seeking")),
		StoryFilter: strings.TrimSpace(c.Query("storyFilter")),
		Page:        page,
		Limit:       limit,
	})
	switch {
	case errors.Is(err, domain.ErrInvalidCategory):
		writeError(c, http.StatusBadRequest, "invalid_category",
			fmt.Sprintf("category harus salah satu dari: %s", strings.Join(domain.Categories, ", ")))
	case errors.Is(err, domain.ErrInvalidParameter):
		writeError(c, http.StatusBadRequest, "invalid_parameter", "Parameter filter tidak valid.")
	case err != nil:
		slog.Error("admin list businesses failed", "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, result)
	}
}

func (h *AdminHandler) BusinessDetail(c *gin.Context) {
	detail, err := h.svc.BusinessDetail(c.Request.Context(), strings.TrimSpace(c.Param("id")))
	switch {
	case errors.Is(err, domain.ErrInvalidParameter):
		writeError(c, http.StatusBadRequest, "invalid_parameter", "ID bisnis tidak valid.")
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Profil bisnis tidak ditemukan.")
	case err != nil:
		slog.Error("admin business detail failed", "business_id", c.Param("id"), "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, detail)
	}
}

type adminVerifyBusinessInput struct {
	Verified *bool `json:"verified"`
}

func (h *AdminHandler) SetBusinessVerified(c *gin.Context) {
	var body adminVerifyBusinessInput
	if err := c.ShouldBindJSON(&body); err != nil || body.Verified == nil {
		writeError(c, http.StatusBadRequest, "invalid_body", "Field verified (boolean) wajib diisi.")
		return
	}

	result, err := h.svc.SetBusinessVerified(c.Request.Context(), strings.TrimSpace(c.Param("id")), *body.Verified)
	switch {
	case errors.Is(err, domain.ErrInvalidParameter):
		writeError(c, http.StatusBadRequest, "invalid_parameter", "ID bisnis tidak valid.")
	case errors.Is(err, domain.ErrNotFound):
		writeError(c, http.StatusNotFound, "not_found", "Profil bisnis tidak ditemukan.")
	case err != nil:
		slog.Error("admin verify business failed", "business_id", c.Param("id"), "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, result)
	}
}

func (h *AdminHandler) ListUsers(c *gin.Context) {
	page, limit, ok := paginationParams(c)
	if !ok {
		return
	}

	result, err := h.svc.ListUsers(c.Request.Context(), domain.AdminUserListParams{
		Query:    strings.TrimSpace(c.Query("q")),
		Role:     strings.TrimSpace(c.Query("role")),
		Verified: strings.TrimSpace(c.Query("verified")),
		Page:     page,
		Limit:    limit,
	})
	switch {
	case errors.Is(err, domain.ErrInvalidParameter):
		writeError(c, http.StatusBadRequest, "invalid_parameter", "Parameter filter pengguna tidak valid.")
	case err != nil:
		slog.Error("admin list users failed", "err", err)
		writeError(c, http.StatusInternalServerError, "internal_error", "Terjadi kesalahan pada server.")
	default:
		c.JSON(http.StatusOK, result)
	}
}
