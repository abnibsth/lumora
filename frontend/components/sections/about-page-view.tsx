import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ROUTES } from "@/lib/constants";

const PRINCIPLES = [
  {
    number: "01",
    title: "Bisnis sebelum angka.",
    description:
      "Di balik setiap target pertumbuhan selalu ada pemilik usaha, proses harian, dan pelanggan nyata. Cerita usaha perlu dipahami secara utuh sebelum membicarakan angka.",
  },
  {
    number: "02",
    title: "Teknologi harus mempermudah.",
    description:
      "Pelaku usaha tidak seharusnya terbebani istilah rumit atau dokumen berlapis. Perangkat digital seharusnya meringankan langkah, bukan menambah jarak.",
  },
  {
    number: "03",
    title: "AI membantu, manusia memutuskan.",
    description:
      "Lumora AI membantu merapikan cerita dan menyusun draf dari fakta yang Anda berikan. Setiap isi profil dan keputusan kerja sama tetap sepenuhnya berada di tangan manusia.",
  },
  {
    number: "04",
    title: "Kesempatan harus lebih mudah ditemukan.",
    description:
      "Peluang kemitraan tidak seharusnya hanya milik usaha yang sudah memiliki jaringan luas. Profil yang jelas membantu usaha kecil bertemu mitra yang tepat secara lebih adil.",
  },
] as const;

const UMKM_CAPABILITIES = [
  "Membangun profil bisnis yang rapi dan mudah dipahami.",
  "Menyajikan cerita usaha dan perjalanan perkembangan bisnis.",
  "Menyusun model bisnis melalui Business Model Canvas.",
  "Membuka dan mengelola peluang kemitraan yang relevan.",
] as const;

const PARTNER_CAPABILITIES = [
  "Menemukan UMKM berdasarkan kategori, lokasi, dan kebutuhan.",
  "Meninjau profil bisnis, cerita usaha, dan model bisnis secara terbuka.",
  "Memulai percakapan langsung dengan pemilik usaha.",
  "Mengajukan dan memantau permintaan kolaborasi secara terarah.",
] as const;

const PLATFORM_BOUNDARIES = [
  "Bukan platform crowdfunding.",
  "Bukan payment gateway.",
  "Tidak memproses transaksi investasi.",
  "Tidak memberikan rekomendasi investasi.",
] as const;

const JOURNEY_STEPS = [
  {
    step: "01",
    title: "Perkenalkan usaha",
    description:
      "Pemilik UMKM menyusun profil bisnis, cerita perjalanan, Business Model Canvas, serta kebutuhan kemitraan dalam satu halaman publik. Lumora AI tersedia untuk membantu merapikan draf.",
  },
  {
    step: "02",
    title: "Temukan bisnis",
    description:
      "Calon mitra menjelajahi direktori UMKM sesuai kategori, kota, atau peluang kerja sama yang dicari, lalu membaca konteks usaha secara menyeluruh sebelum menghubungi pemiliknya.",
  },
  {
    step: "03",
    title: "Bangun kemitraan",
    description:
      "Mitra dapat memulai percakapan langsung atau mengirim pengajuan kolaborasi secara terstruktur, sementara kedua pihak memantau perkembangannya dari dashboard masing-masing.",
  },
] as const;

export function AboutPageView() {
  return (
    <div className="bg-[#F3F2EA] text-[#171717]">
      {/* 1. Editorial Hero */}
      <section className="bg-[#F3F2EA] py-16 sm:py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] lg:gap-14">
            <div className="max-w-xl">
              <p className="text-[14px] font-medium text-[#123C30]">
                Tentang LUMORA
              </p>
              <h1 className="mt-4 text-balance text-[36px] font-semibold leading-[1.12] tracking-[-0.02em] text-[#171717] sm:text-[44px] lg:text-[52px]">
                Bisnis kecil layak mendapatkan panggung yang lebih besar.
              </h1>
              <p className="mt-6 text-[16px] leading-[1.7] text-[#626760]">
                LUMORA membantu pelaku UMKM Indonesia menyusun cerita, model bisnis,
                dan kebutuhan kemitraan menjadi profil yang jelas, sehingga calon
                mitra dapat mengenal usaha secara utuh dan memulai percakapan yang
                tepat.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href={ROUTES.registerUmkm}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#123C30] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  Buat profil bisnis
                </Link>
                <Link
                  href={ROUTES.explore}
                  className="inline-flex h-11 items-center justify-center rounded-[8px] border border-[#CFD5CE] bg-white px-5 text-[14px] font-medium text-[#171717] transition-colors hover:border-[#B8C2B8] hover:bg-[#F7F8F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
                >
                  Jelajahi bisnis
                </Link>
              </div>
            </div>

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-[#E8EAE3]">
              <Image
                src="/img/benner.png"
                alt="Pemilik usaha kopi lokal Indonesia tersenyum di tempat usahanya"
                fill
                priority
                sizes="(min-width: 1024px) 560px, 100vw"
                className="object-cover object-[68%_15%]"
              />
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Kenapa LUMORA Ada */}
      <section className="border-t border-[#E1E4DE] bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="order-2 lg:order-1 lg:col-span-6">
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[12px] border border-[#E1E4DE] bg-[#F3F2EA]">
                <Image
                  src="/asset%20lumora/sora%20craft.jpg"
                  alt="Pengrajin UMKM lokal Indonesia membuat produk kerajinan di ruang produksi"
                  fill
                  sizes="(min-width: 1024px) 540px, 100vw"
                  className="object-cover object-center"
                />
              </div>
            </div>

            <div className="order-1 lg:order-2 lg:col-span-6">
              <p className="text-[14px] font-medium text-[#626760]">
                Kenapa LUMORA ada
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Usaha yang hebat tidak selalu mudah ditemukan.
              </h2>
              <div className="mt-6 space-y-4 text-[16px] leading-[1.75] text-[#626760]">
                <p>
                  Banyak bisnis kecil di Indonesia dimulai dari dapur rumah, bengkel
                  sederhana, kios di sudut jalan, hingga toko lokal yang melayani
                  lingkungannya setiap hari.
                </p>
                <p>
                  Namun informasi tentang usaha sering kali tersebar di berbagai
                  percakapan, catatan pribadi, atau sekadar tersimpan dalam ingatan
                  pemiliknya. Saat ada peluang kerja sama, bisnis kecil kerap
                  kesulitan menjelaskan perjalanan dan kebutuhannya secara ringkas.
                </p>
                <p>
                  LUMORA hadir untuk merapikan informasi tersebut ke dalam satu
                  profil bisnis yang utuh, agar usaha kecil lebih mudah dipahami,
                  ditemukan, dan terhubung dengan mitra yang sesuai.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* 3. Yang Kami Percaya */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="max-w-2xl">
            <p className="text-[14px] font-medium text-[#626760]">
              Yang kami percaya
            </p>
            <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
              Prinsip yang menjaga arah LUMORA.
            </h2>
          </div>

          <div className="mt-12 grid gap-x-12 gap-y-10 border-t border-[#E1E4DE] pt-10 md:grid-cols-2">
            {PRINCIPLES.map((principle) => (
              <div
                key={principle.number}
                className="border-b border-[#E1E4DE] pb-8 last:border-b-0 last:pb-0 md:pb-10 md:[&:nth-last-child(2)]:border-b-0 md:[&:nth-last-child(2)]:pb-0"
              >
                <p className="text-[13px] font-medium tabular-nums text-[#123C30]">
                  {principle.number}
                </p>
                <h3 className="mt-3 text-[20px] font-semibold leading-[1.3] text-[#171717] sm:text-[22px]">
                  {principle.title}
                </h3>
                <p className="mt-3 text-[15px] leading-[1.7] text-[#626760]">
                  {principle.description}
                </p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* 4. Product Positioning (Restrained Forest Green Section) */}
      <section className="bg-[#123C30] py-20 text-white lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="max-w-2xl">
            <p className="text-[14px] font-medium text-[#CBE3CD]">
              Peran LUMORA
            </p>
            <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.16] tracking-[-0.015em] text-white sm:text-[34px] lg:text-[40px]">
              Menghubungkan usaha dengan kesempatan.
            </h2>
            <p className="mt-5 text-[16px] leading-[1.7] text-[#DCE9DF]">
              Sebagai platform digital pitching dan business discovery, LUMORA
              memberikan ruang yang terstruktur bagi UMKM untuk memperkenalkan
              usahanya sekaligus memudahkan calon mitra mengenal bisnis lokal
              sebelum memulai kerja sama.
            </p>
          </div>

          <div className="mt-14 grid gap-10 md:grid-cols-2 lg:gap-14">
            <div className="border-t border-white/15 pt-7">
              <h3 className="text-[20px] font-semibold text-white sm:text-[22px]">
                Untuk UMKM
              </h3>
              <p className="mt-2 text-[14px] leading-[1.65] text-[#CBE3CD]">
                Tampilkan usaha Anda secara lengkap agar lebih siap ketika peluang
                kemitraan datang.
              </p>
              <ul className="mt-6 space-y-3.5">
                {UMKM_CAPABILITIES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-[15px] leading-[1.6] text-[#EEF5F0]"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-[#AEDB70]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href={ROUTES.forBusiness}
                className="mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-white underline-offset-4 transition-colors hover:text-[#CBE3CD] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#AEDB70]"
              >
                <span>Lihat manfaat untuk UMKM</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="border-t border-white/15 pt-7">
              <h3 className="text-[20px] font-semibold text-white sm:text-[22px]">
                Untuk Mitra
              </h3>
              <p className="mt-2 text-[14px] leading-[1.65] text-[#CBE3CD]">
                Pahami latar belakang dan kebutuhan usaha secara objektif sebelum
                mengajukan kolaborasi.
              </p>
              <ul className="mt-6 space-y-3.5">
                {PARTNER_CAPABILITIES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3 text-[15px] leading-[1.6] text-[#EEF5F0]"
                  >
                    <Check
                      className="mt-1 size-4 shrink-0 text-[#AEDB70]"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Link
                href={ROUTES.forPartners}
                className="mt-7 inline-flex items-center gap-1.5 text-[14px] font-medium text-white underline-offset-4 transition-colors hover:text-[#CBE3CD] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#AEDB70]"
              >
                <span>Lihat manfaat untuk Mitra</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* Platform boundaries (secondary, clear, transparent) */}
          <div className="mt-14 border-t border-white/15 pt-8">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-4">
                <h3 className="text-[14px] font-semibold text-white">
                  Batasan yang kami jaga
                </h3>
                <p className="mt-1.5 text-[14px] leading-[1.65] text-[#CBE3CD]">
                  LUMORA berfokus pada penyusunan profil bisnis, penemuan usaha, dan
                  komunikasi awal antara UMKM dan calon mitra.
                </p>
              </div>
              <ul className="grid gap-x-8 gap-y-2.5 sm:grid-cols-2 lg:col-span-8">
                {PLATFORM_BOUNDARIES.map((boundary) => (
                  <li
                    key={boundary}
                    className="flex items-center gap-2.5 text-[14px] leading-[1.6] text-[#DCE9DF]"
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-[#AEDB70]"
                      aria-hidden="true"
                    />
                    <span>{boundary}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Container>
      </section>

      {/* 5. Concise Product Journey */}
      <section className="bg-white py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-[14px] font-medium text-[#626760]">
                Alur di LUMORA
              </p>
              <h2 className="mt-3 text-balance text-[28px] font-semibold leading-[1.18] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[38px]">
                Dari cerita usaha hingga peluang kerja sama.
              </h2>
            </div>
            <Link
              href={ROUTES.howItWorks}
              className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#123C30] underline-offset-4 transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
            >
              <span>Pelajari cara kerja</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>

          <ol className="mt-12 grid gap-8 md:grid-cols-3 lg:gap-10">
            {JOURNEY_STEPS.map((item) => (
              <li
                key={item.step}
                className="border-t border-[#E1E4DE] pt-6"
              >
                <p className="text-[13px] font-medium tabular-nums text-[#123C30]">
                  {item.step}
                </p>
                <h3 className="mt-3 text-[20px] font-semibold leading-[1.3] text-[#171717]">
                  {item.title}
                </h3>
                <p className="mt-3 text-[15px] leading-[1.7] text-[#626760]">
                  {item.description}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* 6. Final CTA */}
      <section className="border-t border-[#E1E4DE] bg-[#F3F2EA] py-20 lg:py-24">
        <Container className="max-w-[1200px]">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h2 className="text-balance text-[28px] font-semibold leading-[1.16] tracking-[-0.015em] text-[#171717] sm:text-[34px] lg:text-[40px]">
                Setiap usaha punya cerita. Setiap cerita punya kesempatan.
              </h2>
              <p className="mt-4 text-[16px] leading-[1.7] text-[#626760]">
                Mulai perkenalkan bisnismu atau temukan peluang kerja sama dengan
                UMKM Indonesia.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <Link
                href={ROUTES.registerUmkm}
                className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#123C30] px-5 text-[14px] font-medium text-white transition-colors hover:bg-[#0D2E25] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#123C30]"
              >
                Buat profil bisnis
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
