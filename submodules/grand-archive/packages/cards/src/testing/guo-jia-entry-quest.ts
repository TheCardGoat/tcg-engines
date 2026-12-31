import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import type { GrandArchiveAbilityDefinition, GrandArchiveAnyCard } from "@tcg/grand-archive-types";
import { spiritOfWind } from "../cards/DOA/champions/spirit-of-wind.ts";
import { silvieWildsWhisperer } from "../cards/DOA/champions/silvie-wilds-whisperer.ts";
import { guoJiaChosenDisciple } from "../cards/HVN/champions/guo-jia-chosen-disciple.ts";
import { windsOfDestiny } from "../cards/HVN/actions/winds-of-destiny.ts";
import { idleThoughts } from "../cards/DOA/actions/idle-thoughts.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { advanceToMain, passEffectsStack } from "./decisions.ts";

export function proveGuoJiaEntryQuest(
  card: GrandArchiveAnyCard<GrandArchiveAbilityDefinition>,
  abilityId: string,
  materialize: boolean,
) {
  for (const actor of ["p1", "p2"])
    for (const bonus of [false, true])
      it(`${actor}: entry and suppression return each add one quest only with Guo Jia=${bonus}`, () => {
        const other = actor === "p1" ? "p2" : "p1";
        let game = GrandArchiveTestEngine.startFixture({
          phase: materialize ? "materialize" : "main",
          playerOne: {
            id: actor,
            champion: spiritOfWind,
            lineage: bonus ? [guoJiaChosenDisciple] : [silvieWildsWhisperer],
            zones: {
              hand: [
                ...(materialize ? [] : [card]),
                windsOfDestiny,
                ...Array.from({ length: 8 }, () => idleThoughts),
              ],
              "material-deck": materialize ? [card] : [],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          },
          playerTwo: {
            id: other,
            champion: spiritOfWind,
            lineage: [guoJiaChosenDisciple],
            zones: {
              field: [card],
              "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
            },
          },
        });
        const champion = game.player(actor).card(spiritOfWind).objectId;
        const opponentChampion = game.player(other).card(spiritOfWind).objectId;
        const quest = () => game.state.objects[champion]!.counters["named:quest"] ?? 0;
        const p = game.player(actor);
        const source = p.card(card).objectId;
        if (materialize) p.materialize(card);
        else
          p.activate(card, {
            reservePayment: p
              .cards(idleThoughts, { zone: "hand" })
              .slice(0, 3)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
        expect(quest()).toBe(0);
        p.pass();
        game.player(other).pass();
        expect(game.state.objects[source]!.zone).toBe("field");
        expect(quest()).toBe(0);
        expect(
          game.state.stack.filter(
            (item) => item.kind === "triggered-ability" && item.ability.id === abilityId,
          ),
        ).toHaveLength(bonus ? 1 : 0);
        game = GrandArchiveTestEngine.fromState(
          game.program,
          restoreGrandArchiveMatchSnapshot(
            game.program,
            JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
          ),
        );
        passEffectsStack(game);
        expect(quest()).toBe(bonus ? 1 : 0);
        expect(game.state.objects[source]!.counters["named:quest"] ?? 0).toBe(0);
        expect(game.state.objects[opponentChampion]!.counters["named:quest"] ?? 0).toBe(0);
        advanceToMain(game, actor);
        const fresh = game.player(actor);
        const wait = game.waitState();
        if (wait.kind === "opportunity" && wait.playerId !== actor)
          game.player(wait.playerId).pass();
        fresh.activate(windsOfDestiny, {
          targets: { "target-1": [source] },
          reservePayment: fresh
            .cards(idleThoughts, { zone: "hand" })
            .slice(0, 3)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
        passEffectsStack(game);
        expect(game.state.objects[source]!.zone).toBe("banishment");
        expect(quest()).toBe(bonus ? 1 : 0);
        advanceToMain(game, other, -1, true);
        expect(game.state.objects[source]!.zone).toBe("field");
        expect(quest()).toBe(bonus ? 2 : 0);
        expect(game.state.objects[opponentChampion]!.counters["named:quest"] ?? 0).toBe(0);
      });
}
