import { expect, it } from "vitest";
import type { TriggerEvent } from "@tcg/riftbound-types";
import { triggeredAbilities, triggerMatchesEvent } from "./abilities.ts";
import { RiftboundTestEngine } from "./test-engine.ts";

const events: TriggerEvent[] = [
  "play",
  "attack",
  "hold",
  "conquer",
  "ready",
  "death",
  "exhaust",
  "begin",
  "end",
];
it.each([false, true])(
  "event filtering preserves keyword triggers with scoring sharing=%s",
  (sharing) => {
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "sfd-030-221" }] },
    });
    // Query-boundary fixture: exercise all dynamic keywords on the same source.
    const state = game.state;
    const unit = state.cards[game.id("p1", "ogn-219-298")];
    const gear = state.cards[game.id("p1", "sfd-030-221")];
    unit.granted = { hunt: 2, disarm: 3, deploy: 1, quickDraw: 1, weaponmaster: 2 };
    if (sharing) gear.attachedTo = { id: unit.id, version: unit.version, turn: state.turn };
    const before = structuredClone(state);
    const all = triggeredAbilities(state, unit);
    expect(all.map((option) => option.id)).toEqual(
      expect.arrayContaining([
        "hunt",
        "disarm",
        "deploy",
        "quickDraw",
        "weaponmaster:0",
        "weaponmaster:1",
      ]),
    );
    for (const event of events)
      expect(triggeredAbilities(state, unit, event)).toEqual(
        all.filter((option) => triggerMatchesEvent(option.trigger, event)),
      );
    expect(
      triggeredAbilities(state, unit, "conquer").some((option) => option.id === "deploy"),
    ).toBe(sharing);
    expect(state).toEqual(before);
  },
);
