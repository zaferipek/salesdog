import React from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { getDashboardData, getDefaultLayout, getUserPrefs } from "@/lib/dashboard";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const isAdmin = user.role === "admin";
  const scope = isAdmin && sp.scope === "all" ? "all" : "mine";

  const [defaultLayout, prefs, data] = await Promise.all([
    getDefaultLayout(),
    getUserPrefs(user.id),
    getDashboardData(user, scope),
  ]);

  const firstName = user.fullName.split(" ")[0];

  return (
    <AppShell user={user}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Merhaba {firstName}</h1>
          <p className="text-sm text-slate-500">
            {scope === "all"
              ? "Tüm satış ekibinin özeti"
              : "Size atanmış müşteriler ve görevlerinizin özeti"}
          </p>
        </div>
        {isAdmin ? (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <Link
              href="/home"
              className={`rounded-md px-3 py-1.5 font-medium ${
                scope === "mine" ? "bg-slate-100 text-slate-900" : "text-slate-500"
              }`}
            >
              Benim Müşterilerim
            </Link>
            <Link
              href="/home?scope=all"
              className={`rounded-md px-3 py-1.5 font-medium ${
                scope === "all" ? "bg-slate-100 text-slate-900" : "text-slate-500"
              }`}
            >
              Tüm Ekip
            </Link>
          </div>
        ) : null}
      </div>

      <DashboardClient
        isAdmin={isAdmin}
        initialMode={prefs.mode}
        defaultLayout={defaultLayout}
        customLayout={prefs.customLayout}
        data={data}
      />
    </AppShell>
  );
}
