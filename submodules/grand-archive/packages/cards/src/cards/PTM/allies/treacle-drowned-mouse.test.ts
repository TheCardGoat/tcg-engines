import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { mistyWhispertail } from "./misty-whispertail.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, expect, it } from "vitest";
import { treacleDrownedMouse } from "./treacle-drowned-mouse.ts";
import { proveEphemeralStealth } from "../../../testing/ephemeral-stealth.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";

/** @covers 6emPe9OEUn-a1 @covers 6emPe9OEUn-a3 */
describe("treacle-drowned-mouse — ephemeral Stealth", () => {
  proveEphemeralStealth(treacleDrownedMouse, 2, true);
});

/** @covers 6emPe9OEUn-a3 */
for (const matching of [false, true])
  it(`Treacle Ephemerate requires Alice and a separate valid hand discard, Alice=${matching}`, () => {
    const champion = enableAllTestElements(lineageTestChampion(matching ? "Alice" : "Other", 0));
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [sparkAlight, woodlandSquirrels, woodlandSquirrels],
          graveyard: [treacleDrownedMouse, sparkAlight],
        },
      },
      playerTwo: { champion, zones: { hand: [sparkAlight] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      source = p.card(treacleDrownedMouse),
      discard = p.card(sparkAlight, { zone: "hand" });
    const reservePayment = p
      .cards(woodlandSquirrels)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const before = game.state;
    for (const invalid of [
      [],
      [q.card(sparkAlight).objectId],
      [p.card(sparkAlight, { zone: "graveyard" }).objectId],
      [discard.objectId, discard.objectId],
      [reservePayment[0]!.cardId],
    ]) {
      expect(() =>
        p.activate(source, {
          activationMethod: "ephemerate",
          reservePayment,
          costSelections: [invalid],
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    const activate = () =>
      p.activate(source, {
        activationMethod: "ephemerate",
        reservePayment,
        costSelections: [[discard.objectId]],
      });
    if (!matching) {
      expect(activate).toThrow();
      expect(game.state).toEqual(before);
    } else {
      activate();
      expect(game.state.objects[discard.objectId]!.zone).toBe("graveyard");
      expect(p.zone("memory")).toHaveLength(2);
      passEffectsStack(game);
      expect(game.state.objects[source.objectId]!.zone).toBe("field");
      expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(true);
    }
  });

/** @covers 6emPe9OEUn-a2 */
for (const bonus of [true, false])
  for (const extra of [0, 1, 2])
    it(`recovers for friendly Specter allies including Treacle, Alice=${bonus}, other Specters=${extra}`, () => {
      const { game, p, object, pay } = cardScenario(treacleDrownedMouse, {
        name: bonus ? "Alice" : "Other",
        reserve: 3,
        zones: {
          field: [treacleDrownedMouse, giantTortoise, ...copies(extra, mistyWhispertail)],
          hand: [nascentBlast],
          "main-deck": copies(5),
        },
        opponent: { field: [mistyWhispertail], "main-deck": copies(5) },
      });
      const hero = p.zone("field")[0]!;
      p.activate(nascentBlast, {
        targets: { "target-1": [hero.objectId] },
        reservePayment: pay(3),
      });
      passEffectsStack(game);
      expect(object(hero).damage).toBe(3);
      advanceToPhase(game, p.id, "recollection", game.state.turn.number);
      passEffectsStack(game);
      expect(object(hero).damage).toBe(bonus ? 2 - extra : 3);
    });
