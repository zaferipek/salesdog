"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, CheckCircle2 } from "lucide-react";

interface AiSuggestion {
  summary: string;
  contactPerson: string | null;
  nextFollowUpDate: string | null;
  suggestedProbabilityKg: number | null;
  topics: string[];
  suggestedActions: string[];
  provider: "openai" | "rule-based";
}

interface VisitFormProps {
  customerId: number;
  customerName?: string;
}

export function VisitForm({ customerId, customerName }: VisitFormProps) {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [visitDate, setVisitDate] = useState(today);
  const [contactPerson, setContactPerson] = useState("");
  const [notes, setNotes] = useState("");
  const [nextFollowUpDate, setNextFollowUpDate] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [suggestion, setSuggestion] = useState<AiSuggestion | null>(null);
  const [applyProbability, setApplyProbability] = useState(false);
  const [approvedAi, setApprovedAi] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze() {
    if (!notes.trim()) {
      setError("AI incelemesi için önce ziyaret notunu yazın.");
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const res = await fetch("/api/visits/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes,
          customerName,
          visitDate,
        }),
      });
      const data = (await res.json()) as {
        suggestion?: AiSuggestion;
        error?: string;
      };
      if (!res.ok || !data.suggestion) {
        setError(data.error || "AI incelemesi başarısız oldu.");
        return;
      }
      setSuggestion(data.suggestion);
      setApprovedAi(false);
      setApplyProbability(Boolean(data.suggestion.suggestedProbabilityKg));
    } catch {
      setError("AI servisine ulaşılamadı.");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleApproveSuggestion() {
    if (!suggestion) return;
    if (suggestion.contactPerson && !contactPerson.trim()) {
      setContactPerson(suggestion.contactPerson);
    }
    if (suggestion.nextFollowUpDate && !nextFollowUpDate) {
      setNextFollowUpDate(suggestion.nextFollowUpDate);
    }
    setApprovedAi(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!notes.trim()) {
      setError("Ziyaret notu boş bırakılamaz.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          visitDate,
          contactPerson: contactPerson.trim() || null,
          notes: notes.trim(),
          nextFollowUpDate: nextFollowUpDate || null,
          aiApproved: approvedAi && Boolean(suggestion),
          aiSummary: approvedAi ? suggestion?.summary ?? null : null,
          aiTopics: approvedAi ? suggestion?.topics ?? null : null,
          aiSuggestedActions: approvedAi
            ? suggestion?.suggestedActions ?? null
            : null,
          suggestedProbabilityKg:
            approvedAi && applyProbability
              ? suggestion?.suggestedProbabilityKg ?? null
              : null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Kayıt sırasında hata oluştu.");
        return;
      }
      setContactPerson("");
      setNotes("");
      setNextFollowUpDate("");
      setSuggestion(null);
      setApprovedAi(false);
      setApplyProbability(false);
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
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-900">
          Yeni Ziyaret Raporu
        </h3>
        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing || !notes.trim()}
          className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {analyzing ? "İnceleniyor..." : "AI ile İncele"}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Ziyaret Tarihi
          </label>
          <input
            type="date"
            required
            value={visitDate}
            onChange={(e) => setVisitDate(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Görüşülen Kişi
          </label>
          <input
            type="text"
            value={contactPerson}
            onChange={(e) => setContactPerson(e.target.value)}
            placeholder="İsteğe bağlı"
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Sonraki Takip Tarihi
          </label>
          <input
            type="date"
            value={nextFollowUpDate}
            onChange={(e) => setNextFollowUpDate(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">
          Serbest Ziyaret Notu
        </label>
        <textarea
          rows={4}
          required
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Görüşmeyi doğal biçimde yazın. İsterseniz 'AI ile İncele' ile alan önerileri alın veya doğrudan manuel kaydedin."
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {suggestion ? (
        <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-indigo-900">
              AI Öneri Taslağı (Onayınız olmadan kaydedilmez)
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-500">
              {suggestion.provider === "openai" ? "OpenAI" : "Kural Tabanlı"}
            </span>
          </div>

          <p className="text-slate-700">
            <strong>Özet:</strong> {suggestion.summary}
          </p>

          <div className="flex flex-wrap gap-2">
            {suggestion.topics.map((t) => (
              <span
                key={t}
                className="rounded-full bg-white px-2 py-0.5 font-medium text-indigo-700"
              >
                #{t}
              </span>
            ))}
          </div>

          {suggestion.contactPerson ? (
            <div className="text-slate-700">
              <strong>Görüşülen Kişi Önerisi:</strong> {suggestion.contactPerson}
            </div>
          ) : null}

          {suggestion.nextFollowUpDate ? (
            <div className="text-slate-700">
              <strong>Sonraki Takip Önerisi:</strong>{" "}
              {suggestion.nextFollowUpDate}
            </div>
          ) : null}

          {suggestion.suggestedActions.length > 0 ? (
            <div>
              <strong className="text-slate-700">Önerilen Adımlar:</strong>
              <ul className="mt-1 list-disc pl-4 text-slate-700">
                {suggestion.suggestedActions.map((a, idx) => (
                  <li key={idx}>{a}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {suggestion.suggestedProbabilityKg ? (
            <label className="flex items-center gap-2 pt-1 text-slate-800">
              <input
                type="checkbox"
                checked={applyProbability}
                onChange={(e) => setApplyProbability(e.target.checked)}
              />
              İhtimal miktarını{" "}
              <strong>{suggestion.suggestedProbabilityKg} kg</strong> olarak
              güncelle
            </label>
          ) : null}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleApproveSuggestion}
              className="inline-flex items-center gap-1 rounded-md bg-indigo-700 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-800"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {approvedAi ? "Öneri Onaylandı" : "Öneriyi Onayla ve Forma Uygula"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSuggestion(null);
                setApprovedAi(false);
              }}
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50"
            >
              Vazgeç
            </button>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      ) : null}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {saving ? "Kaydediliyor..." : "Ziyaret Raporunu Kaydet"}
        </button>
      </div>
    </form>
  );
}
