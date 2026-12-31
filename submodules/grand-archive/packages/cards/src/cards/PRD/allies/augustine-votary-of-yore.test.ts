import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { coreFractal } from "../tokens/core-fractal.ts";
import { aethercloakSentinel } from "../../DTR/allies/aethercloak-sentinel.ts";
import { diamondRibbon } from "../../RDO/items/diamond-ribbon.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { augustineVotaryOfYore } from "./augustine-votary-of-yore.ts";
import { it, expect } from "vitest";

/** @covers KdlhoQ1evn-a1 */
for (const borrowed of [true, false])
  for (const item of [trainingSword, combustiblePotion])
    it(`strips before Glimpse and replaces ${item.slug} for its controller on the second rest, borrowed=${borrowed}`, () => {
      const borrow = entryConditionResponse("borrow-for-cascade", {
        kind: "change-control",
        controller: "controller",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "opponent",
            filter: { kind: "type", oneOf: ["WEAPON", "ITEM"] },
          },
        },
      });
      const { p, q, game, object } = cardScenario(augustineVotaryOfYore, {
        zones: { hand: [borrow], field: [augustineVotaryOfYore], "main-deck": copies(6) },
        opponent: { field: [item, diamondRibbon, aethercloakSentinel], "main-deck": copies(6) },
        definitions: [coreFractal],
      });
      const ally = p.card(augustineVotaryOfYore),
        foe = q.card(aethercloakSentinel),
        target = q.card(item);
      const shroud = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(foe)).some(
          (k) => k.name === "spellshroud",
        );
      expect(shroud()).toBe(true);
      p.activateAbility(ally, "KdlhoQ1evn-a1", { targets: { "stripped-object": [foe.objectId] } });
      passEffectsStack(game);
      expect(shroud()).toBe(false);
      expect(reorderGlimpse(game, p.id, 2)).toEqual(p.zone("main-deck"));
      advanceToMain(game, p.id, game.state.turn.number);
      expect(shroud()).toBe(false);
      const destroy = (id: typeof target.objectId) =>
        p.activateAbility(ally, "KdlhoQ1evn-a1", { targets: { "destroyed-object": [id] } });
      for (const ref of [q.card(diamondRibbon), foe]) expect(() => destroy(ref.objectId)).toThrow();
      if (borrowed) {
        p.activate(borrow);
        passEffectsStack(game);
        expect(object(target).controllerId).toBe(p.id);
      }
      destroy(target.objectId);
      resolveEntryTop(game);
      expect(game.state.stack).toHaveLength(0);
      expect(object(target).zone).toBe(item === trainingSword ? "banishment" : "graveyard");
      expect(q.cards(coreFractal, { zone: "field" })).toHaveLength(borrowed ? 0 : 1);
      expect(p.cards(coreFractal, { zone: "field" })).toHaveLength(borrowed ? 1 : 0);
      advanceToMain(game, p.id, game.state.turn.number);
      expect(shroud()).toBe(true);
    });
