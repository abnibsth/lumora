"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageIcon, Store } from "lucide-react";
import { uploadMediaApi } from "@/lib/api";
import { safeMediaUrl } from "@/lib/profile-management";
import type { ProfileForm } from "@/lib/dashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { UnavailableFields } from "./profile-fields";

function extractInitials(label?: string): string {
  const cleaned = (label || "")
    .replace(/^(logo|cover)\s+/i, "")
    .trim();
  if (!cleaned || /^(usaha|bisnis)$/i.test(cleaned)) return "";
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function ProfileImage({
  src,
  alt,
  fallbackName,
  className,
  contain = false,
}: {
  src?: string;
  alt: string;
  fallbackName?: string;
  className?: string;
  contain?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const safe = safeMediaUrl(src);
  const initials = contain ? extractInitials(fallbackName ?? alt) : "";

  return (
    <div className={`relative overflow-hidden rounded-lg bg-[#EDF4EE] ${className || ""}`}>
      {safe && failedSrc !== safe ? (
        <Image
          src={safe}
          alt={alt}
          fill
          unoptimized
          className={contain ? "object-contain p-1" : "object-cover"}
          onError={() => setFailedSrc(safe)}
        />
      ) : contain ? (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center bg-[#EDF4EE] text-xs font-semibold tracking-tight text-[#123C30]"
        >
          {initials ? (
            <span>{initials}</span>
          ) : (
            <Store className="size-4 text-[#123C30]/65" />
          )}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="flex h-full w-full items-center justify-center bg-[#F1F4F0] text-[#5C6B63]"
        >
          <ImageIcon className="size-5 opacity-60" />
        </div>
      )}
    </div>
  );
}

export function ProfileMediaStep({ form, disabled, highlightField, onChange, onBusyChange, onSessionExpired }: { form: ProfileForm; disabled: boolean; highlightField?: "logo" | "coverImage"; onChange: (form: ProfileForm) => void; onBusyChange: (busy: boolean) => void; onSessionExpired: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function upload(key: "logo" | "coverImage", file?: File) {
    if (!file || disabled || uploading) return;
    if (file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) { setMessage("Pilih JPEG, PNG, WebP, atau GIF berukuran maksimal 5 MB."); return; }
    setUploading(true); onBusyChange(true); setMessage("Mengunggah gambar...");
    const result = await uploadMediaApi(file);
    setUploading(false); onBusyChange(false);
    if (!result.ok || !result.url) { if (result.code === "unauthenticated") return onSessionExpired(); setMessage(result.error || "Gambar gagal diunggah."); return; }
    onChange({ ...form, [key]: result.url });
    setMessage("Upload berhasil. Simpan perubahan profil untuk menghubungkan gambar ini ke profil.");
  }
  return <div className="space-y-5"><div className="grid gap-5 sm:grid-cols-2">{(["logo", "coverImage"] as const).map((key) => {
    const isHighlighted = highlightField === key;
    return <div key={key} id={`profile-media-${key}`} className={`rounded-lg transition-colors ${isHighlighted ? "border border-[#123C30]/40 bg-[#EDF4EE]/60 p-3.5 ring-1 ring-[#123C30]/15" : ""}`}><Label htmlFor={`profile-upload-${key}`} className="font-medium text-[#172720]">{key === "logo" ? "Logo usaha" : "Foto cover"}</Label><ProfileImage src={form[key]} alt={key === "logo" ? "Logo usaha" : "Cover usaha"} contain={key === "logo"} className="mt-3 aspect-[4/3] border border-[#E3E7E2]" /><Input id={`profile-upload-${key}`} type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={disabled || uploading} onChange={(event) => { void upload(key, event.target.files?.[0]); event.target.value = ""; }} className="mt-3 min-h-10 border-[#E3E7E2] bg-white py-2 file:mr-2 file:text-xs" /><p className="mt-2 text-xs text-[#5C6B63]">JPEG, PNG, WebP, GIF · maksimal 5 MB</p>{form[key] ? <Button type="button" variant="ghost" disabled={disabled || uploading} onClick={() => onChange({ ...form, [key]: "" })} className="mt-2 h-9 text-xs text-red-700">Hapus {key === "logo" ? "logo" : "cover"} dari profil</Button> : null}</div>;
  })}</div>{message ? <p role="status" className="text-sm leading-6 text-[#123C30]">{message}</p> : null}<UnavailableFields labels={["Galeri foto bisnis"]} reason="Backend baru mendukung satu logo dan satu cover. Galeri belum dapat disimpan sebagai bagian profil." /><p className="text-xs leading-6 text-[#5C6B63]">Profil draft tidak tampil di publik. Namun URL file upload dapat diakses jika diketahui; jangan unggah dokumen atau foto sensitif.</p></div>;
}
