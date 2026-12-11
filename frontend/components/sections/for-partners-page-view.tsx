import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  FileText,
  MapPin,
  MessageSquare,
  Search,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { BusinessMonogram } from "@/components/business/business-monogram";
import {
  PartnerAiDiscoveryShowcase,
  PartnerDiscoveryCatalog,
  PartnerSavedPreview,
} from "@/components/sections/for-partners-interactive";
import {
  businessAge,
  formatSeekingLabel,
  resolveBusinessCover,
} from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import type { Business } from "@/types/business";

const PROFILE_REVIEW_POINTS = [
  {
    title: "Profil bisnis & identitas usaha",
    detail: "Kategori, lokasi, tahun berdiri, serta gambaran singkat operasional.",
  },
  {
    title: "Cerita usaha",
    detail: "Latar belakang pemilik dan alasan usaha tersebut dibangun.",
  },
  {
    title: "Perjalanan & pencapaian",
    detail: "Tonggak perkembangan usaha dari waktu ke waktu secara kronologis.",
  },
  {
    title: "Business Model Canvas",
    detail: "Ringkasan segmen pelanggan, proposisi nilai, kanal, dan alur kerja bisnis.",
  },
  {
    title: "Kebutuhan kemitraan",
    detail: "Jenis dukungan atau kolaborasi yang sedang dibuka oleh pemilik usaha.",
  },
] as const;

const COLLABORATION_WORKFLOW = [
  {
    step: "01",
    title: "Temukan UMKM",
    detail: "Saring katalog berdasarkan sektor usaha, lokasi, atau kebutuhan kemitraan.",
  },
  {
    step: "02",
    title: "Tinjau profil usaha",
    detail: "Pelajari cerita, perjalanan, dan Business Model Canvas secara menyeluruh.",
  },
  {
    step: "03",
    title: "Mulai percakapan langsung",
    detail: "Kirim pesan ke pemilik usaha untuk bertanya atau berdiskusi awal secara informal.",
  },
  {
    step: "04",
    title: "Bahas potensi kerja sama",
    detail: "Samakan ekspektasi ruang lingkup, kapasitas, dan rencana kolaborasi.",
  },
  {
    step: "05",
    title: "Ajukan permintaan kolaborasi resmi",
    detail: "Kirim proposal terstruktur dan pantau statusnya di Permintaan Kolaborasi serta Riwayat Kemitraan.",
  },
] as const;

function pickFeaturedProfile(businesses: Business[]): Business | null {
  if (businesses.length === 0) return null;

  return [...businesses].sort((a, b) => {
    const score = (biz: Business) => {
      let total = 0;
      if (resolveBusinessCover(biz.slug, biz.coverImage, biz.name)) total += 3;
      if (biz.milestones?.length) total += 2;
      if (biz.bmc?.length) total += 2;
      if (biz.seeking?.length) total += 2;
      if (biz.story?.trim()) total += 1;
      return total;
    };
    return score(b) - score(a);
  })[0];
}

export function ForPartnersPageView({
  businesses,
}: {
  businesses: Business[];
}) {
  const heroBusinesses = businesses.slice(0, 3);
  const heroCategories = Array.from(
    new Set(businesses.map((biz) => biz.category)),
  ).slice(0, 4);
  const heroLocations = Array.from(
    new Set(businesses.map((biz) => biz.location.trim()).filter(Boolean)),
  ).slice(0, 3);

  const featuredProfile = pickFeaturedProfile(businesses);
  const featuredCover = featuredProfile
    ? resolveBusinessCover(
        featuredProfile.slug,
        featuredProfile.coverImage,
        featuredProfile.name,
      )
    : undefined;
  const featuredSeeking = (featuredProfile?.seeking ?? [])
    .map((need) => formatSeekingLabel(need))
    .filter(Boolean)
    .slice(0, 3);

  return (
    <div className="bg-[#F3F2EA] text-[#171717]">
      {/* 1. Balanced 2-Column Hero (Forest Green, No Decorative Wave) */}
      <section className="bg-[#123C30] py-16 text-white sm:py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.06fr)] lg:gap-14">
            <div className="max-w-xl">
              <p className="text-[14px] font-medium text-[#B7DF68]">
                Untuk mitra bisnis
              </p>
              <h1 className="mt-4 text-balance text-[36px] font-semibold leading-[1.12] tracking-[-0.02em] text-white sm:text-[44px] lg:text-[52px]">
                Temukan bisnis lokal. Bangun kemitraan baru.
              </h1>
              <p className="mt-5 text-[16px] leading-[1.7] text-[#DCE9DF]">
                Jelajahi potensi UMKM Indonesia, pahami model bisnisnya, dan mulai
                kolaborasi sesuai kebutuhanmu.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={ROUTES.explore}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#B7DF68] px-5 text-[14px] font-medium text-[#123C30] transition-colors hover:bg-[#A6D155] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B7DF68]"
                >
                  Jelajahi bisnis
                </Link>
                <Link
                  href={ROUTES.registerMitra}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] border border-white/30 bg-transparent px-5 text-[14px] font-medium text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B7DF68]"
                >
                  Daftar sebagai mitra
                </Link>
              </div>
            </div>

            {/* Right column: Actual LUMORA business discovery showcase */}
            <div className="overflow-hidden rounded-[12px] border border-white/15 bg-white text-[#171717]">
              <div className="flex items-center justify-between gap-3 border-b border-[#E1E4DE] px-5 py-3.5">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#171717]">
                  <Search
                    className="size-4 text-[#123C30]"
                    aria-hidden="true"
                  />
                  <span>Direktori UMKM LUMORA</span>
                </div>
                <Link
                  href={ROUTES.explore}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#123C30] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  <span>Buka katalog</span>
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>

              {heroCategories.length > 0 || heroLocations.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#E1E4DE] bg-[#F7F8F5] px-5 py-3 text-[12px] text-[#626760]">
                  {heroCategories.length > 0 ? (
                    <span>
                      Sektor:{" "}
                      <span className="font-medium text-[#171717]">
                        {heroCategories.join(", ")}
                      </span>
                    </span>
                  ) : null}
                  {heroLocations.length > 0 ? (
                    <span>
                      Kota:{" "}
                      <span className="font-medium text-[#171717]">
                        {heroLocations.join(", ")}
                      </span>
                    </span>
                  ) : null}
                </div>
              ) : null}

              {heroBusinesses.length > 0 ? (
                <ul className="divide-y divide-[#E1E4DE]">
                  {heroBusinesses.map((business) => {
                    const thumb = resolveBusinessCover(
                      business.slug,
                      business.coverImage,
                      business.name,
                    );
                    const firstNeed = business.seeking?.[0]
                      ? formatSeekingLabel(business.seeking[0])
                      : null;

                    return (
                      <li key={business.id}>
                        <Link
                          href={ROUTES.business(business.slug)}
                          className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFBF9] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#123C30]"
                        >
                          <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-[8px] border border-[#E1E4DE] bg-[#F3F2EA]">
                            {thumb ? (
                              <Image
                                src={thumb}
                                alt={`Foto ${business.name}`}
                                fill
                                unoptimized
                                sizes="64px"
                                className="object-cover"
                                style={{
                                  objectPosition:
                                    business.coverPosition ?? "center",
                                }}
                              />
                            ) : (
                              <BusinessMonogram
                                name={business.name}
                                className="h-full w-full rounded-none text-base"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[15px] font-semibold text-[#171717] group-hover:text-[#123C30]">
                              {business.name}
                            </p>
                            <p className="mt-0.5 truncate text-[13px] text-[#626760]">
                              {business.category} &middot; {business.location}
                            </p>
                            {firstNeed ? (
                              <p className="mt-1 truncate text-[12px] font-medium text-[#123C30]">
                                Membuka: {firstNeed}
                              </p>
                            ) : null}
                          </div>

                          <ArrowRight
                            className="size-4 shrink-0 text-[#626760] transition-transform group-hover:translate-x-0.5 group-hover:text-[#123C30]"
                            aria-hidden="true"
                          />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="px-5 py-8 text-center">
                  <p className="text-[14px] font-medium text-[#171717]">
                    Profil UMKM dipublikasikan tersedia di halaman Jelajahi Bisnis.
                  </p>
                  <Link
                    href={ROUTES.explore}
                    className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#123C30] underline-offset-4 hover:underline"
                  >
                    <span>Jelajahi katalog</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Temukan Section (Interactive Real Catalog Preview) */}
      <section className="bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="max-w-2xl">
            <p className="text-[14px] font-medium text-[#123C30]">
              Temukan UMKM
            </p>
            <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[40px]">
              Peluang yang sesuai dengan kebutuhanmu.
            </h2>
            <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
              Telusuri profil UMKM yang telah dipublikasikan berdasarkan sektor
              usaha, kota, dan kebutuhan kemitraan yang sedang dibuka.
            </p>
          </div>

          <div className="mt-10">
            <PartnerDiscoveryCatalog businesses={businesses} />
          </div>
        </Container>
      </section>

      {/* 3. Pahami Section (Actual Business Profile Preview) */}
      <section className="border-t border-[#E1E4DE] bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Pahami profil usaha
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Kenali bisnis sebelum memulai kerja sama.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Setiap profil publik di LUMORA disusun langsung oleh pemilik UMKM
                agar mitra bisa membaca konteks usaha secara runtut sebelum
                menghubungi pemiliknya.
              </p>

              <ul className="mt-8 space-y-4 border-t border-[#E1E4DE] pt-6">
                {PROFILE_REVIEW_POINTS.map((point) => (
                  <li key={point.title} className="flex items-start gap-3">
                    <Check
                      className="mt-1 size-4 shrink-0 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-[15px] font-medium text-[#171717]">
                        {point.title}
                      </p>
                      <p className="mt-0.5 text-[14px] leading-[1.6] text-[#626760]">
                        {point.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            {/* Right: Real published business profile preview */}
            <div className="lg:col-span-7">
              {featuredProfile ? (
                <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ECEEE7]">
                    {featuredCover ? (
                      <Image
                        src={featuredCover}
                        alt={`Suasana usaha ${featuredProfile.name}`}
                        fill
                        unoptimized
                        sizes="(min-width: 1024px) 660px, 100vw"
                        className="object-cover"
                        style={{
                          objectPosition:
                            featuredProfile.coverPosition ?? "center",
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#123C30] text-white">
                        <BusinessMonogram
                          name={featuredProfile.name}
                          className="h-16 w-16 bg-white/15 text-2xl text-white"
                        />
                      </div>
                    )}
                  </div>

                  <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#626760]">
                          <span className="font-medium text-[#123C30]">
                            {featuredProfile.category}
                          </span>
                          <span aria-hidden="true">&middot;</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5" aria-hidden="true" />
                            <span>{featuredProfile.location}</span>
                          </span>
                          <span aria-hidden="true">&middot;</span>
                          <span>
                            Berdiri {featuredProfile.foundedYear} (
                            {businessAge(featuredProfile.foundedYear)})
                          </span>
                        </div>
                        <h3 className="mt-2 text-[22px] font-semibold text-[#171717]">
                          {featuredProfile.name}
                        </h3>
                      </div>

                      <Link
                        href={ROUTES.business(featuredProfile.slug)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#E1E4DE] bg-[#F7F8F5] px-3.5 text-[13px] font-medium text-[#123C30] transition-colors hover:border-[#C5CCC4] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                      >
                        <span>Buka profil lengkap</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>

                    <p className="mt-4 text-[14px] leading-[1.7] text-[#626760]">
                      {featuredProfile.story?.trim()
                        ? featuredProfile.story.slice(0, 220) +
                          (featuredProfile.story.length > 220 ? "..." : "")
                        : featuredProfile.description}
                    </p>

                    <div className="mt-6 grid gap-6 border-t border-[#E1E4DE] pt-6 sm:grid-cols-2">
                      {/* Real Milestones */}
                      <div>
                        <p className="text-[13px] font-semibold text-[#171717]">
                          Perjalanan usaha
                        </p>
                        {featuredProfile.milestones?.length ? (
                          <ol className="mt-3 space-y-2.5">
                            {featuredProfile.milestones
                              .slice(0, 3)
                              .map((milestone) => (
                                <li
                                  key={`${milestone.year}-${milestone.title}`}
                                  className="flex items-baseline gap-3 text-[13px]"
                                >
                                  <span className="shrink-0 font-semibold tabular-nums text-[#123C30]">
                                    {milestone.year}
                                  </span>
                                  <span className="text-[#626760]">
                                    {milestone.title}
                                  </span>
                                </li>
                              ))}
                          </ol>
                        ) : (
                          <p className="mt-2 text-[13px] text-[#626760]">
                            Perjalanan usaha ditampilkan pada halaman profil lengkap.
                          </p>
                        )}
                      </div>

                      {/* Real BMC Summary */}
                      <div>
                        <p className="text-[13px] font-semibold text-[#171717]">
                          Ringkasan Business Model Canvas
                        </p>
                        {featuredProfile.bmc?.length ? (
                          <dl className="mt-3 space-y-2.5">
                            {featuredProfile.bmc.slice(0, 3).map((block) => (
                              <div key={block.label}>
                                <dt className="text-[12px] font-medium text-[#123C30]">
                                  {block.label}
                                </dt>
                                <dd className="line-clamp-1 text-[13px] text-[#626760]">
                                  {block.value}
                                </dd>
                              </div>
                            ))}
                          </dl>
                        ) : (
                          <p className="mt-2 text-[13px] text-[#626760]">
                            Ringkasan model bisnis tersedia pada profil lengkap.
                          </p>
                        )}
                      </div>
                    </div>

                    {featuredSeeking.length > 0 ? (
                      <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#E1E4DE] pt-5">
                        <span className="text-[12px] font-medium text-[#626760]">
                          Kebutuhan kemitraan:
                        </span>
                        {featuredSeeking.map((need) => (
                          <span
                            key={need}
                            className="inline-flex items-center rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-1 text-[12px] font-medium text-[#171717]"
                          >
                            {need}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="rounded-[12px] border border-[#E1E4DE] bg-[#F7F8F5] p-8 text-center">
                  <p className="text-[15px] font-medium text-[#171717]">
                    Pratinjau profil bisnis tersedia setelah katalog termuat.
                  </p>
                  <Link
                    href={ROUTES.explore}
                    className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#123C30] underline-offset-4 hover:underline"
                  >
                    <span>Lihat profil di Jelajahi Bisnis</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* 4. Simpan Section (Compact 2-Column Workspace Preview) */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-16 lg:py-20">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Daftar tersimpan
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px]">
                Simpan bisnis yang menarik perhatianmu.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Tandai UMKM yang relevan agar mudah ditinjau kembali kapan saja
                melalui dashboard mitra tanpa harus mencari ulang dari awal.
              </p>
              <p className="mt-3 text-[14px] leading-[1.6] text-[#626760]">
                Fitur simpan terhubung langsung dengan akunmu. Jika belum masuk,
                menekan tombol simpan akan mengarahkanmu ke halaman masuk terlebih
                dahulu.
              </p>
            </div>

            <div className="lg:col-span-7">
              <PartnerSavedPreview businesses={businesses} />
            </div>
          </div>
        </Container>
      </section>

      {/* 5. Tanya Lumora AI Section (Accurate White-Surface Discovery Showcase) */}
      <section className="bg-[#123C30] py-20 text-white lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#B7DF68]">
                Tanya Lumora AI
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.16] tracking-[-0.015em] text-white sm:text-[34px] lg:text-[40px]">
                Temukan bisnis dengan bahasamu sendiri.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#DCE9DF]">
                Cari profil UMKM berdasarkan kategori, kota, atau kebutuhan
                kemitraan secara ringkas. Semua informasi bersumber langsung dari
                profil yang dipublikasikan pemilik usaha.
              </p>
              <div className="mt-8 border-t border-white/15 pt-6">
                <p className="text-[14px] font-semibold text-white">
                  Transparan dan tanpa peringkat tersembunyi
                </p>
                <p className="mt-2 text-[14px] leading-[1.65] text-[#CBE3CD]">
                  LUMORA tidak menentukan kelayakan bisnis atau memberikan
                  rekomendasi investasi. Evaluasi dan keputusan kerja sama tetap
                  sepenuhnya berada di tanganmu.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <PartnerAiDiscoveryShowcase businesses={businesses} />
            </div>
          </div>
        </Container>
      </section>

      {/* 6. Mulai Percakapan Section (Communication & Collaboration Workflow) */}
      <section className="bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <p className="text-[14px] font-medium text-[#123C30]">
                Komunikasi &amp; kolaborasi
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Dari ketertarikan menjadi kolaborasi.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                LUMORA memisahkan diskusi awal yang fleksibel dengan pengajuan
                kolaborasi resmi agar proses penjajakan tetap rapi bagi kedua
                pihak.
              </p>

              <ol className="mt-8 space-y-5 border-t border-[#E1E4DE] pt-6">
                {COLLABORATION_WORKFLOW.map((item) => (
                  <li key={item.step} className="flex items-start gap-3.5">
                    <span className="mt-0.5 text-[13px] font-semibold tabular-nums text-[#123C30]">
                      {item.step}
                    </span>
                    <div>
                      <p className="text-[15px] font-semibold text-[#171717]">
                        {item.title}
                      </p>
                      <p className="mt-0.5 text-[14px] leading-[1.6] text-[#626760]">
                        {item.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Right: Compact illustrative messaging + collaboration request showcase */}
            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E1E4DE] bg-[#F7F8F5] px-5 py-3.5">
                  <div className="flex items-center gap-2 text-[14px] font-semibold text-[#171717]">
                    <MessageSquare
                      className="size-4 text-[#123C30]"
                      aria-hidden="true"
                    />
                    <span>Alur Pesan &amp; Permintaan Kolaborasi</span>
                  </div>
                  <span className="rounded-[6px] border border-[#E1E4DE] bg-white px-2.5 py-0.5 text-[12px] font-medium text-[#626760]">
                    Contoh ilustrasi alur
                  </span>
                </div>

                {/* Part 1: Informal direct conversation */}
                <div className="space-y-4 p-5 sm:p-6">
                  <div className="flex items-center justify-between text-[12px] font-medium text-[#626760]">
                    <span>1. Percakapan langsung (diskusi awal)</span>
                    <span>Independen dari status pengajuan</span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex justify-end">
                      <div className="max-w-[82%] rounded-[10px] bg-[#E9EFEB] px-4 py-3">
                        <p className="text-[12px] font-medium text-[#123C30]">
                          Calon Mitra
                        </p>
                        <p className="mt-1 text-[14px] leading-[1.6] text-[#171717]">
                          Halo, kami sudah membaca profil dan kebutuhan distribusi
                          usaha Anda. Apakah memungkinkan kita berdiskusi mengenai
                          kapasitas produksi bulanan terlebih dahulu?
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-start">
                      <div className="max-w-[82%] rounded-[10px] border border-[#E1E4DE] bg-[#FAFBF9] px-4 py-3">
                        <p className="text-[12px] font-medium text-[#626760]">
                          Pemilik UMKM
                        </p>
                        <p className="mt-1 text-[14px] leading-[1.6] text-[#171717]">
                          Halo, terima kasih sudah menghubungi. Tentu, saat ini
                          kapasitas kami siap untuk suplai berkala dan kami terbuka
                          membahas detail pengiriman.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Part 2: Formal collaboration proposal event */}
                <div className="border-t border-[#E1E4DE] bg-[#FAFBF9] p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#171717]">
                      <FileText
                        className="size-4 text-[#123C30]"
                        aria-hidden="true"
                      />
                      <span>2. Pengajuan kolaborasi resmi</span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#92400E]">
                      <span
                        className="size-2 rounded-full bg-amber-500"
                        aria-hidden="true"
                      />
                      Menunggu respons
                    </span>
                  </div>

                  <div className="mt-3 rounded-[8px] border border-[#E1E4DE] bg-white p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-[#171717]">
                        Proposal Kemitraan Distribusi Regional
                      </span>
                      <span className="text-[#626760]">
                        Tercatat di Permintaan Kolaborasi
                      </span>
                    </div>
                    <p className="mt-2 text-[13px] leading-[1.6] text-[#626760]">
                      Setelah diskusi awal cocok, mitra dapat mengirim pengajuan
                      kolaborasi formal lengkap dengan jenis kemitraan dan detail
                      proposal. Pemilik UMKM dapat meninjau, menerima, atau menolak
                      pengajuan langsung dari dashboard.
                    </p>
                  </div>

                  <p className="mt-3 text-[12px] leading-[1.55] text-[#626760]">
                    Contoh di atas hanya mengilustrasikan alur kerja fitur Pesan
                    dan Permintaan Kolaborasi di LUMORA, bukan percakapan pengguna
                    nyata.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 7. Final CTA */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-[28px] font-semibold leading-[1.16] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[40px]">
                Kemitraan baru dimulai dari menemukan bisnis yang tepat.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Jelajahi UMKM Indonesia dan mulai bangun hubungan bisnis yang
                relevan dengan kebutuhanmu.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={ROUTES.registerMitra}
                className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#123C30] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
              >
                Daftar sebagai mitra
              </Link>
              <Link
                href={ROUTES.explore}
                className="inline-flex h-11 items-center justify-center rounded-[8px] border border-[#CFD5CE] bg-white px-5 text-[14px] font-medium text-[#171717] transition-colors hover:border-[#B8C2B8] hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
              >
                Jelajahi bisnis
              </Link>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
