import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { query } from "@/db";
import { getAllUsers, requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { FieldItem } from "@/components/FieldItem";
import { VisitForm } from "@/components/VisitForm";
import { TaskForm } from "@/components/TaskForm";
import { TaskList, type TaskRow } from "@/components/TaskList";
import { formatDateTR, formatKg, TURKISH_MONTHS } from "@/lib/format";

interface CustomerDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function CustomerDetailPage({
  params,
}: CustomerDetailPageProps) {
  const user = await requireUser();
  const { id } = await params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId)) notFound();

  const currentYear = 2026;

  const [customerRes, visitsRes, ordersRes, probRes, tasksRes, users] = await Promise.all([
    query<{
      id: number;
      erp_id: string | null;
      name: string;
      country: string | null;
      main_activity: string | null;
      owner_name: string | null;
      annual_potential_kg: string | null;
      customer_type: string | null;
      last_activity_date: string | null;
      distributor: string | null;
      market_type: string;
      is_test_record: boolean;
      is_bucket_record: boolean;
      has_blank_erp_id: boolean;
    }>(`SELECT * FROM customers WHERE id = $1`, [customerId]),
    query<{
      id: number;
      visit_date: string;
      contact_person: string | null;
      notes: string;
      next_follow_up_date: string | null;
      author_name: string;
      ai_summary: string | null;
      ai_topics: string[] | null;
      ai_suggested_actions: string[] | null;
    }>(
      `SELECT id, visit_date, contact_person, notes, next_follow_up_date,
              author_name, ai_summary, ai_topics, ai_suggested_actions
       FROM visit_reports
       WHERE customer_id = $1
       ORDER BY visit_date DESC, id DESC`,
      [customerId]
    ),
    query<{
      id: number;
      year: number;
      month: number;
      quantity_kg: string;
      status: string;
      source: string;
      note: string | null;
    }>(
      `SELECT id, year, month, quantity_kg, status, source, note
       FROM order_entries
       WHERE customer_id = $1
       ORDER BY year DESC, month DESC, id DESC`,
      [customerId]
    ),
    query<{
      year: number;
      month: number;
      quantity_kg: string;
    }>(
      `SELECT year, month, quantity_kg
       FROM probability_entries
       WHERE customer_id = $1 AND year = $2
       ORDER BY month DESC
       LIMIT 1`,
      [customerId, currentYear]
    ),
    query<TaskRow>(
      `SELECT t.id, t.title, t.description, t.status, t.priority, t.source,
              t.due_date::text AS due_date, t.completed_at::text AS completed_at,
              t.customer_id, c.name AS customer_name, u.full_name AS assigned_name,
              (t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE) AS is_overdue
       FROM tasks t
       JOIN customers c ON c.id = t.customer_id
       LEFT JOIN users u ON u.id = t.assigned_user_id
       WHERE t.customer_id = $1 AND t.status = 'acik'
       ORDER BY t.due_date ASC NULLS LAST, t.id DESC`,
      [customerId]
    ),
    getAllUsers(),
  ]);

  const customer = customerRes.rows[0];
  if (!customer) notFound();

  const yearOrders = ordersRes.rows.filter((o) => o.year === currentYear);
  const totalSales = yearOrders
    .filter((o) => o.status === "satis")
    .reduce((sum, o) => sum + Number(o.quantity_kg || 0), 0);
  const openOrders = yearOrders
    .filter((o) => o.status === "acik_siparis")
    .reduce((sum, o) => sum + Number(o.quantity_kg || 0), 0);
  const grandTotal = totalSales + openOrders;
  const probKg = probRes.rows[0] ? Number(probRes.rows[0].quantity_kg) : null;

  const marketLabel =
    customer.market_type === "ihracat"
      ? "İhracat (H)"
      : customer.market_type === "ic_piyasa"
        ? "İç Piyasa (M)"
        : customer.market_type === "genel"
          ? "Genel"
          : null;

  return (
    <AppShell user={user}>
      <div className="mb-4">
        <Link
          href="/customers"
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          ← Müşteri Listesine Dön
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-slate-900">
              {customer.name}
            </h1>
            {customer.is_test_record ? (
              <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                TEST KAYDI
              </span>
            ) : null}
            {customer.is_bucket_record ? (
              <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-600">
                TOPLU KOVA
              </span>
            ) : null}
            {customer.has_blank_erp_id ? (
              <span className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">
                ERP ID BOŞ
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Müşteri Kartı · Boş alanlar gri olarak gösterilir.
          </p>
        </div>
      </div>

      {/* Kimlik Alanları */}
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-slate-900">
          Kimlik ve Cari Bilgileri
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FieldItem label="Interplast ERP Id" value={customer.erp_id} />
          <FieldItem label="Pazar" value={marketLabel} />
          <FieldItem label="Tür" value={customer.customer_type} />
          <FieldItem label="Ülke" value={customer.country} />
          <FieldItem label="Ana Faaliyet Alanı" value={customer.main_activity} />
          <FieldItem label="Müşteri Sahibi" value={customer.owner_name} />
          <FieldItem
            label="Yıllık Potansiyel"
            value={
              customer.annual_potential_kg !== null
                ? formatKg(customer.annual_potential_kg)
                : null
            }
            suffix="kg"
          />
          <FieldItem
            label="Son Aktivite"
            value={formatDateTR(customer.last_activity_date)}
          />
          <FieldItem
            label="Distribütör / Danışman"
            value={customer.distributor}
          />
        </div>
      </section>

      {/* Yıllık Satış Özeti */}
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            {currentYear} Satış ve Sipariş Özeti
          </h2>
          <Link
            href="/pivot"
            className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
          >
            Haftalık Pivotta Gör
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FieldItem
            label="Toplam Satış"
            value={totalSales > 0 ? formatKg(totalSales) : null}
            suffix="kg"
          />
          <FieldItem
            label="Açık Sipariş"
            value={openOrders > 0 ? formatKg(openOrders) : null}
            suffix="kg"
          />
          <FieldItem
            label="Genel Toplam (Satış + Sipariş)"
            value={grandTotal > 0 ? formatKg(grandTotal) : null}
            suffix="kg"
          />
          <FieldItem
            label="İhtimal (Genel Toplama Dahil Değil)"
            value={probKg !== null && probKg > 0 ? formatKg(probKg) : null}
            suffix="kg"
          />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Ziyaret Zaman Akışı */}
        <div className="space-y-4 lg:col-span-2">
          <VisitForm customerId={customer.id} customerName={customer.name} />

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Açık Görevler ({tasksRes.rows.length})
            </h2>
            <TaskForm
              customers={[]}
              users={users.map((u) => ({ id: u.id, fullName: u.fullName }))}
              currentUserId={user.id}
              fixedCustomerId={customer.id}
            />
            {tasksRes.rows.length > 0 ? (
              <TaskList tasks={tasksRes.rows} showAssignee />
            ) : null}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">
              Ziyaret Zaman Akışı ({visitsRes.rows.length})
            </h2>
            {visitsRes.rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-100/70 p-6 text-center text-sm text-slate-400">
                Henüz ziyaret raporu girilmedi.
              </div>
            ) : (
              <div className="space-y-4">
                {visitsRes.rows.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {formatDateTR(v.visit_date)}
                        </span>
                        <span>· {v.author_name}</span>
                        {v.contact_person ? (
                          <span>· Görüşülen: {v.contact_person}</span>
                        ) : null}
                      </div>
                      {v.next_follow_up_date ? (
                        <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                          Takip: {formatDateTR(v.next_follow_up_date)}
                        </span>
                      ) : null}
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-slate-800">
                      {v.notes}
                    </p>
                    {v.ai_summary ? (
                      <div className="mt-3 rounded-md border border-indigo-100 bg-indigo-50/50 p-2.5 text-xs text-slate-700">
                        <div className="font-medium text-indigo-900">
                          Onaylanmış AI Özeti: {v.ai_summary}
                        </div>
                        {v.ai_topics && v.ai_topics.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {v.ai_topics.map((t) => (
                              <span
                                key={t}
                                className="rounded bg-white px-1.5 py-0.5 text-[11px] text-indigo-700"
                              >
                                #{t}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sağ Sütun: Siparişler + Gri Gelecek Bölümler */}
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Sipariş ve Satışlar ({ordersRes.rows.length})
              </h2>
              <Link
                href="/orders"
                className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
              >
                Ekle
              </Link>
            </div>
            {ordersRes.rows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-100/70 p-4 text-center text-xs text-slate-400">
                Sipariş veya satış kaydı yok.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {ordersRes.rows.slice(0, 15).map((o) => (
                  <div
                    key={o.id}
                    className="flex items-center justify-between py-2"
                  >
                    <div>
                      <div className="font-medium text-slate-800">
                        {TURKISH_MONTHS[o.month - 1]} {o.year}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {o.status === "satis" ? "Gerçekleşen Satış" : "Açık Sipariş"}
                      </div>
                    </div>
                    <div className="font-mono font-semibold text-slate-900">
                      {formatKg(o.quantity_kg)} kg
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sonraki adımlar için temsili gri alanlar */}
          <section className="space-y-3 rounded-xl border border-dashed border-slate-300 bg-slate-100/60 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Sonraki Adımlarda Eklenecek Bölümler
            </h2>
            {[
              "Müşteri Uygulamaları (Pazar Potansiyeli)",
              "Fırsatlar (Yeni Ticari İş)",
              "Teknik Projeler & Numuneler",
              "Şikayetler",
            ].map((title) => (
              <div
                key={title}
                className="rounded-lg border border-dashed border-slate-200 bg-slate-100 px-3 py-2.5 text-xs text-slate-400"
              >
                <div className="font-medium text-slate-500">{title}</div>
                <div className="mt-0.5">—</div>
              </div>
            ))}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
