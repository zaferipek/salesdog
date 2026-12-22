"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Circle,
  ClipboardList,
  Building2,
  Package,
  Table2,
  CheckSquare,
} from "lucide-react";
import type { DashboardData, WidgetId } from "@/lib/dashboard-widgets";
import { TURKISH_MONTHS, formatDateTR, formatKg } from "@/lib/format";

const PRIORITY_LABELS: Record<string, { label: string; className: string }> = {
  yuksek: { label: "Yüksek", className: "bg-rose-50 text-rose-700" },
  normal: { label: "Normal", className: "bg-slate-100 text-slate-600" },
  dusuk: { label: "Düşük", className: "bg-slate-50 text-slate-400" },
};

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 px-3 py-6 text-center text-xs text-slate-400">
      {children}
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn" | "green" | "yellow";
}) {
  const toneClass = {
    default: "border-slate-200 bg-white",
    warn: "border-rose-200 bg-rose-50/60",
    green: "border-emerald-200 bg-emerald-50/60",
    yellow: "border-amber-200 bg-amber-50/60",
  }[tone];
  return (
    <div className={`rounded-lg border p-3 ${toneClass}`}>
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 text-lg font-semibold text-slate-900">{value}</div>
      {hint ? <div className="text-[11px] text-slate-500">{hint}</div> : null}
    </div>
  );
}

function KpiSummary({ data }: { data: DashboardData }) {
  const { kpi, year } = data;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <KpiCard label={`${year} Satış`} value={`${formatKg(kpi.totalSalesKg) || "0"} kg`} />
      <KpiCard
        label="Açık Sipariş"
        value={`${formatKg(kpi.openOrdersKg) || "0"} kg`}
        tone="yellow"
      />
      <KpiCard
        label="Genel Toplam"
        value={`${formatKg(kpi.totalSalesKg + kpi.openOrdersKg) || "0"} kg`}
        hint="Satış + açık sipariş"
      />
      <KpiCard
        label="İhtimal"
        value={`${formatKg(kpi.probabilityKg) || "0"} kg`}
        hint="Toplama dahil değil"
        tone="green"
      />
      <KpiCard label="Müşteri" value={String(kpi.activeCustomers)} hint="Sipariş vermiş" />
      <KpiCard label="Soft Müşteri" value={String(kpi.prospectCustomers)} hint="Aday" />
      <KpiCard label="Ziyaret (30 gün)" value={String(kpi.visitsLast30Days)} />
      <KpiCard
        label="Açık Görev"
        value={String(kpi.openTasks)}
        hint={kpi.overdueTasks > 0 ? `${kpi.overdueTasks} gecikmiş` : "Gecikmiş yok"}
        tone={kpi.overdueTasks > 0 ? "warn" : "default"}
      />
    </div>
  );
}

function MyTasks({ data }: { data: DashboardData }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);

  async function complete(id: number) {
    setBusyId(id);
    await fetch(`/api/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "tamamlandi" }),
    });
    setBusyId(null);
    router.refresh();
  }

  return (
    <div>
      {data.tasks.length === 0 ? (
        <Empty>Açık göreviniz yok.</Empty>
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.tasks.map((t) => {
            const p = PRIORITY_LABELS[t.priority] ?? PRIORITY_LABELS.normal;
            return (
              <li key={t.id} className="flex items-start gap-2 py-2">
                <button
                  type="button"
                  disabled={busyId === t.id}
                  onClick={() => complete(t.id)}
                  title="Tamamlandı olarak işaretle"
                  className="mt-0.5 text-slate-400 hover:text-emerald-600 disabled:opacity-50"
                >
                  {busyId === t.id ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4" />
                  )}
                </button>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-slate-900">{t.title}</div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    {t.customer_id ? (
                      <Link href={`/customers/${t.customer_id}`} className="hover:underline">
                        {t.customer_name}
                      </Link>
                    ) : null}
                    {t.due_date ? (
                      <span className={t.is_overdue ? "font-medium text-rose-600" : ""}>
                        {t.is_overdue ? "Gecikti · " : ""}
                        {formatDateTR(t.due_date)}
                      </span>
                    ) : null}
                    <span className={`rounded px-1.5 py-0.5 ${p.className}`}>{p.label}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-2 text-right">
        <Link href="/tasks" className="text-xs font-medium text-slate-600 hover:underline">
          Tüm görevler →
        </Link>
      </div>
    </div>
  );
}

function RecentVisits({ data }: { data: DashboardData }) {
  if (data.recentVisits.length === 0) {
    return <Empty>Henüz ziyaret raporu yok.</Empty>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {data.recentVisits.map((v) => (
        <li key={v.id} className="py-2">
          <div className="flex items-center justify-between gap-2">
            <Link
              href={`/customers/${v.customer_id}`}
              className="truncate text-sm font-medium text-slate-900 hover:underline"
            >
              {v.customer_name}
            </Link>
            <span className="shrink-0 text-[11px] text-slate-500">
              {formatDateTR(v.visit_date)} · {v.author_name}
            </span>
          </div>
          <p className="line-clamp-2 text-xs text-slate-600">{v.notes}</p>
        </li>
      ))}
    </ul>
  );
}

function MonthlySales({ data }: { data: DashboardData }) {
  const max = Math.max(...data.monthlySales, 0);
  if (max === 0) {
    return <Empty>{data.year} yılı için satış kaydı yok.</Empty>;
  }
  return (
    <div className="flex h-44 items-end gap-2">
      {data.monthlySales.map((value, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
          <div className="text-[10px] text-slate-500">
            {value > 0 ? formatKg(Math.round(value)) : ""}
          </div>
          <div
            className="w-full rounded-t bg-slate-800"
            style={{ height: `${Math.max((value / max) * 100, value > 0 ? 2 : 0)}%` }}
            title={`${TURKISH_MONTHS[i]}: ${formatKg(value)} kg`}
          />
          <div className="text-[10px] text-slate-500">{TURKISH_MONTHS[i].slice(0, 3)}</div>
        </div>
      ))}
    </div>
  );
}

function TopCustomers({ data }: { data: DashboardData }) {
  if (data.topCustomers.length === 0) {
    return <Empty>{data.year} yılı için satış kaydı yok.</Empty>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {data.topCustomers.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-2 py-2">
          <Link
            href={`/customers/${c.id}`}
            className="truncate text-sm text-slate-900 hover:underline"
          >
            {c.name}
          </Link>
          <span className="shrink-0 text-sm font-medium tabular-nums text-slate-700">
            {formatKg(c.total)} kg
          </span>
        </li>
      ))}
    </ul>
  );
}

function InactiveCustomers({ data }: { data: DashboardData }) {
  if (data.inactiveCustomers.length === 0) {
    return <Empty>Uzun süredir temas edilmeyen müşteri yok.</Empty>;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {data.inactiveCustomers.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-2 py-2">
          <div className="min-w-0">
            <Link
              href={`/customers/${c.id}`}
              className="block truncate text-sm text-slate-900 hover:underline"
            >
              {c.name}
            </Link>
            <div className="text-[11px] text-slate-400">
              {[c.erp_id, c.country].filter(Boolean).join(" · ")}
            </div>
          </div>
          <span className="shrink-0 text-[11px] text-slate-500">
            {c.last_activity_date ? formatDateTR(c.last_activity_date) : "Aktivite yok"}
          </span>
        </li>
      ))}
    </ul>
  );
}

function QuickActions() {
  const actions = [
    { href: "/tasks", label: "Görev Ekle", icon: CheckSquare },
    { href: "/customers", label: "Ziyaret Raporu Gir", icon: ClipboardList },
    { href: "/orders", label: "Sipariş Gir", icon: Package },
    { href: "/pivot", label: "Haftalık Pivot", icon: Table2 },
    { href: "/customers", label: "Müşteri Ara", icon: Building2 },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {actions.map((a) => {
        const Icon = a.icon;
        return (
          <Link
            key={a.label}
            href={a.href}
            className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            <Icon className="h-4 w-4 text-slate-500" />
            {a.label}
          </Link>
        );
      })}
    </div>
  );
}

export function WidgetBody({ id, data }: { id: WidgetId; data: DashboardData }) {
  switch (id) {
    case "kpi_summary":
      return <KpiSummary data={data} />;
    case "my_tasks":
      return <MyTasks data={data} />;
    case "recent_visits":
      return <RecentVisits data={data} />;
    case "monthly_sales":
      return <MonthlySales data={data} />;
    case "top_customers":
      return <TopCustomers data={data} />;
    case "inactive_customers":
      return <InactiveCustomers data={data} />;
    case "quick_actions":
      return <QuickActions />;
    default:
      return null;
  }
}
