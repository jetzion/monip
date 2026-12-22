import { ScanReceipts } from "@/components/scan/ScanReceipts";

/** Adds receipts to one expense report from a phone; the code after "#" says which (lib/expenses/scan-token.ts). */
export default function ScanPage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-8">
      <h1 className="text-2xl font-semibold text-navy">Scan receipts</h1>
      <ScanReceipts />
    </main>
  );
}
