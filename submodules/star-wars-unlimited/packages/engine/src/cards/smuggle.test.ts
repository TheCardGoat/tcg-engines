import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard, exhaustedCard } from "../testing/index.ts";
import { effectiveKeywords } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];
import { playPrice } from "../play-cost.ts";
const tech = getCardBySetCode("SHD_248");
const officer = getCardBySetCode("SHD_114");
const starhopper = getCardBySetCode("SHD_111");
const concealed = "hidden-player-two-resource-";
const restored = (g: SwuTestEngine) => SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
describe("SHD 114 · Reveal only the selected resources", () => {
  it("only the controller may rearrange resources, and selection ends that opportunity", () => {
    const g = create({
      playerOne: { resource: 3, hand: [officer] },
      playerTwo: {
        resource: [
          fixtureCard("secret", starhopper),
          fixtureCard("other", hmw(82)),
          fixtureCard("third", ic(189)),
          exhaustedCard("last", hmw(116)),
        ],
        deck: [ic(178)],
      },
    });
    g.playCard(officer);
    g.playerTwo.expectPendingChoice("Rearrange resources before selection?");
    expect(g.getProjectedState(P1).choice).toBeUndefined();
    g.playerTwo.resolveChoice("move-0");
    g.playerTwo.resolveChoice("exchange-3");
    expect(
      g
        .getProjectedState(P2)
        .cards.filter((c) => c.zone === "resource" && c.controller === P2)
        .map((c) => c.instanceId),
    ).toEqual(["last", "other", "third", "secret"]);
    expect(g.findCard("secret").exhausted).toBe(true);
    expect(g.findCard("last").exhausted).toBe(false);
    expect(g.state.players[P2].readyResources).toBe(3);
    const before = JSON.stringify(g.getProjectedState(P1));
    expect(before).not.toContain(starhopper.title);
    expect(before).not.toContain("secret");
    g.playerTwo.resolveChoice("keep");
    const options = g.getProjectedState(P1).choice?.options;
    expect(options).toEqual(
      [0, 1, 2, 3].map((n) => ({
        id: concealed + n,
        label: (n === 3 ? "Exhausted" : "Ready") + " resource " + (n + 1),
      })),
    );
    g.playerOne.expectFailure(() => g.playerOne.resolveChoice("secret"));
    g.playerOne.resolveChoice(concealed + "3");
    g.playerTwo.expectFailure(() => g.playerTwo.resolveChoice("move-1"));
    g.playerOne.expectFailure(() => g.playerOne.resolveChoice(concealed + "3"));
    g.playerOne.resolveChoice(concealed + "0");
    expect(JSON.stringify(g.getProjectedState(P1))).not.toContain(starhopper.title);
    const r = restored(g);
    r.playerOne.resolveChoice(concealed + "1");
    const revealed = r.logEntries("effect.revealResources");
    expect(revealed).toHaveLength(1);
    expect(revealed[0].public).toBe(true);
    for (const card of [starhopper, hmw(116), hmw(82)])
      expect(revealed[0].message).toContain(card.title);
    expect(r.findCard("secret").zone).toBe("discard");
    expect(r.findCard(ic(178))).toMatchObject({ zone: "resource", exhausted: true });
    const projected = r.getProjectedState(P1);
    for (const card of [ic(189), ic(178)])
      expect(JSON.stringify(projected)).not.toContain(card.title);
    expect(
      projected.cards
        .filter((c) => c.controller === P2 && c.zone === "resource")
        .every((c) => c.title === null && c.definitionId === null),
    ).toBe(true);
    expect(r.state.players[P2]).toMatchObject({ resources: 4, readyResources: 3 });
    expect(r.activePlayerId).toBe(P2);
  });
  it("when the resource count is low, replaces all Smuggle cards exhausted, including gained keywords", () => {
    const g = create({
      playerOne: { resource: 2, hand: [officer] },
      playerTwo: {
        groundArena: [tech],
        resource: [ic(189), hmw(116), starhopper],
        deck: [ic(178), hmw(82)],
      },
    });
    g.playerOne.playCard(officer);
    expect(g.playerTwo.cardsIn("discard")).toHaveLength(3);
    expect(g.state.players[P2]).toMatchObject({ resources: 2, readyResources: 0 });
    expect(g.playerTwo.cardsIn("resource").every((c) => c.exhausted)).toBe(true);
    expect(enemyBase(g).damage).toBe(0);
    expect(g.activePlayerId).toBe(P2);
  });
  it("leaves cards without Smuggle in their original orientations", () => {
    const g = create({
      playerOne: { resource: 2, hand: [officer] },
      playerTwo: { resource: [ic(189), exhaustedCard("locked", hmw(116)), tech], deck: [ic(178)] },
    });
    g.playCard(officer);
    g.playerTwo.resolveChoice("keep");
    expect(g.findCard(tech).zone).toBe("discard");
    expect(g.findCard("locked")).toMatchObject({ zone: "resource", exhausted: true });
    expect(g.findCard(ic(189))).toMatchObject({ zone: "resource", exhausted: false });
    expect(g.findCard(ic(178))).toMatchObject({ zone: "resource", exhausted: true });
    expect(g.state.players[P2]).toMatchObject({ resources: 3, readyResources: 1 });
  });
});
describe("SHD 248 · Tech grants a separate Smuggle ability to friendly resources", () => {
  it("the gained price includes the printed aspects and two additional resources", () => {
    const g = create({
      playerOne: {
        groundArena: [tech],
        resource: [ic(189), hmw(82), hmw(116), ic(178), hmw(93), hmw(174)],
        deck: [hmw(270)],
      },
      playerTwo: { resource: [ic(15)] },
    });
    expect(playPrice(g.state, g.findCard(ic(189)))).toMatchObject({
      printed: 4,
      penalties: 2,
      due: 6,
    });
    expect(effectiveKeywords(g.state, g.findCard(ic(15)))).not.toContain("smuggle");
    expect(effectiveKeywords(g.state, g.findCard(ic(189)))).toContain("smuggle");
    g.expectFailure(() =>
      g.playCard(ic(189), { zone: "resource", payment: { smuggleCost: "printed" } }),
    );
    g.playerOne.smuggle(ic(189));
    expect(g.findCard(ic(189))).toMatchObject({ zone: "groundArena", exhausted: true });
    expect(effectiveKeywords(g.state, g.findCard(ic(189)))).not.toContain("smuggle");
    expect(g.findCard(hmw(270))).toMatchObject({ zone: "resource", exhausted: true });
    expect(g.state.players[P1]).toMatchObject({ resources: 6, readyResources: 0 });
  });
  it("can pay either cost even when the deck is empty", () => {
    const g = create({
      playerOne: { groundArena: [tech], resource: [starhopper, ic(178), ic(189), hmw(116)] },
    });
    const alt = restored(g);
    g.playerOne.smuggle(starhopper);
    expect(g.state.players[P1]).toMatchObject({ resources: 3, readyResources: 1 });
    alt.playCard(starhopper, { zone: "resource", payment: { smuggleCost: "granted" } });
    expect(alt.state.players[P1]).toMatchObject({ resources: 3, readyResources: 0 });
    expect(alt.playerOne.cardsIn("base")[0].damage).toBe(0);
  });
  it("rejects the gained price after Tech leaves", () => {
    const g = create({
      activePlayer: P2,
      playerOne: {
        groundArena: [tech],
        resource: [ic(189), hmw(82), hmw(116), ic(178), hmw(174), starhopper],
      },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playerTwo.attack(hmw(93), tech);
    expect(g.findCard(tech).zone).toBe("discard");
    g.playerOne.expectFailure(() => g.playerOne.smuggle(ic(189)));
    g.expectFailure(() =>
      g.playCard(starhopper, { zone: "resource", payment: { smuggleCost: "granted" } }),
    );
    g.playerOne.smuggle(starhopper);
    expect(g.findCard(starhopper).zone).toBe("spaceArena");
  });
});
