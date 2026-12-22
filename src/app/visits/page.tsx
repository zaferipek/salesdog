import React from "react";
import Link from "next/link";
import { query } from "@/db";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { formatDateTR } from "@/lib/format";

export default async function VisitsPage() {
  const user = await requireUser();

  const visitsRes = await query<{
    id: number;
    customer_id: number;
    customer_name: string;
    customer_erp_id: string | null;
    visit_date: string;
    contact_person: string | null;
    notes: string;
    next_follow_up_date: string | null;
    author_name: string;
    ai_summary: string | null;
    ai_topics: string[] | null;
  }>(
    `SELECT v.id, v.customer_id, c.name AS customer_name, c.erp_id AS customer_erp_id,
            v.visit_date, v.contact_person, v.notes, v.next_follow_up_date,
            v.author_name, v.ai_summary, v.ai_topics
     FROM visit_reports v
     JOIN customers c ON c.id = v.customer_id
     ORDER BY v.visit_date DESC, v.id DESC
     LIMIT 100`
  );

  return (
    <AppShell user={user}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Ziyaret Raporları
          </h1>
          <p className="text-sm text-slate-500">
            Yeni ziyaret raporu eklemek için ilgili müşteri kartını açın.
          </p>
        </div>
        <Link
          href="/customers"
          className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          Müşteri Seç
        </Link>
      </div>

      {visitsRes.rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Henüz ziyaret raporu girilmemiş. Bir müşteri kartından ilk raporu
          ekleyebilirsiniz.
        </div>
      ) : (
        <div className="space-y-3">
          {visitsRes.rows.map((v) => (
            <div
              key={v.id}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/customers/${v.customer_id}`}
                    className="text-sm font-semibold text-slate-900 hover:underline"
                  >
                    {v.customer_name}
                  </Link>
                  {v.customer_erp_id ? (
                    <span className="font-mono text-xs text-slate-400">
                      {v.customer_erp_id}
                    </span>
                  ) : null}
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{formatDateTR(v.visit_date)}</span>
                  <span>· {v.author_name}</span>
                  {v.next_follow_up_date ? (
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                      Takip: {formatDateTR(v.next_follow_up_date)}
                    </span>
                  ) : null}
                </div>
              </div>
              {v.contact_person ? (
                <div className="mb-1 text-xs text-slate-500">
                  Görüşülen: {v.contact_person}
                </div>
              ) : null}
              <p className="whitespace-pre-wrap text-sm text-slate-800">
                {v.notes}
              </p>
              {v.ai_summary ? (
                <div className="mt-2 rounded-md bg-indigo-50/60 px-3 py-2 text-xs text-indigo-900">
                  AI Özeti: {v.ai_summary}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
