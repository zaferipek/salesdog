"use client";

import React, { useState } from "react";

interface CustomerSummary {
  totalRows: number;
  inserted: number;
  updated: number;
  flaggedTest: number;
  flaggedBucket: number;
  flaggedBlankErp: number;
  skipped: number;
}

interface OrderSummary {
  totalRows: number;
  insertedOrders: number;
  updatedProbabilities: number;
  unmatchedErp: number;
  skipped: number;
}

export function ImportClient() {
  const [custLoading, setCustLoading] = useState(false);
  const [custSummary, setCustSummary] = useState<CustomerSummary | null>(null);
  const [custError, setCustError] = useState<string | null>(null);

  const [orderLoading, setOrderLoading] = useState(false);
  const [orderSummary, setOrderSummary] = useState<OrderSummary | null>(null);
  const [orderError, setOrderError] = useState<string | null>(null);

  async function importDefaultCustomers() {
    setCustError(null);
    setCustSummary(null);
    setCustLoading(true);
    try {
      const res = await fetch("/api/import/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useDefaultFile: true }),
      });
      const data = (await res.json()) as {
        summary?: CustomerSummary;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        setCustError(data.error || "İçe aktarma başarısız.");
        return;
      }
      setCustSummary(data.summary);
    } catch {
      setCustError("Sunucuya ulaşılamadı.");
    } finally {
      setCustLoading(false);
    }
  }

  async function uploadCustomerCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustError(null);
    setCustSummary(null);
    setCustLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import/customers", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        summary?: CustomerSummary;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        setCustError(data.error || "İçe aktarma başarısız.");
        return;
      }
      setCustSummary(data.summary);
    } catch {
      setCustError("Sunucuya ulaşılamadı.");
    } finally {
      setCustLoading(false);
      e.target.value = "";
    }
  }

  async function uploadOrderCsv(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setOrderError(null);
    setOrderSummary(null);
    setOrderLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/import/orders", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        summary?: OrderSummary;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        setOrderError(data.error || "Sipariş içe aktarma başarısız.");
        return;
      }
      setOrderSummary(data.summary);
    } catch {
      setOrderError("Sunucuya ulaşılamadı.");
    } finally {
      setOrderLoading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Müşteri CSV */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            1. Müşteri Carisi İçe Aktarma (CSV)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Noktalı virgül (<code>;</code>) ayraçlı Salesforce/ERP müşteri
            listesini yükler. Birim: <strong>kg</strong>. Test, toplu kova ve
            ERP Id&apos;si boş satırlar ayrı işaretlenir; aynı unvanlı farklı
            kodlar otomatik birleştirilmez.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={importDefaultCustomers}
            disabled={custLoading}
            className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {custLoading
              ? "İçe aktarılıyor..."
              : "Veriler Klasöründeki CSV'yi İçe Aktar"}
          </button>

          <label className="cursor-pointer rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            Başka CSV Seç
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={uploadCustomerCsv}
              className="hidden"
              disabled={custLoading}
            />
          </label>
        </div>

        {custError ? (
          <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">
            {custError}
          </div>
        ) : null}

        {custSummary ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-slate-800">
            <div className="mb-2 font-semibold text-emerald-900">
              Müşteri içe aktarımı tamamlandı
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>Toplam satır: {custSummary.totalRows}</div>
              <div>Yeni eklenen: {custSummary.inserted}</div>
              <div>Güncellenen: {custSummary.updated}</div>
              <div>Atlanan: {custSummary.skipped}</div>
              <div>Test işaretlenen: {custSummary.flaggedTest}</div>
              <div>Kova işaretlenen: {custSummary.flaggedBucket}</div>
              <div>ERP Id boş: {custSummary.flaggedBlankErp}</div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Sipariş & İhtimal CSV */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            2. Sipariş / Satış / İhtimal İçe Aktarma (CSV)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Miktar birimi: <strong>kg</strong>. Müşteri eşleşmesi{" "}
            <strong>Interplast ERP Id</strong> üzerinden yapılır.
          </p>
        </div>

        <div className="rounded-md bg-slate-50 p-3 font-mono text-[11px] text-slate-600">
          ERP Id;Yıl;Ay;Miktar (kg);Durum;Not
          <br />
          H000079;2026;11;25290;satis;Kasım sevkiyatı
          <br />
          H000079;2026;12;1600;acik_siparis;Aralık açık sipariş
          <br />
          H000079;2026;0;20170;ihtimal;Haftalık toplantı ihtimali
        </div>

        <div>
          <label className="inline-block cursor-pointer rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800">
            {orderLoading ? "İçe aktarılıyor..." : "Sipariş CSV Yükle"}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={uploadOrderCsv}
              className="hidden"
              disabled={orderLoading}
            />
          </label>
        </div>

        {orderError ? (
          <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">
            {orderError}
          </div>
        ) : null}

        {orderSummary ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-slate-800">
            <div className="mb-2 font-semibold text-emerald-900">
              Sipariş / ihtimal içe aktarımı tamamlandı
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <div>Toplam satır: {orderSummary.totalRows}</div>
              <div>Eklenen sipariş/satış: {orderSummary.insertedOrders}</div>
              <div>Güncellenen ihtimal: {orderSummary.updatedProbabilities}</div>
              <div>Eşleşmeyen ERP Id: {orderSummary.unmatchedErp}</div>
              <div>Atlanan: {orderSummary.skipped}</div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
