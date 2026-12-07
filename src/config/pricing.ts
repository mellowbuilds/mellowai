import type { Plan } from "../types";

// Edit the placeholder amounts here when billing is connected.
export const pricing: Record<Plan, { monthly: number; yearly: number; description: string }> = {
  Free: { monthly: 0, yearly: 0, description: "A little room to explore" },
  Pro: { monthly: 12, yearly: 10, description: "More room for everyday work" },
  Max: { monthly: 30, yearly: 25, description: "For bigger ideas and deeper work" },
  Ultra: { monthly: 90, yearly: 75, description: "The full Mellow experience" },
};

export const planOrder: Plan[] = ["Free", "Pro", "Max", "Ultra"];
export const planRank: Record<Plan, number> = { Free: 0, Pro: 1, Max: 2, Ultra: 3 };

export function isModelAvailable(plan: Plan, tier: "Free" | "Pro" | "Max"): boolean {
  return planRank[plan] >= planRank[tier];
}
