"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatKg, TURKISH_MONTHS } from "@/lib/format";

export interface PivotRow {
  customerId: number;
  erpId: string | null;
  customerName: string;
  ownerName: string | null;
  country: string | null;
  monthlySales: Record<number, number>; // 1..12
  totalSales: number;
  openOrderKg: number;
  grandTotal: number;
  probabilityKg: number;
}

interface PivotTableProps {
  year: number;
  openMonth: number;
  rows: PivotRow[];
}

export function PivotTable({ year, openMonth, rows }: PivotTableProps) {
  const router = useRouter();
  const [editingCustomerId, setEditingCustomerId] = useState<number | null>(
    null
  );
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);

  const salesMonths = Array.from({ length: openMonth - 1 }, (_, i) => i + 1);

  const totalsByMonth: Record<number, number> = {};
  for (const m of salesMonths) totalsByMonth[m] = 0;

  let grandTotalSales = 0;
  let grandTotalOpen = 0;
  let grandTotalAll = 0;
  let grandTotalProb = 0;

  for (const r of rows) {
    for (const m of salesMonths) {
      totalsByMonth[m] += r.monthlySales[m] || 0;
    }
    grandTotalSales += r.totalSales;
    grandTotalOpen += r.openOrderKg;
    grandTotalAll += r.grandTotal;
    grandTotalProb += r.probabilityKg;
  }

  async function saveProbability(customerId: number) {
    const qty = Number(editValue.replace(",", "."));
    if (!Number.isFinite(qty) || qty < 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/probabilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          year,
          month: 0,
          quantityKg: qty,
        }),
      });
      if (res.ok) {
        setEditingCustomerId(null);
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr>
              <th
                rowSpan={2}
                className="sticky left-0 z-10 min-w-[240px] border border-slate-300 bg-white px-3 py-2 text-left text-sm font-bold text-slate-900"
              >
                Müşteri Adı
              </th>
              <th
                colSpan={salesMonths.length + 1}
                className="border border-slate-300 bg-[#0b4f6c] px-3 py-1.5 text-center font-semibold text-white"
              >
                Satış (kg)
              </th>
              <th className="border border-slate-300 bg-purple-700 px-3 py-1.5 text-center font-semibold text-white">
                Sipariş
              </th>
              <th
                rowSpan={2}
                className="border border-slate-300 bg-yellow-300 px-3 py-1.5 text-center font-bold text-slate-900"
              >
                Genel Toplam
              </th>
              <th
                rowSpan={2}
                className="border border-slate-300 bg-emerald-600 px-3 py-1.5 text-center font-semibold text-white"
              >
                İhtimal (kg)
              </th>
            </tr>
            <tr>
              {salesMonths.map((m) => (
                <th
                  key={m}
                  className="border border-slate-300 bg-sky-100 px-2 py-1 text-center font-semibold text-slate-800"
                >
                  {TURKISH_MONTHS[m - 1]}
                </th>
              ))}
              <th className="border border-slate-300 bg-sky-100 px-2.5 py-1 text-center font-bold text-slate-900">
                Toplam Satış
              </th>
              <th className="border border-slate-300 bg-pink-100 px-2.5 py-1 text-center font-semibold text-slate-900">
                {TURKISH_MONTHS[openMonth - 1]}
              </th>
            </tr>

            {/* Üst sarı Genel Toplam satırı */}
            <tr className="bg-yellow-300 font-bold text-slate-900">
              <td className="sticky left-0 z-10 border border-slate-300 bg-yellow-300 px-3 py-2 text-right">
                Genel Toplam
              </td>
              {salesMonths.map((m) => (
                <td
                  key={m}
                  className="border border-slate-300 px-2 py-2 text-right font-mono"
                >
                  {formatKg(totalsByMonth[m])}
                </td>
              ))}
              <td className="border border-slate-300 bg-red-600 px-2.5 py-2 text-right font-mono text-white">
                {formatKg(grandTotalSales)}
              </td>
              <td className="border border-slate-300 px-2.5 py-2 text-right font-mono">
                {formatKg(grandTotalOpen)}
              </td>
              <td className="border border-slate-300 px-2.5 py-2 text-right font-mono">
                {formatKg(grandTotalAll)}
              </td>
              <td className="border border-slate-300 px-2.5 py-2 text-right font-mono">
                {formatKg(grandTotalProb)}
              </td>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={salesMonths.length + 5}
                  className="px-4 py-10 text-center text-sm text-slate-500"
                >
                  Bu filtrede satış, açık sipariş veya ihtimal kaydı bulunamadı.{" "}
                  <Link href="/orders" className="font-medium text-slate-900 underline">
                    Sipariş / satış ekleyin
                  </Link>{" "}
                  veya{" "}
                  <Link href="/import" className="font-medium text-slate-900 underline">
                    CSV içe aktarın
                  </Link>
                  .
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.customerId} className="hover:bg-slate-50">
                  <td className="sticky left-0 z-10 border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-900">
                    <Link
                      href={`/customers/${r.customerId}`}
                      className="hover:underline"
                    >
                      {r.customerName}
                    </Link>
                    {r.erpId ? (
                      <span className="ml-1.5 font-mono text-[10px] text-slate-400">
                        {r.erpId}
                      </span>
                    ) : null}
                  </td>
                  {salesMonths.map((m) => {
                    const val = r.monthlySales[m];
                    return (
                      <td
                        key={m}
                        className="border border-slate-200 px-2 py-1.5 text-right font-mono text-slate-700"
                      >
                        {val ? formatKg(val) : ""}
                      </td>
                    );
                  })}
                  <td className="border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900">
                    {formatKg(r.totalSales)}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono text-slate-800">
                    {r.openOrderKg ? formatKg(r.openOrderKg) : ""}
                  </td>
                  <td className="border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-right font-mono font-bold text-slate-900">
                    {formatKg(r.grandTotal)}
                  </td>
                  <td className="border border-slate-200 px-2.5 py-1.5 text-right font-mono">
                    {editingCustomerId === r.customerId ? (
                      <div className="flex items-center justify-end gap-1">
                        <input
                          type="text"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          className="w-20 rounded border border-slate-300 px-1.5 py-0.5 text-right text-xs"
                          autoFocus
                        />
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => saveProbability(r.customerId)}
                          className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-medium text-white"
                        >
                          Kaydet
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCustomerId(r.customerId);
                          setEditValue(
                            r.probabilityKg ? String(r.probabilityKg) : ""
                          );
                        }}
                        title="İhtimali düzenlemek için tıklayın"
                        className="w-full text-right text-emerald-800 hover:underline"
                      >
                        {r.probabilityKg ? formatKg(r.probabilityKg) : "—"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
