import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { loadEnvFile } from "./env";
import { isLocalPglite, query } from "./index";

const TARGET_USERS = [
  {
    email: "zafer.ipek@interplastkimya.com",
    fullName: "Zafer İpek",
    role: "admin",
  },
  {
    email: "feridun.caglar@interplastkimya.com",
    fullName: "Feridun Caglar",
    role: "sales",
  },
];

function generateStrongPassword(length = 16): string {
  const chars =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*-_";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

async function main() {
  loadEnvFile();

  const mode = isLocalPglite() ? "Yerel PGlite (.local-db)" : "PostgreSQL / Neon";
  console.log(`Kullanıcılar sıfırlanıyor (${mode})...`);

  // Foreign key'ler ON DELETE SET NULL olduğu için müşteri/ziyaret/sipariş kayıtları korunur
  await query(`DELETE FROM users`);

  console.log("\nYeni kullanıcılar ve otomatik oluşturulan şifreler:\n");

  const lines: string[] = [
    `SalesDog Yeni Kullanıcı Şifreleri (${mode})`,
    `Tarih: ${new Date().toLocaleString("tr-TR")}`,
    "",
  ];

  for (const u of TARGET_USERS) {
    const plainPassword = generateStrongPassword(16);
    const hash = await bcrypt.hash(plainPassword, 12);

    const inserted = await query<{ id: number }>(
      `INSERT INTO users (email, full_name, password_hash, role, is_active)
       VALUES ($1, $2, $3, $4, TRUE)
       RETURNING id`,
      [u.email, u.fullName, hash, u.role]
    );

    const userId = inserted.rows[0].id;

    // Müşteri sahipliği bağını yeniden kur
    await query(
      `UPDATE customers
       SET owner_user_id = $1
       WHERE LOWER(TRIM(COALESCE(owner_name, ''))) = LOWER($2)`,
      [userId, u.fullName]
    );

    const block = [
      `E-posta : ${u.email}`,
      `Ad      : ${u.fullName} (${u.role})`,
      `Şifre   : ${plainPassword}`,
      "",
    ];
    lines.push(...block);
    console.log(block.join("\n"));
  }

  const outPath = path.join(process.cwd(), ".local-passwords.txt");
  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(`Şifreler ayrıca şu dosyaya kaydedildi: ${outPath}`);
  console.log("Not: Bu dosyayı şifreleri not aldıktan sonra silebilirsiniz (GitHub'a gitmez).");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Kullanıcı sıfırlama hatası:", err);
    process.exit(1);
  });
