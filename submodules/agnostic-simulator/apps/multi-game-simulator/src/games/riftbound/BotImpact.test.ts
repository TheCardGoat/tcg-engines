import { afterEach, expect, it, vi } from "vitest";
import { captureBotImpact } from "./BotImpact";

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("retains separate damage outcomes on the same target and omits prevented damage", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const card = document.createElement("div");
  card.dataset.riftboundCard = "target";
  document.body.append(card);
  vi.spyOn(card, "getBoundingClientRect").mockReturnValue(new DOMRect(10, 20, 100, 140));
  const strike = captureBotImpact(
    {
      events: [
        { sequence: 1, type: "damage", card: "target", amount: 2 },
        { sequence: 2, type: "damagePrevented", card: "target", amount: 3 },
        { sequence: 3, type: "combatDamage", card: "target", amount: 1 },
        { sequence: 4, type: "damage", card: "missing", amount: 0 },
      ],
    },
    5,
  );
  expect(strike?.sequentialTargets).toBe(true);
  expect(strike?.targets).toEqual([
    { impactElement: card, x: 60, y: 90, amount: 2 },
    { impactElement: card, x: 60, y: 90, amount: 1 },
  ]);
});

it("groups only explicitly simultaneous hits while preserving subsequent and legacy hits", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const card = document.createElement("div");
  card.dataset.riftboundCard = "target";
  document.body.append(card);
  const strike = captureBotImpact(
    {
      events: [
        { sequence: 1, type: "damage", card: "target", amount: 2, damageBatch: 1 },
        { sequence: 2, type: "damage", card: "target", amount: 3, damageBatch: 1 },
        { sequence: 3, type: "combatDamage", card: "target", amount: 1, damageBatch: 3 },
        { sequence: 4, type: "damage", card: "target", amount: 1 },
        { sequence: 5, type: "damage", card: "target", amount: 1, damageBatch: 5 },
      ],
    },
    1,
  )!;
  expect(strike.targets.map((target) => target.group)).toEqual([0, 0, 1, 2, 3]);
});
