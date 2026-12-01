"use client";

import {
  LayoutDashboard,
  Store,
  BookOpen,
  PanelsTopLeft,
  Handshake,
  TrendingUp,
  Sparkles,
  Settings,
  X,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/layout/logo";
import type { WorkspaceView } from "@/lib/dashboard";
import styles from "./workspace.module.css";

interface WorkspaceNavItem {
  label: string;
  view: WorkspaceView | null;
  icon: LucideIcon;
}

interface WorkspaceNavGroup {
  label: string;
  items: WorkspaceNavItem[];
}

const groups: WorkspaceNavGroup[] = [
  {
    label: "Menu utama",
    items: [
      { label: "Dashboard", view: "overview", icon: LayoutDashboard },
      { label: "Profil Bisnis", view: "profiles", icon: Store },
      { label: "Cerita Usaha", view: "story", icon: BookOpen },
      { label: "Business Model Canvas", view: "canvas", icon: PanelsTopLeft },
    ],
  },
  {
    label: "Pengembangan bisnis",
    items: [
      { label: "Peluang Kemitraan", view: "saved", icon: Handshake },
      { label: "Analitik Profil", view: "analytics", icon: TrendingUp },
      { label: "Lumora AI", view: "ai", icon: Sparkles },
    ],
  },
  {
    label: "Akun",
    items: [{ label: "Pengaturan Akun", view: "settings", icon: Settings }],
  },
];

export function WorkspaceSidebar({
  view,
  onNavigate,
}: {
  view: WorkspaceView;
  onNavigate: (view: WorkspaceView) => void;
}) {
  const { isMobile, state, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r border-white/10">
      <div className={`${styles.navigation} flex h-full min-h-0 flex-col`}>
        {/* Clean Brand Header without bulky white box */}
        <SidebarHeader
          className={
            collapsed
              ? "flex h-14 items-center justify-center border-b border-white/10 px-2"
              : "flex h-14 flex-row items-center justify-between border-b border-white/10 px-4"
          }
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => onNavigate("overview")}
              aria-label="LUMORA — beranda"
              className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-[#AEDB70]"
            >
              <Image
                src="/img/logo-symbol.png"
                alt=""
                width={301}
                height={422}
                loading="eager"
                sizes="22px"
                className="h-5 w-auto object-contain brightness-0 invert"
              />
            </button>
          ) : (
            <Logo
              tone="light"
              className="[&_img]:h-6 sm:[&_img]:h-6.5 focus-visible:outline-[#AEDB70]"
              onClick={() => {
                onNavigate("overview");
                if (isMobile) setOpenMobile(false);
              }}
            />
          )}
          {isMobile ? (
            <button
              type="button"
              aria-label="Tutup navigasi"
              className="ml-2 flex size-8 shrink-0 items-center justify-center rounded-md text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              onClick={() => setOpenMobile(false)}
            >
              <X className="size-4" />
            </button>
          ) : null}
        </SidebarHeader>

        {/* Refined Navigation Groups with clean hairline separation */}
        <SidebarContent className={`py-3 ${collapsed ? "px-2" : "px-3"}`}>
          <nav aria-label="Navigasi workspace" className="space-y-3">
            {groups.map((group, groupIdx) => (
              <SidebarGroup
                key={group.label}
                className={`p-0 ${groupIdx > 0 ? "border-t border-white/10 pt-3" : ""}`}
              >
                {!collapsed ? (
                  <SidebarGroupLabel className="mb-1 h-6 px-2.5 text-[11px] font-medium uppercase tracking-wider text-white/45">
                    {group.label}
                  </SidebarGroupLabel>
                ) : null}
                <SidebarMenu className="gap-0.5">
                  {group.items.map((item) => {
                    const isActive = view === item.view;
                    return (
                      <SidebarMenuItem key={item.label}>
                        <SidebarMenuButton
                          tooltip={collapsed ? item.label : undefined}
                          className={`${styles.menuButton} h-9 gap-2.5 px-2.5 text-[13.5px] ${
                            collapsed ? "justify-center" : ""
                          } ${
                            isActive
                              ? "font-medium text-white"
                              : "text-white/75 hover:text-white"
                          }`}
                          isActive={isActive}
                          aria-current={isActive ? "page" : undefined}
                          aria-label={item.view ? item.label : `${item.label} — Segera Hadir`}
                          aria-disabled={!item.view || undefined}
                          onClick={(event) => {
                            if (!item.view) {
                              event.preventDefault();
                              return;
                            }
                            onNavigate(item.view);
                            setOpenMobile(false);
                          }}
                        >
                          <item.icon
                            className={`size-4 shrink-0 ${isActive ? "text-[#AEDB70]" : "text-white/60"}`}
                            aria-hidden="true"
                          />
                          {!collapsed ? <span className="truncate">{item.label}</span> : null}
                          {!item.view && !collapsed ? (
                            <span className="ml-auto text-[10px] text-white/45">Segera</span>
                          ) : null}
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroup>
            ))}
          </nav>
        </SidebarContent>

        {/* Subtle Footer Action */}
        <SidebarFooter className="border-t border-white/10 p-2.5 pb-6 sm:pb-2.5">
          <SidebarMenuButton
            asChild
            tooltip={collapsed ? "Lihat website" : undefined}
            className={`${styles.menuButton} h-9 gap-2.5 px-2.5 text-white/70 hover:text-white ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <Link href="/" aria-label="Lihat website">
              <ArrowUpRight className="text-white/55" aria-hidden="true" />
              {!collapsed ? <span>Lihat website</span> : null}
            </Link>
          </SidebarMenuButton>
        </SidebarFooter>
      </div>
    </Sidebar>
  );
}
