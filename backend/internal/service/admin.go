package service

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/alfian/lumora/backend/internal/domain"
)

type AdminDB interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

type AdminService struct {
	db AdminDB
}

func NewAdminService(db AdminDB) *AdminService {
	return &AdminService{db: db}
}

func (s *AdminService) Overview(ctx context.Context) (domain.AdminOverview, error) {
	result := domain.AdminOverview{
		RegistrationGrowth: []domain.AdminGrowthPoint{},
		RecentBusinesses:   []domain.AdminRecentBusiness{},
	}
	if err := s.db.QueryRow(ctx, `
		SELECT
			COUNT(*) FILTER (WHERE role <> 'admin'),
			COUNT(*) FILTER (WHERE role = 'umkm'),
			COUNT(*) FILTER (WHERE role = 'mitra'),
			(SELECT COUNT(*) FROM businesses WHERE status <> 'archived'),
			(SELECT COUNT(*) FROM businesses WHERE status = 'published'),
			(SELECT COUNT(*) FROM businesses WHERE status = 'published' AND verified = false)
		FROM users`).Scan(
		&result.Metrics.TotalUsers,
		&result.Metrics.TotalUMKMUsers,
		&result.Metrics.TotalMitraUsers,
		&result.Metrics.TotalBusinesses,
		&result.Metrics.PublishedBusinesses,
		&result.Metrics.UnverifiedPublishedBusinesses,
	); err != nil {
		return domain.AdminOverview{}, fmt.Errorf("admin metrics: %w", err)
	}

	growthRows, err := s.db.Query(ctx, `
		SELECT date_trunc('month', created_at), COUNT(*)
		FROM businesses
		WHERE created_at >= date_trunc('month', now()) - interval '5 months'
		GROUP BY 1 ORDER BY 1`)
	if err != nil {
		return domain.AdminOverview{}, fmt.Errorf("admin growth: %w", err)
	}
	defer growthRows.Close()
	for growthRows.Next() {
		var point domain.AdminGrowthPoint
		if err := growthRows.Scan(&point.Month, &point.Count); err != nil {
			return domain.AdminOverview{}, fmt.Errorf("scan admin growth: %w", err)
		}
		result.RegistrationGrowth = append(result.RegistrationGrowth, point)
	}
	if err := growthRows.Err(); err != nil {
		return domain.AdminOverview{}, fmt.Errorf("iterate admin growth: %w", err)
	}

	recentRows, err := s.db.Query(ctx, `
		SELECT id::text, name, category, location, created_at, status, verified
		FROM businesses ORDER BY created_at DESC, id DESC LIMIT 10`)
	if err != nil {
		return domain.AdminOverview{}, fmt.Errorf("admin recent businesses: %w", err)
	}
	defer recentRows.Close()
	for recentRows.Next() {
		var business domain.AdminRecentBusiness
		if err := recentRows.Scan(&business.ID, &business.Name, &business.Category, &business.Location, &business.CreatedAt, &business.Status, &business.Verified); err != nil {
			return domain.AdminOverview{}, fmt.Errorf("scan admin recent business: %w", err)
		}
		result.RecentBusinesses = append(result.RecentBusinesses, business)
	}
	if err := recentRows.Err(); err != nil {
		return domain.AdminOverview{}, fmt.Errorf("iterate admin recent businesses: %w", err)
	}
	return result, nil
}

// ListBusinesses returns paginated business records for administrator review,
// applying all filters in SQL before LIMIT/OFFSET so totals and pages always match.
func (s *AdminService) ListBusinesses(ctx context.Context, p domain.AdminBusinessListParams) (domain.AdminBusinessList, error) {
	if p.Category != "" && !domain.ValidCategory(p.Category) {
		return domain.AdminBusinessList{}, domain.ErrInvalidCategory
	}

	status := strings.ToLower(strings.TrimSpace(p.Status))
	switch status {
	case "", "all", "active", "published", "draft", "archived":
	default:
		return domain.AdminBusinessList{}, domain.ErrInvalidParameter
	}

	verified := strings.ToLower(strings.TrimSpace(p.Verified))
	switch verified {
	case "", "all", "verified", "unverified":
	default:
		return domain.AdminBusinessList{}, domain.ErrInvalidParameter
	}

	storyFilter := strings.ToLower(strings.TrimSpace(p.StoryFilter))
	switch storyFilter {
	case "", "all", "with_story", "with_milestones":
	default:
		return domain.AdminBusinessList{}, domain.ErrInvalidParameter
	}

	page := p.Page
	if page < 1 {
		page = DefaultPage
	}
	limit := p.Limit
	if limit < 1 {
		limit = 10
	}
	if limit > MaxLimit {
		limit = MaxLimit
	}

	var conditions []string
	var args []any
	addArg := func(v any) string {
		args = append(args, v)
		return fmt.Sprintf("$%d", len(args))
	}

	switch status {
	case "", "active":
		conditions = append(conditions, "b.status <> 'archived'")
	case "all":
		// include draft, published, archived
	default:
		conditions = append(conditions, "b.status = "+addArg(status))
	}

	if p.Category != "" {
		conditions = append(conditions, "b.category = "+addArg(p.Category))
	}

	switch verified {
	case "verified":
		conditions = append(conditions, "b.verified = true")
	case "unverified":
		conditions = append(conditions, "b.verified = false")
	}

	q := strings.TrimSpace(p.Query)
	if q != "" {
		pattern := "%" + q + "%"
		ph := addArg(pattern)
		conditions = append(conditions, fmt.Sprintf("(b.name ILIKE %s OR b.location ILIKE %s OR b.category ILIKE %s OR b.owner_name ILIKE %s OR COALESCE(u.name, '') ILIKE %s)", ph, ph, ph, ph, ph))
	}

	seeking := strings.TrimSpace(p.Seeking)
	if seeking != "" && !strings.EqualFold(seeking, "all") {
		if strings.EqualFold(seeking, "has_seeking") {
			conditions = append(conditions, "COALESCE(array_length(b.seeking, 1), 0) > 0")
		} else {
			ph := addArg(strings.ToLower(seeking))
			conditions = append(conditions, fmt.Sprintf("EXISTS (SELECT 1 FROM unnest(COALESCE(b.seeking, ARRAY[]::text[])) AS s WHERE lower(trim(s)) = %s)", ph))
		}
	}

	switch storyFilter {
	case "with_story":
		conditions = append(conditions, "length(trim(COALESCE(b.story, ''))) > 0")
	case "with_milestones":
		conditions = append(conditions, "EXISTS (SELECT 1 FROM business_milestones bm WHERE bm.business_id = b.id)")
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = " WHERE " + strings.Join(conditions, " AND ")
	}

	countSQL := `SELECT COUNT(*) FROM businesses b LEFT JOIN users u ON u.id = b.owner_user_id` + whereClause
	var total int64
	if err := s.db.QueryRow(ctx, countSQL, args...).Scan(&total); err != nil {
		return domain.AdminBusinessList{}, fmt.Errorf("count admin businesses: %w", err)
	}

	list := domain.AdminBusinessList{
		Items: []domain.AdminBusinessItem{},
		Total: total,
		Page:  page,
		Limit: limit,
	}
	if total == 0 {
		return list, nil
	}

	limitPH := addArg(limit)
	offsetPH := addArg((page - 1) * limit)
	querySQL := fmt.Sprintf(`
		SELECT
			b.id::text,
			b.slug,
			b.name,
			b.category,
			b.location,
			b.description,
			b.story,
			b.cover_image,
			b.logo,
			b.founded_year,
			COALESCE(b.seeking, ARRAY[]::text[]),
			b.seeking_objective,
			b.owner_name,
			b.owner_role,
			COALESCE(u.email, ''),
			b.status,
			b.verified,
			(SELECT COUNT(*) FROM business_milestones bm WHERE bm.business_id = b.id),
			b.created_at,
			b.updated_at
		FROM businesses b
		LEFT JOIN users u ON u.id = b.owner_user_id
		%s
		ORDER BY b.created_at DESC, b.id DESC
		LIMIT %s OFFSET %s`, whereClause, limitPH, offsetPH)

	rows, err := s.db.Query(ctx, querySQL, args...)
	if err != nil {
		return domain.AdminBusinessList{}, fmt.Errorf("list admin businesses: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var item domain.AdminBusinessItem
		var foundedYear int32
		if err := rows.Scan(
			&item.ID,
			&item.Slug,
			&item.Name,
			&item.Category,
			&item.Location,
			&item.Description,
			&item.Story,
			&item.CoverImage,
			&item.Logo,
			&foundedYear,
			&item.Seeking,
			&item.SeekingObjective,
			&item.OwnerName,
			&item.OwnerRole,
			&item.OwnerEmail,
			&item.Status,
			&item.Verified,
			&item.MilestoneCount,
			&item.CreatedAt,
			&item.UpdatedAt,
		); err != nil {
			return domain.AdminBusinessList{}, fmt.Errorf("scan admin business: %w", err)
		}
		item.FoundedYear = int(foundedYear)
		if item.Seeking == nil {
			item.Seeking = []string{}
		}
		list.Items = append(list.Items, item)
	}
	if err := rows.Err(); err != nil {
		return domain.AdminBusinessList{}, fmt.Errorf("iterate admin businesses: %w", err)
	}

	return list, nil
}

// BusinessDetail loads full detail (including milestones and BMC) for any business
// regardless of publication status so administrators can inspect drafts and archived profiles.
func (s *AdminService) BusinessDetail(ctx context.Context, id string) (domain.AdminBusinessDetail, error) {
	parsedID, err := uuid.Parse(strings.TrimSpace(id))
	if err != nil {
		return domain.AdminBusinessDetail{}, domain.ErrInvalidParameter
	}
	businessID := parsedID.String()

	var detail domain.AdminBusinessDetail
	var foundedYear int32
	err = s.db.QueryRow(ctx, `
		SELECT
			b.id::text,
			b.slug,
			b.name,
			b.category,
			b.location,
			b.description,
			b.story,
			b.cover_image,
			b.logo,
			b.founded_year,
			COALESCE(b.seeking, ARRAY[]::text[]),
			b.seeking_objective,
			b.owner_name,
			b.owner_role,
			b.owner_bio,
			COALESCE(u.email, ''),
			b.status,
			b.verified,
			b.created_at,
			b.updated_at
		FROM businesses b
		LEFT JOIN users u ON u.id = b.owner_user_id
		WHERE b.id = $1`, businessID).Scan(
		&detail.ID,
		&detail.Slug,
		&detail.Name,
		&detail.Category,
		&detail.Location,
		&detail.Description,
		&detail.Story,
		&detail.CoverImage,
		&detail.Logo,
		&foundedYear,
		&detail.Seeking,
		&detail.SeekingObjective,
		&detail.OwnerName,
		&detail.OwnerRole,
		&detail.OwnerBio,
		&detail.OwnerEmail,
		&detail.Status,
		&detail.Verified,
		&detail.CreatedAt,
		&detail.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.AdminBusinessDetail{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.AdminBusinessDetail{}, fmt.Errorf("admin business detail: %w", err)
	}
	detail.FoundedYear = int(foundedYear)
	if detail.Seeking == nil {
		detail.Seeking = []string{}
	}
	detail.Milestones = []domain.Milestone{}
	detail.BMC = []domain.BmcEntry{}

	mRows, err := s.db.Query(ctx, `
		SELECT year, title, COALESCE(description, '')
		FROM business_milestones
		WHERE business_id = $1
		ORDER BY position ASC, year ASC`, businessID)
	if err != nil {
		return domain.AdminBusinessDetail{}, fmt.Errorf("admin business milestones: %w", err)
	}
	defer mRows.Close()
	for mRows.Next() {
		var m domain.Milestone
		var yr int32
		if err := mRows.Scan(&yr, &m.Title, &m.Description); err != nil {
			return domain.AdminBusinessDetail{}, fmt.Errorf("scan admin business milestone: %w", err)
		}
		m.Year = int(yr)
		detail.Milestones = append(detail.Milestones, m)
	}
	if err := mRows.Err(); err != nil {
		return domain.AdminBusinessDetail{}, fmt.Errorf("iterate admin business milestones: %w", err)
	}

	bRows, err := s.db.Query(ctx, `
		SELECT label, value
		FROM bmc_entries
		WHERE business_id = $1
		ORDER BY position ASC`, businessID)
	if err != nil {
		return domain.AdminBusinessDetail{}, fmt.Errorf("admin business bmc: %w", err)
	}
	defer bRows.Close()
	for bRows.Next() {
		var entry domain.BmcEntry
		if err := bRows.Scan(&entry.Label, &entry.Value); err != nil {
			return domain.AdminBusinessDetail{}, fmt.Errorf("scan admin business bmc: %w", err)
		}
		detail.BMC = append(detail.BMC, entry)
	}
	if err := bRows.Err(); err != nil {
		return domain.AdminBusinessDetail{}, fmt.Errorf("iterate admin business bmc: %w", err)
	}

	return detail, nil
}

// SetBusinessVerified updates only the verification flag of a business without
// altering its publication status, keeping verification and publication independent.
func (s *AdminService) SetBusinessVerified(ctx context.Context, id string, verified bool) (domain.AdminVerifyBusinessResult, error) {
	parsedID, err := uuid.Parse(strings.TrimSpace(id))
	if err != nil {
		return domain.AdminVerifyBusinessResult{}, domain.ErrInvalidParameter
	}

	var res domain.AdminVerifyBusinessResult
	err = s.db.QueryRow(ctx, `
		UPDATE businesses
		SET verified = $2, updated_at = now()
		WHERE id = $1
		RETURNING id::text, status, verified, updated_at`, parsedID.String(), verified).Scan(
		&res.ID,
		&res.Status,
		&res.Verified,
		&res.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.AdminVerifyBusinessResult{}, domain.ErrNotFound
	}
	if err != nil {
		return domain.AdminVerifyBusinessResult{}, fmt.Errorf("set business verified: %w", err)
	}
	return res, nil
}

// ListUsers returns a paginated directory of platform users for administrators
// without exposing password hashes or session tokens.
func (s *AdminService) ListUsers(ctx context.Context, p domain.AdminUserListParams) (domain.AdminUserList, error) {
	role := strings.ToLower(strings.TrimSpace(p.Role))
	switch role {
	case "", "all", "umkm", "mitra", "admin":
	default:
		return domain.AdminUserList{}, domain.ErrInvalidParameter
	}

	verified := strings.ToLower(strings.TrimSpace(p.Verified))
	switch verified {
	case "", "all", "verified", "unverified":
	default:
		return domain.AdminUserList{}, domain.ErrInvalidParameter
	}

	page := p.Page
	if page < 1 {
		page = DefaultPage
	}
	limit := p.Limit
	if limit < 1 {
		limit = 10
	}
	if limit > MaxLimit {
		limit = MaxLimit
	}

	var conditions []string
	var args []any
	addArg := func(v any) string {
		args = append(args, v)
		return fmt.Sprintf("$%d", len(args))
	}

	if role != "" && role != "all" {
		conditions = append(conditions, "u.role = "+addArg(role))
	}

	switch verified {
	case "verified":
		conditions = append(conditions, "u.email_verified_at IS NOT NULL")
	case "unverified":
		conditions = append(conditions, "u.email_verified_at IS NULL")
	}

	q := strings.TrimSpace(p.Query)
	if q != "" {
		ph := addArg("%" + q + "%")
		conditions = append(conditions, fmt.Sprintf("(u.name ILIKE %s OR u.email ILIKE %s)", ph, ph))
	}

	whereClause := ""
	if len(conditions) > 0 {
		whereClause = " WHERE " + strings.Join(conditions, " AND ")
	}

	var total int64
	if err := s.db.QueryRow(ctx, `SELECT COUNT(*) FROM users u`+whereClause, args...).Scan(&total); err != nil {
		return domain.AdminUserList{}, fmt.Errorf("count admin users: %w", err)
	}

	list := domain.AdminUserList{
		Items: []domain.AdminUserItem{},
		Total: total,
		Page:  page,
		Limit: limit,
	}
	if total == 0 {
		return list, nil
	}

	limitPH := addArg(limit)
	offsetPH := addArg((page - 1) * limit)
	querySQL := fmt.Sprintf(`
		SELECT
			u.id::text,
			u.name,
			u.email,
			u.role,
			(u.email_verified_at IS NOT NULL),
			(SELECT COUNT(*) FROM businesses b WHERE b.owner_user_id = u.id AND b.status <> 'archived'),
			EXISTS (SELECT 1 FROM partner_profiles pp WHERE pp.user_id = u.id),
			u.created_at
		FROM users u
		%s
		ORDER BY u.created_at DESC, u.id DESC
		LIMIT %s OFFSET %s`, whereClause, limitPH, offsetPH)

	rows, err := s.db.Query(ctx, querySQL, args...)
	if err != nil {
		return domain.AdminUserList{}, fmt.Errorf("list admin users: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var item domain.AdminUserItem
		if err := rows.Scan(
			&item.ID,
			&item.Name,
			&item.Email,
			&item.Role,
			&item.EmailVerified,
			&item.BusinessCount,
			&item.HasPartnerProfile,
			&item.CreatedAt,
		); err != nil {
			return domain.AdminUserList{}, fmt.Errorf("scan admin user: %w", err)
		}
		list.Items = append(list.Items, item)
	}
	if err := rows.Err(); err != nil {
		return domain.AdminUserList{}, fmt.Errorf("iterate admin users: %w", err)
	}

	return list, nil
}
