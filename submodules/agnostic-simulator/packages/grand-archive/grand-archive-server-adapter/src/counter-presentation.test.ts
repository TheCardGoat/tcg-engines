import {
  grandArchiveCounterDecorations,
  grandArchiveCounterStats,
} from "./counter-presentation.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { projectGrandArchiveViewerState } from "@tcg/grand-archive-engine/simulator";
import { grandArchivePlayerId } from "@tcg/grand-archive-engine/runtime";
import { portSmuggler, spiritOfWind } from "@tcg/grand-archive-cards";
import { projectGrandArchiveSimulator, projectGrandArchiveViewerSimulator } from "./projection.ts";

describe("Grand Archive counter projection", () => {
  it("projects identical visible counters from runtime and serialized viewer state", () => {
    const engine = GrandArchiveTestEngine.startFixture({
      playerOne: { id: "p1", champion: spiritOfWind, zones: { field: [portSmuggler] } },
      playerTwo: { id: "p2", champion: spiritOfWind },
    });
    const id = engine.player("p1").card(portSmuggler, { zone: "field" }).objectId;
    const championId = engine.player("p1").card(spiritOfWind).objectId;
    const state = {
      ...engine.state,
      objects: {
        ...engine.state.objects,
        [championId]: { ...engine.state.objects[championId]!, damage: 7 },
        [id]: {
          ...engine.state.objects[id]!,
          damage: 0,
          temporaryDamage: 2,
          counters: {
            aria: 1,
            buff: 3,
            debuff: 0,
            damage: 99,
            durability: 0,
            "named:charge": 12,
            preparation: 2,
          },
        },
      },
    };
    const champion = projectGrandArchiveSimulator(
      engine.program,
      state,
      grandArchivePlayerId("p1"),
    ).entities.find((entry) => entry.id === championId)!;
    expect(champion.decorations?.[0]?.ariaLabel).toContain("Persists until removed by an effect");
    // The wire projection is authoritative when an effect changes a printed Champion's type.
    const changedType = projectGrandArchiveViewerState(
      engine.program,
      state,
      grandArchivePlayerId("p1"),
    );
    const changedTypeViewer = {
      ...changedType,
      players: changedType.players.map((player) => ({
        ...player,
        zones: {
          ...player.zones,
          field:
            player.zones.field.visibility === "visible"
              ? {
                  ...player.zones.field,
                  objects: player.zones.field.objects.map((object) =>
                    object.id === championId ? { ...object, damageLifetime: null } : object,
                  ),
                }
              : player.zones.field,
        },
      })),
    };
    const inert = projectGrandArchiveViewerSimulator(changedTypeViewer).entities.find(
      (entry) => entry.id === championId,
    )!;
    expect(inert.decorations?.[0]?.id).toBe("ga:counter:damage-counters");
    expect(inert.decorations?.[0]?.ariaLabel).toContain("no inherent effect on a non-champion");
    const viewer = grandArchivePlayerId("p1");
    const direct = projectGrandArchiveSimulator(engine.program, state, viewer).entities.find(
      (entry) => entry.id === id,
    )!;
    const projected = projectGrandArchiveViewerSimulator(
      projectGrandArchiveViewerState(engine.program, state, viewer),
    ).entities.find((entry) => entry.id === id)!;
    for (const snapshot of [
      projectGrandArchiveSimulator(engine.program, state, viewer),
      projectGrandArchiveViewerSimulator(
        projectGrandArchiveViewerState(engine.program, state, viewer),
      ),
    ]) {
      expect(snapshot.table.zones.find((zone) => zone.id === "p2:song-deck")).toMatchObject({
        role: "resource",
        count: 0,
        entityIds: [],
        visibility: "private",
        layoutHint: "stack",
      });
    }
    expect(direct.decorations).toEqual(projected.decorations);
    expect(direct.stats).toEqual(projected.stats);
    expect(direct.stats).toEqual([
      { label: "Temporary damage", value: "2" },
      { label: "Aria", value: "1" },
      { label: "Buff", value: "3" },
      { label: "Durability", value: "0" },
      { label: "charge", value: "12" },
      { label: "Preparation", value: "2" },
    ]);
    expect(
      direct.decorations
        ?.filter((entry) => entry.id.startsWith("ga:counter:"))
        .map((entry) => entry.id),
    ).toEqual([
      "ga:counter:temporary-damage",
      "ga:counter:aria",
      "ga:counter:buff",
      "ga:counter:durability",
      "ga:counter:named:charge",
      "ga:counter:preparation",
    ]);
    expect(direct.decorations?.[0]?.content).toEqual({ kind: "text", text: "2" });
    expect(direct.decorations?.[0]?.ariaLabel).toContain("Clears during the end phase");
    expect(
      direct.decorations?.find((entry) => entry.id === "ga:counter:named:charge")?.ariaLabel,
    ).toBe("charge: 12. Card-defined counter.");
    expect(
      direct.decorations?.find((entry) => entry.id === "ga:counter:preparation")?.ariaLabel,
    ).toBe(
      "Preparation: 2. May be paid as an additional cost when activating a card with Prepare; distinct from the Prepared state.",
    );
    expect(
      projectGrandArchiveSimulator(engine.program, state, grandArchivePlayerId("p2")).entities.find(
        (entry) => entry.id === id,
      )?.decorations,
    ).toEqual(direct.decorations);
  });
});

it("shows inert counters separately from temporary damage", () => {
  const decorations = grandArchiveCounterDecorations({
    damage: 20,
    temporaryDamage: 2,
    damageLifetime: "ally",
    counters: {},
  });
  expect(grandArchiveCounterStats(decorations)).toEqual([
    { label: "Damage counters", value: "20" },
    { label: "Temporary damage", value: "2" },
  ]);
  expect(decorations[0]?.ariaLabel).toContain("no inherent effect on a non-champion");
  expect(decorations[0]?.ariaLabel).toContain("Persists until removed");
  expect(decorations[1]?.ariaLabel).toContain("Clears during the end phase");
});
