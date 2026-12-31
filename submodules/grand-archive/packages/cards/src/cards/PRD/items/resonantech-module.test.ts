import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { songOfReturn } from "../../DOA/actions/song-of-return.ts";
import { musicAficionado } from "../allies/music-aficionado.ts";
import { resonantechModule } from "./resonantech-module.ts";

/** @covers qalnrTTPal-a1 */
for (const actor of ["p1", "p2"])
  for (const own of [0, 1, 2, 3])
    for (const memory of [0, 1])
      it(`${actor}: ${own} controlled Resonators and ${memory} memory`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(resonantechModule, false, "activation-discount"),
        );
        const owner = {
          champion,
          zones: {
            "material-deck": [resonantechModule],
            field: Array.from({ length: own }, () => musicAficionado),
            memory: Array.from({ length: memory }, () => woodlandSquirrels),
          },
        };
        const foe = { champion, zones: { field: [musicAficionado, musicAficionado] } };
        const game = GrandArchiveTestEngine.startFixture({
          phase: "materialize",
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(resonantechModule),
          before = structuredClone(game.state);
        if (own < 2 && memory === 0) {
          expect(() => p.materialize(source)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        p.materialize(source);
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]!.zone).toBe("field");
        expect(p.zone("memory")).toHaveLength(own < 2 ? memory - 1 : memory);
        expect(p.zone("banishment")).toHaveLength(own < 2 ? 1 : 0);
      });

/** @covers qalnrTTPal-a2 */
for (const actor of ["p1", "p2"])
  for (const kind of ["harmony", "melody"] as const)
    for (const expired of [false, true])
      it(`${actor}: next ${kind} costs one less; expired=${expired}`, () => {
        const champion = enableAllTestElements(
            createClassBonusTestChampion(resonantechModule, false, "activation-discount"),
          ),
          card = kind === "harmony" ? empoweringHarmony : songOfReturn,
          cost = kind === "harmony" ? 2 : 3;
        const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
        const owner = {
          champion,
          zones: {
            field: [resonantechModule],
            hand: [card, card, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
            "main-deck": deck,
          },
        };
        const foe = { champion, zones: { "main-deck": deck } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(resonantechModule);
        const pay = (n: number) =>
          p
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const opts = (n: number) => ({
          reservePayment: pay(n),
          ...(kind === "melody" ? { targets: { "target-1": [] } } : {}),
        });
        p.activateAbility(source, "qalnrTTPal-a2");
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        passEffectsStack(game);
        const glimpse = game.state.decision;
        if (glimpse?.kind !== "resolve-glimpse")
          throw new Error(`Expected glimpse, got ${glimpse?.kind}`);
        expect(glimpse.cardIds).toEqual(
          p
            .zone("main-deck")
            .slice(0, 1)
            .map((c) => c.objectId),
        );
        answerDecision(game, "resolve-glimpse", {
          kind: "reorder",
          top: glimpse.cardIds,
          bottom: [],
        });
        passEffectsStack(game);
        if (expired) advanceToMain(game, actor, game.state.turn.number);
        p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
        passEffectsStack(game);
        const first = p.cards(card, { zone: "hand" })[0]!,
          discounted = expired ? cost : cost - 1,
          before = structuredClone(game.state);
        expect(() => p.activate(first, opts(discounted === 0 ? 1 : discounted - 1))).toThrow();
        expect(game.state).toEqual(before);
        p.activate(first, opts(discounted));
        passEffectsStack(game);
        expect(p.zone("memory")).toHaveLength(discounted);
        const next = p.card(card, { zone: "hand" }),
          after = structuredClone(game.state);
        expect(() => p.activate(next, opts(cost - 1))).toThrow();
        expect(game.state).toEqual(after);
        p.activate(next, opts(cost));
        passEffectsStack(game);
        expect(p.zone("memory")).toHaveLength(discounted + cost);
      });
