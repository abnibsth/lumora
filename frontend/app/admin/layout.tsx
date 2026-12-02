import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";

export const metadata: Metadata = {
  title: "Admin | LUMORA",
  description: "Workspace administrasi platform LUMORA.",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="min-h-screen w-full bg-[#F7F8F5] text-[#172720]"
      style={
        {
          "--primary": "#123C30",
          "--primary-foreground": "#ffffff",
          "--background": "#F7F8F5",
          "--foreground": "#172720",
          "--card": "#ffffff",
          "--card-foreground": "#172720",
          "--sidebar": "#123C30",
          "--sidebar-foreground": "#ffffff",
          "--sidebar-accent": "rgba(255, 255, 255, 0.08)",
          "--sidebar-accent-foreground": "#ffffff",
          "--sidebar-border": "rgba(255, 255, 255, 0.1)",
          "--sidebar-ring": "#AEDB70",
          "--muted": "#F1F4F0",
          "--muted-foreground": "#5C6B63",
          "--border": "#E3E7E2",
          "--ring": "#123C30",
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}
