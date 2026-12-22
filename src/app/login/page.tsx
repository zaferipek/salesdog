"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";

const IS_DEV = process.env.NODE_ENV !== "production";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState(IS_DEV ? "zafer@interplast.com" : "");
  const [password, setPassword] = useState(IS_DEV ? "salesdog123" : "");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Giriş başarısız.");
        return;
      }
      router.push("/customers");
      router.refresh();
    } catch {
      setError("Sunucuya ulaşılamadı.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-base font-bold text-white">
            SD
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">SalesDog</h1>
            <p className="text-xs text-slate-500">
              Interplast CRM — İlk Sürüm
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              E-posta
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              placeholder="ad@interplast.com"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Şifre
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error ? (
            <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>

        {IS_DEV ? (
          <div className="mt-6 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
            <div className="font-medium text-slate-700">
              Varsayılan pilot hesapları (şifre: <code className="font-mono">salesdog123</code>):
            </div>
            <div className="mt-1 space-y-0.5 text-[11px] text-slate-500">
              <div>zafer@interplast.com · ugur@interplast.com · serdar@interplast.com</div>
              <div>eytan@interplast.com · feridun@interplast.com · sahin@interplast.com · hakan@interplast.com</div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
