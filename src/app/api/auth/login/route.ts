import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/db";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

function describeLoginError(err: unknown): string {
  const e = err as { code?: string; message?: string };
  const message = e?.message ?? "";

  if (message.includes("DATABASE_URL")) {
    return "DATABASE_URL tanımlı değil. .env dosyasını doldurup sunucuyu yeniden başlatın.";
  }
  if (e?.code === "ECONNREFUSED" || e?.code === "ENOTFOUND") {
    return "Veritabanına bağlanılamadı. .env içindeki DATABASE_URL adresini kontrol edin.";
  }
  if (e?.code === "28P01") {
    return "Veritabanı kullanıcı adı veya şifresi hatalı (.env içindeki DATABASE_URL).";
  }
  if (e?.code === "3D000") {
    return "DATABASE_URL içindeki veritabanı bulunamadı. Önce veritabanını oluşturun.";
  }
  if (e?.code === "42P01") {
    return "Tablolar oluşturulmamış. Terminalde 'npm run db:init' komutunu çalıştırın.";
  }
  return `Giriş sırasında bir hata oluştu: ${message || "bilinmeyen hata"}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { email?: string; password?: string };
    const email = body.email?.trim().toLowerCase();
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "E-posta ve şifre gerekli." },
        { status: 400 }
      );
    }

    const res = await query<{
      id: number;
      email: string;
      full_name: string;
      password_hash: string;
      role: string;
      is_active: boolean;
    }>(
      `SELECT id, email, full_name, password_hash, role, is_active
       FROM users
       WHERE LOWER(email) = $1
       LIMIT 1`,
      [email]
    );

    const user = res.rows[0];
    if (!user || !user.is_active) {
      return NextResponse.json(
        { error: "E-posta veya şifre hatalı." },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: "E-posta veya şifre hatalı." },
        { status: 401 }
      );
    }

    const sessionUser = {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
    };

    const token = createSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: describeLoginError(err) },
      { status: 500 }
    );
  }
}
