import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { execSql, isLocalPglite, query } from "./index";
import { loadEnvFile } from "./env";

const DEFAULT_USERS = [
  { email: "zafer@interplast.com", fullName: "Zafer İpek", role: "admin" },
  { email: "ugur@interplast.com", fullName: "Uğur Gür", role: "sales" },
  { email: "serdar@interplast.com", fullName: "Serdar Sağbil", role: "sales" },
  { email: "eytan@interplast.com", fullName: "Eytan Hiçsolmaz", role: "sales" },
  { email: "feridun@interplast.com", fullName: "Feridun Caglar", role: "sales" },
  { email: "sahin@interplast.com", fullName: "Sahin Ozturk", role: "sales" },
  { email: "hakan@interplast.com", fullName: "Hakan Kuru", role: "sales" },
];

export async function initDatabase(): Promise<void> {
  const schemaPath = path.join(process.cwd(), "src", "db", "schema.sql");
  const sql = fs.readFileSync(schemaPath, "utf8");
  await execSql(sql);

  const defaultHash = await bcrypt.hash("salesdog123", 10);

  for (const user of DEFAULT_USERS) {
    await query(
      `INSERT INTO users (email, full_name, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO NOTHING`,
      [user.email, user.fullName, defaultHash, user.role]
    );
  }
}

if (require.main === module) {
  loadEnvFile();
  const mode = isLocalPglite() ? "Yerel PGlite (.local-db)" : "PostgreSQL / Neon";
  initDatabase()
    .then(() => {
      console.log(`SalesDog veritabanı şeması ve varsayılan kullanıcılar hazır (${mode}).`);
      process.exit(0);
    })
    .catch((err) => {
      console.error("Veritabanı başlatma hatası:", err);
      process.exit(1);
    });
}
