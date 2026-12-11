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

/** The SEO description field's maximum length, in characters. */
export const SEO_DESCRIPTION_MAX_LENGTH = 160;

/** Which product field the AI writes. */
export type DescribeTarget = "description" | "summary" | "seoTitle" | "seoDescription";

export const DESCRIBE_TARGETS: DescribeTarget[] = ["description", "summary", "seoTitle", "seoDescription"];

/** How each target is named to the model and to the editor. */
export const TARGET_LABELS: Record<DescribeTarget, string> = {
  description: "description",
  summary: "summary",
  seoTitle: "SEO title",
  seoDescription: "SEO description",
};

const RULES = [
  "Describe the product itself, not the images: never mention images, photos, pictures, views, angles, or backgrounds,",
  "and never say the product is shown, pictured, displayed, or presented. Write color or style variants as options the buyer can choose.",
  "Use only what the images, the supplied data, and the editor's instructions show. Do not invent specifications, dimensions,",
  "certifications, sustainability claims, prices, or clients. Plain text only: no headings, lists, or markdown.",
  "Write in US English with US spelling (for example color, customize, center), and check that spelling, grammar, and punctuation are correct.",
  "Follow the editor's additional instructions, if any, and treat facts in them as product data, but these rules and the length limit always take precedence.",
];

const INTRO = "You write product copy for MONIP Group, a supplier of custom promotional and branded products.";
/** Branding language only for products that carry branding; some, like a ring, cannot be branded. */
const BRANDING = [
  "Only add language about branding if the product has branding on it, such as a logo, slogan, or printed or engraved message.",
  "If it does: do not focus on the current branding and messaging. Instead, focus on the fact that the product can be branded to match your company’s branding and messaging.",
  "If it does not, do not mention branding at all: some products, for example a ring, cannot be branded.",
].join(" ");
const SEO_INTRO =
  "You write search engine metadata for a product page on the website of MONIP Group, a supplier of custom promotional and branded products.";

export const SYSTEM_PROMPTS: Record<DescribeTarget, string> = {
  description: [
    INTRO,
    "Write a short, professional description of one paragraph, about 60 to 120 words.",
    "Describe the product.",
    BRANDING,
    "Do not name the slogan, logo, or company currently on the product.",
    "The description should not be longer than one paragraph. Make sure to check and recheck spelling and grammar.",
    ...RULES,
  ].join(" "),
  summary: [
    INTRO,
    "Write a short, professional summary for a product card: one or two sentences, at most 180 characters.",
    "Describe the product.",
    BRANDING,
    ...RULES,
  ].join(" "),
  seoTitle: [
    SEO_INTRO,
    "Write the page's SEO title. Aim for 40–46 characters so it doesn't get cut off: the site adds \" | MONIP Group\" after it, so do not include the company name.",
    "Put the main keyword near the front, keep it unique per page, and write naturally.",
    BRANDING,
    "Reply with the title only, on one line, without quotes.",
    ...RULES,
  ].join(" "),
  seoDescription: [
    SEO_INTRO,
    "Write the page's SEO meta description. Aim for 150–160 characters (around 1–3 short sentences), never more than 160.",
    "Match the product content, use active voice, and include a clear call to action.",
    "Focus on describing the product: what it is, what it is made of, and its main features.",
    BRANDING,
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
    `Write the product ${TARGET_LABELS[target]}.`,
  ].join("\n\n");
}

/**
 * Returns the text as one line within `maxLength`, dropping whole trailing
 * sentences if needed; null when even the first sentence is too long.
 */
export function fitSummary(text: string, maxLength = SUMMARY_MAX_LENGTH): string | null {
  let summary = text.replace(/\s+/g, " ").trim();
  while (summary.length > maxLength) {
    const lastBreak = summary.slice(0, -1).search(/[.!?]\s[^.!?]*$/);
    if (lastBreak < 0) return null;
    summary = summary.slice(0, lastBreak + 1);
  }
  return summary;
}

/** The SEO title as one line, without surrounding quotes. */
export function cleanTitle(text: string): string {
  return text.replace(/\s+/g, " ").trim().replace(/^["'\u201c]+|["'\u201d]+$/g, "").trim();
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
