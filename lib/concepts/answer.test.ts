import { editorConfigFactory } from "@payloadcms/richtext-lexical";
import { buildConfig, type SanitizedConfig } from "payload";
import { beforeAll, expect, it, vi } from "vitest";

import { answerEditor } from "../../fields/conceptAnswer";
import { answerText } from "./answer";
import { withoutNames } from "./brief";
import { rounds } from "./rounds";

let editorConfig: Parameters<typeof answerText>[1];
beforeAll(async () => {
  const config: SanitizedConfig = await buildConfig({ secret: "test", db: {} as never, collections: [], editor: answerEditor });
  editorConfig = await editorConfigFactory.fromEditor({ config, editor: answerEditor });
});

const node = (type: string, children: object[], more: object = {}) => ({ type, version: 1, format: "", indent: 0, direction: null, children, ...more });
const words = (text: string, format = 0) => ({ type: "text", version: 1, text, format, detail: 0, mode: "normal", style: "" });
const state = (...children: object[]) => ({ root: node("root", children) }) as never;

it("gives the AI an answer with its numbers and emphasis", () => {
  const item = (value: number, text: string) => node("listitem", [words(text)], { value });
  const list = node("list", [item(1, "12 inches"), item(2, "Same shape")], { listType: "number", start: 1, tag: "ol" });
  expect(answerText(state(node("paragraph", [words("Only "), words("blue", 1)]), list), editorConfig)).toBe("Only **blue**\n\n1. 12 inches\n2. Same shape");
});

it("keeps a name with special characters recognizable, so it can be hidden", () => {
  const text = answerText(state(node("paragraph", [words("For Foo_Bar*Co today")])), editorConfig)!;
  expect(withoutNames(text, { customerName: "Foo_Bar*Co", factoryName: null })).toBe("For [customer] today");
});

it("is empty without words, or when it is not something our editor makes", () => {
  expect(answerText(state(node("paragraph", [])), editorConfig)).toBe("");
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(answerText(state(node("iframe", [])), editorConfig)).toBe("");
  expect(answerText("text" as never, editorConfig)).toBe("");
});

it("puts the newest question first, each with the answers after it", () => {
  const message = (from: string, text: string) => ({ from, text });
  const all = [message("ai", "q1"), message("staff", "a1"), message("staff", "a1b"), message("ai", "q2"), message("staff", "a2"), message("ai", "q3")];
  expect(rounds(all).map((round) => round.map(({ text }) => text))).toEqual([["q3"], ["q2", "a2"], ["q1", "a1", "a1b"]]);
  expect(rounds([message("staff", "note"), message("ai", "q1")]).map((round) => round.length)).toEqual([1, 1]);
  expect(rounds([])).toEqual([]);
});
