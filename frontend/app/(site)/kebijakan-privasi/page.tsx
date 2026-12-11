import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ShieldCheck,
  Lock,
  Eye,
  Sparkles,
  Scale,
  Users,
  CheckCircle2,
  FileText,
  UserCheck,
  ArrowRight,
  Database,
  Mail,
} from "lucide-react";
import { Container } from "@/components/ui/container";
import { buttonStyles } from "@/components/ui/button";
import { AboutPageView } from "@/components/sections/about-page-view";
import { ForBusinessPageView } from "@/components/sections/for-business-page-view";
import { ForPartnersPageView } from "@/components/sections/for-partners-page-view";
import { fetchBusinesses } from "@/lib/api";
import { ROUTES } from "@/lib/constants";
import type { Business } from "@/types/business";

const editorialExamples = [
  { slug: "kopi-ruang-senja", name: "Kopi Ruang Senja", category: "F&B", location: "Bandung", coverImage: "/asset%20lumora/kopi%20ruang%20senja.jpg" },
  { slug: "arunika-bakery", name: "Arunika Bakery", category: "F&B", location: "Bogor", coverImage: "/asset%20lumora/arunika%20bakery.jpg" },
  { slug: "nara-studio", name: "Nara Studio", category: "Kreatif", location: "Jakarta", coverImage: "/asset%20lumora/nara%20studio.jpg" },
];
const businesses = editorialExamples;

const pageMetadata: Record<string, Metadata> = {
  "how-it-works": { title: "Cara Kerja", description: "Pelajari bagaimana LUMORA mengubah informasi bisnis menjadi profil yang mudah ditemukan." },
  "for-business": { title: "Untuk UMKM", description: "Bangun profil bisnis profesional, ceritakan perjalanan usahamu, dan buka peluang kemitraan baru bersama LUMORA." },
  "for-partners": { title: "Untuk Mitra", description: "Jelajahi profil UMKM Indonesia, pahami model bisnisnya, dan bangun kemitraan yang relevan melalui LUMORA." },
  about: { title: "Tentang LUMORA", description: "Kenali tujuan, prinsip, dan peran LUMORA dalam menghubungkan UMKM Indonesia dengan calon mitra bisnis." },
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ view?: string }> }): Promise<Metadata> {
  const { view } = await searchParams;
  return pageMetadata[view ?? ""] ?? {
    title: "Kebijakan Privasi",
    description: "Pelajari bagaimana LUMORA mengumpulkan, mengelola, dan melindungi data pribadi pelaku UMKM dan Mitra Bisnis secara aman dan transparan.",
  };
}

function Hero({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description: string; actions?: React.ReactNode }) {
  return (
    <section className="marketing-banner-wave bg-forest py-20 text-white md:py-28">
      <Container>
        <div className="max-w-5xl">
          {eyebrow ? <p className="text-sm font-medium text-green">{eyebrow}</p> : null}
          <h1 className="mt-5 whitespace-pre-line text-balance text-[clamp(2.75rem,4vw,3.5rem)] font-semibold leading-[1.1] tracking-[-0.02em]">{title}</h1>
          <p className="mt-7 max-w-2xl text-lg leading-8 text-mint">{description}</p>
          {actions ? <div className="mt-9 flex flex-wrap gap-3">{actions}</div> : null}
        </div>
      </Container>
      <svg className="marketing-banner-wave-edge" viewBox="0 0 1440 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M0 44C160 4 320 4 480 44S800 96 960 52S1280 4 1440 36V100H0Z" />
      </svg>
    </section>
  );
}

function FormPreview() {
  return <div className="border border-line bg-surface p-6 shadow-lift sm:p-8"><p className="font-display text-2xl font-semibold text-ink">Tentang bisnismu</p><div className="mt-7 space-y-6"><div><p className="text-xs font-semibold text-muted">Nama bisnis</p><p className="mt-2 border-b border-line pb-3 text-ink">Kopi Ruang Senja</p></div><div><p className="text-xs font-semibold text-muted">Apa yang kamu bangun?</p><p className="mt-2 border-b border-line pb-3 leading-7 text-ink">Kedai kopi lingkungan yang menjadi ruang bertemu komunitas, pekerja kreatif, dan warga sekitar.</p></div><div className="grid gap-6 sm:grid-cols-2"><div><p className="text-xs font-semibold text-muted">Lokasi</p><p className="mt-2 border-b border-line pb-3 text-ink">Bandung</p></div><div><p className="text-xs font-semibold text-muted">Kategori</p><p className="mt-2 border-b border-line pb-3 text-ink">F&amp;B</p></div></div></div></div>;
}

function ProfilePreview({ compact = false }: { compact?: boolean }) {
  return <div className="overflow-hidden bg-surface shadow-lift"><div className={`relative ${compact ? "h-36" : "h-56"}`}><Image src="/img/benner.png" alt="Contoh suasana Kopi Ruang Senja" fill sizes="600px" className="object-cover" style={{ objectPosition: "70% center" }} /></div><div className="p-6"><p className="text-xs font-semibold text-accent">F&amp;B · Bandung</p><h3 className="mt-2 font-display text-3xl font-semibold text-ink">Kopi Ruang Senja</h3><p className="mt-4 leading-7 text-muted">Kami membangun ruang singgah tempat kopi, percakapan, dan ide bertemu setiap hari.</p><Link href={ROUTES.business("kopi-ruang-senja")} className="mt-6 inline-flex min-h-11 items-center border-b-2 border-green text-sm font-semibold text-forest">Lihat Profil</Link></div></div>;
}

function Timeline() {
  const items = [["2023", "Mulai dari kedai kecil"], ["2024", "100 pelanggan pertama"], ["2025", "Memperluas menu"], ["2026", "Mencari mitra ekspansi"]];
  return <ol className="grid md:grid-cols-4">{items.map(([year, title]) => <li key={year} className="relative border-l border-forest/25 pb-9 pl-7 md:border-l-0 md:border-t md:px-5 md:pt-8"><span className="absolute -left-2 top-0 h-4 w-4 rounded-full bg-green ring-4 ring-background md:-top-2 md:left-5" /><p className="font-display text-3xl font-semibold text-forest">{year}</p><p className="mt-3 max-w-[12rem] text-sm leading-6 text-muted">{title}</p></li>)}</ol>;
}

function HowItWorksPage() {
  return <><Hero eyebrow="Cara Kerja" title="Dari cerita bisnis menjadi peluang untuk ditemukan." description="LUMORA membantu informasi sederhana tentang bisnis menjadi profil yang lebih mudah dipahami." /><section className="py-20 md:py-32"><Container><div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr]"><div><p className="text-lg font-semibold text-accent">01</p><h2 className="mt-4 font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold text-ink md:text-5xl">Ceritakan Bisnismu</h2><p className="mt-5 max-w-lg text-lg leading-8 text-muted">Mulai dari bahasa yang kamu gunakan sehari-hari. Tidak perlu menunggu presentasi yang sempurna.</p></div><FormPreview /></div></Container></section><section className="bg-surface py-16 md:py-28"><Container><div className="grid items-center gap-12 lg:grid-cols-[1.2fr_0.8fr]"><ProfilePreview /><div><p className="text-lg font-semibold text-accent">02</p><h2 className="mt-4 font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold text-ink md:text-5xl">Bangun Profil</h2><p className="mt-5 text-lg leading-8 text-muted">Cerita, konteks usaha, dan kebutuhan disusun agar orang lain dapat memahaminya dengan cepat.</p></div></div></Container></section><section className="py-20 md:py-32"><Container><p className="text-lg font-semibold text-accent">03</p><h2 className="mt-4 font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold text-ink md:text-5xl">Tunjukkan Perjalanan</h2><div className="mt-16"><Timeline /></div></Container></section><section className="overflow-hidden bg-forest py-20 text-white md:py-28"><Container><div className="grid gap-12 lg:grid-cols-[0.65fr_1.35fr]"><div><p className="text-lg font-semibold text-green">04</p><h2 className="mt-4 font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold md:text-5xl">Ditemukan</h2><p className="mt-5 text-lg leading-8 text-mint">Pencarian mempertemukan konteks bisnis dengan orang yang ingin mengenalnya.</p><p className="mt-8 border-b border-white/30 pb-4 text-sm">F&amp;B · Bandung · Mencari mitra</p></div><div className="grid gap-5 md:grid-cols-3">{businesses.slice(0, 3).map((business, index) => <Link key={business.slug} href={ROUTES.business(business.slug)} className={`overflow-hidden bg-surface text-ink shadow-lift ${index === 1 ? "sm:translate-y-8" : ""}`}><div className="relative h-36"><Image src={business.coverImage ?? "/img/benner.png"} alt={`Contoh ${business.name}`} fill sizes="240px" className="object-cover" /></div><div className="p-4"><p className="text-xs text-accent">{business.category} · {business.location}</p><p className="mt-2 font-display text-xl font-semibold">{business.name}</p></div></Link>)}</div></div></Container></section><section className="py-20 md:py-32"><Container><p className="text-lg font-semibold text-accent">05</p><h2 className="mt-4 font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold text-ink md:text-5xl">Terhubung</h2><div className="mx-auto mt-16 max-w-4xl"><div className="flex flex-col items-center justify-between gap-8 sm:flex-row"><div className="text-center sm:text-left"><p className="text-xs font-semibold text-accent">UMKM</p><p className="mt-2 font-display text-2xl font-semibold text-ink">Kopi Ruang Senja</p></div><div className="h-px w-32 bg-forest/30 sm:flex-1" /><div className="text-center sm:text-right"><p className="text-xs font-semibold text-accent">MITRA</p><p className="mt-2 font-display text-2xl font-semibold text-ink">Calon Mitra</p></div></div><p className="mt-10 text-center text-sm font-semibold text-forest">Mulai percakapan</p></div></Container></section><section className="pb-24"><Container><div className="border-t border-line pt-12"><h2 className="max-w-3xl font-display text-[clamp(2.25rem,10vw,3rem)] font-semibold text-ink md:text-5xl">Siap menceritakan perjalanan bisnismu?</h2><Link href={ROUTES.registerUmkm} className={buttonStyles({ variant: "primary", size: "lg", className: "mt-8" })}>Buat Profil</Link></div></Container></section></>;
}

async function ForBusinessPage() {
  let businesses: Business[] = [];
  try {
    businesses = (await fetchBusinesses({ limit: 12 })).items;
  } catch {
    businesses = [];
  }
  return <ForBusinessPageView businesses={businesses} />;
}

async function ForPartnersPage() {
  let businesses: Business[] = [];
  try {
    businesses = (await fetchBusinesses({ limit: 24 })).items;
  } catch {
    businesses = [];
  }
  return <ForPartnersPageView businesses={businesses} />;
}

function AboutPage() {
  return <AboutPageView />;
}

function PrivacyPolicyPage() {
  const sections = [
    {
      id: "komitmen",
      title: "1. Komitmen Privasi & Landasan Hukum",
      icon: ShieldCheck,
      content: (
        <>
          <p className="leading-relaxed text-muted">
            LUMORA (“kami”) menyadari bahwa data profil usaha, rekam perjalanan bisnis, dan informasi kemitraan
            merupakan aset berharga bagi setiap pelaku usaha kecil dan mitra strategis. Kami berkomitmen menjunjung
            tinggi transparansi, akuntabilitas, dan keamanan dalam pemrosesan data pribadi Anda.
          </p>
          <p className="mt-4 leading-relaxed text-muted">
            Kebijakan Privasi ini disusun berdasarkan prinsip perlindungan data pribadi yang berlaku di Indonesia,
            khususnya <strong>Undang-Undang No. 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP)</strong> serta
            peraturan pelaksana terkait penyelenggaraan sistem elektronik.
          </p>
          <div className="mt-5 rounded-xl border border-forest/20 bg-soft-green/50 p-4 text-xs sm:text-sm text-forest">
            <strong>Penegasan Karakteristik Platform:</strong> LUMORA adalah <em>Digital Pitching &amp; Business Discovery Platform</em>.
            Kami bukan lembaga pengelola urun dana (crowdfunding), bukan payment gateway, dan tidak memproses transaksi
            finansial antar-pengguna di dalam platform.
          </div>
        </>
      ),
    },
    {
      id: "data-dikumpulkan",
      title: "2. Kategori Data yang Kami Kumpulkan",
      icon: Database,
      content: (
        <div className="space-y-4 text-muted text-sm leading-relaxed">
          <p>Kami mengumpulkan data yang Anda berikan secara langsung saat berinteraksi dengan layanan LUMORA:</p>
          <ul className="space-y-3 pl-4 border-l-2 border-forest/20">
            <li>
              <strong className="text-forest">Data Akun &amp; Identitas Pengguna:</strong> Nama lengkap, alamat surat elektronik (email),
              hash kata sandi satu arah yang dienkripsi menggunakan Argon2id, serta peran akun (Pelaku UMKM atau Mitra Bisnis).
            </li>
            <li>
              <strong className="text-forest">Data Profil Usaha UMKM:</strong> Nama bisnis, slug URL publik, sektor industri (F&amp;B, Retail, Jasa, Kreatif, Fashion),
              wilayah lokasi usaha, tahun berdiri, deskripsi usaha, narasi cerita perjalanan, catatan perkembangan penting (milestones),
              9 blok Business Model Canvas (BMC), indikator performa usaha mandiri, serta logo dan foto sampul usaha.
            </li>
            <li>
              <strong className="text-forest">Data Profil Organisasi Mitra:</strong> Nama perusahaan/institusi, jenis mitra strategis,
              lokasi, jangkauan operasional, bentuk kolaborasi yang ditawarkan (Master Taxonomy), deskripsi institusi, dan kontak resmi yang disetujui untuk dibagikan.
            </li>
            <li>
              <strong className="text-forest">Preferensi Kemitraan (Privat):</strong> Sektor usaha yang ditargetkan, wilayah pencarian geografis, preferensi pencocokan ketat,
              kebutuhan kemitraan spesifik, dan kriteria kualifikasi usaha yang Anda tetapkan.
            </li>
            <li>
              <strong className="text-forest">Data Kolaborasi &amp; Komunikasi:</strong> Judul proposal kemitraan, pesan inisiasi, detail usulan kerjasama,
              audit catatan perubahan status kolaborasi, dan pesan percakapan dalam ruang pesan (Inbox).
            </li>
            <li>
              <strong className="text-forest">Interaksi Lumora AI:</strong> Narasi atau poin usaha mentah yang Anda masukkan ke dalam asisten Lumora AI untuk membantu penyusunan draf deskripsi bisnis.
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: "pemisahan-data",
      title: "3. Pemisahan Tegas: Data Publik vs. Data Privat",
      icon: Eye,
      content: (
        <>
          <p className="leading-relaxed text-muted">
            Arsitektur LUMORA dirancang dengan prinsip <em>Privacy-by-Design</em> untuk memisahkan secara ketat antara
            informasi yang diperuntukkan bagi konsumsi publik dan data yang bersifat rahasia:
          </p>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-center gap-2 font-semibold text-forest text-sm">
                <CheckCircle2 className="size-4 text-accent" />
                <span>Informasi Publik (Katalog)</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-muted leading-relaxed">
                <li>• Profil bisnis UMKM yang telah diterbitkan (Status <em>Published</em>).</li>
                <li>• Cerita usaha, milestone, dan Business Model Canvas publik.</li>
                <li>• Profil dasar organisasi Mitra Bisnis.</li>
                <li>• Kontak resmi Mitra yang secara sadar diizinkan (<em>Share Contact: ON</em>).</li>
              </ul>
            </div>
            <div className="rounded-xl border border-forest/25 bg-soft-green/30 p-4">
              <div className="flex items-center gap-2 font-semibold text-forest text-sm">
                <Lock className="size-4 text-forest" />
                <span>Informasi Privat (Rahasia)</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-muted leading-relaxed">
                <li>• Draf profil bisnis yang belum diterbitkan (Status <em>Draft</em>).</li>
                <li>• Seluruh kriteria dalam menu Preferensi Kemitraan Mitra.</li>
                <li>• Daftar bookmark / bisnis yang disimpan pengguna.</li>
                <li>• Riwayat pengajuan kolaborasi sebelum diterima kedua belah pihak.</li>
                <li>• Seluruh isi percakapan di dalam Inbox.</li>
              </ul>
            </div>
          </div>
        </>
      ),
    },
    {
      id: "tujuan-pemrosesan",
      title: "4. Tujuan Penggunaan & Pemrosesan Data",
      icon: Users,
      content: (
        <div className="space-y-3 text-sm text-muted leading-relaxed">
          <p>Data pribadi dan profil usaha Anda diproses hanya untuk tujuan-tujuan yang sah berikut:</p>
          <ol className="list-decimal pl-5 space-y-2">
            <li>Menyediakan panggung digital bagi UMKM agar dapat ditemukan oleh mitra dan calon investor potensial.</li>
            <li>Mengoperasikan mesin <strong>Smart Partner Matching</strong> yang menghitung kecocokan secara matematis berdasarkan sektor, Master Taxonomy, dan wilayah target.</li>
            <li>Memfasilitasi siklus inisiasi kemitraan dua arah yang transparan dan aman antara UMKM dan Mitra.</li>
            <li>Mengaktifkan saluran percakapan transaksional (Inbox) secara otomatis saat kedua pihak telah menyetujui pengajuan kemitraan.</li>
            <li>Mengirimkan notifikasi penting terkait aktivitas kolaborasi, pesan baru, serta verifikasi keamanan akun.</li>
            <li>Mencegah penyalahgunaan sistem, spam, bot liar, atau pembuatan akun palsu melalui rate limiting dan proteksi sesi.</li>
          </ol>
        </div>
      ),
    },
    {
      id: "kebijakan-ai",
      title: "5. Kebijakan Penggunaan Kecerdasan Buatan (Lumora AI)",
      icon: Sparkles,
      content: (
        <div className="space-y-3 text-sm text-muted leading-relaxed">
          <p>
            Fitur <strong>Lumora AI</strong> dirancang sebagai asisten editorial untuk membantu pemilik usaha kecil merapikan
            kata-kata dan menyusun draf narasi profil tanpa harus mahir menulis presentasi formal:
          </p>
          <ul className="space-y-2 pl-4 border-l-2 border-forest/20 text-xs sm:text-sm">
            <li><strong>Tidak Mengirimkan Kredensial:</strong> Sistem tidak pernah mengirimkan kata sandi, email login, token sesi, atau data sensitif pengguna ke penyedia model AI.</li>
            <li><strong>Pemilik Tetap Penentu Utama:</strong> Teks yang dihasilkan oleh AI bersifat sebagai rekomendasi draf awal. Pengguna memiliki kendali penuh untuk meninjau, menyunting, atau menolak draf tersebut sebelum disimpan.</li>
            <li><strong>Penyedia Terpercaya:</strong> Pemrosesan AI dilakukan melalui API enterprise yang aman (seperti Google Gemini API) yang terikat pada ketentuan perlindungan data tanpa hak melatih model publik menggunakan data privat Anda.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "keamanan-penyimpanan",
      title: "6. Keamanan, Enkripsi & Retensi Data",
      icon: Lock,
      content: (
        <div className="space-y-3 text-sm text-muted leading-relaxed">
          <p>
            Kami menerapkan standar teknis dan operasional yang ketat untuk menjaga integritas data Anda dari akses tanpa hak,
            perubahan, atau kebocoran:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
            <li><strong>Enkripsi Kata Sandi:</strong> Kata sandi Anda diamankan menggunakan algoritma hashing memori-intensif <em>Argon2id</em> dan tidak dapat dibaca kembali oleh pihak LUMORA sekalipun.</li>
            <li><strong>Sesi Berbasis Server:</strong> Kredensial login dikelola melalui token acak dengan atribut <em>httpOnly</em>, <em>SameSite</em>, dan <em>Secure</em> untuk mencegah serangan XSS dan CSRF.</li>
            <li><strong>Koneksi Terenkripsi:</strong> Seluruh lalu lintas data antara browser Anda dan server kami dilindungi dengan enkripsi TLS/HTTPS modern.</li>
            <li><strong>Pembersihan Permanen (Cascade Delete):</strong> Saat Anda memutuskan untuk menghapus akun, seluruh data terkait—termasuk profil, milestone, kanvas BMC, sesi login, token verifikasi, dan riwayat bookmark—akan dihapus secara permanen dari basis data utama.</li>
          </ul>
        </div>
      ),
    },
    {
      id: "hak-pengguna",
      title: "7. Hak-Hak Anda sebagai Pemilik Data",
      icon: UserCheck,
      content: (
        <div className="space-y-3 text-sm text-muted leading-relaxed">
          <p>Sesuai dengan ketentuan perundang-undangan perlindungan data pribadi, Anda memiliki hak penuh untuk:</p>
          <ul className="space-y-2 text-xs sm:text-sm">
            <li className="flex items-start gap-2">
              <span className="font-bold text-forest">✓</span>
              <span><strong>Hak Akses &amp; Koreksi:</strong> Meninjau dan memperbarui informasi identitas akun, data bisnis, atau preferensi kemitraan kapan saja melalui Workspace Anda.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-forest">✓</span>
              <span><strong>Hak Mengarsipkan:</strong> Mengubah status profil bisnis menjadi arsip (archived) untuk menariknya dari katalog publik secara instan tanpa kehilangan data internal.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-forest">✓</span>
              <span><strong>Hak Menarik Persetujuan Kontak:</strong> Menonaktifkan opsi pembagian email/nomor telepon agar tidak lagi tampak bagi pengguna lain.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-forest">✓</span>
              <span><strong>Hak Penghapusan Akun:</strong> Menghapus akun Anda secara mandiri melalui menu Pengaturan Akun dengan verifikasi kata sandi resmi.</span>
            </li>
          </ul>
        </div>
      ),
    },
    {
      id: "pihak-ketiga",
      title: "8. Keterlibatan Pihak Ketiga & Regulasi",
      icon: Scale,
      content: (
        <p className="text-sm leading-relaxed text-muted">
          LUMORA tidak pernah dan tidak akan pernah menjual, menyewakan, atau memperdagangkan data pribadi pengguna kepada pihak ketiga
          untuk keperluan periklanan, broker data, atau telemarketing. Data hanya dibagikan kepada penyedia infrastruktur teknis tepercaya
          (seperti penyedia cloud hosting dan transmisi email transaksional) semata-mata untuk mengoperasikan layanan sistem platform LUMORA,
          atau apabila diwajibkan secara tegas oleh perintah pengadilan atau instansi penegak hukum Republik Indonesia yang berwenang.
        </p>
      ),
    },
    {
      id: "kontak",
      title: "9. Pembaruan Kebijakan & Kontak Resmi",
      icon: Mail,
      content: (
        <>
          <p className="text-sm leading-relaxed text-muted">
            Kebijakan Privasi ini dapat kami perbarui dari waktu ke waktu guna mencerminkan evolusi fitur platform LUMORA atau penyesuaian regulasi hukum.
            Setiap perubahan material akan kami informasikan melalui notifikasi di dalam platform atau melalui surat elektronik terdaftar Anda.
          </p>
          <div className="mt-5 rounded-xl border border-line bg-surface p-4 text-xs sm:text-sm text-forest space-y-1">
            <p className="font-semibold text-forest">Pusat Layanan Kemitraan &amp; Privasi LUMORA</p>
            <p className="text-muted">Platform Digital Pitching + Penemuan Bisnis UMKM Indonesia</p>
            <p className="text-muted">Situs Resmi: <Link href="/" className="font-medium text-forest underline">lumora.id</Link></p>
          </div>
        </>
      ),
    },
  ];

  return (
    <>
      <Hero
        eyebrow="Dokumen Resmi Kebijakan Privasi"
        title={"Privasi Anda adalah landasan\nkemitraan yang terpercaya."}
        description="Pelajari bagaimana LUMORA mengumpulkan, mengelola, memisahkan data publik dan privat, serta melindungi hak-hak digital pelaku UMKM dan Mitra Bisnis di Indonesia."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs font-semibold text-lime">
              Berlaku sejak: November 2026
            </span>
            <span className="rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-xs text-mint">
              Kepatuhan UU PDP No. 27/2022
            </span>
          </div>
        }
      />

      <section className="py-14 sm:py-20 md:py-28 bg-ivory">
        <Container>
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-[280px_1fr]">
            {/* Table of Contents / Sidebar Navigator */}
            <aside className="hidden lg:block sticky top-28 self-start space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-5 shadow-xs">
                <p className="text-[13px] font-semibold text-ink mb-3">
                  Daftar Isi Kebijakan
                </p>
                <nav className="space-y-1.5 text-xs text-muted">
                  {sections.map((sec) => (
                    <a
                      key={sec.id}
                      href={`#${sec.id}`}
                      className="block py-1 hover:text-forest transition-colors leading-snug"
                    >
                      {sec.title}
                    </a>
                  ))}
                </nav>
                <div className="mt-6 pt-4 border-t border-line/60">
                  <Link
                    href={ROUTES.terms}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
                  >
                    <FileText className="size-3.5 text-accent" />
                    <span>Baca Syarat &amp; Ketentuan</span>
                  </Link>
                </div>
              </div>
            </aside>

            {/* Main Policy Content */}
            <div className="space-y-10 sm:space-y-12">
              {sections.map((sec) => (
                <article
                  key={sec.id}
                  id={sec.id}
                  className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-xs scroll-mt-28"
                >
                  <div className="flex items-center gap-3 border-b border-line/60 pb-4">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-soft-green text-forest">
                      <sec.icon className="size-5" />
                    </div>
                    <h2 className="text-lg sm:text-xl font-semibold text-ink">
                      {sec.title}
                    </h2>
                  </div>
                  <div className="mt-5">{sec.content}</div>
                </article>
              ))}

              {/* Bottom Navigation CTA */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-forest/20 bg-forest p-6 sm:p-8 text-white">
                <div>
                  <h3 className="font-display text-xl font-semibold text-white">
                    Punya pertanyaan seputar penggunaan platform?
                  </h3>
                  <p className="mt-1 text-sm text-mint">
                    Pelajari juga Syarat dan Ketentuan layanan LUMORA atau jelajahi katalog bisnis kami.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <Link
                    href={ROUTES.terms}
                    className={buttonStyles({
                      variant: "onDark",
                      size: "sm",
                      className: "gap-1.5 shadow-xs font-semibold",
                    })}
                  >
                    <span>Syarat &amp; Ketentuan</span>
                    <ArrowRight className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

export default async function EditorialPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  if (view === "how-it-works") return <HowItWorksPage />;
  if (view === "for-business") return <ForBusinessPage />;
  if (view === "for-partners") return <ForPartnersPage />;
  if (view === "about") return <AboutPage />;
  return <PrivacyPolicyPage />;
}
