import { describe, it, expect } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { cardMight } from "./card-might";
import { battlefieldTotals } from "./arena-layout";
function fixture() {
  const s = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    {
      cardInstances: { u: "unit", g: "gear", h: "spell" },
      owners: { p1: ["u", "g", "h"], p2: [] },
    },
    {
      unit: { name: "Unit", cardType: "unit", domains: [], might: 4 },
      gear: { name: "Gear", cardType: "gear", domains: [], mightBonus: 2 },
      spell: { name: "Spell", cardType: "spell", domains: [] },
    },
  );
  for (const c of Object.values(s.cards)) {
    c.zone = "play";
    c.face = "up";
  }
  s.zoneOrder["p1:play"] = ["u", "g", "h"];
  s.cards.g!.attachedTo = "u";
  s.cards.h!.face = "down";
  s.cards.h!.hiddenAt = "play";
  return s;
}
describe("tabletop might", () => {
  it("adds Buff, gear, and signed adjustments but not damage or Empowered", () => {
    const s = fixture();
    s.cards.u!.counters = { buff: 1, empowered: 1, damage: 3, might_turn: 2, might: -1 };
    expect(cardMight(s.cards.u!, s.cardDefinitions.unit, s)).toBe(8);
    expect(battlefieldTotals(s, "p1", "play")).toEqual({ units: 1, might: 8, unknownUnits: false });
  });
  it("uses only printed might off the board and clamps reductions to zero", () => {
    const s = fixture();
    s.cards.u!.counters = { buff: 1, might_turn: -20 };
    expect(cardMight(s.cards.u!, s.cardDefinitions.unit, s)).toBe(0);
    s.cards.u!.zone = "discard";
    expect(cardMight(s.cards.u!, s.cardDefinitions.unit, s)).toBe(4);
  });
  it("keeps an explicit manual override authoritative with attached gear and legacy modifiers", () => {
    const s = fixture();
    s.cards.u!.counters = { buff: 1, might: 4, might_turn: 2 };
    s.cards.u!.mightOverride = 0;
    s.cards.u!.buff = 2;
    expect(cardMight(s.cards.u!, s.cardDefinitions.unit, s)).toBe(2);
    expect(battlefieldTotals(s, "p1", "play").might).toBe(2);
  });
});
