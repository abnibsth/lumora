package domain

import "time"

type AdminMetrics struct {
	TotalUsers                    int64 `json:"totalUsers"`
	TotalUMKMUsers                int64 `json:"totalUmkmUsers"`
	TotalMitraUsers               int64 `json:"totalMitraUsers"`
	TotalBusinesses               int64 `json:"totalBusinesses"`
	PublishedBusinesses           int64 `json:"publishedBusinesses"`
	UnverifiedPublishedBusinesses int64 `json:"unverifiedPublishedBusinesses"`
}

type AdminGrowthPoint struct {
	Month time.Time `json:"month"`
	Count int64     `json:"count"`
}

type AdminRecentBusiness struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Category  string    `json:"category"`
	Location  string    `json:"location"`
	CreatedAt time.Time `json:"createdAt"`
	Status    string    `json:"status"`
	Verified  bool      `json:"verified"`
}

type AdminOverview struct {
	Metrics            AdminMetrics          `json:"metrics"`
	RegistrationGrowth []AdminGrowthPoint    `json:"registrationGrowth"`
	RecentBusinesses   []AdminRecentBusiness `json:"recentBusinesses"`
}

type AdminBusinessListParams struct {
	Query       string
	Category    string
	Status      string
	Verified    string
	Seeking     string
	StoryFilter string
	Page        int
	Limit       int
}

type AdminBusinessItem struct {
	ID               string    `json:"id"`
	Slug             string    `json:"slug"`
	Name             string    `json:"name"`
	Category         string    `json:"category"`
	Location         string    `json:"location"`
	Description      string    `json:"description"`
	Story            string    `json:"story"`
	CoverImage       *string   `json:"coverImage,omitempty"`
	Logo             *string   `json:"logo,omitempty"`
	FoundedYear      int       `json:"foundedYear"`
	Seeking          []string  `json:"seeking"`
	SeekingObjective *string   `json:"seekingObjective,omitempty"`
	OwnerName        string    `json:"ownerName"`
	OwnerRole        string    `json:"ownerRole"`
	OwnerEmail       string    `json:"ownerEmail"`
	Status           string    `json:"status"`
	Verified         bool      `json:"verified"`
	MilestoneCount   int64     `json:"milestoneCount"`
	CreatedAt        time.Time `json:"createdAt"`
	UpdatedAt        time.Time `json:"updatedAt"`
}

type AdminBusinessList struct {
	Items []AdminBusinessItem `json:"items"`
	Total int64               `json:"total"`
	Page  int                 `json:"page"`
	Limit int                 `json:"limit"`
}

type AdminBusinessDetail struct {
	ID               string      `json:"id"`
	Slug             string      `json:"slug"`
	Name             string      `json:"name"`
	Category         string      `json:"category"`
	Location         string      `json:"location"`
	Description      string      `json:"description"`
	Story            string      `json:"story"`
	CoverImage       *string     `json:"coverImage,omitempty"`
	Logo             *string     `json:"logo,omitempty"`
	FoundedYear      int         `json:"foundedYear"`
	Seeking          []string    `json:"seeking"`
	SeekingObjective *string     `json:"seekingObjective,omitempty"`
	OwnerName        string      `json:"ownerName"`
	OwnerRole        string      `json:"ownerRole"`
	OwnerBio         string      `json:"ownerBio"`
	OwnerEmail       string      `json:"ownerEmail"`
	Status           string      `json:"status"`
	Verified         bool        `json:"verified"`
	Milestones       []Milestone `json:"milestones"`
	BMC              []BmcEntry  `json:"bmc"`
	CreatedAt        time.Time   `json:"createdAt"`
	UpdatedAt        time.Time   `json:"updatedAt"`
}

type AdminVerifyBusinessResult struct {
	ID        string    `json:"id"`
	Status    string    `json:"status"`
	Verified  bool      `json:"verified"`
	UpdatedAt time.Time `json:"updatedAt"`
}

type AdminUserListParams struct {
	Query    string
	Role     string
	Verified string
	Page     int
	Limit    int
}

type AdminUserItem struct {
	ID                string    `json:"id"`
	Name              string    `json:"name"`
	Email             string    `json:"email"`
	Role              string    `json:"role"`
	EmailVerified     bool      `json:"emailVerified"`
	BusinessCount     int64     `json:"businessCount"`
	HasPartnerProfile bool      `json:"hasPartnerProfile"`
	CreatedAt         time.Time `json:"createdAt"`
}

type AdminUserList struct {
	Items []AdminUserItem `json:"items"`
	Total int64           `json:"total"`
	Page  int             `json:"page"`
	Limit int             `json:"limit"`
}
