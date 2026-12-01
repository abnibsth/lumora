import type { Metadata } from "next";
import { BusinessDiscoveryExplorer } from "@/components/business/business-discovery-explorer";
import { Container } from "@/components/ui/container";
import { fetchBusinesses } from "@/lib/api";
import type { Business } from "@/types/business";

export const metadata: Metadata = {
  title: "Jelajahi Bisnis",
  description: "Jelajahi profil, cerita, perkembangan, dan kebutuhan UMKM dari berbagai daerah di Indonesia.",
};

export default async function ExplorePage() {
  let businesses: Business[] = [];
  let loadError = false;
  try {
    businesses = (await fetchBusinesses({ limit: 50 })).items;
  } catch {
    loadError = true;
  }

  return (
    <>
      <section
        className="marketing-banner-wave bg-forest py-16 text-white md:py-24"
        aria-labelledby="explore-title"
      >
        <Container>
          <div className="max-w-5xl">
            <p className="text-sm font-medium text-green">Jelajahi Bisnis</p>
            <h1
              id="explore-title"
              className="mt-5 max-w-4xl text-balance font-display text-[clamp(2.625rem,11vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-7xl"
            >
              Temukan bisnis lokal yang layak dikenal.
            </h1>
            <p className="mt-6 max-w-2xl text-lg leading-8 text-mint">
              Jelajahi cerita, perkembangan, dan kebutuhan UMKM dari berbagai daerah di Indonesia.
            </p>
          </div>
        </Container>
        <svg
          className="marketing-banner-wave-edge"
          viewBox="0 0 1440 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M0 44C160 4 320 4 480 44S800 96 960 52S1280 4 1440 36V100H0Z" />
        </svg>
      </section>

      <section className="pb-24 pt-10 md:pb-32 md:pt-14">
        <Container>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-display text-2xl font-semibold text-ink">Bisnis untuk kamu kenali</p>
            <p className="text-sm text-muted">Informasi berasal dari profil yang dipublikasikan pemilik.</p>
          </div>
          <div className="mt-7">
            {loadError ? (
              <p className="border-y border-line py-10 text-muted">Profil bisnis belum dapat dimuat. Coba lagi beberapa saat lagi.</p>
            ) : <BusinessDiscoveryExplorer full initialBusinesses={businesses} />}
          </div>
        </Container>
      </section>
    </>
  );
}
