"use client";

import { Button } from "@payloadcms/ui";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { addReceiptExpense, createScanLink, messageOf, reportVersion, type ScanLink } from "@/lib/expenses/client";
import { RECEIPT_TYPES } from "@/lib/expenses/options";

const POLL_MS = 3000;

type PanelProps = { reportId: number; version: string; link: ScanLink; onClose: () => void };

/** A QR code for a phone; the report shows what the phone adds while this is open. */
function ScanPanel({ reportId, version, link, onClose }: PanelProps) {
  const router = useRouter();

  // Compared with the version on this page, so nothing added meanwhile is missed.
  useEffect(() => {
    const timer = setInterval(async () => {
      const latest = await reportVersion(reportId).catch(() => version);
      if (latest !== version) router.refresh();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [reportId, version, router]);

  useEffect(() => {
    const expiry = setTimeout(onClose, link.minutes * 60_000);
    return () => clearTimeout(expiry);
  }, [link, onClose]);

  return (
    <section className="expense-scan" aria-labelledby="expense-scan-title">
      {/* eslint-disable-next-line @next/next/no-img-element -- made on the fly, nothing to optimize */}
      <img src={`data:image/svg+xml;utf8,${encodeURIComponent(link.svg)}`} alt="QR code to open on your phone" width={200} height={200} />
      <div>
        <h3 id="expense-scan-title">Scan receipts with your phone</h3>
        <p>Point your phone&apos;s camera at the code and open the link. Each receipt you photograph is added here as an expense.</p>
        <p>The code works for {link.minutes} minutes, only for this report. Anyone who has it can add receipts, so do not share it.</p>
        <Button buttonStyle="secondary" size="small" margin={false} onClick={onClose}>
          Close
        </Button>
      </div>
    </section>
  );
}

/** Adding expenses from receipts, from this device or a phone; `version` is when the report shown was last saved, `children` is the button to add one by hand. */
export function ExpenseReceiptTools({ reportId, version, children }: { reportId: number; version: string; children: ReactNode }) {
  const router = useRouter();
  const picker = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState<ScanLink | null>(null);
  const [close] = useState(() => () => setLink(null));

  async function add(files: File[]) {
    setError("");
    setMessage("");
    let unread = 0;
    try {
      for (const [index, file] of files.entries()) {
        setProgress(files.length > 1 ? `Reading receipt ${index + 1} of ${files.length}…` : "Reading the receipt…");
        if (!(await addReceiptExpense(reportId, file))) unread += 1;
        router.refresh();
      }
      setMessage(unread ? `Added. ${unread} could not be read: fill in the details with Edit.` : "Added. Check what was read with Edit.");
    } catch (failure) {
      setError(messageOf(failure));
      router.refresh();
    }
    setProgress("");
  }

  const showCode = async () => {
    setError("");
    try {
      setLink(await createScanLink(reportId));
    } catch (failure) {
      setError(messageOf(failure));
    }
  };

  return (
    <div className="expense-tools">
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        accept={RECEIPT_TYPES}
        aria-label="Receipts to add"
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) void add(files);
        }}
      />
      <div className="training-form__submit">
        <Button buttonStyle="secondary" margin={false} disabled={Boolean(progress)} onClick={() => picker.current?.click()}>
          {progress || "Add receipts"}
        </Button>
        <Button buttonStyle="secondary" margin={false} disabled={Boolean(link)} onClick={() => void showCode()}>
          Scan with phone
        </Button>
        {children}
      </div>
      <p className="expense-form__hint">Add receipts and AI reads each one into its own expense, with its items. Check the details before you submit.</p>
      <p role="status" className="training-form__saved">
        {message}
      </p>
      {error && (
        <p role="alert" className="training-form__error">
          {error}
        </p>
      )}
      {link && <ScanPanel reportId={reportId} version={version} link={link} onClose={close} />}
    </div>
  );
}
