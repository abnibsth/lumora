"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { MotionConfig, motion, useReducedMotion } from "motion/react";
import {
  ArrowUpRight,
  ChevronDown,
  LogOut,
  PanelLeft,
  X,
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
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Logo } from "@/components/layout/logo";
import type { User } from "@/types/user";
import styles from "./workspace.module.css";

export interface SharedNavItem<TView extends string = string> {
  label: string;
  view: TView | null;
  icon: LucideIcon;
  count?: number;
  badge?: string;
}

export interface SharedNavGroup<TView extends string = string> {
  label: string;
  items: SharedNavItem<TView>[];
}

export interface SharedAccountMenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
}

function SharedSidebar<TView extends string>({
  activeView,
  homeView,
  navLabel,
  groups,
  onNavigate,
  footerLinkLabel = "Lihat website",
  footerLinkNewTab = false,
}: {
  activeView: TView;
  homeView: TView;
  navLabel: string;
  groups: SharedNavGroup<TView>[];
  onNavigate: (view: TView) => void;
  footerLinkLabel?: string;
  footerLinkNewTab?: boolean;
}) {
  const { isMobile, state, setOpenMobile } = useSidebar();
  const collapsed = !isMobile && state === "collapsed";

  return (
    <Sidebar collapsible="icon" className="border-r border-white/10">
      <div className={`${styles.navigation} flex h-full min-h-0 flex-col`}>
        {/* Clean brand header using transparent light logo on dark green sidebar */}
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
              onClick={() => onNavigate(homeView)}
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
                onNavigate(homeView);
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

        {/* Role-specific navigation groups */}
        <SidebarContent className={`py-3 ${collapsed ? "px-2" : "px-3"}`}>
          <nav aria-label={navLabel} className="space-y-3">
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
                    const isActive = activeView === item.view;
                    const isDisabled = item.view === null;
                    return (
                      <SidebarMenuItem key={item.label}>
                        <SidebarMenuButton
                          className={`${styles.menuButton} h-9 gap-2.5 px-2.5 text-[13.5px] ${
                            collapsed ? "justify-center" : ""
                          } ${
                            isDisabled
                              ? "cursor-default text-white/45"
                              : isActive
                                ? "font-medium text-white"
                                : "text-white/75 hover:text-white"
                          }`}
                          isActive={isActive}
                          aria-current={isActive ? "page" : undefined}
                          aria-label={
                            isDisabled
                              ? `${item.label} — ${item.badge || "Segera Hadir"}`
                              : item.label
                          }
                          aria-disabled={isDisabled || undefined}
                          onClick={(event) => {
                            if (isDisabled || !item.view) {
                              event.preventDefault();
                              return;
                            }
                            onNavigate(item.view);
                            setOpenMobile(false);
                          }}
                        >
                          <item.icon
                            className={`size-4 shrink-0 ${
                              isActive ? "text-[#AEDB70]" : "text-white/60"
                            }`}
                            aria-hidden="true"
                          />
                          {!collapsed ? (
                            <span className="truncate">{item.label}</span>
                          ) : null}
                          {!collapsed &&
                          typeof item.count === "number" &&
                          item.count > 0 ? (
                            <span
                              className={`ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${
                                isActive
                                  ? "bg-[#AEDB70]/20 text-[#AEDB70]"
                                  : "bg-white/12 text-white/80"
                              }`}
                            >
                              {item.count > 99 ? "99+" : item.count}
                            </span>
                          ) : null}
                          {!collapsed && isDisabled ? (
                            <span className="ml-auto text-[10px] text-white/45">
                              {item.badge || "Segera"}
                            </span>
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

        {/* Subtle footer action */}
        <SidebarFooter className="border-t border-white/10 p-2.5 pb-6 sm:pb-2.5">
          <SidebarMenuButton
            asChild
            className={`${styles.menuButton} h-9 gap-2.5 px-2.5 text-white/70 hover:text-white ${
              collapsed ? "justify-center" : ""
            }`}
          >
            <Link
              href="/"
              target={footerLinkNewTab ? "_blank" : undefined}
              rel={footerLinkNewTab ? "noopener noreferrer" : undefined}
              aria-label={footerLinkLabel}
            >
              <ArrowUpRight className="text-white/55" aria-hidden="true" />
              {!collapsed ? <span>{footerLinkLabel}</span> : null}
            </Link>
          </SidebarMenuButton>
        </SidebarFooter>
      </div>
    </Sidebar>
  );
}

function SharedHeader({
  user,
  title,
  titleNode,
  accountMenuItems,
  headerActions,
  footerLinkLabel = "Lihat website",
  footerLinkNewTab = false,
  onLogout,
  logoutPending,
}: {
  user: User;
  title: string;
  titleNode?: ReactNode;
  accountMenuItems: SharedAccountMenuItem[];
  headerActions?: ReactNode;
  footerLinkLabel?: string;
  footerLinkNewTab?: boolean;
  onLogout: () => void;
  logoutPending?: boolean;
}) {
  const { toggleSidebar, open, isMobile, openMobile } = useSidebar();
  const menuRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (isMobile && wasOpen.current && !openMobile) menuRef.current?.focus();
    wasOpen.current = openMobile;
  }, [isMobile, openMobile]);

  const initials = user.name.trim().slice(0, 2).toUpperCase() || "LM";

  return (
    <header className="sticky top-0 z-20 border-b border-[#E3E7E2] bg-[#F7F8F5]/95 backdrop-blur-md">
      <div className="flex h-14 w-full items-center justify-between gap-3 px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            ref={menuRef}
            type="button"
            onClick={toggleSidebar}
            aria-label={
              isMobile
                ? "Buka navigasi"
                : open
                  ? "Ciutkan sidebar"
                  : "Perluas sidebar"
            }
            aria-expanded={isMobile ? openMobile : open}
            className="flex size-8 shrink-0 items-center justify-center rounded-md border border-[#E3E7E2] bg-white text-[#172720] transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
          >
            <PanelLeft className="size-4" />
          </button>
          {titleNode ?? (
            <span className="truncate text-sm font-semibold tracking-tight text-[#172720]">
              {title}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {headerActions}

          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex h-9 max-w-[220px] items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-[#EDF4EE] focus-visible:outline-2 focus-visible:outline-[#123C30]"
              aria-label={`Menu akun ${user.name}`}
            >
              <Avatar className="size-7 bg-[#123C30]">
                <AvatarFallback className="bg-[#123C30] text-[11px] font-semibold text-[#AEDB70]">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className="hidden max-w-36 truncate text-xs font-medium text-[#172720] sm:block">
                {user.name}
              </span>
              <ChevronDown
                className="size-3.5 shrink-0 text-[#5C6B63]"
                aria-hidden="true"
              />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className={`${styles.portal} w-56 rounded-lg border border-[#E3E7E2] p-1.5 shadow-md`}
            >
              <DropdownMenuLabel className="px-2 py-1.5">
                <span className="block truncate text-xs font-semibold text-[#172720]">
                  {user.name}
                </span>
                <span className="block break-all text-[11px] font-normal text-[#5C6B63]">
                  {user.email}
                </span>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-[#E3E7E2]" />
              {accountMenuItems.map((item) => (
                <DropdownMenuItem
                  key={item.label}
                  className="min-h-9 cursor-pointer rounded-md text-xs"
                  onSelect={item.onSelect}
                >
                  <item.icon className="size-3.5" aria-hidden="true" />
                  {item.label}
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem asChild className="min-h-9 rounded-md text-xs">
                <Link
                  href="/"
                  target={footerLinkNewTab ? "_blank" : undefined}
                  rel={footerLinkNewTab ? "noopener noreferrer" : undefined}
                >
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                  {footerLinkLabel}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-[#E3E7E2]" />
              <DropdownMenuItem
                disabled={logoutPending}
                className="min-h-9 cursor-pointer rounded-md text-xs text-red-700"
                onSelect={onLogout}
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                {logoutPending ? "Keluar..." : "Keluar"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}

export function SharedWorkspaceShell<TView extends string>({
  user,
  title,
  titleNode,
  activeView,
  homeView,
  navLabel,
  navGroups,
  accountMenuItems,
  headerActions,
  footerLinkLabel,
  footerLinkNewTab,
  mainId = "workspace-main",
  onNavigate,
  onLogout,
  logoutPending,
  defaultSidebarOpen = true,
  children,
}: {
  user: User;
  title: string;
  titleNode?: ReactNode;
  activeView: TView;
  homeView: TView;
  navLabel: string;
  navGroups: SharedNavGroup<TView>[];
  accountMenuItems: SharedAccountMenuItem[];
  headerActions?: ReactNode;
  footerLinkLabel?: string;
  footerLinkNewTab?: boolean;
  mainId?: string;
  onNavigate: (view: TView) => void;
  onLogout: () => void;
  logoutPending?: boolean;
  defaultSidebarOpen?: boolean;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider>
        <SidebarProvider
          defaultOpen={defaultSidebarOpen}
          className={styles.workspace}
          style={
            {
              "--sidebar-width": "15rem",
              "--sidebar-width-icon": "3.75rem",
            } as CSSProperties
          }
        >
          <a
            href={`#${mainId}`}
            className="sr-only z-50 bg-white p-4 text-[#123C30] focus:not-sr-only focus:fixed"
          >
            Lewati navigasi
          </a>
          <SharedSidebar
            activeView={activeView}
            homeView={homeView}
            navLabel={navLabel}
            groups={navGroups}
            onNavigate={onNavigate}
            footerLinkLabel={footerLinkLabel}
            footerLinkNewTab={footerLinkNewTab}
          />
          <SidebarInset className="min-w-0 overflow-x-clip bg-[#F7F8F5]">
            <SharedHeader
              user={user}
              title={title}
              titleNode={titleNode}
              accountMenuItems={accountMenuItems}
              headerActions={headerActions}
              footerLinkLabel={footerLinkLabel}
              footerLinkNewTab={footerLinkNewTab}
              onLogout={onLogout}
              logoutPending={logoutPending}
            />
            <motion.main
              id={mainId}
              tabIndex={-1}
              initial={reduced ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
              className="w-full px-6 py-6 outline-none lg:px-8"
            >
              {children}
            </motion.main>
          </SidebarInset>
        </SidebarProvider>
      </TooltipProvider>
    </MotionConfig>
  );
}
