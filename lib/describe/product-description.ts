/** Product fields the editor has entered so far, as sent by the admin form. */
export type DescribeInput = {
  name?: string;
  summary?: string;
  category?: string;
  subcategory?: string;
  tags?: string[];
  materials?: string[];
  customizationOptions?: string[];
  applications?: string[];
  specifications?: { label: string; value: string }[];
  /** The editor's "AI additional instructions": guidance and facts for this draft. */
  aiInstructions?: string;
};

/** The Summary field's maximum length, in characters. */
export const SUMMARY_MAX_LENGTH = 200;

/** Maximum length of the editor's "AI additional instructions". */
export const AI_INSTRUCTIONS_MAX_LENGTH = 500;

/** Which product field the AI writes. */
export type DescribeTarget = "description" | "summary";

const RULES = [
  "Describe the product itself, not the images: never mention images, photos, pictures, views, angles, or backgrounds,",
  "and never say the product is shown, pictured, displayed, or presented. Write color or style variants as options the buyer can choose.",
  "Use only what the images, the supplied data, and the editor's instructions show. Do not invent specifications, dimensions,",
  "certifications, sustainability claims, prices, or clients. Plain text only: no headings, lists, or markdown.",
  "Write in US English with US spelling (for example color, customize, center), and check that spelling, grammar, and punctuation are correct.",
  "Follow the editor's additional instructions, if any, and treat facts in them as product data, but these rules and the length limit always take precedence.",
];

const INTRO = "You write product copy for MONIP Group, a supplier of custom promotional and branded products.";

export const SYSTEM_PROMPTS: Record<DescribeTarget, string> = {
  description: [
    INTRO,
    "Write a short, professional description of 2 or 3 short paragraphs, about 60 to 120 words in total.",
    ...RULES,
  ].join(" "),
  summary: [
    INTRO,
    "Write a short, professional summary for a product card: one or two sentences, at most 180 characters.",
    ...RULES,
  ].join(" "),
};

const line = (label: string, value?: string | string[]) => {
  const text = Array.isArray(value) ? value.join(", ") : value?.trim();
  return text ? `${label}: ${text}` : null;
};

/** True when there is at least one image, piece of product data, or editor instruction to work from. */
export function hasDescribeInput(input: DescribeInput, imageCount: number): boolean {
  return imageCount > 0 || productFacts(input).length > 0 || Boolean(input.aiInstructions?.trim());
}

/** Lists the entered product data as "Label: value" lines, skipping empty fields. */
export function productFacts(input: DescribeInput): string[] {
  const facts = [
    line("Name", input.name),
    line("Summary", input.summary),
    line("Category", input.category),
    line("Subcategory", input.subcategory),
    line("Materials", input.materials),
    line("Customization options", input.customizationOptions),
    line("Industries / applications", input.applications),
    line("Tags", input.tags),
    ...(input.specifications ?? []).map((spec) => line(spec.label, spec.value)),
  ];
  return facts.filter((fact): fact is string => fact !== null);
}

/** The editor's instructions as a prompt section, trimmed to the field's limit; none when empty. */
function editorInstructions(text?: string): string[] {
  const instructions = text?.trim().slice(0, AI_INSTRUCTIONS_MAX_LENGTH);
  return instructions ? [`Editor's additional instructions:\n${instructions}`] : [];
}

/** The user message text sent alongside the product images. */
export function describePrompt(input: DescribeInput, imageCount: number, target: DescribeTarget = "description"): string {
  const facts = productFacts(input);
  return [
    imageCount > 0 ? `The attached ${imageCount} reference image(s) are for you only: use them to learn what the product looks like.` : "No product images are available.",
    facts.length > 0 ? `Product data:\n${facts.join("\n")}` : "No product data has been entered yet.",
    ...editorInstructions(input.aiInstructions),
    `Write the product ${target}.`,
  ].join("\n\n");
}

/**
 * Returns the summary as one line within SUMMARY_MAX_LENGTH, dropping whole
 * trailing sentences if needed; null when even the first sentence is too long.
 */
export function fitSummary(text: string): string | null {
  let summary = text.replace(/\s+/g, " ").trim();
  while (summary.length > SUMMARY_MAX_LENGTH) {
    const lastBreak = summary.slice(0, -1).search(/[.!?]\s[^.!?]*$/);
    if (lastBreak < 0) return null;
    summary = summary.slice(0, lastBreak + 1);
  }
  return summary;
}

/** Converts plain text paragraphs into a Lexical editor state for a richText field. */
export function textToLexical(text: string) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);
  return {
    root: {
      type: "root",
      format: "",
      indent: 0,
      version: 1,
      direction: "ltr",
      children: paragraphs.map((paragraph) => ({
        type: "paragraph",
        format: "",
        indent: 0,
        version: 1,
        direction: "ltr",
        textFormat: 0,
        textStyle: "",
        children: [{ type: "text", text: paragraph, format: 0, style: "", mode: "normal", detail: 0, version: 1 }],
      })),
    },
  };
}

/** Body sent by the admin button: entered fields plus related-document ids. */
export type DescribeRequest = Omit<DescribeInput, "category" | "subcategory"> & {
  target: DescribeTarget;
  categoryId?: number | null;
  subcategoryId?: number | null;
  imageIds: number[];
};
