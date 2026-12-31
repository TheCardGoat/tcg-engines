import { trivariateDream } from "../../DTR/weapons/trivariate-dream.ts";
import { prudentNock } from "../../P25/actions/prudent-nock.ts";
import { brooksideScout } from "../../PTM/allies/brookside-scout.ts";
import { avatarOfGenbu } from "./avatar-of-genbu.ts";
import { entryConditionResponse, removeAllies } from "../../../testing/entry-condition-response.ts";
import {
  passEffectsStack,
  declareResolvedAttack,
  answerDecision,
} from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { connivingPlans } from "../../P25/actions/conniving-plans.ts";
import { floodborneWarrior } from "./floodborne-warrior.ts";
import { floodborneSwing } from "../attacks/floodborne-swing.ts";
import { liquidation } from "../actions/liquidation.ts";
import { describe, it, expect } from "vitest";
import { ardusFloodborneDeacon } from "./ardus-floodborne-deacon.ts";
import { proveEntryMill } from "../../../testing/entry-mill.ts";

/** @covers EKiMJfgvSI-a1 */
describe("ardus-floodborne-deacon — entry mill", () =>
  proveEntryMill(ardusFloodborneDeacon, 3, "self"));

/** @covers EKiMJfgvSI-a2 */
for (const location of ["mine", "theirs", "absent"])
  it(`multiplies only friendly Deluge abilities on the field, in intent and on the stack, Ardus=${location}`, () => {
    const { p, q, game, stat, pay, object } = cardScenario(floodborneSwing, {
      reserve: 4,
      zones: {
        field: [floodborneWarrior, ...(location === "mine" ? [ardusFloodborneDeacon] : [])],
        hand: [floodborneSwing, connivingPlans],
        graveyard: copies(4, waterBarrier),
        "main-deck": copies(6),
      },
      opponent: {
        field: [floodborneWarrior, ...(location === "theirs" ? [ardusFloodborneDeacon] : [])],
        graveyard: copies(3, waterBarrier),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      swing = p.card(floodborneSwing);
    const count = location === "mine" ? 2 : 1;
    expect(stat(p.card(floodborneWarrior), "power")).toBe(1 + count);
    expect(stat(q.card(floodborneWarrior), "power")).toBe(location === "theirs" ? 3 : 2);
    p.activate(connivingPlans, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(p.zone("graveyard")).toHaveLength(7);
    expect(object(hero).counters.preparation).toBe(count);
    expect(p.zone("memory")).toHaveLength(2 + count);
    p.activate(swing, { reservePayment: pay(2), attackAttackerId: hero.objectId });
    passEffectsStack(game);
    declareResolvedAttack(game, hero.objectId, foe.objectId, "Resolve Floodborne Swing");
    expect(stat(swing, "power")).toBe(1 + 4 * count);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(1 + 4 * count);
  });

for (const timing of ["present", "removed", "added", "removed with target"])
  it(`keeps Liquidation's base and gained targets separate at announcement and resolution, Ardus=${timing}`, () => {
    const enter = entryConditionResponse("put-ardus-onto-field", {
      kind: "move",
      from: "hand",
      subject: {
        kind: "each",
        collection: {
          zones: ["hand"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ALLY"] },
        },
      },
      destination: { zone: "field" },
    });
    const leave = removeAllies();
    const added = timing === "added";
    const { game, p, q, pay } = cardScenario(liquidation, {
      reserve: 2,
      zones: {
        field: added ? [] : [ardusFloodborneDeacon, giantTortoise],
        hand: [liquidation, leave, enter, ...(added ? [ardusFloodborneDeacon] : [])],
        graveyard: copies(10, waterBarrier),
        "main-deck": copies(6),
      },
    });
    const first = q.zone("field")[0]!,
      second = timing === "removed with target" ? p.card(giantTortoise) : p.zone("field")[0]!;
    const base = { "target-1": [first.objectId] };
    const targets = added ? base : { ...base, "b6BFtEqtQM-a1:target-1": [second.objectId] };
    if (!added) {
      const before = game.state;
      expect(() => p.activate(liquidation, { targets: base, reservePayment: pay(2) })).toThrow();
      expect(game.state).toEqual(before);
    }
    if (!added)
      expect(
        game
          .legalCommands(p.id)
          .some(
            ({ command }) =>
              command.move === "activate-card" &&
              command.cardId === p.card(liquidation).objectId &&
              Object.keys(command.targets ?? {}).length === 2,
          ),
      ).toBe(true);
    p.activate(liquidation, { targets, reservePayment: pay(2) });
    const itemId = game.state.stack.at(-1)!.id;
    if (timing !== "present") p.activate(added ? enter : leave);
    const restored = resumeScenario(game);
    passEffectsStack(restored.game);
    expect(
      restored.game.state.eventHistory.some(
        (event) =>
          event.type === "stack-item-fizzled" &&
          event.item.id === itemId &&
          event.reason === "required-target-invalid",
      ),
    ).toBe(added);
    expect(restored.object(first).damage).toBe(added ? 0 : 7);
    expect(restored.object(second).damage).toBe(timing === "present" ? 7 : 0);
    expect(restored.p.cards(liquidation, { zone: "graveyard" })).toHaveLength(1);
    expect(restored.p.cards(ardusFloodborneDeacon, { zone: "field" })).toHaveLength(
      Number(timing === "present" || added),
    );
  });

it("multiplies the printed Deluge bonus and gives both instances of the load trigger their own decision", () => {
  const { game, p, stat, object, pay } = cardScenario(avatarOfGenbu, {
    name: "Guo Jia",
    reserve: 2,
    zones: {
      field: [ardusFloodborneDeacon, avatarOfGenbu, trivariateDream],
      hand: [brooksideScout],
      graveyard: [...copies(12, giantTortoise), prudentNock],
    },
  });
  const avatar = p.card(avatarOfGenbu),
    arrow = p.card(prudentNock);
  expect([stat(avatar, "power"), stat(avatar, "life")]).toEqual([5, 8]);
  p.activate(brooksideScout, { reservePayment: pay(2) });
  passEffectsStack(game);
  if (game.state.decision?.kind === "order-triggered-abilities") {
    expect(game.state.decision.pendingTriggerIds).toHaveLength(2);
    answerDecision(game, "order-triggered-abilities", game.state.decision.pendingTriggerIds);
    passEffectsStack(game);
  }
  answerDecision(game, "resolve-optional-effect", false);
  passEffectsStack(game);
  expect(object(arrow).zone).toBe("graveyard");
  answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", [arrow.objectId]);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", [p.card(trivariateDream).objectId]);
  passEffectsStack(game);
  expect(object(arrow).zone).toBe("loaded");
  expect(object(arrow).hostId).toBe(p.card(trivariateDream).objectId);
  expect(game.state.stack).toHaveLength(0);
});
