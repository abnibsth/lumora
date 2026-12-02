"use client";

import { useState, useMemo, useRef } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  Images,
  LayoutGrid,
  List,
  ShieldCheck,
  Upload,
  Video,
  X,
} from "lucide-react";
import {
  STATIC_MEDIA_REGISTRY,
  formatBytes,
  type MediaAsset,
  type MediaCategory,
} from "@/data/media-registry";
import { uploadMediaApi, type AdminOverview } from "@/lib/api";
import {
  AdminDataTable,
  AdminDetailDrawer,
  AdminEmptyState,
  AdminFilterDropdown,
  AdminPageHeader,
  AdminSearchInput,
  AdminTableToolbar,
} from "@/components/admin";

const MEDIA_CATEGORY_LABEL: Record<MediaCategory, string> = {
  brand: "Brand & Logo",
  banner: "Banner Beranda",
  curated_umkm: "Foto UMKM",
  video: "Video",
  upload: "Unggahan Baru",
};

function isBrandAsset(asset: MediaAsset): boolean {
  return asset.category === "brand";
}

function needsDarkThumbnailBg(asset: MediaAsset): boolean {
  return (
    asset.id === "brand-logo-light" ||
    asset.filename.toLowerCase().includes("light")
  );
}

export default function MediaLibraryView({
  overview,
}: {
  overview?: AdminOverview;
} = {}) {
  void overview;

  const [sessionUploads, setSessionUploads] = useState<MediaAsset[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    MediaCategory | "all"
  >("all");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [selectedAsset, setSelectedAsset] = useState<MediaAsset | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [failedImagePaths, setFailedImagePaths] = useState<
    Record<string, boolean>
  >({});

  const allAssets = useMemo(
    () => [...sessionUploads, ...STATIC_MEDIA_REGISTRY],
    [sessionUploads],
  );

  const totalSizeLabel = useMemo(() => {
    const bytes = allAssets.reduce((sum, item) => sum + item.sizeBytes, 0);
    return formatBytes(bytes);
  }, [allAssets]);

  const categoryOptions = useMemo(() => {
    const base = [
      { value: "all", label: `Semua kategori (${allAssets.length})` },
      { value: "brand", label: "Brand & Logo" },
      { value: "banner", label: "Banner Beranda" },
      { value: "curated_umkm", label: "Foto UMKM" },
      { value: "video", label: "Video" },
    ];
    if (sessionUploads.length > 0) {
      base.push({
        value: "upload",
        label: `Unggahan Baru (${sessionUploads.length})`,
      });
    }
    return base;
  }, [allAssets.length, sessionUploads.length]);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allAssets.filter((asset) => {
      if (selectedCategory !== "all" && asset.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        asset.name.toLowerCase().includes(q) ||
        asset.filename.toLowerCase().includes(q) ||
        asset.description.toLowerCase().includes(q)
      );
    });
  }, [allAssets, selectedCategory, searchQuery]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setUploadSuccess(null);

    const validMimes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!validMimes.includes(file.type)) {
      setUploadError(
        "Format file tidak didukung. Pilih gambar JPEG, PNG, WebP, atau GIF.",
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran berkas melebihi batas maksimal 5 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setIsUploading(true);
      const res = await uploadMediaApi(file);
      if (!res.ok || !res.url) {
        throw new Error(res.error || "Gagal mengunggah berkas.");
      }

      const newAsset: MediaAsset = {
        id: `upload-${Date.now()}`,
        name: file.name.replace(/\.[^/.]+$/, ""),
        filename: file.name,
        path: res.url,
        category: "upload",
        mimeType: file.type,
        sizeBytes: file.size,
        description: "Berkas gambar yang diunggah melalui Media Library.",
        usageLocation: "Tersedia untuk digunakan pada halaman beranda atau profil UMKM.",
        isStaticRepo: false,
      };

      setSessionUploads((prev) => [newAsset, ...prev]);
      setUploadSuccess(`Berkas "${file.name}" berhasil diunggah.`);
      setSelectedAsset(newAsset);
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : "Terjadi kendala saat mengunggah.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleCopyUrl(asset: MediaAsset) {
    try {
      const fullUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}${asset.path}`
          : asset.path;
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Clipboard may be restricted in non-HTTPS environments
    }
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const hasActiveFilters = Boolean(
    searchQuery.trim() || selectedCategory !== "all",
  );

  return (
    <div className="space-y-4">
      <AdminPageHeader
        title="Media Library"
        description="Kelola aset visual brand, gambar beranda, foto kurasi UMKM, dan berkas unggahan platform."
        meta={
          <span className="tabular-nums">
            {allAssets.length} berkas · {totalSizeLabel}
          </span>
        }
        actions={
          <>
            <input
              ref={fileInputRef}
              id="admin-media-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              disabled={isUploading}
              onChange={(e) => void handleFileUpload(e)}
              className="sr-only"
            />
            <button
              id="admin-media-upload-btn"
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#123C30] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#0D2E25] disabled:opacity-60"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span>{isUploading ? "Mengunggah..." : "Unggah Media"}</span>
            </button>
          </>
        }
      />

      {uploadError ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
        >
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0 text-red-600" aria-hidden="true" />
            <span>{uploadError}</span>
          </span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Tutup pesan kesalahan"
            className="text-red-700 hover:text-red-900"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {uploadSuccess ? (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-[#E3E7E2] bg-white px-4 py-3 text-xs text-[#172720]"
        >
          <span className="inline-flex items-center gap-2">
            <FileCheck2 className="size-4 shrink-0 text-[#123C30]" aria-hidden="true" />
            <span>{uploadSuccess}</span>
          </span>
          <button
            type="button"
            onClick={() => setUploadSuccess(null)}
            aria-label="Tutup notifikasi"
            className="text-[#5C6B63] hover:text-[#172720]"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <AdminTableToolbar
        actions={
          <div className="flex items-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("all");
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3 text-xs font-medium text-[#5C6B63] hover:bg-[#EDF4EE] hover:text-[#172720]"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            ) : null}

            <div
              role="group"
              aria-label="Mode tampilan media"
              className="inline-flex rounded-lg border border-[#E3E7E2] bg-white p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-pressed={viewMode === "grid"}
                aria-label="Tampilan grid"
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "grid"
                    ? "bg-[#123C30] text-white"
                    : "text-[#5C6B63] hover:text-[#172720]"
                }`}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-pressed={viewMode === "list"}
                aria-label="Tampilan daftar"
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "list"
                    ? "bg-[#123C30] text-white"
                    : "text-[#5C6B63] hover:text-[#172720]"
                }`}
              >
                <List className="size-3.5" aria-hidden="true" />
                <span>Daftar</span>
              </button>
            </div>
          </div>
        }
      >
        <AdminSearchInput
          id="admin-media-search"
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari nama aset atau berkas..."
        />

        <AdminFilterDropdown
          id="admin-media-category"
          label="Filter kategori media"
          value={selectedCategory}
          onChange={(next) =>
            setSelectedCategory(next as MediaCategory | "all")
          }
          options={categoryOptions}
        />
      </AdminTableToolbar>

      {filteredAssets.length === 0 ? (
        <section className="rounded-lg border border-[#E3E7E2] bg-white">
          <AdminEmptyState
            icon={Images}
            title="Tidak ada berkas media yang cocok"
            description="Sesuaikan kata kunci pencarian atau pilih kategori media lain."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("all");
                }}
                className="inline-flex h-9 items-center rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
              >
                Reset filter
              </button>
            }
          />
        </section>
      ) : viewMode === "grid" ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredAssets.map((asset) => {
            const isVideo = asset.mimeType.startsWith("video/");
            const isLogo = isBrandAsset(asset);
            const darkBg = needsDarkThumbnailBg(asset);
            const isCopied = copiedId === asset.id;
            const hasFailed = failedImagePaths[asset.path];

            return (
              <article
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-lg border border-[#E3E7E2] bg-white"
              >
                <button
                  type="button"
                  onClick={() => setSelectedAsset(asset)}
                  className={`relative block aspect-16/10 w-full overflow-hidden border-b border-[#E3E7E2] text-left focus-visible:outline-2 focus-visible:outline-[#123C30] ${
                    isVideo || darkBg ? "bg-[#123C30]" : "bg-[#F7F8F5]"
                  }`}
                  aria-label={`Lihat detail ${asset.name}`}
                >
                  {isVideo ? (
                    <div className="flex size-full flex-col items-center justify-center gap-1.5 text-white">
                      <Video className="size-7 text-[#AEDB70]" aria-hidden="true" />
                      <span className="text-[11px] font-medium text-white/80">
                        Video MP4
                      </span>
                    </div>
                  ) : hasFailed ? (
                    <div className="flex size-full items-center justify-center p-3 text-center text-xs text-[#5C6B63]">
                      Pratinjau tidak tersedia
                    </div>
                  ) : (
                    <Image
                      src={asset.path}
                      alt={asset.name}
                      fill
                      unoptimized
                      sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className={
                        isLogo
                          ? "object-contain p-5"
                          : "object-cover"
                      }
                      onError={() =>
                        setFailedImagePaths((prev) => ({
                          ...prev,
                          [asset.path]: true,
                        }))
                      }
                    />
                  )}
                </button>

                <div className="flex flex-1 flex-col p-3.5">
                  <h3
                    className="truncate text-[13px] font-medium text-[#172720]"
                    title={asset.name}
                  >
                    {asset.name}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-[#5C6B63]">
                    {MEDIA_CATEGORY_LABEL[asset.category]} ·{" "}
                    <span className="tabular-nums">
                      {formatBytes(asset.sizeBytes)}
                    </span>
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E3E7E2] pt-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(asset)}
                      className="inline-flex h-7 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                    >
                      {isCopied ? (
                        <Check
                          className="size-3 text-[#123C30]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Copy className="size-3 text-[#5C6B63]" aria-hidden="true" />
                      )}
                      <span>{isCopied ? "Tersalin" : "Salin URL"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedAsset(asset)}
                      className="inline-flex h-7 items-center rounded-md px-2 text-xs font-medium text-[#123C30] transition-colors hover:bg-[#EDF4EE]"
                    >
                      Detail
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <AdminDataTable>
          <table className="w-full min-w-[660px] text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E3E7E2] bg-[#F7F8F5]/70 text-[11px] font-medium uppercase tracking-wider text-[#5C6B63]">
                <th scope="col" className="w-20 py-3 pl-5 pr-2">
                  Pratinjau
                </th>
                <th scope="col" className="px-3 py-3">
                  Nama Berkas
                </th>
                <th scope="col" className="px-3 py-3">
                  Kategori
                </th>
                <th scope="col" className="px-3 py-3">
                  Format
                </th>
                <th scope="col" className="px-3 py-3">
                  Ukuran
                </th>
                <th scope="col" className="py-3 pl-3 pr-5 text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E7E2]">
              {filteredAssets.map((asset) => {
                const isVideo = asset.mimeType.startsWith("video/");
                const isLogo = isBrandAsset(asset);
                const darkBg = needsDarkThumbnailBg(asset);
                const isCopied = copiedId === asset.id;

                return (
                  <tr
                    key={asset.id}
                    className="transition-colors hover:bg-[#F7F8F5]/70"
                  >
                    <td className="py-2.5 pl-5 pr-2">
                      <button
                        type="button"
                        onClick={() => setSelectedAsset(asset)}
                        aria-label={`Pratinjau ${asset.name}`}
                        className={`relative block h-10 w-14 overflow-hidden rounded-md border border-[#E3E7E2] ${
                          isVideo || darkBg ? "bg-[#123C30]" : "bg-[#F7F8F5]"
                        }`}
                      >
                        {isVideo ? (
                          <span className="flex size-full items-center justify-center text-[#AEDB70]">
                            <Video className="size-4" aria-hidden="true" />
                          </span>
                        ) : (
                          <Image
                            src={asset.path}
                            alt={asset.name}
                            fill
                            unoptimized
                            sizes="56px"
                            className={
                              isLogo ? "object-contain p-1.5" : "object-cover"
                            }
                          />
                        )}
                      </button>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-[#172720]">{asset.name}</p>
                      <p className="text-xs text-[#5C6B63]">{asset.filename}</p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[#172720]">
                      {MEDIA_CATEGORY_LABEL[asset.category]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs uppercase text-[#5C6B63]">
                      {asset.mimeType.split("/")[1] || asset.mimeType}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs tabular-nums text-[#5C6B63]">
                      {formatBytes(asset.sizeBytes)}
                    </td>
                    <td className="whitespace-nowrap py-2.5 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl(asset)}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
                        >
                          {isCopied ? (
                            <Check className="size-3.5 text-[#123C30]" aria-hidden="true" />
                          ) : (
                            <Copy className="size-3.5 text-[#5C6B63]" aria-hidden="true" />
                          )}
                          <span>{isCopied ? "Tersalin" : "Salin URL"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedAsset(asset)}
                          className="inline-flex h-8 items-center rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
                        >
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </AdminDataTable>
      )}

      <AdminDetailDrawer
        open={Boolean(selectedAsset)}
        onOpenChange={(open) => {
          if (!open) setSelectedAsset(null);
        }}
        title={selectedAsset?.name || "Detail Media"}
        description={
          selectedAsset
            ? `${MEDIA_CATEGORY_LABEL[selectedAsset.category]} · ${formatBytes(selectedAsset.sizeBytes)}`
            : undefined
        }
        headerActions={
          selectedAsset ? (
            <a
              href={selectedAsset.path}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E3E7E2] bg-white px-2.5 text-xs font-medium text-[#172720] hover:bg-[#EDF4EE]"
            >
              <span>Buka</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          ) : null
        }
      >
        {selectedAsset ? (
          <div className="space-y-5 text-sm">
            <div
              className={`overflow-hidden rounded-lg border border-[#E3E7E2] ${
                selectedAsset.mimeType.startsWith("video/") ||
                needsDarkThumbnailBg(selectedAsset)
                  ? "bg-[#123C30]"
                  : "bg-[#F7F8F5]"
              }`}
            >
              {selectedAsset.mimeType.startsWith("video/") ? (
                <video
                  src={selectedAsset.path}
                  controls
                  className="max-h-72 w-full bg-black object-contain"
                />
              ) : (
                <div className="relative aspect-16/10 w-full">
                  <Image
                    src={selectedAsset.path}
                    alt={selectedAsset.name}
                    fill
                    unoptimized
                    sizes="(min-width: 640px) 600px, 100vw"
                    className="object-contain p-4"
                  />
                </div>
              )}
            </div>

            <p className="text-[13px] leading-relaxed text-[#5C6B63]">
              {selectedAsset.description}
            </p>

            <dl className="divide-y divide-[#E3E7E2] rounded-lg border border-[#E3E7E2] bg-white text-xs">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Nama Berkas</dt>
                <dd className="truncate font-medium text-[#172720]">
                  {selectedAsset.filename}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Format</dt>
                <dd className="font-medium text-[#172720]">
                  {selectedAsset.mimeType}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-[#5C6B63]">Ukuran</dt>
                <dd className="font-medium tabular-nums text-[#172720]">
                  {formatBytes(selectedAsset.sizeBytes)}
                </dd>
              </div>
              <div className="px-4 py-3">
                <dt className="text-[#5C6B63]">URL Aset</dt>
                <dd className="mt-1.5 flex items-center gap-2">
                  <span className="flex-1 truncate rounded-md border border-[#E3E7E2] bg-[#F7F8F5] px-2.5 py-1.5 text-xs text-[#172720]">
                    {selectedAsset.path}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(selectedAsset)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-[#123C30] px-3 text-xs font-medium text-white hover:bg-[#0D2E25]"
                  >
                    {copiedId === selectedAsset.id ? (
                      <Check className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {copiedId === selectedAsset.id ? "Tersalin" : "Salin"}
                    </span>
                  </button>
                </dd>
              </div>
              <div className="px-4 py-3">
                <dt className="text-[#5C6B63]">Penggunaan</dt>
                <dd className="mt-1 leading-relaxed text-[#172720]">
                  {selectedAsset.usageLocation}
                </dd>
              </div>
            </dl>

            <div className="flex items-start gap-2.5 rounded-lg border border-[#E3E7E2] bg-[#F7F8F5] p-3.5 text-xs text-[#5C6B63]">
              <ShieldCheck
                className="mt-0.5 size-4 shrink-0 text-[#123C30]"
                aria-hidden="true"
              />
              <p className="leading-relaxed">
                {selectedAsset.isStaticRepo
                  ? "Aset brand inti dilindungi dari penghapusan agar tampilan antarmuka publik tetap terjaga."
                  : "Berkas unggahan tidak dapat dihapus langsung dari halaman ini guna mencegah tautan gambar terputus pada profil UMKM."}
              </p>
            </div>
          </div>
        ) : null}
      </AdminDetailDrawer>
    </div>
  );
}
