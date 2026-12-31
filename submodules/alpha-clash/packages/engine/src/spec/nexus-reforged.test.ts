import { expect, it } from "vite-plus/test";
import { hawk, action, clashCard } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { previewResourceCost } from "../commands.ts";
import { keywordValue } from "../index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  staged,
  red,
  green,
  blue,
  white,
  resolve,
  roundTrip,
  triggers,
  spent,
} from "./nexus-helpers.ts";
const world = staged(191),
  source = staged(198),
  city = staged(146),
  flames = staged(148);
const ally = clashCard({
  id: "ally",
  name: "Ally",
  colors: ["red"],
  attack: 3,
  defense: 3,
  cost: { total: 3, pips: { red: 2 } },
  affiliation: "alpha",
});
const hit = action({
  id: "hit",
  name: "Hit",
  colors: [],
  subtype: "basic",
  cost: { total: 0 },
  effects: [
    {
      type: "dealDamage",
      amount: 2,
      damageType: "non-clash",
      target: { type: "card", zones: ["clash"], cardTypes: ["clash"] },
    },
  ],
});
const definitions = [...stagedCardData, ally, hit];
it.each([0, 1, 2, 3])(
  "191 reveals the chosen hand, then draws exactly the number discarded (grounds=%i)",
  (count) => {
    const grounds = [city, flames, staged(109)].slice(0, count);
    let g = Spec.fromFixture({
      definitions,
      playerOne: {
        hand: [world, hit],
        clash: [ally],
        resource: [red, red, green, green],
        deck: [red, green, blue],
      },
      playerTwo: { hand: [...grounds, white, red, blue], clash: [ally] },
    });
    g.playerOne.play(world);
    triggers(g);
    expect(
      g.state.moveLog.filter((m) => m.type === "effect.revealHand" && m.playerId === "player-two"),
    ).toHaveLength(1);
    if (!count) {
      expect(g.state.pendingChoices[0]?.playerId).toBe("player-two");
      resolve(g, g.playerTwo.hand(blue).instanceId);
      g = roundTrip(g);
      resolve(g, g.playerTwo.hand(white).instanceId);
      triggers(g);
      expect(g.playerTwo.hand(red)).toBeDefined();
    } else for (const card of grounds) expect(g.playerTwo.zone(card)).toBe("oblivion");
    expect(g.playerOne.handCount()).toBe(1 + (count || 2));
    expect(g.playerTwo.handCount()).toBe(count ? 3 : 1);
    expect(g.playerOne.atk(ally)).toBe(4);
    expect(g.playerTwo.atk(ally)).toBe(3);
    expect(keywordValue(g.state, g.playerOne.at(ally, "clash").instanceId, "brutal")).toBe(1);
    g.playerOne.play(hit);
    triggers(g);
    expect(g.playerOne.dfn(ally)).toBe(4);
    expect(g.playerTwo.dfn(ally)).toBe(1);
  },
);
function fixture(n: number) {
  return Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [source, ally, hit],
      resource: [
        blue,
        blue,
        ...Array.from({ length: 2 - n }, () => red),
        ...Array.from({ length: n + 1 }, () => blue),
      ],
      deck: [white],
    },
  });
}
it.each([0, 1, 2])(
  "198 permits %i blue substitutions, never charges generic blue and consumes the offer",
  (n) => {
    let g = fixture(n);
    g.playerOne.play(source);
    triggers(g);
    expect(g.playerOne.hand(white)).toBeDefined();
    const a = g.playerOne;
    const health = a.health(),
      cardId = a.hand(ally).instanceId;
    const base = { type: "playCard", playerId: "player-one", cardId } as const;
    expect(g.fail({ ...base, substitutePips: ["red"] })).toMatch(/substitution/);
    a.activate(source, 1);
    triggers(g);
    expect(a.zone(source)).toBe("banished");
    expect(g.fail({ ...base, substitutePips: ["red", "red", "red"] })).toMatch(/specific/);
    expect(g.fail({ ...base, substitutePips: ["blue"] })).toMatch(/specific/);
    a.play(hit);
    triggers(g);
    g = roundTrip(g);
    const cmd = {
      ...base,
      ...(n ? { substitutePips: Array.from({ length: n }, () => "red" as const) } : {}),
    };
    expect(previewResourceCost(g.state, cmd)).toEqual({
      total: 3,
      pips: { ...(2 - n ? { red: 2 - n } : {}), ...(n ? { blue: n } : {}) },
    });
    expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
      expect.objectContaining(cmd),
    );
    expect(g.playerOne.health()).toBe(health);
    g.run(cmd);
    triggers(g);
    expect(g.playerOne.zone(ally)).toBe("clash");
    expect(spent(g)).toHaveLength(5);
    expect(g.playerOne.health()).toBe(health - n);
    expect(g.state.nextClashPipSubstitution?.["player-one"]).toBeUndefined();
  },
);
it("198 expires unused at turn end", () => {
  const g = fixture(2);
  g.playerOne.play(source);
  triggers(g);
  g.playerOne.activate(source, 1);
  triggers(g);
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.nextClashPipSubstitution).toEqual({});
});
