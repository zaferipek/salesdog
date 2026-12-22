"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Circle, Trash2 } from "lucide-react";
import { formatDateTR } from "@/lib/format";

export type TaskRow = {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  source: string;
  due_date: string | null;
  completed_at: string | null;
  customer_id: number | null;
  customer_name: string | null;
  assigned_name: string | null;
  is_overdue: boolean;
};

const PRIORITY: Record<string, { label: string; className: string }> = {
  yuksek: { label: "Yüksek", className: "bg-rose-50 text-rose-700" },
  normal: { label: "Normal", className: "bg-slate-100 text-slate-600" },
  dusuk: { label: "Düşük", className: "bg-slate-50 text-slate-400" },
};

export function TaskList({ tasks, showAssignee }: { tasks: TaskRow[]; showAssignee: boolean }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<number | null>(null);

  async function toggle(task: TaskRow) {
    setBusyId(task.id);
    await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: task.status === "acik" ? "tamamlandi" : "acik" }),
    });
    setBusyId(null);
    router.refresh();
  }

  async function remove(task: TaskRow) {
    if (!confirm(`"${task.title}" görevi silinsin mi?`)) return;
    setBusyId(task.id);
    await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
    setBusyId(null);
    router.refresh();
  }

  if (tasks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Bu filtrede görev yok.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <ul className="divide-y divide-slate-100">
        {tasks.map((t) => {
          const done = t.status === "tamamlandi";
          const p = PRIORITY[t.priority] ?? PRIORITY.normal;
          return (
            <li key={t.id} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50">
              <button
                type="button"
                disabled={busyId === t.id}
                onClick={() => toggle(t)}
                title={done ? "Yeniden aç" : "Tamamlandı olarak işaretle"}
                className={`mt-0.5 disabled:opacity-50 ${
                  done ? "text-emerald-600" : "text-slate-400 hover:text-emerald-600"
                }`}
              >
                {done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0 flex-1">
                <div
                  className={`text-sm ${done ? "text-slate-400 line-through" : "text-slate-900"}`}
                >
                  {t.title}
                </div>
                {t.description ? (
                  <div className="text-xs text-slate-500">{t.description}</div>
                ) : null}
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  {t.customer_id ? (
                    <Link href={`/customers/${t.customer_id}`} className="hover:underline">
                      {t.customer_name}
                    </Link>
                  ) : (
                    <span className="text-slate-300">Müşteri yok</span>
                  )}
                  {t.due_date ? (
                    <span
                      className={!done && t.is_overdue ? "font-medium text-rose-600" : ""}
                    >
                      {!done && t.is_overdue ? "Gecikti · " : "Son tarih: "}
                      {formatDateTR(t.due_date)}
                    </span>
                  ) : null}
                  <span className={`rounded px-1.5 py-0.5 ${p.className}`}>{p.label}</span>
                  {t.source === "ziyaret_takip" ? (
                    <span className="rounded bg-amber-50 px-1.5 py-0.5 text-amber-800">
                      Ziyaret takibi
                    </span>
                  ) : null}
                  {showAssignee && t.assigned_name ? <span>· {t.assigned_name}</span> : null}
                  {done && t.completed_at ? (
                    <span>· Tamamlandı {formatDateTR(t.completed_at)}</span>
                  ) : null}
                </div>
              </div>
              <button
                type="button"
                disabled={busyId === t.id}
                onClick={() => remove(t)}
                title="Sil"
                className="rounded p-1 text-slate-300 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
