"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { TURKISH_MONTHS } from "@/lib/format";

interface CustomerOption {
  id: number;
  erp_id: string | null;
  name: string;
}

export function OrderForm({ customers }: { customers: CustomerOption[] }) {
  const router = useRouter();
  const [customerId, setCustomerId] = useState<string>(
    customers[0] ? String(customers[0].id) : ""
  );
  const [year, setYear] = useState(2026);
  const [month, setMonth] = useState(12);
  const [quantityKg, setQuantityKg] = useState("");
  const [status, setStatus] = useState<"satis" | "acik_siparis">("acik_siparis");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const qty = Number(quantityKg.replace(",", "."));
    if (!customerId || !Number.isFinite(qty) || qty < 0) {
      setError("Geçerli bir müşteri ve miktar (kg) girin.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: Number(customerId),
          year,
          month,
          quantityKg: qty,
          status,
          note: note.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Kayıt başarısız.");
        return;
      }
      setQuantityKg("");
      setNote("");
      router.refresh();
    } catch {
      setError("Sunucuya ulaşılamadı.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
    >
      <div className="lg:col-span-2">
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Müşteri (ERP Id)
        </label>
        <select
          required
          value={customerId}
          onChange={(e) => setCustomerId(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        >
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.erp_id ? `[${c.erp_id}] ` : ""}
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Yıl / Ay
        </label>
        <div className="flex gap-1.5">
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          >
            {TURKISH_MONTHS.map((m, idx) => (
              <option key={m} value={idx + 1}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Durum
        </label>
        <select
          value={status}
          onChange={(e) =>
            setStatus(e.target.value as "satis" | "acik_siparis")
          }
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        >
          <option value="acik_siparis">Açık Sipariş</option>
          <option value="satis">Gerçekleşen Satış</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Miktar (kg)
        </label>
        <input
          type="text"
          required
          value={quantityKg}
          onChange={(e) => setQuantityKg(e.target.value)}
          placeholder="örn. 20700"
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="flex items-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "Ekleniyor..." : "Kayıt Ekle"}
        </button>
      </div>

      {error ? (
        <div className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-700 sm:col-span-2 lg:col-span-6">
          {error}
        </div>
      ) : null}
    </form>
  );
}
