"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/layout/footer";

export function SiteFooter() {
  const pathname = usePathname();
  const isAuthPage =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname.startsWith("/login/") ||
    pathname.startsWith("/register/");

  if (isAuthPage) {
    return null;
  }

  return <Footer key="main-footer" />;
}
