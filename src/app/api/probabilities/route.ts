import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as {
    customerId?: number;
    year?: number;
    month?: number;
    quantityKg?: number;
    note?: string | null;
  };

  if (
    !body.customerId ||
    !body.year ||
    typeof body.quantityKg !== "number" ||
    body.quantityKg < 0
  ) {
    return NextResponse.json(
      { error: "Müşteri, yıl ve geçerli ihtimal miktarı (kg) gerekli." },
      { status: 400 }
    );
  }

  const month = body.month ?? 0;

  const res = await query(
    `INSERT INTO probability_entries (customer_id, year, month, quantity_kg, note, updated_by, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,NOW())
     ON CONFLICT (customer_id, year, month)
     DO UPDATE SET
       quantity_kg = EXCLUDED.quantity_kg,
       note = EXCLUDED.note,
       updated_by = EXCLUDED.updated_by,
       updated_at = NOW()
     RETURNING *`,
    [
      body.customerId,
      body.year,
      month,
      body.quantityKg,
      body.note?.trim() || null,
      user.id,
    ]
  );

  return NextResponse.json({ probability: res.rows[0] });
}
