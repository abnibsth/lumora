package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/alfian/lumora/backend/internal/auth"
	"github.com/alfian/lumora/backend/internal/config"
	"github.com/alfian/lumora/backend/internal/domain"
	"github.com/alfian/lumora/backend/internal/logging"
	"github.com/alfian/lumora/backend/internal/store"
)

type seedAccount struct {
	Key        string
	Name       string
	Email      string
	Password   string
	Role       string
	DaysOffset int
}

type seedPartnerSetup struct {
	UserKey               string
	CompanyName           string
	PartnerType           string
	Location              string
	OperationalCoverage   string
	Description           string
	OfferedCollaborations []string
	ContactEmail          string
	ContactPhone          string
	ContactSocial         string
	TargetCategories      []string
	SearchRegion          string
	SeekingCollaborations []string
	SpecificNeeds         string
	QualificationCriteria string
}

// Seed inserts the complete relational demo dataset idempotently:
// accounts (admin, UMKM owners, mitra), 9 catalog businesses with ownership,
// partner profiles & preferences, bookmarks, 60 days of analytics events,
// collaboration requests, inbox conversations/messages, and notifications.
func main() {
	cfg, err := config.Load()
	if err != nil {
		logging.Fatal("config load failed", "err", err)
	}
	logging.Setup(cfg.AppEnv, cfg.LogLevel)
	ctx := context.Background()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		logging.Fatal("db pool failed", "err", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		logging.Fatal("db ping failed", "err", err)
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		logging.Fatal("begin tx failed", "err", err)
	}
	defer tx.Rollback(ctx)

	now := time.Now().UTC()

	// 1. Seed real verified accounts (Admin, UMKM owners, Mitra)
	userIDs := seedUsers(ctx, tx, now)

	// Map each catalog slug to its UMKM owner account, realistic creation age, and verification flag
	businessMeta := map[string]struct {
		ownerKey   string
		daysAgo    int
		verified   bool
		dailyScale int
	}{
		"kopi-ruang-senja": {ownerKey: "umkm-main", daysAgo: 12, verified: true, dailyScale: 7},
		"arunika-bakery":   {ownerKey: "umkm-main", daysAgo: 28, verified: true, dailyScale: 5},
		"nara-studio":      {ownerKey: "umkm-nara", daysAgo: 44, verified: true, dailyScale: 6},
		"kayu-rupa":        {ownerKey: "umkm-bagas", daysAgo: 58, verified: true, dailyScale: 4},
		"dapur-nusa":       {ownerKey: "umkm-yuni", daysAgo: 76, verified: true, dailyScale: 5},
		"sora-craft":       {ownerKey: "umkm-sari", daysAgo: 95, verified: true, dailyScale: 4},
		"tumbuh-toko":      {ownerKey: "umkm-dita", daysAgo: 112, verified: false, dailyScale: 3},
		"bengkel-sahabat":  {ownerKey: "umkm-agus", daysAgo: 128, verified: false, dailyScale: 3},
		"aksara-lokal":     {ownerKey: "umkm-mira", daysAgo: 145, verified: false, dailyScale: 4},
	}

	qtx := store.New(pool).WithTx(tx)

	// 2. Seed catalog businesses with real owners, milestones, and 9-block BMC
	inserted, skipped := 0, 0
	businessIDs := make(map[string]string, len(seedBusinesses))
	for _, business := range seedBusinesses {
		meta := businessMeta[business.Slug]
		ownerID := userIDs[meta.ownerKey]
		ownerUUID := toPgUUID(ownerID)
		createdAt := now.AddDate(0, 0, -meta.daysAgo)

		var existingID string
		err := tx.QueryRow(ctx, `SELECT id::text FROM businesses WHERE slug = $1`, business.Slug).Scan(&existingID)
		if err == nil && existingID != "" {
			// Upgrade previously ownerless seeded businesses cleanly without touching user edits
			_, _ = tx.Exec(ctx, `
				UPDATE businesses
				SET cover_image = $1,
				    owner_user_id = COALESCE(owner_user_id, $2::uuid),
				    verified = CASE WHEN owner_user_id IS NULL THEN $3 ELSE verified END,
				    created_at = CASE WHEN owner_user_id IS NULL THEN $4 ELSE created_at END
				WHERE slug = $5`,
				business.CoverImage, ownerID, meta.verified, createdAt, business.Slug)
			businessIDs[business.Slug] = existingID
			skipped++
			continue
		}
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			logging.Fatal("check slug failed", "slug", business.Slug, "err", err)
		}

		row, err := qtx.InsertBusiness(ctx, store.InsertBusinessParams{
			Slug:             business.Slug,
			OwnerUserID:      ownerUUID,
			Name:             business.Name,
			Category:         business.Category,
			Location:         business.Location,
			Description:      business.Description,
			Story:            business.Story,
			CoverImage:       strPtr(business.CoverImage),
			CoverPosition:    strPtr(business.CoverPosition),
			FoundedYear:      int32(business.FoundedYear),
			RevenueLabel:     strPtr(business.RevenueLabel),
			GrowthLabel:      strPtr(business.GrowthLabel),
			RevenueSeries:    business.RevenueSeries,
			Seeking:          business.Seeking,
			SeekingObjective: strPtr(business.SeekingObjective),
			OwnerName:        business.Owner.Name,
			OwnerRole:        business.Owner.Role,
			OwnerBio:         business.Owner.Bio,
			Status:           "published",
			Verified:         meta.verified,
		})
		if err != nil {
			logging.Fatal("insert business failed", "slug", business.Slug, "err", err)
		}

		bizIDStr := uuidFromPg(row.ID)
		businessIDs[business.Slug] = bizIDStr

		// Spread created_at over 5 months so Admin growth chart reflects organic history
		_, _ = tx.Exec(ctx, `UPDATE businesses SET created_at = $1, updated_at = $1 WHERE id = $2::uuid`, createdAt, bizIDStr)

		for position, milestone := range business.Milestones {
			if err := qtx.InsertMilestone(ctx, store.InsertMilestoneParams{
				BusinessID:  row.ID,
				Year:        int32(milestone.Year),
				Title:       milestone.Title,
				Description: strPtr(milestone.Description),
				Position:    int32(position),
			}); err != nil {
				logging.Fatal("insert milestone failed", "slug", business.Slug, "err", err)
			}
		}

		for position, entry := range business.BMC {
			if err := qtx.InsertBmcEntry(ctx, store.InsertBmcEntryParams{
				BusinessID: row.ID,
				Label:      entry.Label,
				Value:      entry.Value,
				Position:   int32(position),
			}); err != nil {
				logging.Fatal("insert bmc failed", "slug", business.Slug, "err", err)
			}
		}
		inserted++
	}

	// 3. Seed partner profiles & preferences
	partnerProfileIDs := seedPartners(ctx, tx, userIDs)

	// 4. Seed real bookmarks from mitra accounts
	seedBookmarks(ctx, tx, userIDs, businessIDs, now)

	// 5. Seed 60 days of realistic analytics events per business (only when empty)
	analyticsSeeded := 0
	for _, business := range seedBusinesses {
		bizID := businessIDs[business.Slug]
		if bizID == "" {
			continue
		}
		meta := businessMeta[business.Slug]
		if seedAnalyticsEvents(ctx, tx, bizID, business.Slug, meta.dailyScale, now) {
			analyticsSeeded++
		}
	}

	// 6. Seed realistic collaboration requests, inbox conversations, messages, and notifications
	seedCollaborationsAndInbox(ctx, tx, userIDs, businessIDs, partnerProfileIDs, now)

	if err := tx.Commit(ctx); err != nil {
		logging.Fatal("commit failed", "err", err)
	}

	slog.Info("seed selesai",
		"businesses_inserted", inserted,
		"businesses_skipped", skipped,
		"analytics_seeded", analyticsSeeded,
		"users_ready", len(userIDs),
	)
}

func seedUsers(ctx context.Context, tx pgx.Tx, now time.Time) map[string]string {
	accounts := []seedAccount{
		{Key: "admin", Name: "Tim Pengelola LUMORA", Email: "admin@lumora.id", Password: "LumoraAdmin2026!", Role: domain.RoleAdmin, DaysOffset: 160},
		{Key: "umkm-main", Name: "Raka Pradana", Email: "umkm@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 40},
		{Key: "umkm-nara", Name: "Nara Ayuningtyas", Email: "nara@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 50},
		{Key: "umkm-bagas", Name: "Bagas Wicaksono", Email: "bagas@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 65},
		{Key: "umkm-yuni", Name: "Yuni Kartika", Email: "yuni@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 80},
		{Key: "umkm-sari", Name: "Putu Sari", Email: "sari@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 100},
		{Key: "umkm-dita", Name: "Dita Maharani", Email: "dita@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 118},
		{Key: "umkm-agus", Name: "Agus Setiawan", Email: "agus@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 132},
		{Key: "umkm-mira", Name: "Mira Anindya", Email: "mira@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleUMKM, DaysOffset: 150},
		{Key: "mitra-main", Name: "Budi Santoso", Email: "mitra@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleMitra, DaysOffset: 35},
		{Key: "mitra-karya", Name: "Sinta Wijaya", Email: "mitra.karya@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleMitra, DaysOffset: 55},
		{Key: "mitra-kriya", Name: "Dimas Pratama", Email: "mitra.kriya@lumora.id", Password: "LumoraDemo2026!", Role: domain.RoleMitra, DaysOffset: 85},
	}

	userIDs := make(map[string]string, len(accounts))
	// Cache password hashes by plaintext so Argon2id runs only twice instead of 12 times
	hashCache := make(map[string]string, 2)

	for _, acc := range accounts {
		var existingID string
		err := tx.QueryRow(ctx, `SELECT id::text FROM users WHERE email = $1`, acc.Email).Scan(&existingID)
		if err == nil && existingID != "" {
			userIDs[acc.Key] = existingID
			continue
		}
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			logging.Fatal("check seed user failed", "email", acc.Email, "err", err)
		}

		hash, ok := hashCache[acc.Password]
		if !ok {
			hash, err = auth.HashPassword(acc.Password)
			if err != nil {
				logging.Fatal("hash seed password failed", "err", err)
			}
			hashCache[acc.Password] = hash
		}

		createdAt := now.AddDate(0, 0, -acc.DaysOffset)
		var id string
		err = tx.QueryRow(ctx, `
			INSERT INTO users (name, email, password_hash, role, email_verified_at, created_at)
			VALUES ($1, $2, $3, $4, $5, $5)
			RETURNING id::text`,
			acc.Name, acc.Email, hash, acc.Role, createdAt,
		).Scan(&id)
		if err != nil {
			logging.Fatal("insert seed user failed", "email", acc.Email, "err", err)
		}
		userIDs[acc.Key] = id
	}

	return userIDs
}

func seedPartners(ctx context.Context, tx pgx.Tx, userIDs map[string]string) map[string]string {
	setups := []seedPartnerSetup{
		{
			UserKey:               "mitra-main",
			CompanyName:           "PT Nusantara Distribusi Pangan",
			PartnerType:           "Distributor",
			Location:              "Bandung",
			OperationalCoverage:   "Jawa Barat & Jabodetabek",
			Description:           "Jaringan distribusi rantai dingin dan bahan baku F&B yang bermitra dengan kedai kopi independen, bakery artisan, dan UMKM kuliner lokal.",
			OfferedCollaborations: []string{"BUSINESS_EXPANSION", "PRODUCT_DISTRIBUTION", "RETAIL_CONSIGNMENT"},
			ContactEmail:          "kemitraan@nusantarapangan.co.id",
			ContactPhone:          "+62 812-2345-6780",
			ContactSocial:         "https://linkedin.com/company/nusantara-distribusi-pangan",
			TargetCategories:      []string{"F&B", "Retail", "Kreatif"},
			SearchRegion:          "Bandung",
			SeekingCollaborations: []string{"BUSINESS_EXPANSION", "PRODUCT_DISTRIBUTION", "RETAIL_CONSIGNMENT"},
			SpecificNeeds:         "Mencari UMKM F&B dan ritel lokal dengan kapasitas produksi stabil untuk perluasan cabang dan titip jual.",
			QualificationCriteria: "Memiliki cerita usaha jelas, pelanggan berulang minimal 1 tahun, dan Business Model Canvas terstruktur.",
		},
		{
			UserKey:               "mitra-karya",
			CompanyName:           "Karya Ventura Lokal",
			PartnerType:           "Investor potensial",
			Location:              "Jakarta",
			OperationalCoverage:   "Jawa & Bali",
			Description:           "Kelompok pendamping dan pemodal tahap awal untuk UMKM kreatif, kuliner, dan fesyen berkelanjutan di Indonesia.",
			OfferedCollaborations: []string{"BUSINESS_EXPANSION", "OPERATIONAL_MENTORING", "MARKETING_CO_BRANDING"},
			ContactEmail:          "halo@karyaventuralokal.id",
			ContactPhone:          "+62 811-9876-5432",
			ContactSocial:         "https://instagram.com/karyaventuralokal",
			TargetCategories:      []string{"F&B", "Fashion", "Kreatif"},
			SearchRegion:          "Jakarta",
			SeekingCollaborations: []string{"BUSINESS_EXPANSION", "PRODUCTION_PARTNERSHIP", "OPERATIONAL_MENTORING"},
			SpecificNeeds:         "Pendampingan ekspansi gerai kedua dan penguatan manajemen operasional UMKM.",
			QualificationCriteria: "Usaha berjalan minimal 2 tahun dengan pertumbuhan organik positif.",
		},
		{
			UserKey:               "mitra-kriya",
			CompanyName:           "Galeri Ritel Nusantara",
			PartnerType:           "Retailer / Reseller",
			Location:              "Surabaya",
			OperationalCoverage:   "Jawa Timur, Yogyakarta & Bali",
			Description:           "Kurator gerai konsep lokal yang menghadirkan produk kriya, pangan artisan, dan busana karya perajin Indonesia.",
			OfferedCollaborations: []string{"RETAIL_CONSIGNMENT", "PRODUCT_DISTRIBUTION", "MARKETING_CO_BRANDING"},
			ContactEmail:          "kurasi@galeriritelnusantara.id",
			ContactPhone:          "+62 813-4567-8910",
			ContactSocial:         "https://instagram.com/galeriritelnusantara",
			TargetCategories:      []string{"Kreatif", "F&B", "Fashion"},
			SearchRegion:          "Surabaya",
			SeekingCollaborations: []string{"RETAIL_CONSIGNMENT", "PRODUCT_DISTRIBUTION"},
			SpecificNeeds:         "Produk lokal berkarakter kuat untuk ditempatkan di 4 gerai kurasi di Surabaya dan Bali.",
			QualificationCriteria: "Kualitas produk konsisten, kemasan siap pajang, dan jadwal pengiriman terukur.",
		},
	}

	profileIDs := make(map[string]string, len(setups))
	for _, s := range setups {
		uID := userIDs[s.UserKey]
		if uID == "" {
			continue
		}

		var profileID string
		err := tx.QueryRow(ctx, `SELECT id::text FROM partner_profiles WHERE user_id = $1::uuid`, uID).Scan(&profileID)
		if errors.Is(err, pgx.ErrNoRows) {
			err = tx.QueryRow(ctx, `
				INSERT INTO partner_profiles (
					user_id, company_name, partner_type, logo, location, operational_coverage,
					description, offered_collaborations, contact_email, contact_phone,
					contact_social, share_contact, updated_at
				)
				VALUES ($1::uuid, $2, $3, '', $4, $5, $6, $7, $8, $9, $10, true, now())
				RETURNING id::text`,
				uID, s.CompanyName, s.PartnerType, s.Location, s.OperationalCoverage,
				s.Description, s.OfferedCollaborations, s.ContactEmail, s.ContactPhone, s.ContactSocial,
			).Scan(&profileID)
			if err != nil {
				logging.Fatal("insert partner profile failed", "user", s.UserKey, "err", err)
			}
		} else if err != nil {
			logging.Fatal("check partner profile failed", "user", s.UserKey, "err", err)
		}
		profileIDs[s.UserKey] = profileID

		var prefExists bool
		_ = tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM partner_preferences WHERE user_id = $1::uuid)`, uID).Scan(&prefExists)
		if !prefExists {
			_, err = tx.Exec(ctx, `
				INSERT INTO partner_preferences (
					user_id, partner_profile_id, target_categories, search_region,
					strict_region_match, seeking_collaborations, specific_needs,
					qualification_criteria, updated_at
				)
				VALUES ($1::uuid, $2::uuid, $3, $4, false, $5, $6, $7, now())`,
				uID, profileID, s.TargetCategories, s.SearchRegion,
				s.SeekingCollaborations, s.SpecificNeeds, s.QualificationCriteria,
			)
			if err != nil {
				logging.Fatal("insert partner preferences failed", "user", s.UserKey, "err", err)
			}
		}
	}

	return profileIDs
}

func seedBookmarks(ctx context.Context, tx pgx.Tx, userIDs, businessIDs map[string]string, now time.Time) {
	pairs := []struct {
		userKey string
		slug    string
		daysAgo int
	}{
		{"mitra-main", "kopi-ruang-senja", 4},
		{"mitra-main", "arunika-bakery", 9},
		{"mitra-main", "dapur-nusa", 14},
		{"mitra-karya", "kopi-ruang-senja", 6},
		{"mitra-karya", "nara-studio", 11},
		{"mitra-karya", "kayu-rupa", 18},
		{"mitra-kriya", "kopi-ruang-senja", 8},
		{"mitra-kriya", "arunika-bakery", 12},
		{"mitra-kriya", "sora-craft", 20},
		{"mitra-kriya", "aksara-lokal", 25},
		{"umkm-nara", "kopi-ruang-senja", 15},
		{"umkm-bagas", "kopi-ruang-senja", 21},
		{"umkm-yuni", "arunika-bakery", 19},
	}

	for _, p := range pairs {
		uID := userIDs[p.userKey]
		bID := businessIDs[p.slug]
		if uID == "" || bID == "" {
			continue
		}
		ts := now.AddDate(0, 0, -p.daysAgo)
		_, _ = tx.Exec(ctx, `
			INSERT INTO bookmarks (user_id, business_id, created_at)
			VALUES ($1::uuid, $2::uuid, $3)
			ON CONFLICT DO NOTHING`,
			uID, bID, ts)
	}
}

func seedAnalyticsEvents(ctx context.Context, tx pgx.Tx, bizID, slug string, dailyScale int, now time.Time) bool {
	var existingCount int64
	_ = tx.QueryRow(ctx, `SELECT count(*) FROM business_analytics_events WHERE business_id = $1::uuid`, bizID).Scan(&existingCount)
	if existingCount > 0 {
		return false
	}

	sources := []string{
		domain.AnalyticsSourceExplore,
		domain.AnalyticsSourceExplore,
		domain.AnalyticsSourceExplore,
		domain.AnalyticsSourceExplore,
		domain.AnalyticsSourceSearch,
		domain.AnalyticsSourceSearch,
		domain.AnalyticsSourceSearch,
		domain.AnalyticsSourceMatching,
		domain.AnalyticsSourceMatching,
		domain.AnalyticsSourceDirect,
	}

	// Deterministic 60-day history: prior 30 days slightly lower than recent 30 days
	// so period-over-period growth deltas reflect realistic traction.
	for daysAgo := 59; daysAgo >= 0; daysAgo-- {
		dayBase := now.AddDate(0, 0, -daysAgo)
		wave := (daysAgo*7 + len(slug)*3) % 5
		views := dailyScale/2 + wave
		if daysAgo < 30 {
			views += 2 // realistic growth in the active 30d window
		}
		if views < 1 {
			views = 1
		}

		impressions := views*3 + (daysAgo % 3)

		// Catalog impressions
		for i := 0; i < impressions; i++ {
			srcIdx := (daysAgo + i) % len(sources)
			src := sources[srcIdx]
			vh := fmt.Sprintf("imp-%s-%02d-%02d", slug[:minInt(6, len(slug))], daysAgo, i)
			minutes := i*17 + 5
			ts := dayBase.Add(-time.Duration(minutes) * time.Minute)
			_, _ = tx.Exec(ctx, `
				INSERT INTO business_analytics_events (business_id, event_type, source, visitor_hash, created_at)
				VALUES ($1::uuid, 'catalog_impression', $2, $3, $4)`,
				bizID, src, vh, ts)
		}

		// Profile views (with realistic repeat visitors so uniqueVisitors < views)
		for v := 0; v < views; v++ {
			srcIdx := (daysAgo*3 + v) % len(sources)
			src := sources[srcIdx]
			visitorBucket := v
			if v > 2 && v%3 == 0 {
				visitorBucket = v - 1
			}
			vh := fmt.Sprintf("vis-%s-%02d-%02d", slug[:minInt(6, len(slug))], daysAgo, visitorBucket)
			minutes := v*29 + 10
			ts := dayBase.Add(-time.Duration(minutes) * time.Minute)
			_, _ = tx.Exec(ctx, `
				INSERT INTO business_analytics_events (business_id, event_type, source, visitor_hash, created_at)
				VALUES ($1::uuid, 'view', $2, $3, $4)`,
				bizID, src, vh, ts)
		}

		// Contact clicks (~15% of active days)
		if daysAgo%3 == 0 {
			vh := fmt.Sprintf("clk-%s-%02d", slug[:minInt(6, len(slug))], daysAgo)
			ts := dayBase.Add(-45 * time.Minute)
			_, _ = tx.Exec(ctx, `
				INSERT INTO business_analytics_events (business_id, event_type, source, visitor_hash, created_at)
				VALUES ($1::uuid, 'contact_click', 'explore', $2, $3)`,
				bizID, vh, ts)
		}
	}

	return true
}

func seedCollaborationsAndInbox(ctx context.Context, tx pgx.Tx, userIDs, businessIDs, partnerProfileIDs map[string]string, now time.Time) {
	umkmMain := userIDs["umkm-main"]
	mitraMain := userIDs["mitra-main"]
	mitraKarya := userIDs["mitra-karya"]
	mitraKriya := userIDs["mitra-kriya"]
	kopiBiz := businessIDs["kopi-ruang-senja"]
	bakeryBiz := businessIDs["arunika-bakery"]

	if umkmMain == "" || mitraMain == "" || kopiBiz == "" {
		return
	}

	var existingCollabs int64
	_ = tx.QueryRow(ctx, `SELECT count(*) FROM collaboration_requests WHERE business_id = $1::uuid`, kopiBiz).Scan(&existingCollabs)
	if existingCollabs > 0 {
		return
	}

	// 1. Active In-Progress Collaboration + Unlocked Inbox Conversation (PT Nusantara Distribusi Pangan -> Kopi Ruang Senja)
	t1Created := now.AddDate(0, 0, -10)
	t1Accepted := now.AddDate(0, 0, -8)
	t1Started := now.AddDate(0, 0, -5)
	var req1ID string
	err := tx.QueryRow(ctx, `
		INSERT INTO collaboration_requests (
			sender_user_id, sender_role, receiver_user_id, receiver_role,
			business_id, partner_profile_id, direction, collaboration_type,
			title, message, proposal_detail, status, responded_at, expires_at, created_at, updated_at
		)
		VALUES ($1::uuid, 'mitra', $2::uuid, 'umkm', $3::uuid, $4::uuid, 'partner_to_umkm', 'BUSINESS_EXPANSION',
		        $5, $6, $7, 'in_progress', $8, $9, $10, $11)
		RETURNING id::text`,
		mitraMain, umkmMain, kopiBiz, partnerProfileIDs["mitra-main"],
		"Kemitraan Ekspansi Cabang Kedua & Pasokan Biji Kopi Bandung",
		"Halo tim Kopi Ruang Senja, kami tertarik mendukung rencana pembukaan cabang kedua di Bandung melalui dukungan rantai pasok harian dan titik distribusi kemasan kopi siap seduh.",
		"Ruang lingkup penjajakan: (1) pasokan biji kopi dan susu segar terjadwal dengan termin fleksibel 14 hari, (2) dukungan titik distribusi produk literan di 6 gerai mitra wilayah Bandung Raya.",
		t1Accepted, now.AddDate(0, 0, 20), t1Created, t1Started,
	).Scan(&req1ID)
	if err != nil {
		logging.Fatal("insert seed collaboration 1 failed", "err", err)
	}

	_, _ = tx.Exec(ctx, `
		INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason, created_at)
		VALUES
			($1::uuid, $2::uuid, '', 'pending', 'Pengajuan kolaborasi dikirimkan', $4),
			($1::uuid, $3::uuid, 'pending', 'accepted', 'Pengajuan kolaborasi diterima oleh pemilik usaha', $5),
			($1::uuid, $3::uuid, 'accepted', 'in_progress', 'Tahap uji coba pasokan dan survei lokasi cabang kedua dimulai', $6)`,
		req1ID, mitraMain, umkmMain, t1Created, t1Accepted, t1Started)

	var conv1ID string
	err = tx.QueryRow(ctx, `
		INSERT INTO conversations (collaboration_request_id, business_id, partner_user_id, umkm_user_id, created_at, updated_at)
		VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6)
		RETURNING id::text`, req1ID, kopiBiz, mitraMain, umkmMain, t1Accepted, now.Add(-6 * time.Hour)).Scan(&conv1ID)
	if err != nil {
		logging.Fatal("insert seed conversation 1 failed", "err", err)
	}

	_, _ = tx.Exec(ctx, `
		UPDATE collaboration_requests SET conversation_id = $1::uuid WHERE id = $2::uuid`,
		conv1ID, req1ID)

	_, _ = tx.Exec(ctx, `
		INSERT INTO conversation_participants (conversation_id, user_id)
		VALUES ($1::uuid, $2::uuid), ($1::uuid, $3::uuid)
		ON CONFLICT DO NOTHING`, conv1ID, mitraMain, umkmMain)

	_, _ = tx.Exec(ctx, `
		INSERT INTO messages (conversation_id, sender_id, content, created_at)
		VALUES
			($1::uuid, $3::uuid, 'Halo Pak Budi, terima kasih atas pengajuannya. Kami sudah menyetujui kolaborasi ini dan siap berdiskusi mengenai jadwal pasokan untuk cabang kedua di Bandung.', $4),
			($1::uuid, $2::uuid, 'Terima kasih kembali Pak Raka! Kami sudah meninjau Business Model Canvas dan milestone Kopi Ruang Senja. Apakah memungkinkan kita jadwalkan kunjungan survei lokasi minggu ini?', $5),
			($1::uuid, $3::uuid, 'Bisa sekali, hari Kamis pukul 14.00 di kedai utama kami sangat cocok. Sekalian kami siapkan sampel menu kopi literan untuk ditinjau tim distribusi.', $6),
			($1::uuid, $2::uuid, 'Siap Pak Raka, jadwal Kamis pukul 14.00 sudah kami catat. Sampai bertemu di kedai!', $7)`,
		conv1ID, mitraMain, umkmMain,
		t1Accepted.Add(30 * time.Minute),
		t1Accepted.Add(4 * time.Hour),
		now.Add(-18 * time.Hour),
		now.Add(-6 * time.Hour),
	)

	// 2. Pending Collaboration Request (Karya Ventura Lokal -> Kopi Ruang Senja) — ready to accept live during demo
	if mitraKarya != "" && partnerProfileIDs["mitra-karya"] != "" {
		t2Created := now.AddDate(0, 0, -2)
		var req2ID string
		err = tx.QueryRow(ctx, `
			INSERT INTO collaboration_requests (
				sender_user_id, sender_role, receiver_user_id, receiver_role,
				business_id, partner_profile_id, direction, collaboration_type,
				title, message, proposal_detail, status, expires_at, created_at, updated_at
			)
			VALUES ($1::uuid, 'mitra', $2::uuid, 'umkm', $3::uuid, $4::uuid, 'partner_to_umkm', 'OPERATIONAL_MENTORING',
			        $5, $6, $7, 'pending', $8, $9, $9)
			RETURNING id::text`,
			mitraKarya, umkmMain, kopiBiz, partnerProfileIDs["mitra-karya"],
			"Pendampingan Skalabilitas Operasional & Persiapan Cabang Kedua",
			"Halo Pak Raka, kami dari Karya Ventura Lokal melihat pertumbuhan Kopi Ruang Senja (+23% dalam 6 bulan). Kami ingin menawarkan program pendampingan standar operasional gerai dan pembukuan multi-cabang.",
			"Durasi program pendampingan 3 bulan mencakup penyusunan SOP barista, proyeksi arus kas cabang kedua, serta sesi evaluasi bulanan tanpa biaya konsultasi awal.",
			now.AddDate(0, 0, 28), t2Created,
		).Scan(&req2ID)
		if err == nil && req2ID != "" {
			_, _ = tx.Exec(ctx, `
				INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason, created_at)
				VALUES ($1::uuid, $2::uuid, '', 'pending', 'Pengajuan kolaborasi dikirimkan', $3)`,
				req2ID, mitraKarya, t2Created)

			_, _ = tx.Exec(ctx, `
				INSERT INTO notifications (recipient_user_id, actor_user_id, type, title, body, target_type, target_id, created_at)
				VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8)`,
				umkmMain, mitraKarya, domain.NotifTypeCollabCreated,
				"Pengajuan Kolaborasi Baru",
				"Sinta Wijaya (Karya Ventura Lokal) mengirimkan pengajuan kolaborasi: \"Pendampingan Skalabilitas Operasional & Persiapan Cabang Kedua\"",
				domain.NotifTargetCollab, req2ID, t2Created)
		}
	}

	// 3. Completed Collaboration (Galeri Ritel Nusantara -> Arunika Bakery) — populates Riwayat Kemitraan
	if mitraKriya != "" && bakeryBiz != "" && partnerProfileIDs["mitra-kriya"] != "" {
		t3Created := now.AddDate(0, 0, -24)
		t3Accepted := now.AddDate(0, 0, -22)
		t3Started := now.AddDate(0, 0, -18)
		t3Completed := now.AddDate(0, 0, -4)
		var req3ID string
		err = tx.QueryRow(ctx, `
			INSERT INTO collaboration_requests (
				sender_user_id, sender_role, receiver_user_id, receiver_role,
				business_id, partner_profile_id, direction, collaboration_type,
				title, message, proposal_detail, status, responded_at, expires_at, created_at, updated_at
			)
			VALUES ($1::uuid, 'mitra', $2::uuid, 'umkm', $3::uuid, $4::uuid, 'partner_to_umkm', 'RETAIL_CONSIGNMENT',
			        $5, $6, $7, 'completed', $8, $9, $10, $11)
			RETURNING id::text`,
			mitraKriya, umkmMain, bakeryBiz, partnerProfileIDs["mitra-kriya"],
			"Program Titip Jual Roti Artisan Batch Pagi di Gerai Kurasi",
			"Kami ingin mengajak Arunika Bakery bergabung pada program titip jual akhir pekan di jaringan gerai konsep kami.",
			"Pengiriman 60 paket roti artisan setiap Jumat–Minggu dengan pelaporan penjualan transparan mingguan.",
			t3Accepted, now.AddDate(0, 0, 6), t3Created, t3Completed,
		).Scan(&req3ID)
		if err == nil && req3ID != "" {
			_, _ = tx.Exec(ctx, `
				INSERT INTO collaboration_request_events (request_id, actor_user_id, from_status, to_status, reason, created_at)
				VALUES
					($1::uuid, $2::uuid, '', 'pending', 'Pengajuan kolaborasi dikirimkan', $4),
					($1::uuid, $3::uuid, 'pending', 'accepted', 'Pengajuan titip jual diterima', $5),
					($1::uuid, $3::uuid, 'accepted', 'in_progress', 'Pengiriman batch perdana dimulai', $6),
					($1::uuid, $3::uuid, 'in_progress', 'completed', 'Batch uji coba selesai dengan tingkat terjual 96%', $7)`,
				req3ID, mitraKriya, umkmMain, t3Created, t3Accepted, t3Started, t3Completed)
		}
	}

	// Unread message notification for UMKM & Mitra
	_, _ = tx.Exec(ctx, `
		INSERT INTO notifications (recipient_user_id, actor_user_id, type, title, body, target_type, target_id, created_at)
		VALUES
			($1::uuid, $2::uuid, $3, 'Pesan Baru dari Budi Santoso', 'Siap Pak Raka, jadwal Kamis pukul 14.00 sudah kami catat. Sampai bertemu di kedai!', $4, $5, $6),
			($2::uuid, $1::uuid, $7, 'Kolaborasi Sedang Berjalan', 'Tahap uji coba pasokan dengan Kopi Ruang Senja telah aktif dan percakapan Inbox terbuka.', $4, $5, $8)`,
		umkmMain, mitraMain,
		domain.NotifTypeNewMessage, domain.NotifTargetConversation, conv1ID, now.Add(-6 * time.Hour),
		domain.NotifTypeCollabStarted, t1Started,
	)
}

func toPgUUID(raw string) pgtype.UUID {
	parsed, err := uuid.Parse(raw)
	if err != nil {
		return pgtype.UUID{}
	}
	return pgtype.UUID{Bytes: parsed, Valid: true}
}

func uuidFromPg(id pgtype.UUID) string {
	if !id.Valid {
		return ""
	}
	return uuid.UUID(id.Bytes).String()
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

// strPtr maps an empty string to SQL NULL so optional columns stay optional.
func strPtr(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}
