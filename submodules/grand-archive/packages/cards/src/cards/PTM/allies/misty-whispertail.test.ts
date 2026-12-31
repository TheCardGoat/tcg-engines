import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { mistyWhispertail } from "./misty-whispertail.ts";

/** @covers tJAIMX3C4R-a1 */
for (const actor of ["p1", "p2"])
  for (const ephemeral of [false, true])
    for (const damage of [0, 2, 5])
      it(`${actor}: ephemeral=${ephemeral}, champion damage=${damage}`, () => {
        const champion = createClassBonusTestChampion(
          mistyWhispertail,
          false,
          "activation-discount",
        );
        const setup = entryConditionResponse(`misty-setup-${ephemeral}-${damage}`, {
          kind: "sequence",
          effects: [
            {
              kind: "deal-damage",
              source: { kind: "source" },
              recipient: { kind: "champion", player: "controller" },
              amount: damage,
            },
            {
              kind: "set-object-state",
              subject: {
                kind: "each",
                collection: {
                  zones: ["field"],
                  player: "controller",
                  filter: { kind: "name", value: "Misty Whispertail" },
                },
              },
              state: "ephemeral",
              value: ephemeral,
            },
          ],
        });
        const owner = {
          champion,
          zones: {
            field: [mistyWhispertail],
            hand: [setup],
            "main-deck": [woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { "main-deck": [woodlandSquirrels] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          source = p.card(mistyWhispertail),
          hero = p.card(champion);
        p.activate(setup);
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(damage);
        expect(game.state.objects[source.objectId]!.states.has("ephemeral")).toBe(ephemeral);
        const top = p.zone("main-deck")[0]!,
          memory = p.zone("memory"),
          opposingMemory = q.zone("memory");
        p.activateAbility(source, "tJAIMX3C4R-a1");
        expect(game.state.objects[source.objectId]!.zone).toBe(
          ephemeral ? "banishment" : "graveyard",
        );
        expect(game.markedDamage(hero.objectId)).toBe(damage);
        passEffectsStack(game);
        expect(game.markedDamage(hero.objectId)).toBe(ephemeral ? Math.max(0, damage - 3) : damage);
        expect(p.zone("memory").map((c) => c.objectId)).toEqual(
          ephemeral
            ? memory.map((c) => c.objectId)
            : [...memory.map((c) => c.objectId), top.objectId],
        );
        expect(q.zone("memory")).toEqual(opposingMemory);
      });
