"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, Bookmark, MapPin, RotateCcw, Search } from "lucide-react";
import { BookmarkButton } from "@/components/business/bookmark-button";
import { BusinessMonogram } from "@/components/business/business-monogram";
import { useBookmarks } from "@/hooks/use-bookmarks";
import { formatSeekingLabel, resolveBusinessCover } from "@/lib/business";
import { ROUTES } from "@/lib/constants";
import {
  BUSINESS_CATEGORIES,
  type Business,
  type BusinessCategory,
} from "@/types/business";

type CategoryFilter = "Semua" | BusinessCategory;
const CATEGORY_OPTIONS: CategoryFilter[] = ["Semua", ...BUSINESS_CATEGORIES];

function LumoraSymbol({ size = 24 }: { size?: number }) {
  return (
    <Image
      src="/img/logo-symbol.png"
      alt="LUMORA"
      width={size}
      height={size}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

/**
 * Interactive discovery section backed by real published businesses.
 * Uses real search, category, location filtering, and authenticated bookmarks.
 */
export function PartnerDiscoveryCatalog({
  businesses,
}: {
  businesses: Business[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("Semua");
  const [location, setLocation] = useState("Semua");
  const {
    savedSlugs,
    pendingSlug,
    loading: bookmarksLoading,
    error: bookmarkError,
    toggleBookmark,
  } = useBookmarks();

  const locations = useMemo(() => {
    const unique = Array.from(
      new Set(
        businesses
          .map((item) => item.location?.trim())
          .filter((loc): loc is string => Boolean(loc)),
      ),
    ).sort((a, b) => a.localeCompare(b, "id"));
    return ["Semua", ...unique];
  }, [businesses]);

  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("id");
    return businesses.filter((business) => {
      if (category !== "Semua" && business.category !== category) {
        return false;
      }
      if (location !== "Semua" && business.location.trim() !== location) {
        return false;
      }
      if (!term) return true;
      const seekingText = (business.seeking ?? [])
        .map((need) => formatSeekingLabel(need))
        .join(" ");
      const searchable = [
        business.name,
        business.category,
        business.location,
        business.description,
        seekingText,
      ]
        .join(" ")
        .toLocaleLowerCase("id");
      return searchable.includes(term);
    });
  }, [businesses, category, location, query]);

  const displayed = filtered.slice(0, 6);
  const hasActiveFilter =
    query.trim().length > 0 || category !== "Semua" || location !== "Semua";

  function handleReset() {
    setQuery("");
    setCategory("Semua");
    setLocation("Semua");
  }

  if (businesses.length === 0) {
    return (
      <div className="rounded-[12px] border border-[#E1E4DE] bg-white p-8 text-center">
        <p className="text-[16px] font-medium text-[#171717]">
          Katalog bisnis belum dapat dimuat saat ini.
        </p>
        <p className="mt-2 text-[14px] text-[#626760]">
          Buka halaman Jelajahi Bisnis untuk melihat profil UMKM yang dipublikasikan.
        </p>
        <Link
          href={ROUTES.explore}
          className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-[8px] bg-[#123C30] px-4 text-[14px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
        >
          <span>Buka Jelajahi Bisnis</span>
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Compact filter toolbar */}
      <div className="rounded-[12px] border border-[#E1E4DE] bg-white p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_180px_auto]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#626760]"
              aria-hidden="true"
            />
            <label htmlFor="partner-discovery-search" className="sr-only">
              Cari bisnis, kota, atau kebutuhan kemitraan
            </label>
            <input
              id="partner-discovery-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama usaha, kota, atau kebutuhan kemitraan..."
              className="h-10 w-full rounded-[8px] border border-[#E1E4DE] bg-[#F7F8F5] pl-10 pr-3 text-[14px] text-[#171717] placeholder:text-[#626760] focus:border-[#123C30] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="partner-discovery-category" className="sr-only">
              Filter kategori usaha
            </label>
            <select
              id="partner-discovery-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as CategoryFilter)
              }
              className="h-10 w-full rounded-[8px] border border-[#E1E4DE] bg-white px-3 text-[14px] text-[#171717] focus:border-[#123C30] focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === "Semua" ? "Semua kategori" : option}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="partner-discovery-location" className="sr-only">
              Filter lokasi usaha
            </label>
            <select
              id="partner-discovery-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              className="h-10 w-full rounded-[8px] border border-[#E1E4DE] bg-white px-3 text-[14px] text-[#171717] focus:border-[#123C30] focus:outline-none"
            >
              {locations.map((option) => (
                <option key={option} value={option}>
                  {option === "Semua" ? "Semua lokasi" : option}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter ? (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-[8px] border border-[#E1E4DE] bg-white px-3.5 text-[14px] font-medium text-[#171717] transition-colors hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E1E4DE] pt-3 text-[13px] text-[#626760]">
          <p role="status">
            Menampilkan{" "}
            <span className="font-medium tabular-nums text-[#171717]">
              {displayed.length}
            </span>{" "}
            dari{" "}
            <span className="font-medium tabular-nums text-[#171717]">
              {filtered.length}
            </span>{" "}
            profil dipublikasikan
          </p>
          <Link
            href={ROUTES.explore}
            className="inline-flex items-center gap-1 font-medium text-[#123C30] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
          >
            <span>Lihat katalog lengkap</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {bookmarkError ? (
        <p className="mt-3 text-[14px] text-red-700" role="alert">
          {bookmarkError}
        </p>
      ) : null}

      {/* Real business cards */}
      {displayed.length > 0 ? (
        <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {displayed.map((business) => {
            const coverImage = resolveBusinessCover(
              business.slug,
              business.coverImage,
              business.name,
            );
            const seekingItems = (business.seeking ?? [])
              .map((need) => formatSeekingLabel(need))
              .filter(Boolean)
              .slice(0, 2);

            return (
              <li key={business.id}>
                <article className="group flex h-full flex-col overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white transition-colors hover:border-[#C5CCC4]">
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#ECEEE7]">
                    {coverImage ? (
                      <Image
                        src={coverImage}
                        alt={`Foto usaha ${business.name}`}
                        fill
                        unoptimized
                        sizes="(min-width: 1024px) 360px, (min-width: 768px) 46vw, 100vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        style={{
                          objectPosition: business.coverPosition ?? "center",
                        }}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <BusinessMonogram
                          name={business.name}
                          className="h-14 w-14 text-xl"
                        />
                      </div>
                    )}
                    <div className="absolute right-3 top-3">
                      <BookmarkButton
                        name={business.name}
                        saved={savedSlugs.includes(business.slug)}
                        saving={
                          bookmarksLoading || pendingSlug === business.slug
                        }
                        onToggle={() => toggleBookmark(business.slug)}
                        className="h-9 w-9 rounded-[8px] border-[#E1E4DE] bg-white/95"
                      />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2 text-[13px] text-[#626760]">
                      <span className="font-medium text-[#123C30]">
                        {business.category}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{business.location}</span>
                      </span>
                    </div>

                    <h3 className="mt-2 text-[18px] font-semibold leading-[1.35] text-[#171717]">
                      {business.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-[14px] leading-[1.6] text-[#626760]">
                      {business.description}
                    </p>

                    {seekingItems.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#E1E4DE] pt-3.5">
                        {seekingItems.map((label) => (
                          <span
                            key={label}
                            className="inline-flex items-center rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-1 text-[12px] font-medium text-[#171717]"
                          >
                            {label}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="mt-auto pt-4">
                      <Link
                        href={ROUTES.business(business.slug)}
                        className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#123C30] underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                      >
                        <span>Lihat profil</span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6 rounded-[12px] border border-[#E1E4DE] bg-white p-8 text-center">
          <p className="text-[16px] font-semibold text-[#171717]">
            Tidak ada UMKM yang cocok dengan filter ini
          </p>
          <p className="mt-1.5 text-[14px] text-[#626760]">
            Coba ubah kata kunci pencarian, kategori, atau lokasi.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="mt-4 inline-flex h-9 items-center justify-center rounded-[8px] border border-[#E1E4DE] bg-white px-4 text-[14px] font-medium text-[#171717] transition-colors hover:bg-[#F7F8F5]"
          >
            Reset filter
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Compact saved-business workspace preview backed by real bookmarks.
 * When signed in, displays the partner's saved businesses if available;
 * otherwise displays published businesses with working bookmark toggles.
 */
export function PartnerSavedPreview({
  businesses,
}: {
  businesses: Business[];
}) {
  const {
    savedSlugs,
    pendingSlug,
    loading: bookmarksLoading,
    error: bookmarkError,
    toggleBookmark,
  } = useBookmarks();

  const items = useMemo(() => {
    const saved = businesses.filter((item) => savedSlugs.includes(item.slug));
    if (saved.length > 0) {
      return saved.slice(0, 4);
    }
    return businesses.slice(0, 4);
  }, [businesses, savedSlugs]);

  const showingUserSaved = useMemo(
    () =>
      businesses.some((item) => savedSlugs.includes(item.slug)),
    [businesses, savedSlugs],
  );

  return (
    <div className="overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-white">
      <div className="flex items-center justify-between gap-3 border-b border-[#E1E4DE] px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Bookmark
            className="size-4 text-[#123C30]"
            aria-hidden="true"
          />
          <p className="text-[14px] font-semibold text-[#171717]">
            {showingUserSaved ? "Bisnis tersimpan di akunmu" : "Pratinjau daftar simpan"}
          </p>
        </div>
        <span className="text-[12px] tabular-nums text-[#626760]">
          {showingUserSaved
            ? `${savedSlugs.length} tersimpan`
            : "Masuk untuk menyimpan"}
        </span>
      </div>

      {bookmarkError ? (
        <p className="border-b border-[#E1E4DE] bg-red-50 px-5 py-2.5 text-[13px] text-red-700" role="alert">
          {bookmarkError}
        </p>
      ) : null}

      {items.length > 0 ? (
        <ul className="divide-y divide-[#E1E4DE]">
          {items.map((business) => {
            const coverImage = resolveBusinessCover(
              business.slug,
              business.coverImage,
              business.name,
            );
            const isSaved = savedSlugs.includes(business.slug);
            return (
              <li
                key={business.id}
                className="flex items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFBF9]"
              >
                <Link
                  href={ROUTES.business(business.slug)}
                  className="flex min-w-0 flex-1 items-center gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[8px] border border-[#E1E4DE] bg-[#F3F2EA]">
                    {coverImage ? (
                      <Image
                        src={coverImage}
                        alt={business.name}
                        fill
                        unoptimized
                        sizes="44px"
                        className="object-cover"
                        style={{
                          objectPosition: business.coverPosition ?? "center",
                        }}
                      />
                    ) : (
                      <BusinessMonogram
                        name={business.name}
                        className="h-full w-full rounded-none text-sm"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[#171717]">
                      {business.name}
                    </p>
                    <p className="truncate text-[13px] text-[#626760]">
                      {business.category} &middot; {business.location}
                    </p>
                  </div>
                </Link>

                <BookmarkButton
                  name={business.name}
                  saved={isSaved}
                  saving={bookmarksLoading || pendingSlug === business.slug}
                  onToggle={() => toggleBookmark(business.slug)}
                  className="h-9 w-9 rounded-[8px]"
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-5 py-6 text-[14px] text-[#626760]">
          Belum ada profil usaha yang dapat ditampilkan saat ini.
        </p>
      )}
    </div>
  );
}

interface DiscoveryScenario {
  id: string;
  label: string;
  query: string;
  summary: string;
  matches: Array<{
    business: Business;
    reason: string;
  }>;
}

/**
 * Builds strictly accurate discovery examples directly from real published businesses.
 * Every result is guaranteed to match the exact stated category, location, or seeking criteria.
 */
function buildAccurateDiscoveryScenarios(
  businesses: Business[],
): DiscoveryScenario[] {
  if (businesses.length === 0) return [];

  const scenarios: DiscoveryScenario[] = [];

  // 1. Exact (category + location) match — prefer F&B in Bandung when present,
  // otherwise select the largest real (category, location) pair in the dataset.
  const pairGroups = new Map<
    string,
    { category: BusinessCategory; location: string; items: Business[] }
  >();
  for (const biz of businesses) {
    const loc = biz.location.trim();
    if (!loc) continue;
    const key = `${biz.category}::${loc.toLocaleLowerCase("id")}`;
    const existing = pairGroups.get(key);
    if (existing) {
      existing.items.push(biz);
    } else {
      pairGroups.set(key, { category: biz.category, location: loc, items: [biz] });
    }
  }

  const fnbBandung = Array.from(pairGroups.values()).find(
    (group) =>
      group.category === "F&B" &&
      group.location.toLocaleLowerCase("id").includes("bandung"),
  );
  const largestPair = Array.from(pairGroups.values()).sort(
    (a, b) => b.items.length - a.items.length,
  )[0];
  const primaryPair =
    fnbBandung && fnbBandung.items.length > 0 ? fnbBandung : largestPair;

  if (primaryPair) {
    const shown = primaryPair.items.slice(0, 3);
    scenarios.push({
      id: "pair",
      label: `${primaryPair.category} · ${primaryPair.location}`,
      query: `Carikan UMKM kategori ${primaryPair.category} yang berlokasi di ${primaryPair.location}.`,
      summary: `Ditemukan ${primaryPair.items.length} profil dipublikasikan dengan kategori ${primaryPair.category} di ${primaryPair.location}:`,
      matches: shown.map((business) => ({
        business,
        reason: `Cocok pada kategori ${business.category} dan lokasi ${business.location}.`,
      })),
    });
  }

  // 2. Businesses actively listing partnership needs (seeking)
  const seekingBusinesses = businesses.filter(
    (biz) => Array.isArray(biz.seeking) && biz.seeking.length > 0,
  );
  if (seekingBusinesses.length > 0) {
    const shown = seekingBusinesses.slice(0, 3);
    scenarios.push({
      id: "seeking",
      label: "Membuka kemitraan",
      query: "UMKM mana saja yang sedang membuka kebutuhan kemitraan saat ini?",
      summary: `Ditemukan ${seekingBusinesses.length} profil dipublikasikan yang mencantumkan kebutuhan kemitraan:`,
      matches: shown.map((business) => {
        const needs = (business.seeking ?? [])
          .map((need) => formatSeekingLabel(need))
          .filter(Boolean)
          .slice(0, 2)
          .join(", ");
        return {
          business,
          reason: `Kebutuhan tertulis: ${needs}.`,
        };
      }),
    });
  }

  // 3. Another distinct category present in the dataset
  const otherCategoryGroup = BUSINESS_CATEGORIES.filter(
    (cat) => cat !== primaryPair?.category,
  )
    .map((cat) => ({
      category: cat,
      items: businesses.filter((biz) => biz.category === cat),
    }))
    .filter((group) => group.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length)[0];

  if (otherCategoryGroup) {
    const shown = otherCategoryGroup.items.slice(0, 3);
    scenarios.push({
      id: "category",
      label: `Kategori ${otherCategoryGroup.category}`,
      query: `Tampilkan profil UMKM di sektor ${otherCategoryGroup.category}.`,
      summary: `Ditemukan ${otherCategoryGroup.items.length} profil dipublikasikan pada kategori ${otherCategoryGroup.category}:`,
      matches: shown.map((business) => ({
        business,
        reason: `Kategori ${business.category} · Berlokasi di ${business.location}.`,
      })),
    });
  }

  return scenarios;
}

/**
 * Accurate catalog-matched discovery demonstration styled with LUMORA AI's
 * clean white conversational language inside the forest-green band.
 */
export function PartnerAiDiscoveryShowcase({
  businesses,
}: {
  businesses: Business[];
}) {
  const scenarios = useMemo(
    () => buildAccurateDiscoveryScenarios(businesses),
    [businesses],
  );
  const [selectedId, setSelectedId] = useState<string>(
    () => scenarios[0]?.id ?? "",
  );

  const activeScenario =
    scenarios.find((scenario) => scenario.id === selectedId) ?? scenarios[0];

  return (
    <div className="overflow-hidden rounded-[12px] border border-white/15 bg-white text-[#171717]">
      {/* Header matching Lumora AI visual language */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E4DE] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <LumoraSymbol size={24} />
          <div>
            <p className="text-[14px] font-semibold leading-tight text-[#171717]">
              Lumora AI
            </p>
            <p className="text-[12px] text-[#626760]">
              Simulasi pencarian berbasis katalog
            </p>
          </div>
        </div>

        {scenarios.length > 1 ? (
          <div
            role="tablist"
            aria-label="Pilih contoh kriteria pencarian"
            className="flex flex-wrap items-center gap-1.5"
          >
            {scenarios.map((scenario) => {
              const isActive = scenario.id === activeScenario?.id;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setSelectedId(scenario.id)}
                  className={
                    isActive
                      ? "rounded-[6px] bg-[#123C30] px-2.5 py-1 text-[12px] font-medium text-white transition-colors"
                      : "rounded-[6px] border border-[#E1E4DE] bg-[#F7F8F5] px-2.5 py-1 text-[12px] font-medium text-[#626760] transition-colors hover:border-[#C5CCC4] hover:text-[#171717]"
                  }
                >
                  {scenario.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Conversational body */}
      <div className="space-y-5 p-5 sm:p-6">
        {activeScenario ? (
          <>
            {/* User query aligned right */}
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-[12px] bg-[#E9EFEB] px-4 py-2.5 text-[14px] leading-[1.6] text-[#171717]">
                {activeScenario.query}
              </div>
            </div>

            {/* Assistant response aligned left with official LUMORA symbol */}
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                <LumoraSymbol size={22} />
              </div>
              <div className="min-w-0 flex-1 space-y-3.5">
                <p className="text-[14px] leading-[1.65] text-[#171717]">
                  {activeScenario.summary}
                </p>

                <ul className="divide-y divide-[#E1E4DE] rounded-[8px] border border-[#E1E4DE]">
                  {activeScenario.matches.map(({ business, reason }) => (
                    <li
                      key={business.id}
                      className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <p className="text-[14px] font-semibold text-[#171717]">
                            {business.name}
                          </p>
                          <span className="text-[12px] text-[#626760]">
                            {business.category} &middot; {business.location}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[13px] leading-[1.5] text-[#626760]">
                          {reason}
                        </p>
                      </div>
                      <Link
                        href={ROUTES.business(business.slug)}
                        className="inline-flex shrink-0 items-center gap-1 text-[13px] font-medium text-[#123C30] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                      >
                        <span>Lihat profil</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>

                <p className="text-[12px] leading-[1.6] text-[#626760]">
                  Contoh di atas mencocokkan profil yang benar-benar dipublikasikan di
                  katalog LUMORA sesuai kriteria yang dipilih. Untuk pencarian dengan
                  filter lengkap, gunakan halaman{" "}
                  <Link
                    href={ROUTES.explore}
                    className="font-medium text-[#123C30] underline underline-offset-2"
                  >
                    Jelajahi Bisnis
                  </Link>
                  .
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="py-6 text-center">
            <p className="text-[14px] font-medium text-[#171717]">
              Contoh pencocokan belum tersedia karena data katalog belum termuat.
            </p>
            <Link
              href={ROUTES.explore}
              className="mt-3 inline-flex items-center gap-1.5 text-[14px] font-medium text-[#123C30] underline-offset-4 hover:underline"
            >
              <span>Buka Jelajahi Bisnis</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {/* Clear AI disclosure footer */}
      <div className="border-t border-[#E1E4DE] bg-[#F7F8F5] px-5 py-3 text-[12px] leading-[1.55] text-[#626760]">
        Lumora AI membantu menyusun dan merangkum informasi, bukan memberi peringkat
        otomatis atau rekomendasi investasi. Hindari membagikan data sensitif saat
        menggunakan layanan AI.
      </div>
    </div>
  );
}
