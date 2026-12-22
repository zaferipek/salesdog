"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

interface CustomerOption {
  id: number;
  erp_id: string | null;
  name: string;
}

interface UserOption {
  id: number;
  fullName: string;
}

function customerLabel(c: CustomerOption) {
  return c.erp_id ? `[${c.erp_id}] ${c.name}` : c.name;
}

export function TaskForm({
  customers,
  users,
  currentUserId,
  fixedCustomerId,
}: {
  customers: CustomerOption[];
  users: UserOption[];
  currentUserId: number;
  fixedCustomerId?: number;
}) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [customerText, setCustomerText] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("normal");
  const [assignedUserId, setAssignedUserId] = useState(String(currentUserId));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const labelToId = useMemo(
    () => new Map(customers.map((c) => [customerLabel(c), c.id])),
    [customers]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    let customerId: number | null = fixedCustomerId ?? null;
    if (!fixedCustomerId && customerText.trim()) {
      customerId = labelToId.get(customerText.trim()) ?? null;
      if (!customerId) {
        setError("Müşteriyi listeden seçin veya alanı boş bırakın.");
        return;
      }
    }

    setSaving(true);
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          customerId,
          dueDate: dueDate || null,
          priority,
          assignedUserId: Number(assignedUserId),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Görev eklenemedi.");
        return;
      }
      setTitle("");
      setCustomerText("");
      setDueDate("");
      setPriority("normal");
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
      className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-12"
    >
      <div className={fixedCustomerId ? "lg:col-span-5" : "lg:col-span-4"}>
        <label className="mb-1 block text-xs font-medium text-slate-600">Görev</label>
        <input
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="örn. Numune sonucu için aranacak"
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>

      {!fixedCustomerId ? (
        <div className="lg:col-span-3">
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Müşteri (opsiyonel)
          </label>
          <input
            list="task-customer-options"
            value={customerText}
            onChange={(e) => setCustomerText(e.target.value)}
            placeholder="Ad veya ERP Id yazın"
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
          <datalist id="task-customer-options">
            {customers.map((c) => (
              <option key={c.id} value={customerLabel(c)} />
            ))}
          </datalist>
        </div>
      ) : null}

      <div className="lg:col-span-2">
        <label className="mb-1 block text-xs font-medium text-slate-600">Son Tarih</label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        />
      </div>

      <div className="lg:col-span-1">
        <label className="mb-1 block text-xs font-medium text-slate-600">Öncelik</label>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
        >
          <option value="yuksek">Yüksek</option>
          <option value="normal">Normal</option>
          <option value="dusuk">Düşük</option>
        </select>
      </div>

      <div className={fixedCustomerId ? "lg:col-span-2" : "lg:col-span-1"}>
        <label className="mb-1 block text-xs font-medium text-slate-600">Atanan</label>
        <select
          value={assignedUserId}
          onChange={(e) => setAssignedUserId(e.target.value)}
          className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
        >
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-end lg:col-span-1">
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "..." : "Ekle"}
        </button>
      </div>

      {error ? (
        <div className="rounded bg-red-50 px-3 py-1.5 text-xs text-red-700 sm:col-span-2 lg:col-span-12">
          {error}
        </div>
      ) : null}
    </form>
  );
}
