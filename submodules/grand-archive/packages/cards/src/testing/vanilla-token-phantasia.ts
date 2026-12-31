import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { expect, it } from "vitest";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { disenchant } from "../cards/P25/actions/disenchant.ts";
import { createClassBonusTestChampion } from "./class-bonus-test-champion.ts";
import { passEffectsStack } from "./decisions.ts";

export function proveVanillaTokenPhantasia(
  card: GrandArchiveCard<GrandArchiveAbilityDefinition, "token-representation">,
) {
  it("is a legal Phantasia target and ceases when destroyed instead of becoming a graveyard card", () => {
    const champion = createClassBonusTestChampion(disenchant, true, "activation-discount");
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { hand: [disenchant, woodlandSquirrels, woodlandSquirrels] } },
      playerTwo: { champion, zones: { field: [card] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      token = q.card(card);
    p.activate(disenchant, {
      targets: { "target-1": [token.objectId] },
      reservePayment: p
        .cards(woodlandSquirrels)
        .map((ref) => ({ kind: "card", cardId: ref.objectId })),
    });
    expect(game.state.objects[token.objectId]?.zone).toBe("field");
    expect(game.state.objects[token.objectId]?.isToken).toBe(true);
    passEffectsStack(game);
    expect(game.state.objects[token.objectId]).toBeUndefined();
    expect(q.zone("graveyard")).toHaveLength(0);
    expect(p.cards(disenchant, { zone: "graveyard" })).toHaveLength(1);
  });
}
