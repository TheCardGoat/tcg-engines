import { expect, it } from "vite-plus/test";
import { hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import {
  staged,
  blue,
  white,
  resolve,
  select,
  settle,
  roundTrip,
  triggers,
} from "./nexus-helpers.ts";
const leap = staged(128),
  cyber = staged(129),
  wings = staged(100),
  morph = staged(114),
  am = staged(112);
const definitions = stagedCardData;
const hidden = (card: typeof leap, setOnTurn = 1) => ({ card, faceDown: true, setOnTurn });
const resources = (n: number) => Array.from({ length: n }, () => blue);
it("128 costs one blue less for each ready opposing Clash and modifies only marked enemies", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: {
      hand: [leap],
      resource: resources(5),
      clash: [{ card: am, counters: { bounty: 1 } }],
    },
    playerTwo: {
      clash: [{ card: morph, counters: { bounty: 2 } }, hawk, { card: am, ready: false }],
    },
  });
  const a = g.playerOne,
    b = g.playerTwo;
  const base = b.atk(morph),
    def = b.dfn(morph),
    own = a.dfn(am);
  a.play(leap);
  triggers(g);
  expect(a.instances(blue).filter((c) => c.zone === "resource" && !c.ready)).toHaveLength(3);
  expect(b.atk(morph)).toBe(base - 2);
  expect(b.dfn(morph)).toBe(def - 2);
  expect(effectiveKeywords(g.state, b.at(morph, "clash").instanceId)).toContain("daunting");
  expect(effectiveKeywords(g.state, b.at(hawk, "clash").instanceId)).not.toContain("daunting");
  expect(a.dfn(am)).toBe(own);
});
it.each([true, false])(
  "128 the other player can respond before the turn ends, only after acceptance (%s)",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [{ card: morph, counters: { bounty: 1 } }] },
      playerTwo: { accessory: [hidden(leap)], resource: resources(4) },
    });
    const card = g.playerTwo.at(leap, "accessory");
    const base = g.playerOne.atk(morph);
    g.playerOne.endTurn();
    triggers(g);
    const p = g.state.pendingChoices[0];
    if (p?.kind !== "option") throw Error("Expected Ambush choice");
    expect(p.playerId).toBe("player-two");
    expect(g.playerOne.atk(morph)).toBe(base);
    g = roundTrip(g);
    g.run({
      type: "resolveChoice",
      playerId: p.playerId,
      choiceId: p.id,
      optionId: take ? card.instanceId : "decline",
    });
    if (take) {
      expect(g.state.activePlayer).toBe("player-one");
      expect(g.state.phase.name).toBe("endOfTurn");
      expect(g.state.responseWindow?.openFor).toBe("player-one");
      expect(g.state.cards[card.instanceId]).toMatchObject({ faceDown: false, zone: "standby" });
      expect(
        g.playerTwo.instances(blue).filter((c) => c.zone === "resource" && !c.ready),
      ).toHaveLength(4);
    }
    triggers(g);
    expect(g.state.activePlayer).toBe("player-two");
    expect(g.playerTwo.zone(leap)).toBe(take ? "clash" : "accessory");
    expect(g.playerTwo.faceDown(leap)).toBe(!take);
    expect(g.playerOne.atk(morph)).toBe(base - Number(take));
  },
);
it("128 a rejected payment can still be declined and does not reveal the set card", () => {
  const g = Spec.fromFixture({
    definitions,
    playerTwo: { accessory: [hidden(leap)], resource: resources(4) },
  });
  g.playerOne.endTurn();
  triggers(g);
  const p = g.state.pendingChoices[0];
  expect(
    g.fail({
      type: "resolveChoice",
      choiceId: p.id,
      playerId: p.playerId,
      optionId: g.playerTwo.at(leap, "accessory").instanceId,
    }),
  ).toMatch(/pay|resource/i);
  expect(g.playerTwo.faceDown(leap)).toBe(true);
  resolve(g, "decline");
  triggers(g);
  expect(g.state.activePlayer).toBe("player-two");
});
it("128 no option on the owner's turn or the turn it is set", () => {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: { accessory: [hidden(leap)], resource: resources(5) },
    playerTwo: { accessory: [hidden(leap, 3)], resource: resources(5) },
  });
  g.playerOne.endTurn();
  triggers(g);
  expect(g.state.activePlayer).toBe("player-two");
  expect(g.state.pendingChoices).toHaveLength(0);
});
it.each([true, false])(
  "129 an own attachment can put this into play for U without playing it (%s)",
  (take) => {
    let g = Spec.fromFixture({
      definitions,
      playerOne: { clash: [hawk], accessory: [wings, hidden(cyber)], resource: [blue, white] },
      playerTwo: { clash: [am, staged(124)] },
    });
    g.playerOne.attach(wings, hawk);
    triggers(g);
    g = roundTrip(g);
    resolve(g, take ? "yes" : "no");
    if (take) {
      select(g, "Cost two");
      const t = g.state.pendingChoices[0];
      if (t?.kind !== "target") throw Error("Declare cheap target");
      expect(t.candidates).toEqual([g.playerTwo.at(am, "clash").instanceId]);
      resolve(g, t.candidates[0]);
      triggers(g);
    }
    expect(g.playerOne.zone(cyber)).toBe(take ? "clash" : "accessory");
    expect(g.playerOne.faceDown(cyber)).toBe(!take);
    expect(g.playerTwo.ready(am)).toBe(!take);
    expect(g.playerOne.at(blue, "resource").ready).toBe(!take);
    expect(g.state.cardsPlayedThisTurn["player-one"].clash ?? 0).toBe(0);
  },
);
it("129 can't activate the turn it was set, and enemy attachments are not its condition", () => {
  const g = Spec.fromFixture({
    definitions,
    turnNumber: 3,
    playerOne: { clash: [hawk], accessory: [wings, hidden(cyber, 3)], resource: [blue, white] },
    playerTwo: { accessory: [hidden(cyber)], resource: [blue, white] },
  });
  g.playerOne.attach(wings, hawk);
  triggers(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.faceDown(cyber)).toBe(true);
  expect(g.playerTwo.faceDown(cyber)).toBe(true);
});
it("129 can be played normally and mark only an armed target", () => {
  const g = Spec.fromFixture({
    definitions,
    playerOne: { clash: [morph, am], accessory: [wings], resource: [white] },
    playerTwo: { hand: [cyber], resource: [blue, blue] },
  });
  g.playerOne.attach(wings, morph);
  triggers(g);
  g.playerOne.endTurn();
  triggers(g);
  g.playerTwo.pass();
  g.playerTwo.play(cyber);
  settle(g);
  select(g, "Armed");
  const p = g.state.pendingChoices[0];
  if (p?.kind !== "target") throw Error("Expected armed target");
  expect(p.candidates).toEqual([g.playerOne.at(morph, "clash").instanceId]);
  resolve(g, p.candidates[0]);
  triggers(g);
  expect(g.playerOne.ready(morph)).toBe(false);
  expect(g.playerOne.at(morph, "clash").counters.bounty).toBe(1);
  expect(g.playerOne.at(am, "clash").counters.bounty).toBeUndefined();
});
