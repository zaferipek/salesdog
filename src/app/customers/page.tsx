import React from "react";
import Link from "next/link";
import { query } from "@/db";
import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { formatDateTR, formatKg } from "@/lib/format";

interface CustomersPageProps {
  searchParams: Promise<{
    q?: string;
    owner?: string;
    type?: string;
    country?: string;
    market?: string;
    flagged?: string;
  }>;
}

export default async function CustomersPage({ searchParams }: CustomersPageProps) {
  const user = await requireUser();
  const sp = await searchParams;

  const q = sp.q?.trim() || "";
  const owner = sp.owner?.trim() || "";
  const type = sp.type?.trim() || "";
  const country = sp.country?.trim() || "";
  const market = sp.market?.trim() || "";
  const includeFlagged = sp.flagged === "1";

  const where: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    where.push(
      `(name ILIKE $${params.length} OR COALESCE(erp_id, '') ILIKE $${params.length})`
    );
  }
  if (owner) {
    params.push(owner);
    where.push(`owner_name = $${params.length}`);
  }
  if (type === "__empty__") {
    where.push(`(customer_type IS NULL OR customer_type = '')`);
  } else if (type) {
    params.push(type);
    where.push(`customer_type = $${params.length}`);
  }
  if (country) {
    params.push(country);
    where.push(`country = $${params.length}`);
  }
  if (market) {
    params.push(market);
    where.push(`market_type = $${params.length}`);
  }
  if (!includeFlagged) {
    where.push(`is_test_record = FALSE AND is_bucket_record = FALSE`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

  const [customersRes, ownersRes, countriesRes, countRes] = await Promise.all([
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
      market_type: string;
      is_test_record: boolean;
      is_bucket_record: boolean;
      has_blank_erp_id: boolean;
    }>(
      `SELECT id, erp_id, name, country, main_activity, owner_name,
              annual_potential_kg, customer_type, last_activity_date,
              market_type, is_test_record, is_bucket_record, has_blank_erp_id
       FROM customers
       ${whereSql}
       ORDER BY name ASC
       LIMIT 250`,
      params
    ),
    query<{ owner_name: string }>(
      `SELECT DISTINCT owner_name FROM customers WHERE owner_name IS NOT NULL ORDER BY owner_name ASC`
    ),
    query<{ country: string }>(
      `SELECT DISTINCT country FROM customers WHERE country IS NOT NULL ORDER BY country ASC`
    ),
    query<{ total: string }>(`SELECT COUNT(*)::text AS total FROM customers ${whereSql}`, params),
  ]);

  const totalCount = Number(countRes.rows[0]?.total || 0);

  return (
    <AppShell user={user}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Müşteriler</h1>
          <p className="text-sm text-slate-500">
            Toplam {totalCount} cari listeleniyor (ilk 250 gösterilir).
          </p>
        </div>
        <Link
          href="/import"
          className="rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          CSV İçe Aktar
        </Link>
      </div>

      <form
        method="GET"
        className="mb-6 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <input
          type="text"
          name="q"
          defaultValue={q}
          placeholder="Müşteri adı veya ERP Id..."
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm lg:col-span-2"
        />

        <select
          name="owner"
          defaultValue={owner}
          className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        >
          <option value="">Tüm Sahipler</option>
          {ownersRes.rows.map((o) => (
            <option key={o.owner_name} value={o.owner_name}>
              {o.owner_name}
            </option>
          ))}
        </select>

        <select
          name="type"
          defaultValue={type}
          className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        >
          <option value="">Tüm Türler</option>
          <option value="Müşteri">Müşteri</option>
          <option value="Soft Müşteri">Soft Müşteri</option>
          <option value="__empty__">Tür Boş</option>
        </select>

        <select
          name="country"
          defaultValue={country}
          className="rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
        >
          <option value="">Tüm Ülkeler</option>
          {countriesRes.rows.map((c) => (
            <option key={c.country} value={c.country}>
              {c.country}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            name="market"
            defaultValue={market}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          >
            <option value="">Tüm Pazarlar</option>
            <option value="ihracat">İhracat (H)</option>
            <option value="ic_piyasa">İç Piyasa (M)</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-6">
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              name="flagged"
              value="1"
              defaultChecked={includeFlagged}
              className="rounded border-slate-300"
            />
            Test ve toplu kova kayıtlarını da göster
          </label>
          <div className="flex gap-2">
            <Link
              href="/customers"
              className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Temizle
            </Link>
            <button
              type="submit"
              className="rounded-md bg-slate-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Filtrele
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">ERP Id</th>
                <th className="px-4 py-3">Müşteri Adı</th>
                <th className="px-4 py-3">Ülke</th>
                <th className="px-4 py-3">Ana Faaliyet</th>
                <th className="px-4 py-3">Sahip</th>
                <th className="px-4 py-3">Tür</th>
                <th className="px-4 py-3 text-right">Yıllık Potansiyel (kg)</th>
                <th className="px-4 py-3">Son Aktivite</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customersRes.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Kayıt bulunamadı.{" "}
                    <Link href="/import" className="font-medium text-slate-900 underline">
                      Veriler klasöründeki CSV dosyasını içe aktarın.
                    </Link>
                  </td>
                </tr>
              ) : (
                customersRes.rows.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs">
                      {c.erp_id ? (
                        <span className="text-slate-700">{c.erp_id}</span>
                      ) : (
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-400">
                          —
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900">
                      <Link
                        href={`/customers/${c.id}`}
                        className="hover:underline"
                      >
                        {c.name}
                      </Link>
                      {c.is_test_record ? (
                        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          TEST
                        </span>
                      ) : null}
                      {c.is_bucket_record ? (
                        <span className="ml-2 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          KOVA
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {c.country || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {c.main_activity || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-slate-600">
                      {c.owner_name || <span className="text-slate-300">—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5">
                      {c.customer_type === "Müşteri" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                          Müşteri
                        </span>
                      ) : c.customer_type === "Soft Müşteri" ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                          Soft Müşteri
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-xs text-slate-700">
                      {c.annual_potential_kg !== null ? (
                        formatKg(c.annual_potential_kg)
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs text-slate-500">
                      {formatDateTR(c.last_activity_date) || (
                        <span className="text-slate-300">—</span>
                      )}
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
