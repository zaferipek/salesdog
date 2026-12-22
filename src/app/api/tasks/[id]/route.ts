import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser, type SessionUser } from "@/lib/auth";

async function loadEditableTask(id: number, user: SessionUser) {
  const res = await query<{ id: number; assigned_user_id: number | null; created_by: number | null }>(
    `SELECT id, assigned_user_id, created_by FROM tasks WHERE id = $1`,
    [id]
  );
  const task = res.rows[0];
  if (!task) return null;
  const canEdit =
    user.role === "admin" ||
    task.assigned_user_id === user.id ||
    task.created_by === user.id;
  return canEdit ? task : null;
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || !(await loadEditableTask(taskId, user))) {
    return NextResponse.json({ error: "Görev bulunamadı." }, { status: 404 });
  }

  const body = (await req.json()) as {
    status?: "acik" | "tamamlandi";
    title?: string;
    dueDate?: string | null;
    priority?: string;
    assignedUserId?: number | null;
  };

  const sets: string[] = [];
  const params: unknown[] = [];

  if (body.status === "acik" || body.status === "tamamlandi") {
    params.push(body.status);
    sets.push(`status = $${params.length}`);
    sets.push(
      body.status === "tamamlandi" ? `completed_at = NOW()` : `completed_at = NULL`
    );
  }
  if (typeof body.title === "string" && body.title.trim()) {
    params.push(body.title.trim());
    sets.push(`title = $${params.length}`);
  }
  if (body.dueDate !== undefined) {
    params.push(body.dueDate || null);
    sets.push(`due_date = $${params.length}`);
  }
  if (body.priority === "dusuk" || body.priority === "normal" || body.priority === "yuksek") {
    params.push(body.priority);
    sets.push(`priority = $${params.length}`);
  }
  if (body.assignedUserId) {
    params.push(body.assignedUserId);
    sets.push(`assigned_user_id = $${params.length}`);
  }

  if (sets.length === 0) {
    return NextResponse.json({ error: "Güncellenecek alan yok." }, { status: 400 });
  }

  params.push(taskId);
  const res = await query(
    `UPDATE tasks SET ${sets.join(", ")}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
    params
  );

  return NextResponse.json({ task: res.rows[0] });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const { id } = await context.params;
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || !(await loadEditableTask(taskId, user))) {
    return NextResponse.json({ error: "Görev bulunamadı." }, { status: 404 });
  }

  await query(`DELETE FROM tasks WHERE id = $1`, [taskId]);
  return NextResponse.json({ ok: true });
}
