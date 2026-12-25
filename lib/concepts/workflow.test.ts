import { describe, expect, it } from "vitest";

import { CONCEPT_ACTIONS, CONCEPT_STATUSES, type ConceptStatus } from "./options";
import { availableActions, nextStatus } from "./workflow";

const admin = { id: 1, role: "admin" };
const supervisor = { id: 2, role: "supervisor" };
const owner = { id: 3, role: "employee" };
const other = { id: 4, role: "trainer" };
const editor = { id: 3, role: "editor" };
const at = (status: ConceptStatus, pausedFrom?: ConceptStatus) => ({ status, submitterId: owner.id, pausedFrom });

describe("availableActions", () => {
  it("lets only admins approve, return, and reopen", () => {
    expect(availableActions(at("readyForApproval"), admin)).toEqual(["withdraw", "approve", "return", "hold", "close"]);
    expect(availableActions(at("readyForApproval"), supervisor)).toEqual(["withdraw", "hold", "close"]);
    expect(availableActions(at("closed"), admin)).toEqual(["reopen"]);
    expect(availableActions(at("closed"), supervisor)).toEqual([]);
  });

  it("lets supervisors and the submitter move a concept on, and nobody else", () => {
    for (const person of [supervisor, owner]) expect(availableActions(at("inDiscovery"), person)).toEqual(["request-approval", "hold", "close"]);
    for (const { value } of CONCEPT_STATUSES) {
      expect(availableActions(at(value), other)).toEqual([]);
      expect(availableActions(at(value), editor)).toEqual([]);
    }
  });

  it("never leaves a concept stuck", () => {
    for (const { value } of CONCEPT_STATUSES) expect(availableActions(at(value), admin).length, value).toBeGreaterThan(0);
  });
});

describe("nextStatus", () => {
  it("goes back to the status before a hold or a closing", () => {
    expect(nextStatus("resume", at("onHold", "withFactory"), owner)).toEqual({ to: "withFactory" });
    expect(nextStatus("reopen", at("closed", "readyForFactory"), admin)).toEqual({ to: "readyForFactory" });
  });

  it("starts a new revision only once approved, back in discovery", () => {
    expect(nextStatus("revise", at("withFactory"), owner)).toEqual({ to: "inDiscovery" });
    expect(nextStatus("revise", at("inDiscovery"), owner)).toMatchObject({ code: 400 });
  });

  it("refuses to approve what nobody asked to approve", () => {
    const refused = CONCEPT_STATUSES.filter(({ value }) => "error" in nextStatus("approve", at(value), admin));
    expect(refused).toHaveLength(CONCEPT_STATUSES.length - 1);
  });

  it("has a different address for each action", () => {
    expect(new Set(CONCEPT_ACTIONS.map(({ value }) => value)).size).toBe(CONCEPT_ACTIONS.length);
  });
});
