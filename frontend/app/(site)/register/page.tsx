import type { Metadata } from "next";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getMeApi } from "@/lib/api";
import { getRedirectTarget } from "@/lib/redirect";

export const metadata: Metadata = {
  title: "Buat Akun",
  description: "Daftar akun sebagai Pemilik UMKM atau Mitra Bisnis di platform LUMORA.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string | string[]; next?: string | string[] }>;
}) {
  const resolved = await searchParams;
  const redirectTo = getRedirectTarget(resolved.next);
  const cookie = (await cookies()).toString();
  const user = await getMeApi(cookie);

  if (user) {
    redirect(redirectTo);
  }

  const initialRole = resolved.role === "mitra" ? "mitra" : "umkm";

  return (
    <div className="min-h-dvh bg-ivory flex items-center justify-center py-4 sm:py-6 lg:py-8 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-[720px] lg:max-w-[760px] overflow-hidden rounded-3xl sm:rounded-[2rem] border border-line bg-surface p-6 sm:p-10 lg:p-12 shadow-[0_24px_70px_-20px_rgba(15,61,46,0.08)]">
        <Suspense
          fallback={
            <div className="h-96 flex items-center justify-center text-sm text-muted">
              Memuat formulir pendaftaran...
            </div>
          }
        >
          <RegisterForm initialRole={initialRole} redirectTo={redirectTo} />
        </Suspense>
      </div>
    </div>
  );
}
