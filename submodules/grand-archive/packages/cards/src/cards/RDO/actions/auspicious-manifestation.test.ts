import { transformFabled } from "../../../testing/fatestone-transform.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { fabledEmeraldFatestone } from "../../HVN/items/fabled-emerald-fatestone.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fabledSapphireFatestone } from "../../HVN/items/fabled-sapphire-fatestone.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { auspiciousManifestation } from "./auspicious-manifestation.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  passEffectsStack,
  answerDecision,
  currentDecision,
  advanceToPhase,
} from "../../../testing/decisions.ts";

/** @covers vZH2xr4yq2-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const quests of [0, 4, 5, 6])
      it(`${actor}: hand ability, bonus=${bonus}, quest counters=${quests}`, () => {
        const champion = lineageTestChampion(bonus ? "Guo Jia" : "Other", 0);
        const setup = entryConditionResponse(`manifestation-${quests}`, {
          kind: "add-counter",
          subject: { kind: "champion", player: "controller" },
          counter: { named: "quest" },
          amount: quests,
        });
        const owner = {
          champion,
          zones: {
            hand: [setup, auspiciousManifestation, woodlandSquirrels, woodlandSquirrels],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        };
        const opponent = { champion: lineageTestChampion("Opponent", 0) };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : opponent) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : opponent) },
        });
        let p = game.player(actor);
        p.activate(setup);
        passEffectsStack(game);
        const hero = p.card(champion).objectId;
        const source = p.card(auspiciousManifestation).objectId;
        const top = game.state.zones[p.id]["main-deck"][0];
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
        const before = structuredClone(game.state);
        expect(() =>
          p.activateAbility(auspiciousManifestation, "vZH2xr4yq2-a2", {
            reservePayment: payment.slice(0, 1),
          }),
        ).toThrow();
        expect(game.state).toEqual(before);
        if (!bonus) {
          expect(() =>
            p.activateAbility(auspiciousManifestation, "vZH2xr4yq2-a2", {
              reservePayment: payment,
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.activateAbility(auspiciousManifestation, "vZH2xr4yq2-a2", { reservePayment: payment });
        expect(game.state.objects[source]?.zone).toBe("graveyard");
        expect(game.state.zones[p.id].memory).toHaveLength(2);
        expect(game.state.zones[p.id].hand).toHaveLength(0);
        expect(game.state.objects[hero]?.counters["named:quest"] ?? 0).toBe(quests);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            serializeGrandArchiveMatchSnapshot(game.state),
          ),
        );
        p = game.player(actor);
        passEffectsStack(game);
        expect(game.state.zones[p.id].hand).toEqual([top]);
        expect(game.state.zones[p.id]["main-deck"]).toHaveLength(1);
        expect(game.state.objects[hero]?.counters["named:quest"]).toBe(
          quests <= 5 ? quests + 1 : quests,
        );
        expect(game.state.objects[source]?.zone).toBe("graveyard");
        expect(() =>
          p.activateAbility(auspiciousManifestation, "vZH2xr4yq2-a2", { reservePayment: [] }),
        ).toThrow();
        expect(game.state.stack).toHaveLength(0);
        expect(game.state.decision).toBeNull();
      });

/** @covers vZH2xr4yq2-a1 */
for (const name of ["Guo Jia", "Other"])
  it(`banishes a controlled Shenju until the beginning of the next end phase, ${name}`, () => {
    const fixture = cardScenario(auspiciousManifestation, {
      name,
      reserve: 11,
      zones: {
        field: [fabledSapphireFatestone, giantTortoise, fabledEmeraldFatestone],
        hand: [...copies(9, whirlwindThreads), auspiciousManifestation],
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const { p, game, object, pay } = fixture;
    const ally = transformFabled(fixture, fabledSapphireFatestone, 9);
    p.activate(auspiciousManifestation, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (name === "Guo Jia" && currentDecision(game)?.kind === "resolve-effect-choice") {
      for (const invalid of [p.card(giantTortoise), p.card(fabledEmeraldFatestone)])
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [ally.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(ally).zone).toBe(name === "Guo Jia" ? "banishment" : "field");
    advanceToPhase(game, p.id, "end");
    expect(object(ally).zone).toBe(name === "Guo Jia" ? "banishment" : "field");
    passEffectsStack(game);
    expect(object(ally).zone).toBe("field");
    expect(object(ally).face).toBe("transformed");
    expect(game.state.delayedTriggers).toHaveLength(0);
  });
