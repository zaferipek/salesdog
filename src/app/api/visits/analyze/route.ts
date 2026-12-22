import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

interface AiSuggestion {
  summary: string;
  contactPerson: string | null;
  nextFollowUpDate: string | null;
  suggestedProbabilityKg: number | null;
  topics: string[];
  suggestedActions: string[];
  provider: "openai" | "rule-based";
}

function ruleBasedAnalyze(notes: string, visitDate?: string): AiSuggestion {
  const lower = notes.toLocaleLowerCase("tr-TR");
  const topics: string[] = [];
  const suggestedActions: string[] = [];

  if (lower.includes("numune") || lower.includes("deneme") || lower.includes("lab")) {
    topics.push("numune");
    suggestedActions.push("Numune gönderim ve müşteri deneme sonucunu takip et");
  }
  if (lower.includes("fiyat") || lower.includes("teklif") || lower.includes("proforma")) {
    topics.push("fiyat-teklif");
    suggestedActions.push("Fiyat teklifi / proforma takibi yap");
  }
  if (
    lower.includes("şikayet") ||
    lower.includes("sikayet") ||
    lower.includes("sararma") ||
    lower.includes("viskozite") ||
    lower.includes("sorun")
  ) {
    topics.push("sikayet-kalite");
    suggestedActions.push("Ar-Ge / kalite ekibini bilgilendir");
  }
  if (lower.includes("rakip") || lower.includes("muadil") || lower.includes("alternatif")) {
    topics.push("yeni-is");
    suggestedActions.push("Muadil ürün ve ticari potansiyeli netleştir");
  }
  if (lower.includes("sipariş") || lower.includes("siparis") || lower.includes("sevk")) {
    topics.push("siparis");
  }
  if (topics.length === 0) {
    topics.push("rutin-ziyaret");
  }

  // Miktar yakala: "10 ton" -> 10000 kg, "2500 kg" -> 2500 kg
  let suggestedProbabilityKg: number | null = null;
  const tonMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*ton\b/);
  const kgMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*kg\b/);
  if (tonMatch) {
    const val = Number(tonMatch[1].replace(",", "."));
    if (Number.isFinite(val)) suggestedProbabilityKg = Math.round(val * 1000);
  } else if (kgMatch) {
    const val = Number(kgMatch[1].replace(",", "."));
    if (Number.isFinite(val)) suggestedProbabilityKg = Math.round(val);
  }

  // "haftaya" veya "1 hafta" varsa +7 gün takip öner
  let nextFollowUpDate: string | null = null;
  const base = visitDate ? new Date(visitDate) : new Date();
  if (!Number.isNaN(base.getTime())) {
    if (lower.includes("haftaya") || lower.includes("gelecek hafta")) {
      const d = new Date(base);
      d.setDate(d.getDate() + 7);
      nextFollowUpDate = d.toISOString().slice(0, 10);
    } else if (lower.includes("gelecek ay") || lower.includes("önümüzdeki ay")) {
      const d = new Date(base);
      d.setDate(d.getDate() + 30);
      nextFollowUpDate = d.toISOString().slice(0, 10);
    }
  }

  const firstSentence = notes.trim().split(/[.!?\n]/)[0]?.trim() || notes.trim();
  const summary =
    firstSentence.length > 160
      ? `${firstSentence.slice(0, 157)}...`
      : firstSentence;

  return {
    summary,
    contactPerson: null,
    nextFollowUpDate,
    suggestedProbabilityKg,
    topics,
    suggestedActions,
    provider: "rule-based",
  };
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as {
    notes?: string;
    customerName?: string;
    visitDate?: string;
  };

  const notes = body.notes?.trim();
  if (!notes) {
    return NextResponse.json(
      { error: "İncelenecek ziyaret notu boş." },
      { status: 400 }
    );
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      suggestion: ruleBasedAnalyze(notes, body.visitDate),
    });
  }

  try {
    const model = process.env.AI_MODEL || "gpt-4o-mini";
    const prompt = `Sen bir B2B kimya/poliüretan CRM asistanısın. Aşağıdaki ziyaret notunu incele ve SADECE JSON döndür.
Müşteri: ${body.customerName || "Bilinmiyor"}
Ziyaret tarihi: ${body.visitDate || "Bugün"}
Not: ${notes}

JSON şeması:
{
  "summary": "1-2 cümle Türkçe özet",
  "contactPerson": "Not içinde geçen görüşülen kişi adı veya null",
  "nextFollowUpDate": "YYYY-MM-DD formatında önerilen takip tarihi veya null",
  "suggestedProbabilityKg": "Not içinde beklenen sipariş/ihtimal miktarı geçiyorsa kg cinsinden sayı (1 ton = 1000 kg), yoksa null",
  "topics": ["numune", "fiyat-teklif", "sikayet-kalite", "yeni-is", "siparis", "rutin-ziyaret" gibi kısa etiketler],
  "suggestedActions": ["kısa ve somut sonraki adım önerileri"]
}`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "Sadece geçerli JSON döndür." },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
      }),
    });

    if (!res.ok) {
      return NextResponse.json({
        suggestion: ruleBasedAnalyze(notes, body.visitDate),
      });
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({
        suggestion: ruleBasedAnalyze(notes, body.visitDate),
      });
    }

    const parsed = JSON.parse(content) as Partial<AiSuggestion>;
    return NextResponse.json({
      suggestion: {
        summary: parsed.summary || notes.slice(0, 140),
        contactPerson: parsed.contactPerson || null,
        nextFollowUpDate: parsed.nextFollowUpDate || null,
        suggestedProbabilityKg:
          typeof parsed.suggestedProbabilityKg === "number"
            ? parsed.suggestedProbabilityKg
            : null,
        topics: Array.isArray(parsed.topics) ? parsed.topics : ["rutin-ziyaret"],
        suggestedActions: Array.isArray(parsed.suggestedActions)
          ? parsed.suggestedActions
          : [],
        provider: "openai",
      },
    });
  } catch {
    return NextResponse.json({
      suggestion: ruleBasedAnalyze(notes, body.visitDate),
    });
  }
}
