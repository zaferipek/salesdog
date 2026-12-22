import bcrypt from "bcryptjs";
import { loadEnvFile } from "./env";
import { isLocalPglite, query } from "./index";

async function main() {
  loadEnvFile();

  const [email, password] = process.argv.slice(2);
  if (!email || !password) {
    throw new Error("Kullanım: npm run db:set-password -- <e-posta> <yeni-şifre>");
  }
  if (password.length < 8) {
    throw new Error("Şifre en az 8 karakter olmalı.");
  }

  const hash = await bcrypt.hash(password, 10);
  const res = await query<{ email: string }>(
    `UPDATE users SET password_hash = $2 WHERE LOWER(email) = LOWER($1) RETURNING email`,
    [email, hash]
  );
  if (res.rows.length === 0) {
    throw new Error(`Kullanıcı bulunamadı: ${email}`);
  }

  const mode = isLocalPglite() ? "Yerel PGlite (.local-db)" : "PostgreSQL / Neon";
  console.log(`${res.rows[0].email} şifresi güncellendi (${mode}).`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Şifre güncelleme hatası:", err instanceof Error ? err.message : err);
    process.exit(1);
  });
