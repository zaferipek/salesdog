import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  const customerId = Number(id);
  if (!Number.isInteger(customerId)) {
    return NextResponse.json({ error: "Geçersiz müşteri ID." }, { status: 400 });
  }

  const customerRes = await query(`SELECT * FROM customers WHERE id = $1`, [
    customerId,
  ]);
  if (customerRes.rows.length === 0) {
    return NextResponse.json({ error: "Müşteri bulunamadı." }, { status: 404 });
  }

  const visitsRes = await query(
    `SELECT * FROM visit_reports WHERE customer_id = $1 ORDER BY visit_date DESC, id DESC`,
    [customerId]
  );

  const ordersRes = await query(
    `SELECT * FROM order_entries WHERE customer_id = $1 ORDER BY year DESC, month DESC, id DESC`,
    [customerId]
  );

  const probRes = await query(
    `SELECT * FROM probability_entries WHERE customer_id = $1 ORDER BY year DESC, month DESC`,
    [customerId]
  );

  return NextResponse.json({
    customer: customerRes.rows[0],
    visits: visitsRes.rows,
    orders: ordersRes.rows,
    probabilities: probRes.rows,
  });
}
