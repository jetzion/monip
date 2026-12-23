import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";

import type { ExpenseReport } from "../../payload-types";
import { HISTORY_ACTIONS } from "./options";
import { isRated, lineFacts } from "./rates";
import { amountLabel, categoryLabel, dayLabel, dollars, lineForm, lineName, paidWithLabel, periodLabel, statusLabel } from "./view";

// Wrap at spaces only, as in the training report.
Font.registerHyphenationCallback((word) => [word]);

/** A receipt's page: its picture, or a cover for a PDF's own pages, or why it is missing. */
export type ReceiptPage = { number: number; line: string; image?: Buffer; note?: string };

const styles = StyleSheet.create({
  page: { padding: 40, paddingBottom: 52, fontFamily: "Helvetica", fontSize: 9, color: "#141b3a" },
  title: { fontSize: 18, fontFamily: "Helvetica-Bold" },
  subtitle: { fontSize: 11, marginTop: 4, marginBottom: 10, color: "#3d4ea0" },
  heading: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 16, marginBottom: 4 },
  fact: { flexDirection: "row", marginBottom: 2 },
  label: { width: 90, fontFamily: "Helvetica-Bold" },
  value: { flex: 1 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#c5cbe0", paddingVertical: 4 },
  head: { flexDirection: "row", backgroundColor: "#e6ebf4", paddingVertical: 4, fontFamily: "Helvetica-Bold" },
  number: { textAlign: "right" },
  small: { color: "#4a5272", marginTop: 1 },
  receipt: { marginTop: 10, maxHeight: 640, objectFit: "contain" },
  footer: { position: "absolute", bottom: 24, left: 40, right: 40, color: "#5a6280" },
});

const COLUMNS = [
  { label: "Date", style: { width: "12%", paddingHorizontal: 3 } },
  { label: "Expense", style: { width: "44%", paddingHorizontal: 3 } },
  { label: "Receipts", style: { width: "10%", paddingHorizontal: 3 } },
  { label: "Claimed", style: { width: "20%", paddingHorizontal: 3, ...styles.number } },
  { label: "Approved", style: { width: "14%", paddingHorizontal: 3, ...styles.number } },
] as const;

const PRINTABLE = /[\u0000-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac]/;
/** The PDF's built-in font covers Western European letters: others lose their accents, or become "?". */
export const printable = (text: string) =>
  Array.from(text, (letter) => {
    if (PRINTABLE.test(letter)) return letter;
    const plain = letter.normalize("NFKD").replace(/\p{M}/gu, "");
    return plain && Array.from(plain).every((part) => PRINTABLE.test(part)) ? plain : "?";
  }).join("");

function Facts({ facts }: { facts: [string, string | null | undefined][] }) {
  return facts
    .filter(([, value]) => value)
    .map(([label, value]) => (
      <View key={label} style={styles.fact}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{printable(value!)}</Text>
      </View>
    ));
}

function Lines({ report, receipts }: { report: ExpenseReport; receipts: Map<string, number[]> }) {
  const [date, expense, files, claimed, approved] = COLUMNS;
  return (
    <View>
      <View style={styles.head} fixed>
        {COLUMNS.map(({ label, style }) => (
          <Text key={label} style={style}>
            {label}
          </Text>
        ))}
      </View>
      {(report.lines ?? []).map((line) => {
        const details = [
          categoryLabel(line.category),
          ...(isRated(line.category) ? [] : [paidWithLabel(line.paidWith)]),
          ...lineFacts(line, report),
        ].join(", ");
        return (
          <View key={line.id} style={styles.row} wrap={false}>
            <Text style={date.style}>{dayLabel(line.date)}</Text>
            <View style={expense.style}>
              <Text>{printable(lineName(line) || categoryLabel(line.category))}</Text>
              <Text style={styles.small}>{printable(details)}</Text>
              {line.description && <Text style={styles.small}>{printable(line.description)}</Text>}
              {!line.receipts?.length && line.missingReceiptReason && <Text style={styles.small}>{printable(`No receipt: ${line.missingReceiptReason}`)}</Text>}
            </View>
            <Text style={files.style}>{receipts.get(line.id!)?.join(", ")}</Text>
            <Text style={claimed.style}>{amountLabel(lineForm(line))}</Text>
            <Text style={approved.style}>{typeof line.approvedAmount === "number" ? dollars(line.approvedAmount) : ""}</Text>
          </View>
        );
      })}
    </View>
  );
}

function ReportDocument({ report, receipts, pages, generated }: { report: ExpenseReport; receipts: Map<string, number[]>; pages: ReceiptPage[]; generated: string }) {
  const training = (report.sessions ?? []).flatMap((session) => (typeof session === "object" ? (session.title ?? []) : [])).join("; ");
  const footer = <Text style={styles.footer} fixed>{`${report.number}. Generated ${generated}. Confidential.`}</Text>;
  return (
    <Document title={`Expense report ${report.number}`} author="MONIP Group">
      <Page size="LETTER" style={styles.page}>
        <Text style={styles.title}>Expense report {report.number}</Text>
        <Text style={styles.subtitle}>{printable(`${report.claimantName}, ${statusLabel(report.status)}`)}</Text>
        <Facts
          facts={[
            ["Purpose", report.purpose],
            [report.period === "trip" ? "Trip" : "Month", periodLabel(report)],
            ["Training", training],
            ["Notes", report.notes],
            ["Claimed", dollars(report.claimedTotal)],
            ["Approved", typeof report.approvedTotal === "number" ? dollars(report.approvedTotal) : null],
            [report.status === "paid" ? "Paid back" : "To pay back", dollars(report.reimbursableTotal)],
            ["Payment", report.status === "paid" ? [dayLabel(report.paidOn), report.paidMethod, report.paidReference].filter(Boolean).join(", ") : null],
          ]}
        />
        <Text style={styles.heading}>Expenses</Text>
        <Lines report={report} receipts={receipts} />
        {Boolean(report.history?.length) && <Text style={styles.heading}>History</Text>}
        {(report.history ?? []).map((event) => (
          <View key={event.id} style={styles.row} wrap={false}>
            <Text style={{ width: "14%" }}>{dayLabel(event.at)}</Text>
            <View style={styles.value}>
              <Text>{printable(`${HISTORY_ACTIONS.find(({ value }) => value === event.action)?.label} by ${event.byName}`)}</Text>
              {event.comment && <Text style={styles.small}>{printable(event.comment)}</Text>}
            </View>
          </View>
        ))}
        {footer}
      </Page>
      {pages.map(({ number, line, image, note }) => (
        <Page key={number} size="LETTER" style={styles.page}>
          <Text style={styles.heading}>
            Receipt {number} of {pages.length}
          </Text>
          <Text>{printable(line)}</Text>
          {note && <Text style={styles.small}>{note}</Text>}
          {/* eslint-disable-next-line jsx-a11y/alt-text -- a PDF image, not HTML */}
          {image && <Image style={styles.receipt} src={image} />}
          {footer}
        </Page>
      ))}
    </Document>
  );
}

/** The report, then one page for each receipt, as PDF bytes. `receipts` holds each line's receipt numbers. */
export const expenseReportPdf = (report: ExpenseReport, receipts: Map<string, number[]>, pages: ReceiptPage[], generated: string) =>
  renderToBuffer(<ReportDocument report={report} receipts={receipts} pages={pages} generated={generated} />);
