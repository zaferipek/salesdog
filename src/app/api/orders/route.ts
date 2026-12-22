import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const year = Number(sp.get("year") || 2026);
  const status = sp.get("status")?.trim() || "";

  const params: unknown[] = [year];
  const where = [`o.year = $1`];
  if (status === "satis" || status === "acik_siparis") {
    params.push(status);
    where.push(`o.status = $${params.length}`);
  }

  const res = await query(
    `SELECT o.*, c.name AS customer_name, c.erp_id AS customer_erp_id
     FROM order_entries o
     JOIN customers c ON c.id = o.customer_id
     WHERE ${where.join(" AND ")}
     ORDER BY o.year DESC, o.month DESC, o.id DESC
     LIMIT 300`,
    params
  );

  return NextResponse.json({ orders: res.rows });
}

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
    status?: "satis" | "acik_siparis";
    note?: string | null;
  };

  if (
    !body.customerId ||
    !body.year ||
    !body.month ||
    body.month < 1 ||
    body.month > 12 ||
    typeof body.quantityKg !== "number" ||
    body.quantityKg < 0 ||
    (body.status !== "satis" && body.status !== "acik_siparis")
  ) {
    return NextResponse.json(
      { error: "Müşteri, yıl, ay (1-12), miktar (kg) ve durum zorunludur." },
      { status: 400 }
    );
  }

  const custRes = await query<{ erp_id: string | null }>(
    `SELECT erp_id FROM customers WHERE id = $1`,
    [body.customerId]
  );
  if (custRes.rows.length === 0) {
    return NextResponse.json({ error: "Müşteri bulunamadı." }, { status: 404 });
  }

  const res = await query(
    `INSERT INTO order_entries (
      customer_id, erp_id_snapshot, year, month, quantity_kg, status, source, note, created_by
    )
    VALUES ($1,$2,$3,$4,$5,$6,'manuel',$7,$8)
    RETURNING *`,
    [
      body.customerId,
      custRes.rows[0].erp_id,
      body.year,
      body.month,
      body.quantityKg,
      body.status,
      body.note?.trim() || null,
      user.id,
    ]
  );

  return NextResponse.json({ order: res.rows[0] }, { status: 201 });
}
