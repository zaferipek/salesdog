import React from "react";
import Link from "next/link";
import { query } from "@/db";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { OrderForm } from "@/components/OrderForm";
import { formatKg, TURKISH_MONTHS } from "@/lib/format";

export default async function OrdersPage() {
  const user = await requireUser();

  const [ordersRes, customersRes] = await Promise.all([
    query<{
      id: number;
      customer_id: number;
      customer_name: string;
      customer_erp_id: string | null;
      year: number;
      month: number;
      quantity_kg: string;
      status: string;
      source: string;
      note: string | null;
    }>(
      `SELECT o.id, o.customer_id, c.name AS customer_name, c.erp_id AS customer_erp_id,
              o.year, o.month, o.quantity_kg, o.status, o.source, o.note
       FROM order_entries o
       JOIN customers c ON c.id = o.customer_id
       ORDER BY o.year DESC, o.month DESC, o.id DESC
       LIMIT 200`
    ),
    query<{ id: number; erp_id: string | null; name: string }>(
      `SELECT id, erp_id, name
       FROM customers
       WHERE is_test_record = FALSE AND is_bucket_record = FALSE
       ORDER BY name ASC
       LIMIT 1000`
    ),
  ]);

  return (
    <AppShell user={user}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Sipariş ve Satışlar
          </h1>
          <p className="text-sm text-slate-500">
            Miktar birimi: <strong>kg</strong>. Müşteri bağı Interplast ERP Id
            üzerinden kurulur.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/import"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            CSV İçe Aktar
          </Link>
          <Link
            href="/pivot"
            className="rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
          >
            Haftalık Pivot
          </Link>
        </div>
      </div>

      <div className="mb-6">
        <OrderForm customers={customersRes.rows} />
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">ERP Id</th>
                <th className="px-4 py-3">Müşteri</th>
                <th className="px-4 py-3">Dönem</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3 text-right">Miktar (kg)</th>
                <th className="px-4 py-3">Kaynak</th>
                <th className="px-4 py-3">Not</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ordersRes.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Henüz sipariş veya satış satırı yok. Yukarıdan elle
                    ekleyebilir veya CSV içe aktarabilirsiniz.
                  </td>
                </tr>
              ) : (
                ordersRes.rows.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-slate-600">
                      {o.customer_erp_id || "—"}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      <Link
                        href={`/customers/${o.customer_id}`}
                        className="hover:underline"
                      >
                        {o.customer_name}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                      {TURKISH_MONTHS[o.month - 1]} {o.year}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {o.status === "satis" ? (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                          Satış
                        </span>
                      ) : (
                        <span className="rounded-full bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                          Açık Sipariş
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-slate-900">
                      {formatKg(o.quantity_kg)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                      {o.source}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">
                      {o.note || <span className="text-slate-300">—</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
