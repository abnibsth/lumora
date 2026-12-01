package domain

import (
	"strings"
	"testing"
)

func TestStartDirectMessageInputValidate(t *testing.T) {
	t.Parallel()

	cases := []struct {
		name    string
		in      StartDirectMessageInput
		wantErr bool
	}{
		{
			name:    "missing target business",
			in:      StartDirectMessageInput{Content: "Halo"},
			wantErr: true,
		},
		{
			name:    "empty message",
			in:      StartDirectMessageInput{BusinessSlug: "arunika-bakery", Content: "   "},
			wantErr: true,
		},
		{
			name:    "message exceeds max length",
			in:      StartDirectMessageInput{BusinessSlug: "arunika-bakery", Content: strings.Repeat("a", 4001)},
			wantErr: true,
		},
		{
			name:    "client message id too long",
			in:      StartDirectMessageInput{BusinessSlug: "arunika-bakery", Content: "Halo", ClientMessageID: strings.Repeat("x", 65)},
			wantErr: true,
		},
		{
			name:    "valid direct message",
			in:      StartDirectMessageInput{BusinessSlug: "arunika-bakery", Content: "Halo, boleh diskusi distribusi?", ClientMessageID: "cid-123"},
			wantErr: false,
		},
	}

	for _, tc := range cases {
		tc := tc
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			err := tc.in.Validate()
			if (err != nil) != tc.wantErr {
				t.Fatalf("Validate() error = %v, wantErr = %v", err, tc.wantErr)
			}
		})
	}
}

func TestReportConversationInputValidate(t *testing.T) {
	t.Parallel()

	bad := ReportConversationInput{Reason: "unknown"}
	if err := bad.Validate(); err == nil {
		t.Fatal("expected error for unknown reason")
	}

	tooLong := ReportConversationInput{Reason: "spam", Details: strings.Repeat("a", 1001)}
	if err := tooLong.Validate(); err == nil {
		t.Fatal("expected error for oversized details")
	}

	ok := ReportConversationInput{Reason: "SPAM", Details: "Pesan promosi berulang"}
	if err := ok.Validate(); err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if ok.Reason != "spam" {
		t.Fatalf("expected normalized reason 'spam', got %q", ok.Reason)
	}
}
