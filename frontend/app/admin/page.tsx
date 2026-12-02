import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { AlertCircle, RotateCcw } from "lucide-react";
import { fetchAdminOverview, getMeApi } from "@/lib/api";
import AdminShell from "./admin-shell";
import DashboardView from "./dashboard-view";

export default async function AdminPage(props: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const searchParams = await props.searchParams;
  const parsedTab = searchParams?.tab ? parseInt(searchParams.tab, 10) : 0;
  const initialTab =
    Number.isInteger(parsedTab) && parsedTab >= 0 && parsedTab <= 8
      ? parsedTab
      : 0;

  const cookieStore = await cookies();
  const cookie = cookieStore.toString();
  const defaultSidebarOpen = cookieStore.get("sidebar_state")?.value !== "false";

  const user = await getMeApi(cookie);
  if (!user) redirect("/admin/login");
  if (user.role !== "admin") redirect("/");

  const result = await fetchAdminOverview(cookie);

  if (!result.ok || !result.data) {
    return (
      <AdminShell user={user} defaultSidebarOpen={defaultSidebarOpen}>
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-lg border border-red-200 bg-white p-5 text-[#172720]"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 size-4 shrink-0 text-red-600"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h1 className="text-sm font-semibold text-[#172720]">
                Data dashboard belum dapat dimuat
              </h1>
              <p className="text-sm leading-relaxed text-[#5C6B63]">
                {result.error ||
                  "Terjadi kendala saat mengambil ringkasan platform dari server."}
              </p>
              <div className="pt-2">
                <Link
                  href="/admin"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E3E7E2] bg-white px-3.5 text-xs font-medium text-[#172720] transition-colors hover:bg-[#EDF4EE]"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" />
                  <span>Muat ulang halaman</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      user={user}
      overview={result.data}
      initialTab={initialTab}
      defaultSidebarOpen={defaultSidebarOpen}
    >
      <DashboardView overview={result.data} />
    </AdminShell>
  );
}
