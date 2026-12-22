import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const customerId = req.nextUrl.searchParams.get("customerId");
  const params: unknown[] = [];
  let where = "";
  if (customerId && Number.isInteger(Number(customerId))) {
    params.push(Number(customerId));
    where = `WHERE v.customer_id = $1`;
  }

  const res = await query(
    `SELECT v.*, c.name AS customer_name, c.erp_id AS customer_erp_id
     FROM visit_reports v
     JOIN customers c ON c.id = v.customer_id
     ${where}
     ORDER BY v.visit_date DESC, v.id DESC
     LIMIT 200`,
    params
  );

  return NextResponse.json({ visits: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as {
    customerId?: number;
    visitDate?: string;
    contactPerson?: string | null;
    notes?: string;
    nextFollowUpDate?: string | null;
    aiApproved?: boolean;
    aiSummary?: string | null;
    aiTopics?: string[] | null;
    aiSuggestedActions?: string[] | null;
    suggestedProbabilityKg?: number | null;
  };

  if (!body.customerId || !body.visitDate || !body.notes?.trim()) {
    return NextResponse.json(
      { error: "Müşteri, tarih ve ziyaret notu zorunludur." },
      { status: 400 }
    );
  }

  const insertRes = await query(
    `INSERT INTO visit_reports (
      customer_id, author_user_id, author_name, visit_date,
      contact_person, notes, next_follow_up_date,
      ai_summary, ai_topics, ai_suggested_actions, ai_approved_at
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
    RETURNING *`,
    [
      body.customerId,
      user.id,
      user.fullName,
      body.visitDate,
      body.contactPerson?.trim() || null,
      body.notes.trim(),
      body.nextFollowUpDate || null,
      body.aiApproved ? body.aiSummary || null : null,
      body.aiApproved && body.aiTopics ? body.aiTopics : null,
      body.aiApproved && body.aiSuggestedActions ? body.aiSuggestedActions : null,
      body.aiApproved ? new Date().toISOString() : null,
    ]
  );

  // Müşterinin son aktivite tarihini güncelle
  await query(
    `UPDATE customers
     SET last_activity_date = GREATEST(COALESCE(last_activity_date, $2::date), $2::date),
         updated_at = NOW()
     WHERE id = $1`,
    [body.customerId, body.visitDate]
  );

  // Kullanıcı onayladıysa ihtimal miktarını güncelle
  if (
    body.aiApproved &&
    typeof body.suggestedProbabilityKg === "number" &&
    body.suggestedProbabilityKg > 0
  ) {
    const year = Number(body.visitDate.slice(0, 4)) || new Date().getFullYear();
    await query(
      `INSERT INTO probability_entries (customer_id, year, month, quantity_kg, note, updated_by, updated_at)
       VALUES ($1, $2, 0, $3, 'Ziyaret notundan onaylanan öneri', $4, NOW())
       ON CONFLICT (customer_id, year, month)
       DO UPDATE SET quantity_kg = EXCLUDED.quantity_kg, note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [body.customerId, year, body.suggestedProbabilityKg, user.id]
    );
  }

  return NextResponse.json({ visit: insertRes.rows[0] }, { status: 201 });
}
