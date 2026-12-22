import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";

const PRIORITIES = ["dusuk", "normal", "yuksek"] as const;

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const status = sp.get("status") || "acik";
  const assignee = sp.get("assignee") || "me";

  const where: string[] = [];
  const params: unknown[] = [];

  if (status === "acik" || status === "tamamlandi") {
    params.push(status);
    where.push(`t.status = $${params.length}`);
  }
  if (assignee === "me" || user.role !== "admin") {
    params.push(user.id);
    where.push(`t.assigned_user_id = $${params.length}`);
  }

  const res = await query(
    `SELECT t.*, c.name AS customer_name, u.full_name AS assigned_name
     FROM tasks t
     LEFT JOIN customers c ON c.id = t.customer_id
     LEFT JOIN users u ON u.id = t.assigned_user_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY t.status ASC, t.due_date ASC NULLS LAST, t.id DESC
     LIMIT 300`,
    params
  );

  return NextResponse.json({ tasks: res.rows });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as {
    title?: string;
    description?: string | null;
    customerId?: number | null;
    assignedUserId?: number | null;
    dueDate?: string | null;
    priority?: string;
  };

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json({ error: "Görev başlığı zorunlu." }, { status: 400 });
  }

  const priority = PRIORITIES.includes(body.priority as (typeof PRIORITIES)[number])
    ? body.priority
    : "normal";

  const res = await query(
    `INSERT INTO tasks (title, description, customer_id, assigned_user_id, created_by, due_date, priority)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      title,
      body.description?.trim() || null,
      body.customerId || null,
      body.assignedUserId || user.id,
      user.id,
      body.dueDate || null,
      priority,
    ]
  );

  return NextResponse.json({ task: res.rows[0] }, { status: 201 });
}
