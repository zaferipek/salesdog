import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveDefaultLayout, sanitizeLayout } from "@/lib/dashboard";

export async function PUT(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }
  if (user.role !== "admin") {
    return NextResponse.json(
      { error: "Varsayılan düzeni yalnızca admin değiştirebilir." },
      { status: 403 }
    );
  }

  const body = (await req.json()) as { layout?: unknown };
  const layout = sanitizeLayout(body.layout);
  if (!layout) {
    return NextResponse.json({ error: "Geçersiz düzen." }, { status: 400 });
  }

  await saveDefaultLayout(layout, user.id);
  return NextResponse.json({ ok: true });
}
