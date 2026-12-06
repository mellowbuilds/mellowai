import { describe, expect, it } from "vitest";
import { isModelAvailable, planRank } from "./pricing";

describe("plan and model access", () => {
  it("keeps the plan order from Free through Ultra", () => {
    expect(planRank.Free).toBeLessThan(planRank.Pro);
    expect(planRank.Pro).toBeLessThan(planRank.Max);
    expect(planRank.Max).toBeLessThan(planRank.Ultra);
  });

  it("unlocks model tiers only at their plan level", () => {
    expect(isModelAvailable("Free", "Free")).toBe(true);
    expect(isModelAvailable("Free", "Pro")).toBe(false);
    expect(isModelAvailable("Pro", "Pro")).toBe(true);
    expect(isModelAvailable("Pro", "Max")).toBe(false);
    expect(isModelAvailable("Max", "Max")).toBe(true);
    expect(isModelAvailable("Ultra", "Max")).toBe(true);
  });
});
