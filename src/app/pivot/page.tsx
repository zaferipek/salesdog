import React from "react";
import { query } from "@/db";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { PivotTable, type PivotRow } from "@/components/PivotTable";
import { TURKISH_MONTHS } from "@/lib/format";

interface PivotPageProps {
  searchParams: Promise<{
    year?: string;
    openMonth?: string;
    owner?: string;
    market?: string;
  }>;
}

export default async function PivotPage({ searchParams }: PivotPageProps) {
  const user = await requireUser();
  const sp = await searchParams;

  const year = Number(sp.year || 2026);
  const openMonth = Math.min(12, Math.max(2, Number(sp.openMonth || 12)));
  const owner = sp.owner?.trim() || "";
  const market = sp.market?.trim() || "ihracat";

  const where: string[] = [
    `c.is_test_record = FALSE`,
    `c.is_bucket_record = FALSE`,
  ];
  const params: unknown[] = [year];

  if (market && market !== "all") {
    params.push(market);
    where.push(`c.market_type = $${params.length}`);
  }
  if (owner) {
    params.push(owner);
    where.push(`c.owner_name = $${params.length}`);
  }

  const [ordersRes, probsRes, ownersRes] = await Promise.all([
    query<{
      customer_id: number;
      erp_id: string | null;
      customer_name: string;
      owner_name: string | null;
      country: string | null;
      month: number;
      status: string;
      qty: string;
    }>(
      `SELECT c.id AS customer_id, c.erp_id, c.name AS customer_name,
              c.owner_name, c.country, o.month, o.status,
              SUM(o.quantity_kg)::text AS qty
       FROM order_entries o
       JOIN customers c ON c.id = o.customer_id
       WHERE o.year = $1 AND ${where.join(" AND ")}
       GROUP BY c.id, c.erp_id, c.name, c.owner_name, c.country, o.month, o.status`,
      params
    ),
    query<{
      customer_id: number;
      erp_id: string | null;
      customer_name: string;
      owner_name: string | null;
      country: string | null;
      qty: string;
    }>(
      `SELECT c.id AS customer_id, c.erp_id, c.name AS customer_name,
              c.owner_name, c.country, MAX(p.quantity_kg)::text AS qty
       FROM probability_entries p
       JOIN customers c ON c.id = p.customer_id
       WHERE p.year = $1 AND p.quantity_kg > 0 AND ${where.join(" AND ")}
       GROUP BY c.id, c.erp_id, c.name, c.owner_name, c.country`,
      params
    ),
    query<{ owner_name: string }>(
      `SELECT DISTINCT owner_name FROM customers WHERE owner_name IS NOT NULL ORDER BY owner_name ASC`
    ),
  ]);

  const map = new Map<number, PivotRow>();

  function getOrCreate(r: {
    customer_id: number;
    erp_id: string | null;
    customer_name: string;
    owner_name: string | null;
    country: string | null;
  }): PivotRow {
    let row = map.get(r.customer_id);
    if (!row) {
      row = {
        customerId: r.customer_id,
        erpId: r.erp_id,
        customerName: r.customer_name,
        ownerName: r.owner_name,
        country: r.country,
        monthlySales: {},
        totalSales: 0,
        openOrderKg: 0,
        grandTotal: 0,
        probabilityKg: 0,
      };
      map.set(r.customer_id, row);
    }
    return row;
  }

  for (const o of ordersRes.rows) {
    const row = getOrCreate(o);
    const qty = Number(o.qty || 0);
    if (o.status === "satis" && o.month < openMonth) {
      row.monthlySales[o.month] = (row.monthlySales[o.month] || 0) + qty;
      row.totalSales += qty;
    } else if (o.status === "acik_siparis" && o.month === openMonth) {
      row.openOrderKg += qty;
    }
  }

  for (const p of probsRes.rows) {
    const row = getOrCreate(p);
    row.probabilityKg = Number(p.qty || 0);
  }

  const pivotRows = Array.from(map.values())
    .map((r) => ({
      ...r,
      grandTotal: r.totalSales + r.openOrderKg,
    }))
    .sort((a, b) => b.totalSales - a.totalSales || b.grandTotal - a.grandTotal);

  return (
    <AppShell user={user}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Haftalık İhracat Pivotu
          </h1>
          <p className="text-sm text-slate-500">
            Genel Toplam = Toplam Satış + Açık Sipariş. İhtimal ayrı tutulur,
            genel toplama eklenmez. İhtimal hücresine tıklayarak güncelleyebilirsiniz.
          </p>
        </div>
      </div>

      <form
        method="GET"
        className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Yıl
          </label>
          <input
            type="number"
            name="year"
            defaultValue={year}
            className="w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Açık Sipariş Ayı
          </label>
          <select
            name="openMonth"
            defaultValue={openMonth}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            {TURKISH_MONTHS.map((m, idx) =>
              idx > 0 ? (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ) : null
            )}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Pazar
          </label>
          <select
            name="market"
            defaultValue={market}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            <option value="ihracat">Sadece İhracat (H)</option>
            <option value="ic_piyasa">Sadece İç Piyasa (M)</option>
            <option value="all">Tümü</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Müşteri Sahibi
          </label>
          <select
            name="owner"
            defaultValue={owner}
            className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            <option value="">Tümü</option>
            {ownersRes.rows.map((o) => (
              <option key={o.owner_name} value={o.owner_name}>
                {o.owner_name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="rounded-md bg-slate-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          Uygula
        </button>
      </form>

      <PivotTable year={year} openMonth={openMonth} rows={pivotRows} />
    </AppShell>
  );
}
