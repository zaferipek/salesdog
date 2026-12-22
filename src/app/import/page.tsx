import React from "react";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { ImportClient } from "@/components/ImportClient";

export default async function ImportPage() {
  const user = await requireUser();

  return (
    <AppShell user={user}>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-900">
          Veri İçe Aktarma
        </h1>
        <p className="text-sm text-slate-500">
          Müşteri listesi ve sipariş/satış satırlarını CSV ile içeri alın. Tüm
          miktarlar <strong>kg</strong> cinsinden işlenir.
        </p>
      </div>
      <ImportClient />
    </AppShell>
  );
}
