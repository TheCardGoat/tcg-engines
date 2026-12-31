import { describe, it, expect } from "vitest";
import { createRiftboundClientMatchStateV1 } from "@tcg/riftbound-tabletop";
import { tabletopMarkers } from "./card-markers";
function fixture() {
  const state = createRiftboundClientMatchStateV1(
    ["p1", "p2"],
    {
      cardInstances: { u: "unit", g: "gear" },
      owners: { p1: ["u", "g"], p2: [] },
    },
    {
      unit: {
        name: "Unit",
        cardType: "unit",
        domains: [],
        might: 3,
        rulesText:
          "[Ganking] (I can move between battlefields.)\nWhen I attack, I gain [Assault 2].",
      },
      gear: {
        name: "Gear",
        cardType: "gear",
        domains: [],
        mightBonus: 2,
        effectText: "[Tank] (Assign damage to me first.)",
      },
    },
  );
  for (const card of Object.values(state.cards)) {
    card.zone = "play";
    card.face = "up";
  }
  state.cards.g!.attachedTo = "u";
  return state;
}
describe("tabletop marker presentation", () => {
  it("centers damage and combines all recorded might sources using the official might glyph", () => {
    const state = fixture();
    state.cards.u!.counters = { damage: 2, buff: 1, might_turn: 2, might: -1, empowered: 1 };
    const markers = tabletopMarkers(state.cards.u!, state);
    expect(markers.find((m) => m.id === "damage")).toMatchObject({
      position: "center",
      value: "2",
      icon: "damage",
    });
    expect(markers.filter((m) => m.icon === "might")).toHaveLength(1);
    expect(markers.find((m) => m.id === "might")).toMatchObject({ value: "+4", position: "edge" });
    expect(markers.find((m) => m.id === "might")?.label).toContain(
      "Buff 1, gear 2, this turn 2, other -1",
    );
    expect(markers.some((m) => m.id === "buff" || m.id === "might_turn")).toBe(false);
    expect(markers.find((m) => m.id === "empowered")?.icon).toBe("empowered");
  });
  it("shows standalone, attached, and manually granted keywords without activating conditional text", () => {
    const state = fixture();
    state.cards.u!.counters = { deflect: 2 };
    const markers = tabletopMarkers(state.cards.u!, state);
    expect(markers.map((m) => m.id)).toEqual(
      expect.arrayContaining(["ganking", "tank", "deflect"]),
    );
    expect(markers.some((m) => m.id === "assault")).toBe(false);
    expect(markers.find((m) => m.id === "deflect")?.value).toBe("2");
    expect(tabletopMarkers(state.cards.g!, state).some((m) => m.id === "tank")).toBe(false);
    state.cards.g!.attachedTo = undefined;
    expect(tabletopMarkers(state.cards.u!, state).some((m) => m.id === "tank")).toBe(false);
  });
  it("conceals counters and abilities on Hidden cards and suppresses off-board markers", () => {
    const state = fixture();
    const card = state.cards.u!;
    card.counters = { damage: 2, empowered: 1 };
    card.face = "down";
    card.hiddenAt = "play";
    expect(tabletopMarkers(card, state).map((m) => m.id)).toEqual(["hidden"]);
    card.hiddenAt = undefined;
    expect(tabletopMarkers(card, state)).toEqual([]);
    card.face = "up";
    card.zone = "discard";
    expect(tabletopMarkers(card, state)).toEqual([]);
  });
  it("adds independent numbered grants without duplicating printed keyword metadata", () => {
    const state = fixture();
    state.cardDefinitions.unit!.keywords = ["Shield 2"];
    state.cardDefinitions.unit!.rulesText = "[Shield 2]";
    state.cardDefinitions.gear!.effectText = "[Shield 2]";
    state.cards.secondGear = { ...state.cards.g!, id: "secondGear" };
    const marker = () => tabletopMarkers(state.cards.u!, state).find((m) => m.id === "shield");
    expect(marker()?.value).toBe("6");
    state.cards.u!.counters.shield = 3;
    expect(marker()?.value).toBe("9");
  });
  it("shows reductions and no adjustment badge when all bonuses cancel", () => {
    const state = fixture();
    state.cards.u!.counters = { buff: 1, might: -3 };
    expect(tabletopMarkers(state.cards.u!, state).some((m) => m.id === "might")).toBe(false);
    state.cards.u!.counters.might = -10;
    expect(tabletopMarkers(state.cards.u!, state).find((m) => m.id === "might")?.value).toBe("-3");
  });
});
