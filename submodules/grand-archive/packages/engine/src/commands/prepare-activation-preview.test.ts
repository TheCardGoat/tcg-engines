import { fireball, spiritOfFire } from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { GrandArchiveTransactionKernel } from "../kernel/kernel.ts";
import { previewGrandArchiveCardActivation } from "./card-activation-preview.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture() {
  if (fireball.layout.kind !== "single-faced") throw new Error("Expected fixture face");
  const card: GrandArchiveCard<GrandArchiveExecutableAbility> = {
    ...fireball,
    canonicalId: "prepare-preview",
    slug: "prepare-preview",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "prepare-preview:face:default",
        catalogId: "prepare-preview",
        cost: { kind: "reserve", amount: 0 },
        abilities: [
          {
            id: "preparePreview-a1",
            kind: "static",
            staticKind: "intrinsic",
            text: "Prepare X",
            keyword: { name: "prepare", value: { kind: "variable", symbol: "X" } },
            variables: [{ kind: "chosen", symbol: "X", minimum: 30, maximum: 40 }],
          },
          {
            id: "preparePreview-a2",
            kind: "static",
            staticKind: "intrinsic",
            text: "Prepare 1",
            keyword: { name: "prepare", value: 1 },
          },
          {
            id: "preparePreview-a3",
            kind: "card-resolution",
            text: "Choose a prepared or ordinary mode.",
            modes: {
              declared: "stack-entry",
              choose: { kind: "exactly", amount: 1 },
              modes: [
                {
                  id: "plain",
                  text: "Do nothing",
                  condition: {
                    kind: "not",
                    condition: { kind: "activation-state", state: "prepared" },
                  },
                  effect: { kind: "no-op" },
                },
                {
                  id: "prepared",
                  text: "Put Y counters on a champion",
                  condition: { kind: "activation-state", state: "prepared" },
                  variables: [{ kind: "chosen", symbol: "Y", minimum: 33, maximum: 40 }],
                  targets: [
                    {
                      id: "champion",
                      kind: "target",
                      declared: "announcement",
                      chooser: "controller",
                      count: { kind: "exactly", amount: 1 },
                      candidates: {
                        kind: "object",
                        zones: ["field"],
                        player: "each-opponent",
                        filter: { kind: "type", oneOf: ["CHAMPION"] },
                      },
                    },
                  ],
                  effect: {
                    kind: "add-counter",
                    subject: { kind: "bound", binding: "champion" },
                    counter: { named: "prepared" },
                    amount: { kind: "variable", symbol: "Y" },
                  },
                },
              ],
            },
            effect: { kind: "no-op" },
          },
        ],
      },
    },
  };
  let game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion: spiritOfFire, zones: { hand: [card] } },
    playerTwo: { id: "p2", champion: spiritOfFire },
  });
  const champion = game.player("p1").card(spiritOfFire).objectId;
  const target = game.player("p2").card(spiritOfFire).objectId;
  game = GrandArchiveTestEngine.fromState(
    game.program,
    new GrandArchiveTransactionKernel().transact(game.state, [
      { type: "counter-changed", objectId: champion, counter: "preparation", delta: 40 },
    ]).state,
  );
  const command: Command = { move: "activate-card", cardId: game.player("p1").card(card).objectId };
  const preview = (prepareSelection?: readonly number[], draft: Command = command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command: draft,
      ...(prepareSelection !== undefined ? { prepareSelection } : {}),
    });
  const full: Command = {
    ...command,
    variables: { X: 32, Y: 33 },
    modeIds: ["prepared"],
    targets: { champion: [target] },
  };
  return { game, command, full, preview, champion, target };
}

describe("native Prepare declarations", () => {
  it("chooses multiple Prepare costs in order before their variables, modes and targets", () => {
    const { game, command, full, preview, champion, target } = fixture();
    const before = structuredClone(game.state);
    expect(preview()).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "prepare", minimum: 0, maximum: 2 }],
    });
    expect(preview([1, 0])).toMatchObject({
      status: "incomplete",
      steps: [
        { kind: "prepare", value: ["1", "0"] },
        { kind: "number", symbol: "X", minimum: 30 },
      ],
    });
    expect(preview([1, 0], { ...command, variables: { X: 32 } }).steps.at(-1)).toMatchObject({
      kind: "modes",
      options: [{ id: "prepared" }],
    });
    const ready = preview([1, 0], full);
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.command.prepareAbilityIndexes).toEqual([1, 0]);
    expect(game.state).toEqual(before);
    const restored = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    const result = restored.player("p1").execute(ready.command);
    expect(
      result.events
        .filter((event) => event.type === "counter-changed" && event.counter === "preparation")
        .map((event) => (event.type === "counter-changed" ? event.delta : 0)),
    ).toEqual([-1, -32]);
    expect(restored.state.objects[champion]!.counters.preparation).toBe(7);
    expect(restored.state.stack.at(-1)?.activationStates).toContain("prepared");
    restored.player("p1").pass();
    restored.player("p2").pass();
    expect(restored.state.objects[target]!.counters["named:prepared"]).toBe(33);
  });

  it("explicitly declines Prepare and removes inactive variables and targets", () => {
    const { game, full, preview, champion } = fixture();
    expect(preview([]).steps.at(-1)).toMatchObject({ kind: "modes", options: [{ id: "plain" }] });
    const ready = preview([], { ...full, modeIds: ["plain"] });
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    expect(ready.command.prepareAbilityIndexes).toBeUndefined();
    expect(ready.ignoredInputIds).toEqual(
      expect.arrayContaining(["variable:X", "variable:Y", "target:champion"]),
    );
    game.player("p1").execute(ready.command);
    expect(game.state.objects[champion]!.counters.preparation).toBe(40);
    expect(game.state.stack.at(-1)?.activationStates ?? []).not.toContain("prepared");
  });

  it("rejects duplicate, inactive and unaffordable Prepare costs without mutation", () => {
    const { game, full, preview } = fixture();
    const before = structuredClone(game.state);
    for (const indexes of [[0, 0], [2], [-1], [0.5]])
      expect(preview(indexes, full).status).toBe("invalid");
    expect(preview([0, 1], { ...full, variables: { X: 40, Y: 33 } }).status).toBe("invalid");
    game
      .player("p1")
      .expectFailure({ ...full, prepareAbilityIndexes: [0, 1], variables: { X: 40, Y: 33 } });
    expect(game.state).toEqual(before);
  });
});
