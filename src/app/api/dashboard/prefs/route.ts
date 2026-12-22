import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveUserPrefs, sanitizeLayout } from "@/lib/dashboard";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  const body = (await req.json()) as { mode?: string; customLayout?: unknown };

  const mode =
    body.mode === "default" || body.mode === "custom" ? body.mode : undefined;
  const customLayout =
    body.customLayout !== undefined ? sanitizeLayout(body.customLayout) : undefined;

  if (body.customLayout !== undefined && !customLayout) {
    return NextResponse.json({ error: "Geçersiz düzen." }, { status: 400 });
  }
  if (!mode && !customLayout) {
    return NextResponse.json({ error: "Kaydedilecek bilgi yok." }, { status: 400 });
  }

  await saveUserPrefs(user.id, {
    mode,
    customLayout: customLayout ?? undefined,
  });
  return NextResponse.json({ ok: true });
}
