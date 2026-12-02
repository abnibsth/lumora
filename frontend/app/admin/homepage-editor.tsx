"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Save,
  Send,
  Eye,
  History,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ToggleLeft,
  ToggleRight,
  Upload,
} from "lucide-react";
import type {
  HomepageContent,
  HomepageAdminState,
  HomepageRevision,
} from "@/types/homepage";
import { DEFAULT_HOMEPAGE_CONTENT } from "@/lib/homepage-defaults";
import { uploadMediaApi } from "@/lib/api";
import {
  AdminConfirmDialog,
  AdminDetailDrawer,
  AdminPageHeader,
  AdminStatusIndicator,
} from "@/components/admin";

export default function HomepageEditor() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingHeroMedia, setUploadingHeroMedia] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Admin state
  const [adminState, setAdminState] = useState<HomepageAdminState | null>(null);
  const [content, setContent] = useState<HomepageContent>(DEFAULT_HOMEPAGE_CONTENT);
  const [originalContent, setOriginalContent] = useState<string>("");
  const isDirty = Boolean(originalContent && JSON.stringify(content) !== originalContent);

  // Accordion active sections
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    hero: true,
    value: false,
    discovery: false,
    features: false,
    journey: false,
    howItWorks: false,
    ai: false,
    finalCta: false,
  });

  // Revisions modal
  const [showRevisions, setShowRevisions] = useState(false);
  const [revisions, setRevisions] = useState<HomepageRevision[]>([]);
  const [loadingRevisions, setLoadingRevisions] = useState(false);
  const [restoringVersion, setRestoringVersion] = useState<string | null>(null);

  // Publish & Restore confirmation modals
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [pendingRestoreId, setPendingRestoreId] = useState<string | null>(null);

  // Load initial homepage state
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch("/api/v1/admin/homepage", {
          credentials: "include",
          cache: "no-store",
        });

        if (!res.ok) {
          throw new Error("Gagal memuat konten beranda dari server.");
        }

        const json = await res.json();
        if (json.data) {
          setAdminState(json.data);
          const initial = json.data.draftContent || DEFAULT_HOMEPAGE_CONTENT;
          setContent(initial);
          setOriginalContent(JSON.stringify(initial));
          if (json.data.revisions) {
            setRevisions(json.data.revisions);
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Terjadi kesalahan.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);



  function toggleSection(sectionKey: string) {
    setOpenSections((prev) => ({
      ...prev,
      [sectionKey]: !prev[sectionKey],
    }));
  }

  // Save Draft Handler
  async function handleSaveDraft() {
    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const res = await fetch("/api/v1/admin/homepage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ content }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal menyimpan draft.");
      }

      setAdminState(data.data);
      setOriginalContent(JSON.stringify(content));
      setSuccessMessage("Draft konten beranda berhasil disimpan!");
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan draft.");
    } finally {
      setSaving(false);
    }
  }

  async function handleHeroImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingHeroMedia(true);
      setError(null);
      const result = await uploadMediaApi(file);
      if (!result.ok || !result.url) {
        throw new Error(result.error || "Gagal mengunggah file gambar.");
      }

      setContent((prev) => ({
        ...prev,
        hero: {
          ...prev.hero,
          fallbackImage: {
            ...prev.hero.fallbackImage,
            src: result.url!,
          },
        },
      }));
      setSuccessMessage("Gambar fallback berhasil diunggah!");
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengunggah gambar.");
    } finally {
      setUploadingHeroMedia(false);
      // Reset input value so same file can be re-selected if desired
      e.target.value = "";
    }
  }

  // Publish Draft Handler
  async function handlePublish() {
    try {
      setPublishing(true);
      setError(null);
      setSuccessMessage(null);

      // Save draft first if dirty
      if (isDirty) {
        const saveRes = await fetch("/api/v1/admin/homepage", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ content }),
        });
        if (!saveRes.ok) {
          const saveErr = await saveRes.json().catch(() => null);
          throw new Error(saveErr?.error || "Gagal menyimpan draft sebelum mempublikasikan.");
        }
      }


      const res = await fetch("/api/v1/admin/homepage", {
        method: "POST",
        credentials: "include",
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mempublikasikan konten.");
      }

      setAdminState(data.data?.state || data.data);
      setOriginalContent(JSON.stringify(content));
      setShowPublishConfirm(false);
      setSuccessMessage("Konten beranda berhasil dipublikasikan ke Website Publik!");
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mempublikasikan konten.");
    } finally {
      setPublishing(false);
    }
  }

  // Load Revisions Handler
  async function openRevisionsModal() {
    setShowRevisions(true);
    try {
      setLoadingRevisions(true);
      const res = await fetch("/api/v1/admin/homepage/revisions", {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        if (json.data) setRevisions(json.data);
      }
    } catch (err) {
      console.error("Gagal mengambil daftar revisi:", err);
    } finally {
      setLoadingRevisions(false);
    }
  }

  // Restore revision to draft (confirmed via AdminConfirmDialog)
  async function handleRestoreRevision(revisionId: string) {
    try {
      setRestoringVersion(revisionId);
      setError(null);
      const res = await fetch("/api/v1/admin/homepage/revisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ revisionId }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal memulihkan revisi.");
      }

      const restoredState = data.data;
      setAdminState(restoredState);
      setContent(restoredState.draftContent);
      setOriginalContent(JSON.stringify(restoredState.draftContent));
      setPendingRestoreId(null);
      setShowRevisions(false);
      setSuccessMessage(`Revisi #${revisionId.slice(0, 8)} berhasil dipulihkan ke draft aktif.`);
      setTimeout(() => setSuccessMessage(null), 5000);
    } catch (err: unknown) {
      setPendingRestoreId(null);
      setError(err instanceof Error ? err.message : "Gagal memulihkan revisi.");
    } finally {
      setRestoringVersion(null);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center rounded-lg border border-[#E3E7E2] bg-white p-8 text-center">
        <div className="size-7 animate-spin rounded-full border-2 border-[#123C30] border-t-transparent" />
        <p className="mt-3 text-sm font-medium text-[#5C6B63]">Memuat editor konten beranda...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Manajemen Beranda"
        description="Kelola teks, headline, tautan CTA, dan visibilitas bagian pada halaman beranda publik."
        actions={
          <>
            <button
              type="button"
              onClick={openRevisionsModal}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
            >
              <History className="size-4 text-[#5C6B63]" aria-hidden="true" />
              <span>Riwayat</span>
            </button>

            <Link
              href="/admin/beranda/preview"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-[13px] font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
            >
              <Eye className="size-4 text-[#5C6B63]" aria-hidden="true" />
              <span>Pratinjau Draft</span>
              <ExternalLink className="size-3 text-[#5C6B63]" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || !isDirty}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-[13px] font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Save className="size-4 text-[#5C6B63]" aria-hidden="true" />
              <span>{saving ? "Menyimpan..." : "Simpan Draft"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPublishConfirm(true)}
              disabled={publishing}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#123C30] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#0D2E25] disabled:opacity-60"
            >
              <Send className="size-3.5" aria-hidden="true" />
              <span>Publikasikan</span>
            </button>
          </>
        }
      />

      {/* Compact Draft Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E3E7E2] bg-white px-4 py-2.5 text-xs text-[#5C6B63]">
        <div className="flex flex-wrap items-center gap-4">
          {isDirty ? (
            <AdminStatusIndicator
              tone="warning"
              label="Ada perubahan belum disimpan"
            />
          ) : (
            <AdminStatusIndicator
              tone="success"
              label="Draft tersimpan"
              verifiedIcon
            />
          )}
          {adminState ? (
            <span>
              Draft diperbarui:{" "}
              <strong className="font-medium text-[#172720]">
                {new Date(adminState.draftUpdatedAt).toLocaleString("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </strong>
            </span>
          ) : null}
        </div>
        {adminState?.lastPublishedAt ? (
          <span>
            Terakhir dipublikasikan:{" "}
            <strong className="font-medium text-[#172720]">
              {new Date(adminState.lastPublishedAt).toLocaleString("id-ID", {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </strong>
          </span>
        ) : null}
      </div>

      {/* Alert Notifications */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="font-medium hover:underline"
          >
            Tutup
          </button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-lg border border-[#E3E7E2] bg-white px-4 py-3 text-xs text-[#172720]"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-[#123C30]" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="font-medium text-[#5C6B63] hover:text-[#172720]"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Accordion List for 8 Homepage Sections */}
      <div className="space-y-4">
        {/* SECTION 1: HERO */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <button
            type="button"
            onClick={() => toggleSection("hero")}
            className="flex w-full items-center justify-between p-5 sm:p-6 text-left transition-colors hover:bg-[#F7F8F5]"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                01
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Hero Section</h2>
                <p className="text-xs text-[#5C6B63]">Headline utama, narasi hero, CTA pendaftaran, dan fallback banner</p>
              </div>
            </div>
            {openSections.hero ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
          </button>

          {openSections.hero && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Wordmark</label>
                  <input
                    type="text"
                    value={content.hero.wordmark}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, wordmark: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm focus:border-[#123C30] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Catatan Kaki (Footnote)</label>
                  <input
                    type="text"
                    value={content.hero.footnote}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, footnote: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm focus:border-[#123C30] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Headline Utama (Baris 1)</label>
                  <input
                    type="text"
                    value={content.hero.headingLead}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, headingLead: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm focus:border-[#123C30] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Headline Utama (Penekanan / Italic)</label>
                  <input
                    type="text"
                    value={content.hero.headingEmphasis}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        hero: { ...content.hero, headingEmphasis: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm focus:border-[#123C30] focus:outline-none font-serif italic"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi Hero</label>
                <textarea
                  rows={2}
                  value={content.hero.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      hero: { ...content.hero, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm focus:border-[#123C30] focus:outline-none leading-relaxed"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[#E3E7E2]">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tombol Utama (Lime Button)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tombol"
                      value={content.hero.primaryCta.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            primaryCta: { ...content.hero.primaryCta, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.hero.primaryCta.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            primaryCta: { ...content.hero.primaryCta, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tombol Kedua (Link Jelajah)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tombol"
                      value={content.hero.secondaryCta.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            secondaryCta: { ...content.hero.secondaryCta, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.hero.secondaryCta.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            secondaryCta: { ...content.hero.secondaryCta, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Fallback Image Settings */}
              <div className="pt-2 border-t border-[#E3E7E2] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#172720]">Fallback Banner (Jika Belum Ada Profil Terbit)</span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#123f32] bg-white px-3 py-1 text-xs font-semibold text-[#172720] hover:bg-[#EDF4EE] transition-colors">
                    <Upload className="size-3.5" />
                    <span>{uploadingHeroMedia ? "Mengunggah..." : "Unggah Gambar Baru"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingHeroMedia}
                      onChange={handleHeroImageUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] text-[#5C6B63] mb-1">Path/URL Gambar Fallback</label>
                    <input
                      type="text"
                      value={content.hero.fallbackImage.src}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            fallbackImage: { ...content.hero.fallbackImage, src: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C6B63] mb-1">Caption Ilustrasi</label>
                    <input
                      type="text"
                      value={content.hero.fallbackImage.caption}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            fallbackImage: { ...content.hero.fallbackImage, caption: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] text-[#5C6B63] mb-1">Alt Text Gambar</label>
                    <input
                      type="text"
                      value={content.hero.fallbackImage.alt}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            fallbackImage: { ...content.hero.fallbackImage, alt: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                      placeholder="Deskripsi untuk pembaca layar (accessibility)"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#5C6B63] mb-1">Teks Disclaimer (Disclosure)</label>
                    <input
                      type="text"
                      value={content.hero.fallbackImage.disclosure}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          hero: {
                            ...content.hero,
                            fallbackImage: { ...content.hero.fallbackImage, disclosure: e.target.value },
                          },
                        })
                      }
                      className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                      placeholder="e.g. Visual ilustrasi, bukan profil bisnis terdaftar."
                    />
                  </div>
                </div>
              </div>

            </div>
          )}
        </section>

        {/* SECTION 2: VALUE PROPOSITION */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("value")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                02
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Value Proposition Section</h2>
                <p className="text-xs text-[#5C6B63]">Pernyataan nilai dan 3 pilar solusi untuk UMKM lokal</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    value: { ...content.value, visible: !content.value.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
                title="Tampilkan / Sembunyikan section"
              >
                {content.value.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("value")}>
                {openSections.value ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.value && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.value.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        value: { ...content.value, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Lead</label>
                  <input
                    type="text"
                    value={content.value.headingLead}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        value: { ...content.value, headingLead: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Emphasis</label>
                  <input
                    type="text"
                    value={content.value.headingEmphasis}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        value: { ...content.value, headingEmphasis: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm font-serif italic"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi Narasi</label>
                <textarea
                  rows={2}
                  value={content.value.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      value: { ...content.value, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              {/* 3 Points */}
              <div className="pt-2 border-t border-[#E3E7E2] space-y-3">
                <span className="text-xs font-bold text-[#172720]">3 Poin Nilai Tambah</span>
                <div className="grid gap-4 sm:grid-cols-3">
                  {content.value.points.map((point, index) => (
                    <div key={index} className="rounded-xl border border-[#E3E7E2] bg-white p-3 space-y-2">
                      <span className="text-[11px] font-bold text-[#172720]">Poin 0{index + 1}</span>
                      <input
                        type="text"
                        placeholder="Judul poin"
                        value={point.title}
                        onChange={(e) => {
                          const updated = [...content.value.points];
                          updated[index] = { ...point, title: e.target.value };
                          setContent({
                            ...content,
                            value: { ...content.value, points: updated },
                          });
                        }}
                        className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-semibold"
                      />
                      <textarea
                        rows={3}
                        placeholder="Deskripsi poin"
                        value={point.body}
                        onChange={(e) => {
                          const updated = [...content.value.points];
                          updated[index] = { ...point, body: e.target.value };
                          setContent({
                            ...content,
                            value: { ...content.value, points: updated },
                          });
                        }}
                        className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 3: JELAJAHI UMKM DISCOVERY */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("discovery")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                03
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Jelajahi UMKM Section</h2>
                <p className="text-xs text-[#5C6B63]">Header katalog bisnis (data profil tetap dinamis dari API)</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    discovery: { ...content.discovery, visible: !content.discovery.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.discovery.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("discovery")}>
                {openSections.discovery ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.discovery && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.discovery.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        discovery: { ...content.discovery, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Judul Heading</label>
                  <input
                    type="text"
                    value={content.discovery.heading}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        discovery: { ...content.discovery, heading: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={content.discovery.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      discovery: { ...content.discovery, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              <div className="pt-2 border-t border-[#E3E7E2] space-y-2">
                <span className="text-xs font-bold text-[#172720]">Tautan CTA Jelajahi Semua</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={content.discovery.cta.label}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        discovery: {
                          ...content.discovery,
                          cta: { ...content.discovery.cta, label: e.target.value },
                        },
                      })
                    }
                    className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    value={content.discovery.cta.href}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        discovery: {
                          ...content.discovery,
                          cta: { ...content.discovery.cta, href: e.target.value },
                        },
                      })
                    }
                    className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 4: FITUR LUMORA */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("features")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                04
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Fitur LUMORA Section</h2>
                <p className="text-xs text-[#5C6B63]">Daftar 4 fitur utama platform dan link asisten AI</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    features: { ...content.features, visible: !content.features.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.features.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("features")}>
                {openSections.features ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.features && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.features.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        features: { ...content.features, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Lead</label>
                  <input
                    type="text"
                    value={content.features.headingLead}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        features: { ...content.features, headingLead: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Emphasis</label>
                  <input
                    type="text"
                    value={content.features.headingEmphasis}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        features: { ...content.features, headingEmphasis: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm font-serif italic"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={content.features.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      features: { ...content.features, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              {/* Action Buttons for Features Section */}
              <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[#E3E7E2]">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tombol Utama (Buat Profil)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tombol"
                      value={content.features.primaryCta.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          features: {
                            ...content.features,
                            primaryCta: { ...content.features.primaryCta, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.features.primaryCta.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          features: {
                            ...content.features,
                            primaryCta: { ...content.features.primaryCta, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tautan Sekunder (Asisten AI)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tautan"
                      value={content.features.secondaryLink.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          features: {
                            ...content.features,
                            secondaryLink: { ...content.features.secondaryLink, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.features.secondaryLink.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          features: {
                            ...content.features,
                            secondaryLink: { ...content.features.secondaryLink, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* 4 Feature Items */}
              <div className="pt-2 border-t border-[#E3E7E2] space-y-3">
                <span className="text-xs font-bold text-[#172720]">4 Item Fitur Platform</span>

                <div className="grid gap-3 sm:grid-cols-2">
                  {content.features.items.map((item, index) => (
                    <div key={index} className="rounded-xl border border-[#E3E7E2] bg-white p-3 space-y-2">
                      <span className="text-[11px] font-bold text-[#172720]">Fitur 0{index + 1}</span>
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const updated = [...content.features.items];
                          updated[index] = { ...item, title: e.target.value };
                          setContent({
                            ...content,
                            features: { ...content.features, items: updated },
                          });
                        }}
                        className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-semibold"
                      />
                      <textarea
                        rows={2}
                        value={item.description}
                        onChange={(e) => {
                          const updated = [...content.features.items];
                          updated[index] = { ...item, description: e.target.value };
                          setContent({
                            ...content,
                            features: { ...content.features, items: updated },
                          });
                        }}
                        className="w-full rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 5: CERITA & PERJALANAN */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("journey")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                05
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Cerita & Perjalanan Usaha</h2>
                <p className="text-xs text-[#5C6B63]">Header timeline perkembangan (timeline dinamis dari milestone UMKM)</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    journey: { ...content.journey, visible: !content.journey.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.journey.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("journey")}>
                {openSections.journey ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.journey && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.journey.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        journey: { ...content.journey, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Lead</label>
                  <input
                    type="text"
                    value={content.journey.headingLead}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        journey: { ...content.journey, headingLead: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Heading Emphasis</label>
                  <input
                    type="text"
                    value={content.journey.headingEmphasis}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        journey: { ...content.journey, headingEmphasis: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm font-serif italic"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={content.journey.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      journey: { ...content.journey, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </section>

        {/* SECTION 6: CARA KERJA */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("howItWorks")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                06
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Cara Kerja Section</h2>
                <p className="text-xs text-[#5C6B63]">5 langkah untuk UMKM dan 5 langkah untuk Mitra/Investor</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    howItWorks: { ...content.howItWorks, visible: !content.howItWorks.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.howItWorks.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("howItWorks")}>
                {openSections.howItWorks ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.howItWorks && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.howItWorks.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        howItWorks: { ...content.howItWorks, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Judul Heading</label>
                  <input
                    type="text"
                    value={content.howItWorks.heading}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        howItWorks: { ...content.howItWorks, heading: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={content.howItWorks.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      howItWorks: { ...content.howItWorks, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              {/* Steps for UMKM */}
              <div className="pt-2 border-t border-[#E3E7E2] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172720]">Alur Sisi 1: {content.howItWorks.umkmLabel}</span>
                  <input
                    type="text"
                    value={content.howItWorks.umkmLabel}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        howItWorks: { ...content.howItWorks, umkmLabel: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#E3E7E2] bg-white px-2.5 py-1 text-xs"
                    placeholder="Label Tab UMKM"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-5">
                  {content.howItWorks.umkmSteps.map((step, idx) => (
                    <div key={idx} className="rounded-xl border border-[#E3E7E2] bg-white p-2.5 space-y-1.5">
                      <span className="text-[10px] font-bold text-[#172720]">Step 0{idx + 1}</span>
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => {
                          const updated = [...content.howItWorks.umkmSteps];
                          updated[idx] = { ...step, title: e.target.value };
                          setContent({
                            ...content,
                            howItWorks: { ...content.howItWorks, umkmSteps: updated },
                          });
                        }}
                        className="w-full rounded border border-[#E3E7E2] bg-white px-2 py-1 text-xs font-medium"
                      />
                      <textarea
                        rows={2}
                        value={step.body}
                        onChange={(e) => {
                          const updated = [...content.howItWorks.umkmSteps];
                          updated[idx] = { ...step, body: e.target.value };
                          setContent({
                            ...content,
                            howItWorks: { ...content.howItWorks, umkmSteps: updated },
                          });
                        }}
                        className="w-full rounded border border-[#E3E7E2] bg-white px-2 py-1 text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Steps for Partner */}
              <div className="pt-2 border-t border-[#E3E7E2] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#172720]">Alur Sisi 2: {content.howItWorks.partnerLabel}</span>
                  <input
                    type="text"
                    value={content.howItWorks.partnerLabel}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        howItWorks: { ...content.howItWorks, partnerLabel: e.target.value },
                      })
                    }
                    className="rounded-lg border border-[#E3E7E2] bg-white px-2.5 py-1 text-xs"
                    placeholder="Label Tab Mitra"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-5">
                  {content.howItWorks.partnerSteps.map((step, idx) => (
                    <div key={idx} className="rounded-xl border border-[#E3E7E2] bg-white p-2.5 space-y-1.5">
                      <span className="text-[10px] font-bold text-[#172720]">Step 0{idx + 1}</span>
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => {
                          const updated = [...content.howItWorks.partnerSteps];
                          updated[idx] = { ...step, title: e.target.value };
                          setContent({
                            ...content,
                            howItWorks: { ...content.howItWorks, partnerSteps: updated },
                          });
                        }}
                        className="w-full rounded border border-[#E3E7E2] bg-white px-2 py-1 text-xs font-medium"
                      />
                      <textarea
                        rows={2}
                        value={step.body}
                        onChange={(e) => {
                          const updated = [...content.howItWorks.partnerSteps];
                          updated[idx] = { ...step, body: e.target.value };
                          setContent({
                            ...content,
                            howItWorks: { ...content.howItWorks, partnerSteps: updated },
                          });
                        }}
                        className="w-full rounded border border-[#E3E7E2] bg-white px-2 py-1 text-[11px]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 7: LUMORA AI */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("ai")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                07
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">LUMORA AI Section</h2>
                <p className="text-xs text-[#5C6B63]">Narasi asisten AI, disclaimer guardrail, dan batasan sistem</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    ai: { ...content.ai, visible: !content.ai.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.ai.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("ai")}>
                {openSections.ai ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.ai && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.ai.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        ai: { ...content.ai, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Judul Heading</label>
                  <input
                    type="text"
                    value={content.ai.heading}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        ai: { ...content.ai, heading: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi Narasi AI</label>
                <textarea
                  rows={2}
                  value={content.ai.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      ai: { ...content.ai, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[#E3E7E2]">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Judul Guardrail</label>
                  <input
                    type="text"
                    value={content.ai.guardrailTitle}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        ai: { ...content.ai, guardrailTitle: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Teks Disclaimer Guardrail</label>
                  <input
                    type="text"
                    value={content.ai.guardrailDescription}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        ai: { ...content.ai, guardrailDescription: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* SECTION 8: FINAL CTA */}
        <section className="rounded-lg border border-[#E3E7E2] bg-white shadow-2xs overflow-hidden">
          <div className="flex w-full items-center justify-between p-5 sm:p-6 transition-colors hover:bg-[#F7F8F5]">
            <button
              type="button"
              onClick={() => toggleSection("finalCta")}
              className="flex items-center gap-3 text-left flex-1"
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-[#123C30] text-xs font-bold text-[#b7df68]">
                08
              </span>
              <div>
                <h2 className="text-base font-bold text-[#172720]">Final CTA Section</h2>
                <p className="text-xs text-[#5C6B63]">Ajakan bertindak penutup halaman, tombol daftar dan jelajahi</p>
              </div>
            </button>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() =>
                  setContent({
                    ...content,
                    finalCta: { ...content.finalCta, visible: !content.finalCta.visible },
                  })
                }
                className="flex items-center gap-1.5 text-xs font-semibold text-[#172720]"
              >
                {content.finalCta.visible ? (
                  <>
                    <ToggleRight className="size-6 text-[#172720]" />
                    <span className="hidden sm:inline">Tampil</span>
                  </>
                ) : (
                  <>
                    <ToggleLeft className="size-6 text-[#71827a]" />
                    <span className="hidden sm:inline text-[#71827a]">Tersembunyi</span>
                  </>
                )}
              </button>
              <button type="button" onClick={() => toggleSection("finalCta")}>
                {openSections.finalCta ? <ChevronUp className="size-5 text-[#5C6B63]" /> : <ChevronDown className="size-5 text-[#5C6B63]" />}
              </button>
            </div>
          </div>

          {openSections.finalCta && (
            <div className="border-t border-[#E3E7E2] p-5 sm:p-6 bg-white space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Eyebrow</label>
                  <input
                    type="text"
                    value={content.finalCta.eyebrow}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        finalCta: { ...content.finalCta, eyebrow: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#172720] mb-1">Judul Heading</label>
                  <input
                    type="text"
                    value={content.finalCta.heading}
                    onChange={(e) =>
                      setContent({
                        ...content,
                        finalCta: { ...content.finalCta, heading: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#172720] mb-1">Deskripsi Ajakan</label>
                <textarea
                  rows={2}
                  value={content.finalCta.description}
                  onChange={(e) =>
                    setContent({
                      ...content,
                      finalCta: { ...content.finalCta, description: e.target.value },
                    })
                  }
                  className="w-full rounded-xl border border-[#E3E7E2] bg-white px-3.5 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-[#E3E7E2]">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tombol Utama (Daftarkan UMKM)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tombol"
                      value={content.finalCta.primaryCta.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          finalCta: {
                            ...content.finalCta,
                            primaryCta: { ...content.finalCta.primaryCta, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.finalCta.primaryCta.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          finalCta: {
                            ...content.finalCta,
                            primaryCta: { ...content.finalCta.primaryCta, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-[#172720]">Tombol Kedua (Jelajahi Bisnis)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Label tombol"
                      value={content.finalCta.secondaryCta.label}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          finalCta: {
                            ...content.finalCta,
                            secondaryCta: { ...content.finalCta.secondaryCta, label: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      placeholder="URL tujuan"
                      value={content.finalCta.secondaryCta.href}
                      onChange={(e) =>
                        setContent({
                          ...content,
                          finalCta: {
                            ...content.finalCta,
                            secondaryCta: { ...content.finalCta.secondaryCta, href: e.target.value },
                          },
                        })
                      }
                      className="rounded-lg border border-[#E3E7E2] bg-white px-3 py-1.5 text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>

      <AdminConfirmDialog
        open={showPublishConfirm}
        onOpenChange={setShowPublishConfirm}
        title="Publikasikan konten beranda?"
        description="Perubahan draft akan langsung tampil di halaman beranda publik dan disimpan sebagai revisi baru pada riwayat publikasi."
        confirmLabel="Publikasikan"
        pending={publishing}
        onConfirm={() => void handlePublish()}
      />

      <AdminConfirmDialog
        open={Boolean(pendingRestoreId)}
        onOpenChange={(open) => {
          if (!open) setPendingRestoreId(null);
        }}
        title="Pulihkan revisi ke draft?"
        description={
          pendingRestoreId
            ? `Revisi #${pendingRestoreId.slice(0, 8)} akan dimuat ke draft aktif dan menggantikan perubahan draft yang belum dipublikasikan.`
            : ""
        }
        confirmLabel="Pulihkan ke Draft"
        pending={restoringVersion !== null}
        onConfirm={() => {
          if (pendingRestoreId) {
            void handleRestoreRevision(pendingRestoreId);
          }
        }}
      />

      <AdminDetailDrawer
        open={showRevisions}
        onOpenChange={setShowRevisions}
        title="Riwayat Revisi Beranda"
        description="Daftar versi konten beranda yang pernah dipublikasikan."
      >
        <div className="space-y-3">
          {loadingRevisions ? (
            <div className="py-8 text-center text-xs text-[#5C6B63]">
              Memuat riwayat revisi...
            </div>
          ) : revisions.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#5C6B63]">
              Belum ada riwayat publikasi. Konten saat ini menggunakan pengaturan bawaan.
            </div>
          ) : (
            revisions.map((rev) => (
              <div
                key={rev.id}
                className="flex flex-col justify-between gap-3 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-4 text-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-[#172720]">
                      Versi #{rev.id.slice(0, 8)}
                    </span>
                    <span className="text-[#5C6B63]">
                      · Oleh{" "}
                      <strong className="font-medium text-[#172720]">
                        {rev.publishedByName}
                      </strong>
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#5C6B63]">
                    {new Date(rev.publishedAt).toLocaleString("id-ID", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                  {rev.content?.hero?.headingLead ? (
                    <p className="mt-1 truncate text-[11px] text-[#5C6B63]">
                      &quot;{rev.content.hero.headingLead}{" "}
                      {rev.content.hero.headingEmphasis}&quot;
                    </p>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => setPendingRestoreId(rev.id)}
                  disabled={restoringVersion !== null}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-md border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE] disabled:opacity-50 sm:self-auto"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>
                    {restoringVersion === rev.id
                      ? "Memulihkan..."
                      : "Pulihkan ke Draft"}
                  </span>
                </button>
              </div>
            ))
          )}
        </div>
      </AdminDetailDrawer>
    </div>
  );
}
