import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SalesDog — Interplast CRM",
  description:
    "Müşteri, ziyaret raporu, sipariş ve haftalık ihracat pivotu odaklı CRM.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
