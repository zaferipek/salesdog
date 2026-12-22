import React from "react";
import Link from "next/link";
import { query } from "@/db";
import { getAllUsers, requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { TaskForm } from "@/components/TaskForm";
import { TaskList, type TaskRow } from "@/components/TaskList";

const STATUS_FILTERS = [
  { value: "acik", label: "Açık" },
  { value: "gecikmis", label: "Gecikmiş" },
  { value: "tamamlandi", label: "Tamamlanan" },
  { value: "hepsi", label: "Hepsi" },
];

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; assignee?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const isAdmin = user.role === "admin";
  const status = STATUS_FILTERS.some((f) => f.value === sp.status) ? sp.status! : "acik";
  const assignee = isAdmin && sp.assignee === "all" ? "all" : "me";

  const where: string[] = [];
  const params: unknown[] = [];
  if (status === "acik") where.push(`t.status = 'acik'`);
  if (status === "tamamlandi") where.push(`t.status = 'tamamlandi'`);
  if (status === "gecikmis") where.push(`t.status = 'acik' AND t.due_date < CURRENT_DATE`);
  if (assignee === "me") {
    params.push(user.id);
    where.push(`t.assigned_user_id = $${params.length}`);
  }

  const [tasksRes, customersRes, users] = await Promise.all([
    query<TaskRow>(
      `SELECT t.id, t.title, t.description, t.status, t.priority, t.source,
              t.due_date::text AS due_date, t.completed_at::text AS completed_at,
              t.customer_id, c.name AS customer_name, u.full_name AS assigned_name,
              (t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE) AS is_overdue
       FROM tasks t
       LEFT JOIN customers c ON c.id = t.customer_id
       LEFT JOIN users u ON u.id = t.assigned_user_id
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
       ORDER BY (t.status = 'tamamlandi') ASC, t.due_date ASC NULLS LAST, t.id DESC
       LIMIT 300`,
      params
    ),
    query<{ id: number; erp_id: string | null; name: string }>(
      `SELECT id, erp_id, name
       FROM customers
       WHERE is_test_record = FALSE AND is_bucket_record = FALSE
       ORDER BY name ASC`
    ),
    getAllUsers(),
  ]);

  function filterHref(next: { status?: string; assignee?: string }) {
    const qs = new URLSearchParams();
    qs.set("status", next.status ?? status);
    const a = next.assignee ?? assignee;
    if (a === "all") qs.set("assignee", "all");
    return `/tasks?${qs.toString()}`;
  }

  return (
    <AppShell user={user}>
      <div className="mb-6">
        <h1 className="text-xl font-semibold text-slate-900">Görevler</h1>
        <p className="text-sm text-slate-500">
          Ziyaret raporunda takip tarihi girildiğinde otomatik bir takip görevi oluşur.
        </p>
      </div>

      <div className="mb-6">
        <TaskForm
          customers={customersRes.rows}
          users={users.map((u) => ({ id: u.id, fullName: u.fullName }))}
          currentUserId={user.id}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          {STATUS_FILTERS.map((f) => (
            <Link
              key={f.value}
              href={filterHref({ status: f.value })}
              className={`rounded-md px-3 py-1.5 font-medium ${
                status === f.value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {f.label}
            </Link>
          ))}
        </div>
        {isAdmin ? (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <Link
              href={filterHref({ assignee: "me" })}
              className={`rounded-md px-3 py-1.5 font-medium ${
                assignee === "me" ? "bg-slate-100 text-slate-900" : "text-slate-500"
              }`}
            >
              Bana Atananlar
            </Link>
            <Link
              href={filterHref({ assignee: "all" })}
              className={`rounded-md px-3 py-1.5 font-medium ${
                assignee === "all" ? "bg-slate-100 text-slate-900" : "text-slate-500"
              }`}
            >
              Tüm Ekip
            </Link>
          </div>
        ) : null}
      </div>

      <TaskList tasks={tasksRes.rows} showAssignee={assignee === "all"} />
    </AppShell>
  );
}
