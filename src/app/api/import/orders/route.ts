import { NextRequest, NextResponse } from "next/server";
import { query } from "@/db";
import { getCurrentUser } from "@/lib/auth";
import { findHeaderIndex, normalizeHeader, parseCsv } from "@/lib/csv";
import { parseTurkishNumber } from "@/lib/format";

/**
 * Satır bazlı sipariş/satış CSV içe aktarımı.
 * Beklenen kolonlar (noktalı virgül ayraçlı):
 * ERP Id;Yıl;Ay;Miktar (kg);Durum;Not
 * Durum: "satis" | "acik_siparis" | "ihtimal"
 * Not: Müşteri eşleşmesi öncelikle ERP Id ile yapılır.
 */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "CSV dosyası seçilmedi." },
        { status: 400 }
      );
    }

    const csvText = await file.text();
    const rows = parseCsv(csvText, ";");
    if (rows.length < 2) {
      return NextResponse.json(
        { error: "CSV dosyasında veri satırı bulunamadı." },
        { status: 400 }
      );
    }

    const header = rows[0].map(normalizeHeader);
    const idx = (names: string[]) => findHeaderIndex(header, names);

    const iErp = idx(["erp id", "interplast erp id", "cari kodu"]);
    const iYear = idx(["yıl", "yil", "year"]);
    const iMonth = idx(["ay", "month"]);
    const iQty = idx(["miktar", "kg", "quantity"]);
    const iStatus = idx(["durum", "status", "tip"]);
    const iNote = idx(["not", "aciklama", "note"]);

    const custRes = await query<{ id: number; erp_id: string | null }>(
      `SELECT id, erp_id FROM customers WHERE erp_id IS NOT NULL`
    );
    const erpMap = new Map<string, number>();
    for (const c of custRes.rows) {
      if (c.erp_id) {
        erpMap.set(c.erp_id.trim().toUpperCase(), c.id);
      }
    }

    let insertedOrders = 0;
    let updatedProbabilities = 0;
    let unmatchedErp = 0;
    let skipped = 0;

    for (let r = 1; r < rows.length; r++) {
      const row = rows[r];
      const erpRaw = (iErp >= 0 ? row[iErp] : "").trim().toUpperCase();
      if (!erpRaw) {
        skipped++;
        continue;
      }

      const customerId = erpMap.get(erpRaw);
      if (!customerId) {
        unmatchedErp++;
        continue;
      }

      const year = Number((iYear >= 0 ? row[iYear] : "").trim()) || 2026;
      const month = Number((iMonth >= 0 ? row[iMonth] : "").trim()) || 0;
      const qty = iQty >= 0 ? parseTurkishNumber(row[iQty]) : null;
      if (qty === null || qty < 0) {
        skipped++;
        continue;
      }

      const statusRaw = (iStatus >= 0 ? row[iStatus] : "")
        .trim()
        .toLocaleLowerCase("tr-TR");
      const note = (iNote >= 0 ? row[iNote] : "").trim() || null;

      if (statusRaw.includes("ihtimal")) {
        await query(
          `INSERT INTO probability_entries (customer_id, year, month, quantity_kg, note, updated_by, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,NOW())
           ON CONFLICT (customer_id, year, month)
           DO UPDATE SET quantity_kg = EXCLUDED.quantity_kg, note = EXCLUDED.note, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
          [customerId, year, 0, qty, note, user.id]
        );
        updatedProbabilities++;
      } else {
        const status =
          statusRaw.includes("acik") ||
          statusRaw.includes("açık") ||
          statusRaw.includes("siparis") ||
          statusRaw.includes("sipariş")
            ? "acik_siparis"
            : "satis";

        if (month < 1 || month > 12) {
          skipped++;
          continue;
        }

        await query(
          `INSERT INTO order_entries (
            customer_id, erp_id_snapshot, year, month, quantity_kg, status, source, note, created_by
          )
          VALUES ($1,$2,$3,$4,$5,$6,'csv_import',$7,$8)`,
          [customerId, erpRaw, year, month, qty, status, note, user.id]
        );
        insertedOrders++;
      }
    }

    return NextResponse.json({
      summary: {
        totalRows: rows.length - 1,
        insertedOrders,
        updatedProbabilities,
        unmatchedErp,
        skipped,
      },
    });
  } catch (err) {
    console.error("Order import error:", err);
    return NextResponse.json(
      { error: "Sipariş içe aktarma sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
