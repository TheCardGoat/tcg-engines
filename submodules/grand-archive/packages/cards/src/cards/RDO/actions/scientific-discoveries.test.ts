import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { jewelOfEnlightenment } from "../../DOA/items/jewel-of-enlightenment.ts";
import { scientificDiscoveries } from "./scientific-discoveries.ts";

/** @covers AiijXxCapd-a1 */
for (const n of [0, 1, 2, 3])
  for (const accept of [true, false])
    it(`glimpses before paying two enlighten for a memory draw, counters=${n}, accept=${accept}`, () => {
      const setup = entryConditionResponse("enlighten", {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: "enlighten",
        amount: n,
      });
      const { game, p, object, pay } = cardScenario(scientificDiscoveries, {
        reserve: 1,
        zones: { hand: [scientificDiscoveries, setup], "main-deck": copies(6) },
      });
      const hero = p.zone("field")[0]!;
      p.activate(setup);
      passEffectsStack(game);
      p.activate(scientificDiscoveries, { reservePayment: pay(1) });
      passEffectsStack(game);
      expect(object(hero).counters.enlighten ?? 0).toBe(n);
      const deck = reorderGlimpse(game, p.id, 3);
      if (n >= 2 || game.state.decision) {
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      const paid = n >= 2 && accept;
      expect(object(hero).counters.enlighten ?? 0).toBe(n - (paid ? 2 : 0));
      expect(object(deck[0]!).zone).toBe(paid ? "memory" : "main-deck");
      expect(p.zone("main-deck")).toEqual(deck.slice(Number(paid)));
    });

for (const amount of [0, 1, 2, 3])
  for (const accept of amount >= 2 ? [false, true] : [false]) {
    it(`glimpses before paying two enlighten, then draws into memory only if paid (have=${amount}, accept=${accept})`, () => {
      const champion = createClassBonusTestChampion(
        scientificDiscoveries,
        false,
        "activation-discount",
      );
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            field: Array.from({ length: amount }, () => jewelOfEnlightenment),
            hand: [scientificDiscoveries, woodlandSquirrels],
            "main-deck": glimpseDeck(),
          },
        },
        playerTwo: { champion },
      });
      const owner = game.player("player-one"),
        hero = owner.card(champion);
      for (const jewel of owner.cards(jewelOfEnlightenment, { zone: "field" })) {
        owner.activateAbility(jewel, "AKA19OwaCh-a1");
        passEffectsStack(game);
      }
      const payment = owner.card(woodlandSquirrels, { zone: "hand" });
      owner.activate(scientificDiscoveries, {
        reservePayment: [{ kind: "card", cardId: payment.objectId }],
      });
      passEffectsStack(game);
      expect(game.state.objects[hero.objectId]!.counters.enlighten ?? 0).toBe(amount);
      const order = arrangeGlimpse(game, owner.id, 3);
      passEffectsStack(game);
      expect(owner.zone("memory")).toEqual([payment]);
      if (amount >= 2) {
        game = restoreImbuedEntry(game);
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      const p = game.player(owner.id);
      expect(game.state.objects[hero.objectId]!.counters.enlighten ?? 0).toBe(
        accept ? amount - 2 : amount,
      );
      expect(p.zone("memory")).toEqual(accept ? [payment, order[0]] : [payment]);
      expect(p.zone("main-deck")).toEqual(accept ? order.slice(1) : order);
      expect(p.zone("hand")).toHaveLength(0);
      expect(game.state.decision).toBeFalsy();
      expect(game.state.stack).toHaveLength(0);
    });
  }
