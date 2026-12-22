import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { importCustomersFromCsv } from "@/lib/customer-import";

const DEFAULT_CSV_PATH = path.join(
  process.cwd(),
  "Veriler",
  "Müşteri Bilgileri for ZI-2026-12-22-12-36-14.csv"
);

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Oturum gerekli." }, { status: 401 });
  }

  try {
    const contentType = req.headers.get("content-type") || "";
    let csvText = "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "CSV dosyası seçilmedi." },
          { status: 400 }
        );
      }
      csvText = await file.text();
    } else {
      const body = (await req.json().catch(() => ({}))) as {
        useDefaultFile?: boolean;
        csvText?: string;
      };
      if (body.useDefaultFile) {
        if (!fs.existsSync(DEFAULT_CSV_PATH)) {
          return NextResponse.json(
            { error: "Veriler klasöründe varsayılan müşteri CSV dosyası bulunamadı." },
            { status: 404 }
          );
        }
        csvText = fs.readFileSync(DEFAULT_CSV_PATH, "utf8");
      } else if (body.csvText) {
        csvText = body.csvText;
      } else {
        return NextResponse.json(
          { error: "İçe aktarılacak veri sağlanmadı." },
          { status: 400 }
        );
      }
    }

    const summary = await importCustomersFromCsv(csvText);
    return NextResponse.json({ summary });
  } catch (err) {
    console.error("Customer import error:", err);
    return NextResponse.json(
      { error: "Müşteri içe aktarma sırasında hata oluştu." },
      { status: 500 }
    );
  }
}
