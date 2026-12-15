import { describe, expect, it } from "vitest";
import { seasonPhase } from "./season";

describe("seasonPhase (BR-010 경계)", () => {
  it.each([
    ["2026-12-21T00:00:00+09:00", "open"],
    ["2027-01-23T23:59:59+09:00", "open"],
    ["2027-01-24T00:00:00+09:00", "notice"],
    ["2027-01-31T23:59:59+09:00", "notice"],
    ["2027-01-31T15:00:00Z", "ended"],
    ["2027-02-01T00:00:00+09:00", "ended"],
  ])("%s → %s", (iso, phase) => {
    expect(seasonPhase(new Date(iso))).toBe(phase);
  });
});
