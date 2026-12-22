"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { messageOf, scanInfo, sendScan } from "@/lib/expenses/client";
import { RECEIPT_TYPES } from "@/lib/expenses/options";

type Sent = { name: string; amount: string };

const amountOf = (amount: number | null, currency: string | null) =>
  amount !== null && currency ? new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount) : "";

/** Photographs receipts one after another; each is sent at once and read on the server. */
export function ScanReceipts() {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState("");
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState("");
  const [sent, setSent] = useState<Sent[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    scanInfo(window.location.hash.slice(1)).then(
      ({ number }) => setReport(number),
      (failure) => setProblem(messageOf(failure)),
    );
  }, []);

  async function send(files: File[]) {
    setError("");
    for (const [index, file] of files.entries()) {
      setSending(files.length > 1 ? `Sending ${index + 1} of ${files.length}...` : "Sending and reading...");
      try {
        const { reading } = await sendScan(window.location.hash.slice(1), file);
        const line = { name: reading?.merchant ?? "Receipt", amount: reading ? amountOf(reading.amount, reading.currency) : "Not read: fill it in on the report" };
        setSent((current) => [line, ...current]);
      } catch (failure) {
        setError(`${files.length > 1 ? `Receipt ${index + 1}: ` : ""}${messageOf(failure)}`);
        break;
      }
    }
    setSending("");
  }

  const picker = (ref: typeof camera, label: string, props: { capture?: "environment"; multiple?: boolean }) => (
    <input
      ref={ref}
      type="file"
      hidden
      aria-label={label}
      accept={RECEIPT_TYPES}
      {...props}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        event.target.value = "";
        if (files.length) void send(files);
      }}
    />
  );

  if (problem) {
    return (
      <p role="alert" className="mt-4">
        {problem}
      </p>
    );
  }
  if (!report) return <p className="mt-4">Opening...</p>;
  return (
    <>
      <p className="mt-2">For expense report {report}. Lay the receipt flat, with all of it in the picture.</p>
      {picker(camera, "Photo of a receipt", { capture: "environment" })}
      {picker(library, "Receipts from this phone", { multiple: true })}
      <div className="mt-6 flex flex-col gap-3">
        <Button aria-busy={Boolean(sending)} disabled={Boolean(sending)} onClick={() => camera.current?.click()}>
          {sending || "Take a photo"}
        </Button>
        <Button variant="secondary" disabled={Boolean(sending)} onClick={() => library.current?.click()}>
          Choose photos or PDFs
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-4 font-semibold text-destructive">
          {error}
        </p>
      )}
      <div role="status" className="mt-8">
        {sent.length > 0 && (
          <>
            <h2 className="font-semibold text-navy">Added to the report</h2>
            <ul className="mt-2 divide-y divide-border">
              {sent.map((receipt, index) => (
                <li key={sent.length - index} className="flex justify-between gap-4 py-2">
                  <span>{receipt.name}</span>
                  <span className="text-right">{receipt.amount}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {sent.length > 0 && <p className="mt-4">When you are done, check the details on the computer. You can close this page.</p>}
    </>
  );
}
