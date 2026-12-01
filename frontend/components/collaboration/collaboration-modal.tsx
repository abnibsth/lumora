"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { createCollaborationApi } from "@/lib/api";
import {
  MASTER_TAXONOMY_LIST,
  MASTER_TAXONOMY_REGISTRY,
} from "@/types/partner";
import type { CollaborationRequest } from "@/types/collaboration";
import type { User } from "@/types/user";

function buildDefaultTitle(
  business?: { name: string },
  partnerProfile?: { companyName: string },
) {
  if (business) return `Proposal Kemitraan dengan ${business.name}`;
  if (partnerProfile) return `Proposal Kolaborasi dengan ${partnerProfile.companyName}`;
  return "Proposal Kemitraan Bisnis";
}

export function CollaborationModal({
  open,
  onOpenChange,
  targetUser,
  business,
  partnerProfile,
  conversationId,
  currentUser,
  defaultCollaborationType,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetUser: { id: string; name: string; role: "umkm" | "mitra" };
  business?: { id: string; name: string; slug: string; category?: string };
  partnerProfile?: { id: string; companyName: string };
  conversationId?: string;
  currentUser: User;
  defaultCollaborationType?: string;
  onSuccess?: (req: CollaborationRequest) => void;
}) {
  const isMitraSender = currentUser.role === "mitra";
  const direction = isMitraSender ? "partner_to_umkm" : "umkm_to_partner";
  const recipientLabel =
    business?.name || partnerProfile?.companyName || targetUser.name;

  const [collaborationType, setCollaborationType] = useState<string>(
    defaultCollaborationType || "PRODUCT_DISTRIBUTION",
  );
  const [title, setTitle] = useState(() =>
    buildDefaultTitle(business, partnerProfile),
  );
  const [message, setMessage] = useState("");
  const [proposalDetail, setProposalDetail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(buildDefaultTitle(business, partnerProfile));
      setCollaborationType(defaultCollaborationType || "PRODUCT_DISTRIBUTION");
      setMessage("");
      setProposalDetail("");
      setError(null);
      setSubmitted(false);
    }
  }, [open, business?.id, partnerProfile?.id, defaultCollaborationType, business, partnerProfile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError("Judul proposal dan pesan pengantar wajib diisi.");
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await createCollaborationApi({
      receiverUserId: targetUser.id || undefined,
      businessId: business?.id,
      partnerProfileId: partnerProfile?.id,
      conversationId,
      direction,
      collaborationType,
      title: title.trim(),
      message: message.trim(),
      proposalDetail: proposalDetail.trim() || undefined,
    });

    setSubmitting(false);

    if (!result.ok || !result.request) {
      setError(result.error || "Gagal mengirim pengajuan kolaborasi.");
      return;
    }

    setSubmitted(true);
    if (onSuccess) {
      onSuccess(result.request);
    }

    setTimeout(() => {
      setSubmitted(false);
      onOpenChange(false);
    }, 1200);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-[#E3E7E2] bg-white p-5 sm:p-6 shadow-lg">
        <DialogHeader className="space-y-1 border-b border-[#E3E7E2] pb-3.5 text-left">
          <DialogTitle className="text-lg font-semibold tracking-tight text-[#172720]">
            Ajukan Kolaborasi
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#5C6B63]">
            Kirim proposal kemitraan resmi kepada{" "}
            <strong className="font-medium text-[#172720]">{recipientLabel}</strong>.
          </DialogDescription>
        </DialogHeader>

        {submitted ? (
          <div className="space-y-2.5 py-8 text-center">
            <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-[#EDF4EE] text-[#123C30]">
              <CheckCircle2 className="size-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-[#172720]">
              Proposal Kolaborasi Terkirim
            </h3>
            <p className="mx-auto max-w-sm text-[13px] leading-relaxed text-[#5C6B63]">
              Pengajuan telah dikirim dan tercatat di menu Permintaan Kolaborasi. Anda tetap dapat berdiskusi melalui Pesan kapan saja.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {/* Target context summary */}
            <div className="flex items-center gap-3 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] px-3.5 py-2.5">
              {isMitraSender ? (
                <Store className="size-4 shrink-0 text-[#123C30]" aria-hidden="true" />
              ) : (
                <Building2 className="size-4 shrink-0 text-[#123C30]" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <span className="block truncate text-xs font-semibold text-[#172720]">
                  {recipientLabel}
                </span>
                <span className="block truncate text-[11px] text-[#5C6B63]">
                  Penerima: {targetUser.name} ({targetUser.role === "umkm" ? "Pemilik UMKM" : "Mitra Bisnis"})
                </span>
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{error}</span>
              </div>
            ) : null}

            {/* Jenis Kemitraan */}
            <div>
              <label
                htmlFor="collabType"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#172720]"
              >
                <span>
                  Jenis Kemitraan <span className="text-rose-600" aria-hidden="true">*</span>
                </span>
                <span className="text-[11px] font-normal text-[#5C6B63]">Wajib</span>
              </label>
              <select
                id="collabType"
                required
                value={collaborationType}
                onChange={(e) => setCollaborationType(e.target.value)}
                className="block h-10 w-full rounded-lg border border-[#CFD6CE] bg-white px-3 text-sm text-[#172720] focus:border-[#123C30] focus:outline-none focus:ring-1 focus:ring-[#123C30]"
              >
                {MASTER_TAXONOMY_LIST.map((taxID) => {
                  const meta = MASTER_TAXONOMY_REGISTRY[taxID];
                  return (
                    <option key={taxID} value={taxID}>
                      {isMitraSender ? meta.partnerOfferLabel : meta.umkmSeekLabel}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Judul Proposal */}
            <div>
              <label
                htmlFor="collabTitle"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#172720]"
              >
                <span>
                  Judul Proposal <span className="text-rose-600" aria-hidden="true">*</span>
                </span>
                <span className="text-[11px] font-normal text-[#5C6B63]">Wajib</span>
              </label>
              <input
                id="collabTitle"
                type="text"
                required
                maxLength={150}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Distribusi Produk Kopi Wilayah Jawa Barat"
                className="block h-10 w-full rounded-lg border border-[#CFD6CE] bg-white px-3 text-sm text-[#172720] placeholder:text-[#5C6B63]/65 focus:border-[#123C30] focus:outline-none focus:ring-1 focus:ring-[#123C30]"
              />
            </div>

            {/* Pesan Pengantar */}
            <div>
              <label
                htmlFor="collabMessage"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#172720]"
              >
                <span>
                  Pesan Pengantar <span className="text-rose-600" aria-hidden="true">*</span>
                </span>
                <span className="text-[11px] font-normal text-[#5C6B63]">Wajib</span>
              </label>
              <textarea
                id="collabMessage"
                rows={3}
                required
                maxLength={3000}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Jelaskan profil singkat organisasi Anda dan tujuan kolaborasi yang ingin diajukan."
                className="block w-full rounded-lg border border-[#CFD6CE] bg-white p-3 text-sm leading-relaxed text-[#172720] placeholder:text-[#5C6B63]/65 focus:border-[#123C30] focus:outline-none focus:ring-1 focus:ring-[#123C30]"
              />
            </div>

            {/* Rincian Proposal */}
            <div>
              <label
                htmlFor="collabProposalDetail"
                className="mb-1.5 flex items-center justify-between text-xs font-medium text-[#172720]"
              >
                <span>Rincian Rencana Kerja Sama</span>
                <span className="text-[11px] font-normal text-[#5C6B63]">Opsional</span>
              </label>
              <textarea
                id="collabProposalDetail"
                rows={3}
                maxLength={5000}
                value={proposalDetail}
                onChange={(e) => setProposalDetail(e.target.value)}
                placeholder="Tambahkan estimasi volume, jadwal, cakupan wilayah, atau skema kerja sama yang diusulkan."
                className="block w-full rounded-lg border border-[#CFD6CE] bg-white p-3 text-sm leading-relaxed text-[#172720] placeholder:text-[#5C6B63]/65 focus:border-[#123C30] focus:outline-none focus:ring-1 focus:ring-[#123C30]"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 border-t border-[#E3E7E2] pt-3.5">
              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={() => onOpenChange(false)}
                className="h-9 rounded-lg border-[#E3E7E2] bg-white px-3.5 text-[13px] font-medium text-[#172720] hover:bg-[#EDF4EE]"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submitting}
                className="h-9 min-w-32 rounded-lg bg-[#123C30] px-4 text-[13px] font-medium text-white hover:bg-[#0D2E25]"
              >
                {submitting ? (
                  <>
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                    <span>Mengirim...</span>
                  </>
                ) : (
                  <>
                    <span>Kirim Pengajuan</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
