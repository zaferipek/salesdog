import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { classifyCustomerRow } from "@/lib/customer-import";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const q = sp.get("q")?.trim() || "";
  const owner = sp.get("owner")?.trim() || "";
  const type = sp.get("type")?.trim() || "";
  const country = sp.get("country")?.trim() || "";
  const market = sp.get("market")?.trim() || "";
  const includeFlagged = sp.get("includeFlagged") === "true";

  const where: string[] = [];
  const params: unknown[] = [];

  if (q) {
    params.push(`%${q}%`);
    where.push(`(name ILIKE $${params.length} OR COALESCE(erp_id, '') ILIKE $${params.length})`);
  }
  if (owner) {
    params.push(owner);
    where.push(`owner_name = $${params.length}`);
  }
  if (type === "__empty__") {
    where.push(`(customer_type IS NULL OR customer_type = '')`);
  } else if (type) {
    params.push(type);
    where.push(`customer_type = $${params.length}`);
  }
  if (country) {
    params.push(country);
    where.push(`country = $${params.length}`);
  }
  if (market) {
    params.push(market);
    where.push(`market_type = $${params.length}`);
  }
  if (!includeFlagged) {
    where.push(`is_test_record = FALSE AND is_bucket_record = FALSE`);
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const res = await query(
    `SELECT id, erp_id, name, country, main_activity, owner_name,
            annual_potential_kg, customer_type, last_activity_date, distributor,
            market_type, is_test_record, is_bucket_record, has_blank_erp_id
     FROM customers
     ${whereSql}
     ORDER BY name ASC
     LIMIT 500`,
    params
  );

  return NextResponse.json({ customers: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as {
    erp_id?: string | null;
    name?: string;
    country?: string | null;
    main_activity?: string | null;
    owner_name?: string | null;
    annual_potential_kg?: number | null;
    customer_type?: string | null;
    distributor?: string | null;
  };

  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Müşteri adı zorunlu." }, { status: 400 });
  }

  const erpId = body.erp_id?.trim() || null;
  const flags = classifyCustomerRow(erpId, name, body.main_activity || null);

  const res = await query(
    `INSERT INTO customers (
      erp_id, name, country, main_activity, owner_name, owner_user_id,
      annual_potential_kg, customer_type, distributor,
      market_type, is_test_record, is_bucket_record, has_blank_erp_id
    )
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
    RETURNING *`,
    [
      erpId,
      name,
      body.country?.trim() || null,
      body.main_activity?.trim() || null,
      body.owner_name?.trim() || user.fullName,
      user.id,
      body.annual_potential_kg ?? null,
      body.customer_type?.trim() || "Soft Müşteri",
      body.distributor?.trim() || null,
      flags.marketType,
      flags.isTestRecord,
      flags.isBucketRecord,
      flags.hasBlankErpId,
    ]
  );

  return NextResponse.json({ customer: res.rows[0] }, { status: 201 });
}
