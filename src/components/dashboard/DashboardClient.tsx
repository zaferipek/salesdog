"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Columns2,
  Pencil,
  Plus,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import {
  WIDGET_DEFINITIONS,
  WIDGET_IDS,
  type DashboardData,
  type DashboardLayout,
  type DashboardMode,
  type LayoutItem,
} from "@/lib/dashboard-widgets";
import { WidgetBody } from "./Widgets";

interface Props {
  isAdmin: boolean;
  initialMode: DashboardMode;
  defaultLayout: DashboardLayout;
  customLayout: DashboardLayout | null;
  data: DashboardData;
}

type EditTarget = "custom" | "default" | null;

export function DashboardClient({
  isAdmin,
  initialMode,
  defaultLayout: initialDefault,
  customLayout: initialCustom,
  data,
}: Props) {
  const router = useRouter();
  const [mode, setMode] = useState<DashboardMode>(initialMode);
  const [defaultLayout, setDefaultLayout] = useState(initialDefault);
  const [customLayout, setCustomLayout] = useState<DashboardLayout>(
    initialCustom ?? initialDefault
  );
  const [editTarget, setEditTarget] = useState<EditTarget>(null);
  const [draft, setDraft] = useState<LayoutItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeLayout = mode === "custom" ? customLayout : defaultLayout;
  const shownWidgets = editTarget ? draft : activeLayout.widgets;

  async function switchMode(next: DashboardMode) {
    if (next === mode || editTarget) return;
    setMode(next);
    setError(null);
    const res = await fetch("/api/dashboard/prefs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: next }),
    });
    if (!res.ok) setError("Tercih kaydedilemedi.");
  }

  function startEdit(target: Exclude<EditTarget, null>) {
    setEditTarget(target);
    setDraft([...(target === "custom" ? customLayout : defaultLayout).widgets]);
    setError(null);
  }

  function move(index: number, delta: number) {
    setDraft((prev) => {
      const next = [...prev];
      const target = index + delta;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  function toggleSize(index: number) {
    setDraft((prev) =>
      prev.map(
        (w, i): LayoutItem =>
          i === index ? { ...w, size: w.size === "full" ? "half" : "full" } : w
      )
    );
  }

  function remove(index: number) {
    setDraft((prev) => prev.filter((_, i) => i !== index));
  }

  function add(id: LayoutItem["id"]) {
    setDraft((prev) => [...prev, { id, size: WIDGET_DEFINITIONS[id].defaultSize }]);
  }

  async function save() {
    if (!editTarget) return;
    setSaving(true);
    setError(null);
    const layout: DashboardLayout = { widgets: draft };
    const res =
      editTarget === "custom"
        ? await fetch("/api/dashboard/prefs", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: "custom", customLayout: layout }),
          })
        : await fetch("/api/dashboard/default", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ layout }),
          });
    setSaving(false);
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "Düzen kaydedilemedi.");
      return;
    }
    if (editTarget === "custom") setCustomLayout(layout);
    else setDefaultLayout(layout);
    setEditTarget(null);
    router.refresh();
  }

  const missing = WIDGET_IDS.filter((id) => !draft.some((w) => w.id === id));

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["default", "custom"] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={!!editTarget}
                onClick={() => switchMode(m)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${
                  mode === m
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {m === "default" ? "Default" : "Custom"}
              </button>
            ))}
          </div>
          <span className="text-xs text-slate-500">
            {mode === "default"
              ? "Admin tarafından belirlenen standart görünüm"
              : "Size özel görünüm"}
          </span>
        </div>

        {!editTarget ? (
          mode === "custom" ? (
            <button
              type="button"
              onClick={() => startEdit("custom")}
              className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Pencil className="h-3.5 w-3.5" />
              Düzenle
            </button>
          ) : isAdmin ? (
            <button
              type="button"
              onClick={() => startEdit("default")}
              className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
            >
              <Pencil className="h-3.5 w-3.5" />
              Varsayılanı Düzenle (Admin)
            </button>
          ) : (
            <span className="text-xs text-slate-400">
              Kendinize göre düzenlemek için Custom&apos;a geçin.
            </span>
          )
        ) : null}
      </div>

      {editTarget ? (
        <div
          className={`mb-5 rounded-xl border p-4 ${
            editTarget === "default"
              ? "border-amber-200 bg-amber-50/60"
              : "border-slate-200 bg-white"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-900">
              {editTarget === "default"
                ? "Varsayılan düzeni düzenliyorsunuz — Default kullanan herkes bu görünümü görür"
                : "Özel düzeninizi düzenliyorsunuz"}
            </div>
            <div className="flex items-center gap-2">
              {editTarget === "custom" ? (
                <button
                  type="button"
                  onClick={() => setDraft([...defaultLayout.widgets])}
                  className="flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Varsayılandan başla
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={save}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? "Kaydediliyor…" : "Kaydet"}
              </button>
            </div>
          </div>

          {missing.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              <span className="py-1 text-xs text-slate-500">Eklenebilir:</span>
              {missing.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => add(id)}
                  title={WIDGET_DEFINITIONS[id].description}
                  className="flex items-center gap-1 rounded-full border border-dashed border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-slate-500"
                >
                  <Plus className="h-3 w-3" />
                  {WIDGET_DEFINITIONS[id].title}
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-500">Tüm bileşenler eklendi.</div>
          )}
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {shownWidgets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Bu düzende bileşen yok.
          {editTarget ? " Yukarıdan bileşen ekleyin." : ""}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {shownWidgets.map((w, index) => (
            <section
              key={w.id}
              className={`rounded-xl border bg-white p-4 ${
                w.size === "full" ? "lg:col-span-2" : ""
              } ${editTarget ? "border-dashed border-slate-300" : "border-slate-200"}`}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  {WIDGET_DEFINITIONS[w.id].title}
                </h2>
                {editTarget ? (
                  <div className="flex items-center gap-1">
                    <IconButton title="Yukarı taşı" onClick={() => move(index, -1)} disabled={index === 0}>
                      <ArrowUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      title="Aşağı taşı"
                      onClick={() => move(index, 1)}
                      disabled={index === shownWidgets.length - 1}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      title={w.size === "full" ? "Yarım genişlik" : "Tam genişlik"}
                      onClick={() => toggleSize(index)}
                    >
                      {w.size === "full" ? (
                        <Columns2 className="h-3.5 w-3.5" />
                      ) : (
                        <Square className="h-3.5 w-3.5" />
                      )}
                    </IconButton>
                    <IconButton title="Kaldır" onClick={() => remove(index)}>
                      <X className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                ) : null}
              </div>
              <WidgetBody id={w.id} data={data} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function IconButton({
  title,
  onClick,
  disabled,
  children,
}: {
  title: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30"
    >
      {children}
    </button>
  );
}
