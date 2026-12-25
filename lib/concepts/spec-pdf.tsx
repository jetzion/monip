import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";

import { printable } from "../expenses/report-pdf";
import { dayLabel, dollars } from "../expenses/view";
import { STANDINGS, type SpecSnapshot } from "./spec";

export type Approval = { by: string; at: string };
/** A file as the PDF shows it: its picture, or what it is when it is sent separately. */
export type SpecFile = { number: number; note?: string | null; standing: string; kind: string; image?: Buffer; isMissing?: boolean };

const styles = StyleSheet.create({
  page: { padding: 44, paddingBottom: 56, fontFamily: "Helvetica", fontSize: 10, lineHeight: 1.4, color: "#141b3a" },
  brand: { color: "#3d4ea0", marginBottom: 6 },
  title: { fontSize: 20, lineHeight: 1.2, fontFamily: "Helvetica-Bold", marginBottom: 10 },
  draft: { padding: 5, marginBottom: 12, fontFamily: "Helvetica-Bold", color: "#8a1c1c", borderWidth: 1, borderColor: "#b91c1c", textAlign: "center" },
  fact: { flexDirection: "row", marginBottom: 2 },
  label: { width: 110, fontFamily: "Helvetica-Bold" },
  value: { flex: 1 },
  heading: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 14, marginBottom: 4 },
  paragraph: { marginBottom: 4 },
  item: { flexDirection: "row", marginBottom: 2 },
  bullet: { width: 12 },
  file: { marginTop: 10 },
  image: { maxHeight: 300, objectFit: "contain", objectPositionX: 0, marginTop: 4 },
  small: { color: "#4a5272" },
  footer: { position: "absolute", bottom: 26, left: 44, right: 44, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#5a6280" },
});

/** Signs that matter in a specification and that the PDF's font lacks. */
const SIGNS: Record<string, string> = {
  "\u2265": ">=",
  "\u2264": "<=",
  "\u2260": "not equal to ",
  "\u2248": "approx. ",
  "\u2212": "-",
  "\u2011": "-",
  "\u2192": "->",
  "\u2300": "\u00d8",
  "\u2033": '"',
  "\u2032": "'",
  "\u03a9": "ohm",
  "\u2126": "ohm",
  "\u03bc": "\u00b5",
  "\u0394": "Delta ",
  "\u2044": "/",
  "\u2103": "\u00b0C",
};
export const specWords = (text: string) => printable(text.replace(/[^\u0000-\u00ff]/g, (sign) => SIGNS[sign] ?? sign));

/** Paragraphs, and lines starting with "- " as a list. */
function Body({ text }: { text: string }) {
  return text
    .split("\n")
    .filter((line) => line.trim())
    .map((line, index) => {
      const item = /^\s*[-•*]\s+(.*)/.exec(line);
      if (!item) return <Text key={index} style={styles.paragraph}>{specWords(line)}</Text>;
      return (
        <View key={index} style={styles.item}>
          <Text style={styles.bullet}>•</Text>
          <Text style={styles.value}>{specWords(item[1])}</Text>
        </View>
      );
    });
}

function Section({ title, text }: { title: string; text: string }) {
  return (
    <View>
      <Text style={styles.heading} minPresenceAhead={40}>
        {specWords(title)}
      </Text>
      <Body text={text} />
    </View>
  );
}

const standingLabel = (standing: string) => STANDINGS.find(({ value }) => value === standing)?.label ?? "Illustrative";

function Files({ files }: { files: SpecFile[] }) {
  return files.map(({ number, note, standing, kind, image, isMissing }) => (
    <View key={number} style={styles.file} wrap={false}>
      <Text style={styles.label}>{`File ${number}`}</Text>
      {note && <Text>{specWords(note)}</Text>}
      <Text style={styles.small}>
        {`${standingLabel(standing)}. ${image ? "Not a production drawing." : isMissing ? "This picture could not be included." : `${kind} file, sent separately.`}`}
      </Text>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- a PDF image, not HTML */}
      {image && <Image style={styles.image} src={image} />}
    </View>
  ));
}

type Props = { spec: SpecSnapshot; files: SpecFile[]; approval: Approval | null; includeCost: boolean };

function SpecDocument({ spec, files, approval, includeCost }: Props) {
  const facts: [string, string | null][] = [
    ["Revision", String(spec.revision)],
    ["Status", approval ? "Approved" : "Draft: not approved"],
    ["Approved by", approval?.by ?? null],
    ["Approval date", approval ? dayLabel(approval.at) : null],
    ["Target cost per unit", includeCost && typeof spec.targetCost === "number" ? `${dollars(spec.targetCost)} USD` : null],
  ];
  return (
    <Document title={`Product specification, revision ${spec.revision}`} author="MONIP Group">
      <Page size="A4" style={styles.page}>
        {!approval && (
          <Text style={styles.draft} fixed>
            Draft: not approved. Do not quote or produce from this document.
          </Text>
        )}
        <Text style={styles.brand}>MONIP Group. Product Requirements Specification</Text>
        <Text style={styles.title}>{specWords(spec.name)}</Text>
        {facts.map(
          ([label, value]) =>
            value && (
              <View key={label} style={styles.fact}>
                <Text style={styles.label}>{label}</Text>
                <Text style={styles.value}>{specWords(value)}</Text>
              </View>
            ),
        )}
        {spec.changes && <Section title="Changes since the last revision" text={spec.changes} />}
        {(spec.sections ?? []).map(({ title, text }, index) => (
          <Section key={index} title={`${index + 1}. ${title}`} text={text} />
        ))}
        {spec.readiness && <Section title="Readiness" text={spec.readiness} />}
        {files.length > 0 && <Text style={styles.heading} minPresenceAhead={60}>Images and files</Text>}
        <Files files={files} />
        <View style={styles.footer} fixed>
          <Text>{`Revision ${spec.revision}${approval ? "" : ", draft"}. Confidential.`}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}

export const specPdf = (props: Props) => renderToBuffer(<SpecDocument {...props} />);
