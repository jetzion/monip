import { describe, expect, it } from "vitest";

import { trainerColor } from "../admin/initials";
import { trainerOption } from "./trainer-options";

describe("trainerOption", () => {
  it("has the trainer's name, id, and chosen colour", () => {
    expect(trainerOption({ id: 4, name: "Ann Lee", color: "teal" })).toEqual({ label: "Ann Lee", value: "4", color: "#0f766e" });
  });

  it("uses the automatic colour when none is chosen", () => {
    expect(trainerOption({ id: 4, name: "Ann Lee" }).color).toBe(trainerColor(4));
  });
});
