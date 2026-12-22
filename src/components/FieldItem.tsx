import React from "react";

interface FieldItemProps {
  label: string;
  value?: string | number | null;
  suffix?: string;
  badge?: React.ReactNode;
}

/**
 * Plan kuralı: Alan başlığı her zaman görünür; değer boşsa gri kutu/tire gösterilir.
 */
export function FieldItem({ label, value, suffix, badge }: FieldItemProps) {
  const isEmpty =
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "");

  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {badge ? (
        <div>{badge}</div>
      ) : isEmpty ? (
        <div className="rounded-md border border-dashed border-slate-200 bg-slate-100/80 px-2.5 py-1.5 text-sm text-slate-400">
          —
        </div>
      ) : (
        <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900">
          {value}
          {suffix ? (
            <span className="ml-1 text-xs font-normal text-slate-500">
              {suffix}
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}
