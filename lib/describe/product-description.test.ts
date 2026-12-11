import { describe, expect, it } from "vitest";

import {
  AI_INSTRUCTIONS_MAX_LENGTH,
  cleanTitle,
  describePrompt,
  fitSummary,
  hasDescribeInput,
  productFacts,
  SUMMARY_MAX_LENGTH,
  SYSTEM_PROMPTS,
  textToLexical,
} from "./product-description";

describe("hasDescribeInput", () => {
  it("is false with no images and no data", () => {
    expect(hasDescribeInput({ name: " ", tags: [], specifications: [] }, 0)).toBe(false);
  });

  it("is true with an image or any data", () => {
    expect(hasDescribeInput({}, 1)).toBe(true);
    expect(hasDescribeInput({ materials: ["steel"] }, 0)).toBe(true);
  });
});

describe("productFacts", () => {
  it("lists filled fields and specifications only", () => {
    expect(
      productFacts({
        name: "Mug",
        summary: "",
        materials: ["ceramic", "glaze"],
        specifications: [{ label: "Capacity", value: "350 ml" }],
      }),
    ).toEqual(["Name: Mug", "Materials: ceramic, glaze", "Capacity: 350 ml"]);
  });
});

describe("describePrompt", () => {
  it("states the image count and the data", () => {
    const prompt = describePrompt({ name: "Mug" }, 2);
    expect(prompt).toContain("The attached 2 reference image(s)");
    expect(prompt).toContain("Name: Mug");
    expect(prompt).toContain("Write the product description.");
  });

  it("asks for a summary when that is the target", () => {
    expect(describePrompt({ name: "Mug" }, 0, "summary")).toContain("Write the product summary.");
  });
});

describe("SYSTEM_PROMPTS", () => {
  it("tells the AI to describe the product, not the images", () => {
    for (const prompt of Object.values(SYSTEM_PROMPTS)) expect(prompt).toContain("Describe the product itself, not the images");
  });

  it("keeps the summary within the field's 200 characters", () => {
    expect(SYSTEM_PROMPTS.summary).toContain("at most 180 characters");
  });
});

describe("US English", () => {
  it("asks both prompts for correct US English", () => {
    for (const prompt of Object.values(SYSTEM_PROMPTS)) {
      expect(prompt).toContain("Write in US English");
      expect(prompt).not.toContain("colour");
    }
  });
});

describe("fitSummary", () => {
  const sentence = (n: number) => `${"x".repeat(n - 1)}.`;

  it("keeps a short summary on one line", () => {
    expect(fitSummary("  A sturdy tote.\nBuilt to last. ")).toBe("A sturdy tote. Built to last.");
  });

  it("drops whole trailing sentences to stay within 200 characters", () => {
    const first = sentence(120);
    const fitted = fitSummary(`${first} ${sentence(60)} ${sentence(60)}`);
    expect(fitted).toBe(`${first} ${sentence(60)}`);
    expect(fitted!.length).toBeLessThanOrEqual(SUMMARY_MAX_LENGTH);
  });

  it("is null when the first sentence alone is too long", () => {
    expect(fitSummary(`${sentence(201)} Short.`)).toBeNull();
  });
});

describe("textToLexical", () => {
  it("makes one paragraph per blank-line-separated block", () => {
    const state = textToLexical("First line\ncontinues.\n\n\nSecond.");
    expect(state.root.children.map((p) => p.children[0].text)).toEqual(["First line continues.", "Second."]);
  });
});

describe("editor's additional instructions", () => {
  it("are added to the prompt, trimmed to the field's limit", () => {
    const prompt = describePrompt({ name: "Mug", aiInstructions: `  Stress the gold rim. ${"x".repeat(600)}` }, 0);
    const section = prompt.split("Editor's additional instructions:\n")[1].split("\n\n")[0];
    expect(section.startsWith("Stress the gold rim.")).toBe(true);
    expect(section.length).toBe(AI_INSTRUCTIONS_MAX_LENGTH);
  });

  it("are left out when empty", () => {
    expect(describePrompt({ name: "Mug", aiInstructions: "  " }, 0)).not.toContain("Editor's additional instructions");
  });

  it("are enough to work from, and the rules say they never override the rules", () => {
    expect(hasDescribeInput({ aiInstructions: "A ceramic mug with a gold rim." }, 0)).toBe(true);
    for (const prompt of Object.values(SYSTEM_PROMPTS)) expect(prompt).toContain("these rules and the length limit always take precedence");
  });
});

describe("description prompt", () => {
  it("asks for one paragraph that stresses the buyer's branding, with spelling and grammar rechecked", () => {
    expect(SYSTEM_PROMPTS.description).toContain(
      "If it does: do not focus on the current branding and messaging. Instead, focus on the fact that the product can be branded to match your company’s branding and messaging.",
    );
    expect(SYSTEM_PROMPTS.description).toContain("Do not name the slogan, logo, or company currently on the product.");
    expect(SYSTEM_PROMPTS.description).toContain(
      "The description should not be longer than one paragraph. Make sure to check and recheck spelling and grammar.",
    );
    expect(SYSTEM_PROMPTS.description).not.toContain("2 or 3");
  });
});

describe("summary prompt", () => {
  it("stresses that the product can carry the buyer's branding", () => {
    expect(SYSTEM_PROMPTS.summary).toContain(
      "If it does: do not focus on the current branding and messaging. Instead, focus on the fact that the product can be branded to match your company’s branding and messaging.",
    );
  });
});

describe("branding language", () => {
  it("is used in every prompt only when the product has branding on it", () => {
    for (const prompt of Object.values(SYSTEM_PROMPTS)) {
      expect(prompt).toContain("Only add language about branding if the product has branding on it");
      expect(prompt).toContain("If it does not, do not mention branding at all: some products, for example a ring, cannot be branded.");
    }
  });
});

describe("SEO", () => {
  it("uses the standard SEO title and description instructions", () => {
    expect(SYSTEM_PROMPTS.seoTitle).toContain("Aim for 40–46 characters so it doesn't get cut off");
    expect(SYSTEM_PROMPTS.seoTitle).toContain("do not include the company name");
    expect(SYSTEM_PROMPTS.seoTitle).toContain("Put the main keyword near the front, keep it unique per page, and write naturally.");
    expect(SYSTEM_PROMPTS.seoDescription).toContain("Aim for 150–160 characters (around 1–3 short sentences)");
    expect(SYSTEM_PROMPTS.seoDescription).toContain("Match the product content, use active voice, and include a clear call to action.");
  });

  it("tells both SEO prompts to stress that the product can carry the buyer's branding", () => {
    for (const prompt of [SYSTEM_PROMPTS.seoTitle, SYSTEM_PROMPTS.seoDescription]) {
      expect(prompt).toContain("do not focus on the current branding and messaging. Instead, focus on the fact that the product can be branded");
    }
  });

  it("asks the SEO description to focus on describing the product", () => {
    expect(SYSTEM_PROMPTS.seoDescription).toContain("Focus on describing the product: what it is, what it is made of, and its main features.");
  });

  it("names the SEO field in the request", () => {
    expect(describePrompt({ name: "Mug" }, 0, "seoTitle")).toContain("Write the product SEO title.");
    expect(describePrompt({ name: "Mug" }, 0, "seoDescription")).toContain("Write the product SEO description.");
  });

  it("keeps the SEO description within 160 characters", () => {
    const first = `${"x".repeat(99)}.`;
    expect(fitSummary(`${first} ${"y".repeat(79)}.`, 160)).toBe(first);
  });

  it("cleans the title to one unquoted line", () => {
    expect(cleanTitle(' "Custom Ceramic Mugs\nwith Gold Rim" ')).toBe("Custom Ceramic Mugs with Gold Rim");
  });
});
