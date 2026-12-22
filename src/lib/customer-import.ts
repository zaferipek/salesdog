import { query } from "@/db";
import { findHeaderIndex, normalizeHeader, parseCsv } from "./csv";
import { parseTurkishDate, parseTurkishNumber } from "./format";

export interface CustomerImportResult {
  totalRows: number;
  inserted: number;
  updated: number;
  flaggedTest: number;
  flaggedBucket: number;
  flaggedBlankErp: number;
  skipped: number;
}

export function classifyCustomerRow(erpId: string | null, name: string, mainActivity: string | null) {
  const upperName = name.toLocaleUpperCase("tr-TR");
  const upperErp = (erpId || "").trim().toUpperCase();

  let marketType: "ihracat" | "ic_piyasa" | "genel" | "belirsiz" = "belirsiz";
  if (upperErp === "GENEL") {
    marketType = "genel";
  } else if (upperErp.startsWith("H")) {
    marketType = "ihracat";
  } else if (upperErp.startsWith("M")) {
    marketType = "ic_piyasa";
  }

  const isTestRecord =
    /\bDENEME\b/.test(upperName) ||
    /\bTEST\b/.test(upperName) ||
    upperName === "TEST" ||
    upperName === "TEST2" ||
    upperName.includes("DO NOT USE");

  const isBucketRecord =
    upperErp === "GENEL" ||
    upperName.includes("FİRMALARI SATIŞ") ||
    upperName.includes("SATIŞ FİRMALARI") ||
    upperName.includes("MÜŞTERİLER SATIŞ") ||
    upperName.endsWith("MÜŞTERİLERİ") ||
    (mainActivity || "").trim().toLocaleLowerCase("tr-TR") === "pasif";

  const hasBlankErpId = !upperErp;

  return { marketType, isTestRecord, isBucketRecord, hasBlankErpId };
}

export async function importCustomersFromCsv(
  csvContent: string
): Promise<CustomerImportResult> {
  const rows = parseCsv(csvContent, ";");
  if (rows.length < 2) {
    return {
      totalRows: 0,
      inserted: 0,
      updated: 0,
      flaggedTest: 0,
      flaggedBucket: 0,
      flaggedBlankErp: 0,
      skipped: 0,
    };
  }

  const header = rows[0].map(normalizeHeader);
  const idx = (names: string[]) => findHeaderIndex(header, names);

  const iErp = idx(["interplast erp id", "erp id"]);
  const iCountry = idx(["ülke", "ulke"]);
  const iActivity = idx(["ana faaliyet", "faaliyet"]);
  const iOwner = idx(["müşteri sahibi", "sahibi"]);
  const iName = idx(["müşteri adı", "musteri adi", "ünvan"]);
  const iPotential = idx(["yıllık potansiyel", "potansiyel"]);
  const iType = idx(["tür", "tur"]);
  const iLastAct = idx(["son aktivite"]);
  const iDist = idx(["distributor", "danışman"]);

  // Kullanıcı adlarını ID ile eşleştirmek için çek
  const usersRes = await query<{ id: number; full_name: string }>(
    `SELECT id, full_name FROM users`
  );
  const userMap = new Map<string, number>();
  for (const u of usersRes.rows) {
    userMap.set(u.full_name.trim().toLocaleLowerCase("tr-TR"), u.id);
  }

  const result: CustomerImportResult = {
    totalRows: rows.length - 1,
    inserted: 0,
    updated: 0,
    flaggedTest: 0,
    flaggedBucket: 0,
    flaggedBlankErp: 0,
    skipped: 0,
  };

  interface ParsedCustomer {
    erpId: string | null;
    name: string;
    country: string | null;
    mainActivity: string | null;
    ownerName: string | null;
    ownerUserId: number | null;
    potential: number | null;
    customerType: string | null;
    lastActivity: string | null;
    distributor: string | null;
    marketType: string;
    isTestRecord: boolean;
    isBucketRecord: boolean;
    hasBlankErpId: boolean;
  }

  const withErpMap = new Map<string, ParsedCustomer>();
  const withoutErp: ParsedCustomer[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const name = (iName >= 0 ? row[iName] : "").trim();
    if (!name) {
      result.skipped++;
      continue;
    }

    const erpIdRaw = (iErp >= 0 ? row[iErp] : "").trim();
    const erpId = erpIdRaw || null;
    const country = (iCountry >= 0 ? row[iCountry] : "").trim() || null;
    const mainActivity = (iActivity >= 0 ? row[iActivity] : "").trim() || null;
    const ownerName = (iOwner >= 0 ? row[iOwner] : "").trim() || null;
    const ownerUserId = ownerName
      ? userMap.get(ownerName.toLocaleLowerCase("tr-TR")) ?? null
      : null;
    const potential =
      iPotential >= 0 ? parseTurkishNumber(row[iPotential]) : null;
    const customerType = (iType >= 0 ? row[iType] : "").trim() || null;
    const lastActivity =
      iLastAct >= 0 ? parseTurkishDate(row[iLastAct]) : null;
    const distributor = (iDist >= 0 ? row[iDist] : "").trim() || null;

    const flags = classifyCustomerRow(erpId, name, mainActivity);
    if (flags.isTestRecord) result.flaggedTest++;
    if (flags.isBucketRecord) result.flaggedBucket++;
    if (flags.hasBlankErpId) result.flaggedBlankErp++;

    const item: ParsedCustomer = {
      erpId,
      name,
      country,
      mainActivity,
      ownerName,
      ownerUserId,
      potential,
      customerType,
      lastActivity,
      distributor,
      marketType: flags.marketType,
      isTestRecord: flags.isTestRecord,
      isBucketRecord: flags.isBucketRecord,
      hasBlankErpId: flags.hasBlankErpId,
    };

    if (erpId) {
      withErpMap.set(erpId, item);
    } else {
      withoutErp.push(item);
    }
  }

  // ERP Id'li satırları 100'lük toplu (batch) sorgularla upsert et
  const withErpList = Array.from(withErpMap.values());
  const BATCH_SIZE = 100;

  for (let i = 0; i < withErpList.length; i += BATCH_SIZE) {
    const batch = withErpList.slice(i, i + BATCH_SIZE);
    const values: unknown[] = [];
    const placeholders: string[] = [];

    batch.forEach((c, idx) => {
      const base = idx * 14;
      placeholders.push(
        `($${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11},$${base + 12},$${base + 13},$${base + 14},NOW())`
      );
      values.push(
        c.erpId,
        c.name,
        c.country,
        c.mainActivity,
        c.ownerName,
        c.ownerUserId,
        c.potential,
        c.customerType,
        c.lastActivity,
        c.distributor,
        c.marketType,
        c.isTestRecord,
        c.isBucketRecord,
        c.hasBlankErpId
      );
    });

    const upsert = await query<{ inserted: boolean }>(
      `INSERT INTO customers (
        erp_id, name, country, main_activity, owner_name, owner_user_id,
        annual_potential_kg, customer_type, last_activity_date, distributor,
        market_type, is_test_record, is_bucket_record, has_blank_erp_id, updated_at
      )
      VALUES ${placeholders.join(",\n")}
      ON CONFLICT (erp_id) WHERE erp_id IS NOT NULL AND erp_id <> ''
      DO UPDATE SET
        name = EXCLUDED.name,
        country = EXCLUDED.country,
        main_activity = EXCLUDED.main_activity,
        owner_name = EXCLUDED.owner_name,
        owner_user_id = EXCLUDED.owner_user_id,
        annual_potential_kg = EXCLUDED.annual_potential_kg,
        customer_type = EXCLUDED.customer_type,
        last_activity_date = COALESCE(EXCLUDED.last_activity_date, customers.last_activity_date),
        distributor = EXCLUDED.distributor,
        market_type = EXCLUDED.market_type,
        is_test_record = EXCLUDED.is_test_record,
        is_bucket_record = EXCLUDED.is_bucket_record,
        has_blank_erp_id = EXCLUDED.has_blank_erp_id,
        updated_at = NOW()
      RETURNING (xmax = 0) AS inserted`,
      values
    );

    for (const row of upsert.rows) {
      if (row.inserted) result.inserted++;
      else result.updated++;
    }
  }

  // ERP Id boş satırları tek seferde kontrol edip eksikleri ekle
  if (withoutErp.length > 0) {
    const existingBlankRes = await query<{ name: string; country: string | null }>(
      `SELECT name, country FROM customers WHERE erp_id IS NULL`
    );
    const existingSet = new Set(
      existingBlankRes.rows.map((r) => `${r.name}|||${r.country ?? ""}`)
    );

    const toInsert = withoutErp.filter((c) => {
      const key = `${c.name}|||${c.country ?? ""}`;
      if (existingSet.has(key)) {
        result.updated++;
        return false;
      }
      existingSet.add(key);
      return true;
    });

    if (toInsert.length > 0) {
      const values: unknown[] = [];
      const placeholders: string[] = [];
      toInsert.forEach((c, idx) => {
        const base = idx * 12;
        placeholders.push(
          `(NULL,$${base + 1},$${base + 2},$${base + 3},$${base + 4},$${base + 5},$${base + 6},$${base + 7},$${base + 8},$${base + 9},$${base + 10},$${base + 11},$${base + 12},TRUE)`
        );
        values.push(
          c.name,
          c.country,
          c.mainActivity,
          c.ownerName,
          c.ownerUserId,
          c.potential,
          c.customerType,
          c.lastActivity,
          c.distributor,
          c.marketType,
          c.isTestRecord,
          c.isBucketRecord
        );
      });

      await query(
        `INSERT INTO customers (
          erp_id, name, country, main_activity, owner_name, owner_user_id,
          annual_potential_kg, customer_type, last_activity_date, distributor,
          market_type, is_test_record, is_bucket_record, has_blank_erp_id
        )
        VALUES ${placeholders.join(",\n")}`,
        values
      );
      result.inserted += toInsert.length;
    }
  }

  return result;
}
