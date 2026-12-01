package domain

import (
	"fmt"
	"strings"
	"time"
)

const (
	CollabStatusPending    = "pending"
	CollabStatusAccepted   = "accepted"
	CollabStatusInProgress = "in_progress"
	CollabStatusCompleted  = "completed"
	CollabStatusRejected   = "rejected"
	CollabStatusWithdrawn  = "withdrawn"
	CollabStatusCancelled  = "cancelled"
	CollabStatusExpired    = "expired"

	CollabDirectionPartnerToUMKM = "partner_to_umkm"
	CollabDirectionUMKMToPartner = "umkm_to_partner"

	MessageTypeText        = "text"
	MessageTypeCollabEvent = "collaboration_event"
	MessageTypeSystem      = "system"
)

func ValidCollabStatus(status string) bool {
	switch status {
	case CollabStatusPending, CollabStatusAccepted, CollabStatusInProgress, CollabStatusCompleted,
		CollabStatusRejected, CollabStatusWithdrawn, CollabStatusCancelled, CollabStatusExpired:
		return true
	default:
		return false
	}
}

func ValidCollabDirection(dir string) bool {
	return dir == CollabDirectionPartnerToUMKM || dir == CollabDirectionUMKMToPartner
}

func ValidReportReason(reason string) bool {
	switch reason {
	case "spam", "harassment", "fraud", "inappropriate", "other":
		return true
	default:
		return false
	}
}

// CollaborationRequest represents a formal partnership request between Mitra and UMKM.
type CollaborationRequest struct {
	ID                     string     `json:"id"`
	SenderUserID           string     `json:"senderUserId"`
	SenderName             string     `json:"senderName"`
	SenderRole             string     `json:"senderRole"`
	ReceiverUserID         string     `json:"receiverUserId"`
	ReceiverName           string     `json:"receiverName"`
	ReceiverRole           string     `json:"receiverRole"`
	BusinessID             string     `json:"businessId,omitempty"`
	BusinessName           string     `json:"businessName,omitempty"`
	BusinessSlug           string     `json:"businessSlug,omitempty"`
	BusinessCategory       string     `json:"businessCategory,omitempty"`
	BusinessLocation       string     `json:"businessLocation,omitempty"`
	BusinessCoverImage     string     `json:"businessCoverImage,omitempty"`
	PartnerProfileID       string     `json:"partnerProfileId,omitempty"`
	PartnerCompanyName     string     `json:"partnerCompanyName,omitempty"`
	PartnerType            string     `json:"partnerType,omitempty"`
	PartnerLogo            string     `json:"partnerLogo,omitempty"`
	PartnerLocation        string     `json:"partnerLocation,omitempty"`
	Direction              string     `json:"direction"`
	CollaborationType      string     `json:"collaborationType"`
	CollaborationTypeLabel string     `json:"collaborationTypeLabel"`
	Title                  string     `json:"title"`
	Message                string     `json:"message"`
	ProposalDetail         string     `json:"proposalDetail"`
	Status                 string     `json:"status"`
	ConversationID         string     `json:"conversationId,omitempty"`
	RespondedAt            *time.Time `json:"respondedAt,omitempty"`
	ExpiresAt              time.Time  `json:"expiresAt"`
	CreatedAt              time.Time  `json:"createdAt"`
	UpdatedAt              time.Time  `json:"updatedAt"`
}

type CollaborationStats struct {
	Total    int64 `json:"total"`
	Pending  int64 `json:"pending"`
	Accepted int64 `json:"accepted"`
	Rejected int64 `json:"rejected"`
}

type CollaborationEvent struct {
	ID          string    `json:"id"`
	RequestID   string    `json:"requestId"`
	ActorUserID string    `json:"actorUserId"`
	ActorName   string    `json:"actorName"`
	ActorRole   string    `json:"actorRole"`
	FromStatus  string    `json:"fromStatus"`
	ToStatus    string    `json:"toStatus"`
	Reason      string    `json:"reason"`
	CreatedAt   time.Time `json:"createdAt"`
}

type CollaborationHistoryDetail struct {
	Request CollaborationRequest `json:"request"`
	Events  []CollaborationEvent `json:"events"`
}

type CollaborationHistoryStats struct {
	Total      int64 `json:"total"`
	Pending    int64 `json:"pending"`
	Accepted   int64 `json:"accepted"`
	InProgress int64 `json:"inProgress"`
	Completed  int64 `json:"completed"`
	Rejected   int64 `json:"rejected"`
	Cancelled  int64 `json:"cancelled"`
}

type CollaborationRequestList struct {
	Items []CollaborationRequest `json:"items"`
	Total int64                  `json:"total"`
	Page  int                    `json:"page"`
	Limit int                    `json:"limit"`
}

type CreateCollaborationRequestInput struct {
	ReceiverUserID    string `json:"receiverUserId"`
	BusinessID        string `json:"businessId"`
	PartnerProfileID  string `json:"partnerProfileId"`
	ConversationID    string `json:"conversationId"`
	Direction         string `json:"direction"`
	CollaborationType string `json:"collaborationType"`
	Title             string `json:"title"`
	Message           string `json:"message"`
	ProposalDetail    string `json:"proposalDetail"`
}

func (in *CreateCollaborationRequestInput) Sanitize() {
	in.ReceiverUserID = strings.TrimSpace(in.ReceiverUserID)
	in.BusinessID = strings.TrimSpace(in.BusinessID)
	in.PartnerProfileID = strings.TrimSpace(in.PartnerProfileID)
	in.ConversationID = strings.TrimSpace(in.ConversationID)
	in.Direction = strings.TrimSpace(in.Direction)
	in.CollaborationType = NormalizeTaxonomyIdentifier(in.CollaborationType)
	in.Title = strings.TrimSpace(in.Title)
	in.Message = strings.TrimSpace(in.Message)
	in.ProposalDetail = strings.TrimSpace(in.ProposalDetail)
}

func (in *CreateCollaborationRequestInput) Validate() error {
	in.Sanitize()
	if in.ReceiverUserID == "" && in.BusinessID == "" && in.PartnerProfileID == "" && in.ConversationID == "" {
		return invalid("Penerima atau bisnis tujuan kolaborasi wajib ditentukan.")
	}
	if !ValidCollabDirection(in.Direction) {
		return invalid("Arah pengajuan kolaborasi tidak valid.")
	}
	if !ValidTaxonomyIdentifier(in.CollaborationType) {
		return invalid("Jenis kemitraan tidak valid.")
	}
	if in.Title == "" {
		return invalid("Judul pengajuan kolaborasi wajib diisi.")
	}
	if len(in.Title) > 150 {
		return invalid("Judul pengajuan maksimal 150 karakter.")
	}
	if in.Message == "" {
		return invalid("Pesan pengajuan wajib diisi.")
	}
	if len(in.Message) > 3000 {
		return invalid("Pesan pengajuan maksimal 3000 karakter.")
	}
	if len(in.ProposalDetail) > 5000 {
		return invalid("Detail proposal maksimal 5000 karakter.")
	}
	return nil
}

type RespondCollaborationInput struct {
	Reason string `json:"reason"`
}

// -----------------------------------------------------------------------------
// INBOX & DIRECT MESSAGING MODELS
// -----------------------------------------------------------------------------

// CollaborationCard is hydrated live from collaboration_requests on read so
// conversation event cards never diverge from the authoritative database status.
type CollaborationCard struct {
	ID                     string    `json:"id"`
	Title                  string    `json:"title"`
	CollaborationType      string    `json:"collaborationType"`
	CollaborationTypeLabel string    `json:"collaborationTypeLabel"`
	Status                 string    `json:"status"`
	Direction              string    `json:"direction"`
	SenderUserID           string    `json:"senderUserId"`
	ReceiverUserID         string    `json:"receiverUserId"`
	CreatedAt              time.Time `json:"createdAt"`
	UpdatedAt              time.Time `json:"updatedAt"`
}

type Message struct {
	ID                     string             `json:"id"`
	ConversationID         string             `json:"conversationId"`
	SenderID               string             `json:"senderId"`
	SenderName             string             `json:"senderName"`
	Content                string             `json:"content"`
	MessageType            string             `json:"messageType"`
	CollaborationRequestID string             `json:"collaborationRequestId,omitempty"`
	Collaboration          *CollaborationCard `json:"collaboration,omitempty"`
	ClientMessageID        string             `json:"clientMessageId,omitempty"`
	ReadAt                 *time.Time         `json:"readAt,omitempty"`
	CreatedAt              time.Time          `json:"createdAt"`
}

type Conversation struct {
	ID                     string             `json:"id"`
	CollaborationRequestID string             `json:"collaborationRequestId,omitempty"`
	RequestTitle           string             `json:"requestTitle,omitempty"`
	CollaborationType      string             `json:"collaborationType,omitempty"`
	CollaborationTypeLabel string             `json:"collaborationTypeLabel,omitempty"`
	BusinessID             string             `json:"businessId,omitempty"`
	BusinessName           string             `json:"businessName,omitempty"`
	BusinessSlug           string             `json:"businessSlug,omitempty"`
	BusinessCategory       string             `json:"businessCategory,omitempty"`
	BusinessLocation       string             `json:"businessLocation,omitempty"`
	BusinessLogo           string             `json:"businessLogo,omitempty"`
	BusinessCoverImage     string             `json:"businessCoverImage,omitempty"`
	PartnerCompanyName     string             `json:"partnerCompanyName,omitempty"`
	PartnerType            string             `json:"partnerType,omitempty"`
	OtherParticipantID     string             `json:"otherParticipantId"`
	OtherParticipantName   string             `json:"otherParticipantName"`
	OtherParticipantRole   string             `json:"otherParticipantRole"`
	OtherParticipantAvatar string             `json:"otherParticipantAvatar,omitempty"`
	BlockedByUserID        string             `json:"blockedByUserId,omitempty"`
	BlockedAt              *time.Time         `json:"blockedAt,omitempty"`
	LatestCollaboration    *CollaborationCard `json:"latestCollaboration,omitempty"`
	LastMessage            *Message           `json:"lastMessage,omitempty"`
	UnreadCount            int                `json:"unreadCount"`
	CreatedAt              time.Time          `json:"createdAt"`
	UpdatedAt              time.Time          `json:"updatedAt"`
}

type DirectTargetBusiness struct {
	ID         string `json:"id"`
	Slug       string `json:"slug"`
	Name       string `json:"name"`
	Category   string `json:"category"`
	Location   string `json:"location"`
	Logo       string `json:"logo,omitempty"`
	CoverImage string `json:"coverImage,omitempty"`
	OwnerName  string `json:"ownerName"`
	OwnerRole  string `json:"ownerRole"`
}

type DirectConversationLookup struct {
	Business     DirectTargetBusiness `json:"business"`
	Conversation *Conversation        `json:"conversation,omitempty"`
}

type StartDirectMessageInput struct {
	BusinessID      string `json:"businessId"`
	BusinessSlug    string `json:"businessSlug"`
	Content         string `json:"content"`
	ClientMessageID string `json:"clientMessageId"`
}

func (in *StartDirectMessageInput) Sanitize() {
	in.BusinessID = strings.TrimSpace(in.BusinessID)
	in.BusinessSlug = strings.TrimSpace(in.BusinessSlug)
	in.Content = strings.TrimSpace(in.Content)
	in.ClientMessageID = strings.TrimSpace(in.ClientMessageID)
}

func (in *StartDirectMessageInput) Validate() error {
	in.Sanitize()
	if in.BusinessID == "" && in.BusinessSlug == "" {
		return invalid("Bisnis tujuan wajib ditentukan.")
	}
	if in.Content == "" {
		return invalid("Isi pesan tidak boleh kosong.")
	}
	if len(in.Content) > 4000 {
		return invalid(fmt.Sprintf("Pesan maksimal 4000 karakter, diterima %d karakter.", len(in.Content)))
	}
	if len(in.ClientMessageID) > 64 {
		return invalid("Identitas pesan tidak valid.")
	}
	return nil
}

type SendMessageInput struct {
	Content         string `json:"content"`
	ClientMessageID string `json:"clientMessageId"`
}

func (in *SendMessageInput) Sanitize() {
	in.Content = strings.TrimSpace(in.Content)
	in.ClientMessageID = strings.TrimSpace(in.ClientMessageID)
}

func (in *SendMessageInput) Validate() error {
	in.Sanitize()
	if in.Content == "" {
		return invalid("Isi pesan tidak boleh kosong.")
	}
	if len(in.Content) > 4000 {
		return invalid(fmt.Sprintf("Pesan maksimal 4000 karakter, diterima %d karakter.", len(in.Content)))
	}
	if len(in.ClientMessageID) > 64 {
		return invalid("Identitas pesan tidak valid.")
	}
	return nil
}

type ReportConversationInput struct {
	Reason  string `json:"reason"`
	Details string `json:"details"`
}

func (in *ReportConversationInput) Validate() error {
	in.Reason = strings.ToLower(strings.TrimSpace(in.Reason))
	in.Details = strings.TrimSpace(in.Details)
	if !ValidReportReason(in.Reason) {
		return invalid("Alasan laporan tidak valid.")
	}
	if len(in.Details) > 1000 {
		return invalid("Detail laporan maksimal 1000 karakter.")
	}
	return nil
}

type InboxUnreadSummary struct {
	UnreadCount         int64 `json:"unreadCount"`
	UnreadConversations int64 `json:"unreadConversations"`
}

type MessageList struct {
	Items        []Message     `json:"items"`
	Total        int64         `json:"total"`
	Page         int           `json:"page"`
	Limit        int           `json:"limit"`
	HasMore      bool          `json:"hasMore"`
	OldestCursor string        `json:"oldestCursor,omitempty"`
	Conversation *Conversation `json:"conversation,omitempty"`
}
