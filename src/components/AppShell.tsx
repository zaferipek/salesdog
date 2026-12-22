"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  CheckSquare,
  Building2,
  ClipboardList,
  Package,
  Table2,
  Upload,
  LogOut,
  Lock,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";

interface AppShellProps {
  user: SessionUser;
  children: React.ReactNode;
}

const ACTIVE_NAV = [
  { href: "/home", label: "Ana Sayfa", icon: Home },
  { href: "/tasks", label: "Görevler", icon: CheckSquare },
  { href: "/customers", label: "Müşteriler", icon: Building2 },
  { href: "/visits", label: "Ziyaret Raporları", icon: ClipboardList },
  { href: "/orders", label: "Sipariş & Satış", icon: Package },
  { href: "/pivot", label: "Haftalık İhracat Pivotu", icon: Table2 },
  { href: "/import", label: "Veri İçe Aktarma", icon: Upload },
];

const FUTURE_NAV = [
  "Fırsatlar",
  "Teknik Projeler & Numune",
  "Şikayetler",
  "Teklifler",
];

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <Link href="/home" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
              SD
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                SalesDog
              </div>
              <div className="text-[11px] text-slate-500">
                Interplast CRM · v1
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Çekirdek
          </div>
          {ACTIVE_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="px-2 pb-1 pt-6 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Sonraki Adımlar
          </div>
          {FUTURE_NAV.map((label) => (
            <div
              key={label}
              title="Çekirdek oturduktan sonra tasarlanacak"
              className="flex cursor-not-allowed items-center justify-between rounded-md px-3 py-2 text-sm text-slate-400"
            >
              <span className="flex items-center gap-2.5">
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <span>{label}</span>
              </span>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-2">
            <div className="text-sm font-medium text-slate-900">
              {user.fullName}
            </div>
            <div className="text-xs text-slate-500">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Çıkış Yap
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-x-auto p-6">{children}</main>
    </div>
  );
}
