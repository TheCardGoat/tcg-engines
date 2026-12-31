import {
  classicalOpening,
  fireball,
  spiritOfFire,
  woodlandSquirrels,
} from "@tcg/grand-archive-cards";
import type { GrandArchiveCard, GrandArchiveExecutableAbility } from "@tcg/grand-archive-types";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "../testing/test-engine.ts";
import { GrandArchiveTransactionKernel } from "../kernel/kernel.ts";
import { listGrandArchiveLegalCommands } from "./legal-commands.ts";
import {
  listGrandArchiveCardActivationOrigins,
  previewGrandArchiveCardActivation,
} from "./card-activation-preview.ts";
import type { GrandArchiveCommand } from "./commands.ts";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "../snapshot/snapshot.ts";

type Card = GrandArchiveCard<GrandArchiveExecutableAbility>;
type Command = Extract<GrandArchiveCommand, { move: "activate-card" }>;
function fixture(commandAttack = true, withVariable = true) {
  if (
    classicalOpening.layout.kind !== "single-faced" ||
    woodlandSquirrels.layout.kind !== "single-faced" ||
    fireball.layout.kind !== "single-faced"
  )
    throw new Error("Expected fixture faces");
  const abilities: GrandArchiveExecutableAbility[] = [];
  if (commandAttack)
    abilities.push({
      id: "native-command-a1",
      kind: "static",
      staticKind: "intrinsic",
      text: "Command Chessman",
      keyword: { name: "command", subtype: "Chessman" },
    });
  abilities.push({
    id: "nativeAttack-a1",
    kind: "card-resolution",
    text: "Choose X.",
    ...(withVariable
      ? { variables: [{ kind: "chosen" as const, symbol: "X" as const, minimum: 30, maximum: 40 }] }
      : {}),
    effect: { kind: "no-op" },
  });
  const attack: Card = {
    ...classicalOpening,
    canonicalId: "native-attack",
    slug: "native-attack",
    layout: {
      kind: "single-faced",
      face: {
        ...classicalOpening.layout.face,
        id: "native-attack:face:default",
        catalogId: "native-attack",
        cost: { kind: "reserve", amount: 0 },
        abilities,
      },
    },
  };
  const ally: Card = {
    ...woodlandSquirrels,
    canonicalId: "native-chessman",
    slug: "native-chessman",
    layout: {
      kind: "single-faced",
      face: {
        ...woodlandSquirrels.layout.face,
        id: "native-chessman:face:default",
        catalogId: "native-chessman",
        typeLine: { ...woodlandSquirrels.layout.face.typeLine, subtypes: ["CHESSMAN"] },
        stats: { power: 0, life: 5 },
        abilities: [],
      },
    },
  };
  const source: Card = {
    ...fireball,
    canonicalId: "native-free-command",
    slug: "native-free-command",
    layout: {
      kind: "single-faced",
      face: {
        ...fireball.layout.face,
        id: "native-free-command:face:default",
        catalogId: "native-free-command",
        cost: { kind: "reserve", amount: 0 },
        abilities: [
          {
            id: "native-free-command-a1",
            kind: "card-resolution",
            text: "Activate the attack without paying costs.",
            effect: {
              kind: "activate-card",
              payCosts: false,
              subject: {
                kind: "each",
                collection: {
                  zones: ["hand"],
                  player: "controller",
                  filter: { kind: "canonical-id", value: attack.canonicalId },
                },
              },
            },
          },
        ],
      },
    },
  };
  let game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: { hand: [attack, source], field: [ally, ally, ally, woodlandSquirrels] },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [ally], hand: [attack] } },
  });
  const units = game
    .player("p1")
    .cards(ally, { zone: "field" })
    .map((card) => card.objectId);
  game = GrandArchiveTestEngine.fromState(
    game.program,
    new GrandArchiveTransactionKernel().transact(game.state, [
      { type: "object-state-changed", objectId: units[2]!, state: "rested", value: true },
    ]).state,
  );
  const command: Command = {
    move: "activate-card",
    cardId: game.player("p1").card(attack, { zone: "hand" }).objectId,
  };
  const preview = (draft: Command) =>
    previewGrandArchiveCardActivation(game.program, game.state, {
      playerId: game.player("p1").id,
      expectedStateVersion: game.state.stateVersion,
      command: draft,
    });
  return { game, attack, ally, source, units, command, preview };
}

describe("native attack unit declarations", () => {
  it("discovers a Command above the bot ceiling, selects a zero-power ally and rests only that unit", () => {
    const { game, command, units, preview } = fixture();
    const before = structuredClone(game.state);
    expect(
      listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
        (entry) =>
          entry.command.move === "activate-card" && entry.command.cardId === command.cardId,
      ),
    ).toBe(false);
    expect(
      listGrandArchiveCardActivationOrigins(game.program, game.state, game.player("p1").id),
    ).toContainEqual(expect.objectContaining({ command }));
    expect(preview(command)).toMatchObject({
      status: "incomplete",
      steps: [{ kind: "attack-unit", candidateIds: units.slice(0, 2) }],
    });
    const selected = { ...command, attackAttackerId: units[1]! };
    expect(preview(selected)).toMatchObject({
      status: "incomplete",
      steps: [
        { kind: "attack-unit", status: "complete" },
        { kind: "number", minimum: 30 },
      ],
    });
    const ready = preview({ ...selected, variables: { X: 32 } });
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error("Expected ready attack");
    game.player("p1").execute(ready.command);
    expect(game.state.objects[units[1]!]!.states.has("rested")).toBe(true);
    expect(game.state.objects[units[0]!]!.states.has("rested")).toBe(false);
    expect(
      game.state.objects[game.player("p1").card(spiritOfFire).objectId]!.states.has("rested"),
    ).toBe(false);
    game.player("p1").pass();
    game.player("p2").pass();
    expect(game.state.decision).toMatchObject({
      kind: "declare-resolved-attack",
      attackerCandidates: [units[1]],
    });
  });

  it("rejects rested, wrong-subtype and opposing Command units without changing state", () => {
    const { game, command, units, preview, ally } = fixture();
    const before = structuredClone(game.state);
    const invalidUnits = [
      units[2]!,
      game.player("p1").card(woodlandSquirrels, { zone: "field" }).objectId,
      game.player("p2").card(ally, { zone: "field" }).objectId,
    ];
    for (const id of invalidUnits) {
      const draft = { ...command, attackAttackerId: id, variables: { X: 32 } };
      expect(preview(draft).status).toBe("invalid");
      game.player("p1").expectFailure(draft);
      expect(game.state).toEqual(before);
    }
  });

  it("offers only the champion for an ordinary attack and rejects forged or rested units atomically", () => {
    const { game, command, units, preview } = fixture(false);
    const champion = game.player("p1").card(spiritOfFire).objectId;
    expect(preview(command)).toMatchObject({
      status: "incomplete",
      steps: [{ candidateIds: [champion] }],
    });
    const before = structuredClone(game.state);
    for (const id of units) {
      expect(preview({ ...command, attackAttackerId: id, variables: { X: 32 } }).status).toBe(
        "invalid",
      );
      game.player("p1").expectFailure({ ...command, attackAttackerId: id, variables: { X: 32 } });
      expect(game.state).toEqual(before);
    }
    expect(preview({ ...command, attackAttackerId: champion, variables: { X: 32 } }).status).toBe(
      "ready",
    );
  });

  it.each([0, 2])(
    "a cost-waived Command can use ally %s without changing its rested state after restore",
    (index) => {
      let { game, units, source } = fixture(true, false);
      game.player("p1").activate(source);
      game.player("p1").pass();
      game.player("p2").pass();
      expect(game.state.decision).toMatchObject({
        kind: "announce-effect-activation",
        payCosts: false,
      });
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      const decision = game.state.decision!;
      const wasRested = game.state.objects[units[index]!]!.states.has("rested");
      expect(
        listGrandArchiveLegalCommands(game.program, game.state, game.player("p1").id).some(
          (entry) =>
            entry.command.move === "answer-decision" &&
            typeof entry.command.answer === "object" &&
            entry.command.answer !== null &&
            "attackAttackerId" in entry.command.answer &&
            entry.command.answer.attackAttackerId === units[index],
        ),
      ).toBe(true);
      game
        .player("p1")
        .execute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: { attackAttackerId: units[index] },
        });
      expect(game.state.objects[units[index]!]!.states.has("rested")).toBe(wasRested);
      expect(game.state.stack.at(-1)).toMatchObject({
        kind: "card-activation",
        attackAttackerId: units[index],
        paidCostKind: "none",
        activationPayment: [],
      });
      game.player("p1").pass();
      game.player("p2").pass();
      expect(game.state.decision).toMatchObject({
        kind: "declare-resolved-attack",
        attackerCandidates: [units[index]],
      });
    },
  );
});
