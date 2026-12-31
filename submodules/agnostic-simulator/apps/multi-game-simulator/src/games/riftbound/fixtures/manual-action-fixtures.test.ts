import { describe, expect, it } from "vitest";
import {
  assertTableIntegrity,
  parseRiftboundClientSnapshotV1,
  projectManualTable,
} from "@tcg/riftbound-tabletop";
import {
  createManualBrowserFixture,
  manualBrowserFixtures,
  matchesManualFixture,
} from "./manual-action-fixtures";

describe("manual browser cases", () => {
  it("has one discoverable case per scoped reference command", () => {
    expect(manualBrowserFixtures).toHaveLength(73);
    expect(new Set(manualBrowserFixtures.map((c) => c.id)).size).toBe(73);
    for (const c of manualBrowserFixtures) {
      expect(c.gesture.length).toBeGreaterThan(20);
      expect(c.match.kind.length).toBeGreaterThan(0);
    }
  });
  it.each(manualBrowserFixtures.map((f) => [f.id, f] as const))(
    "%s starts from a valid private manual table",
    (id, fixture) => {
      const state = createManualBrowserFixture(fixture);
      assertTableIntegrity(state);
      expect(parseRiftboundClientSnapshotV1(state)).not.toBeNull();
      expect(state.activity).toEqual([]);
      const view = projectManualTable(state, "p2");
      expect(view.cards["p1-hand-unit"]?.cardId).toBe("hidden");
      expect(Object.keys(view.cards).some((key) => key === "p1-deck-0")).toBe(false);
      expect(state.runtimeProfile).toBe("manual-tabletop");
      expect(createManualBrowserFixture(fixture)).toEqual(state);
    },
  );
  it("does not count a related operation with the wrong destination as the expected action", () => {
    const fixture = manualBrowserFixtures.find((c) => c.id === "send_to_deck")!;
    expect(
      matchesManualFixture(fixture, {
        type: "tabletop",
        branchId: "initial",
        expectedRevision: 0,
        operations: [{ kind: "score", playerId: "p1", value: 1 }],
      }),
    ).toBe(false);
    expect(
      matchesManualFixture(fixture, {
        type: "tabletop",
        branchId: "initial",
        expectedRevision: 0,
        operations: [
          {
            kind: "move",
            sources: [],
            zone: "discard",
            locationId: "p1",
            placement: "bottom",
            ready: true,
            hidden: false,
            keepAnnotations: false,
          },
        ],
      }),
    ).toBe(false);
  });
});

import {
  reduceRiftboundClientMatchStateV1,
  manualRevision,
  manualBranch,
} from "@tcg/riftbound-tabletop";
import { manualFeedback } from "../manual-feedback";

it("plays only the draw cue when an inspected card becomes a public hand instance", () => {
  const fixture = manualBrowserFixtures.find((c) => c.id === "take_top_from_deck")!;
  const before = createManualBrowserFixture(fixture);
  const inspection = Object.values(before.manual!.inspections)[0]!;
  const after = reduceRiftboundClientMatchStateV1(before, {
    type: "tabletop",
    actorId: "p1",
    actionId: "take",
    at: 1,
    expectedRevision: manualRevision(before),
    branchId: manualBranch(before),
    operations: [
      {
        kind: "extract",
        inspectionId: inspection.id,
        cardIds: [inspection.cards[0]!],
        zone: "hand",
        recycleRemainder: false,
        order: [],
      },
    ],
  });
  expect(manualFeedback(projectManualTable(before, "p1"), projectManualTable(after, "p1"))).toEqual(
    ["card.draw"],
  );
});
