import type { Metadata, Viewport } from "next";

import { archivo } from "@/lib/fonts";

import "../(frontend)/globals.css";

export const metadata: Metadata = {
  title: "Scan receipts | MONIP Group",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

/** The phone page opened from an expense report's QR code: no site menu, chat, or analytics. */
export default function ScanLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${archivo.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
