import fs from "node:fs";
import path from "node:path";
import { loadEnvFile } from "./env";
import { initDatabase } from "./init";
import { isLocalPglite } from "./index";
import { importCustomersFromCsv } from "../lib/customer-import";

const DEFAULT_CSV_PATH = path.join(
  process.cwd(),
  "Veriler",
  "Müşteri Bilgileri for ZI-2026-12-22-12-36-14.csv"
);

async function main() {
  loadEnvFile();

  const csvPath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : DEFAULT_CSV_PATH;

  if (!fs.existsSync(csvPath)) {
    throw new Error(`CSV dosyası bulunamadı: ${csvPath}`);
  }

  const mode = isLocalPglite() ? "Yerel PGlite (.local-db)" : "PostgreSQL / Neon";
  console.log(`Veritabanına bağlanılıyor (${mode})...`);
  await initDatabase();
  console.log("Tablolar hazır, müşteriler aktarılıyor...");

  const summary = await importCustomersFromCsv(fs.readFileSync(csvPath, "utf8"));

  console.log(`Müşteri aktarımı tamamlandı (${mode}).`);
  console.log(`  Toplam satır:      ${summary.totalRows}`);
  console.log(`  Yeni eklenen:      ${summary.inserted}`);
  console.log(`  Güncellenen:       ${summary.updated}`);
  console.log(`  Atlanan:           ${summary.skipped}`);
  console.log(`  Test işaretlenen:  ${summary.flaggedTest}`);
  console.log(`  Kova işaretlenen:  ${summary.flaggedBucket}`);
  console.log(`  ERP Id boş:        ${summary.flaggedBlankErp}`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Müşteri aktarma hatası:", err);
    process.exit(1);
  });
