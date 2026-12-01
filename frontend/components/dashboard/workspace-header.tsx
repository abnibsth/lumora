"use client";

import type { WorkspaceView } from "@/lib/dashboard";

const content = {
  profiles: ["Profil Bisnis", "Kelola identitas, lokasi, foto, dan detail utama usaha. Draft tetap privat sampai diterbitkan."],
  story: ["Cerita Usaha", "Ceritakan latar belakang usaha dan catat perjalanan serta pencapaian bisnis."],
  canvas: ["Business Model Canvas", "Susun sembilan blok model bisnis untuk profil yang dipilih."],
  saved: ["Peluang & Mitra", "Kelola kebutuhan kerja sama usaha dan profil bisnis yang kamu simpan."],
  ai: ["Lumora AI", "Susun draft dari fakta usahamu, lalu tinjau hasilnya di setiap bagian workspace."],
} as const;
export function WorkspacePageHeader({ view }: { view: WorkspaceView }) {
  if (!(view in content)) return null;
  const [title, description] = content[view as keyof typeof content];
  return (
    <header className="mb-5">
      <h1 className="text-xl font-semibold tracking-tight text-[#172720] sm:text-2xl">
        {title}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-[#5C6B63]">{description}</p>
    </header>
  );
}
