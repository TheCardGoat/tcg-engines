import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard } from "../testing/index.ts";

const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;

describe("CR 8.29 · the controller defeats a unique duplicate immediately", () => {
  for (const copy of ["new", "old"]) {
    it("both play and defeat triggers still resolve after losing the " + copy + " copy", () => {
      const g = create({
        playerOne: {
          resource: 13,
          spaceArena: [fixtureCard("old", ic(116))],
          hand: [fixtureCard("new", ic(116))],
          deck: [hmw(116), hmw(93)],
        },
        playerTwo: { spaceArena: [fixtureCard("other", ic(116))] },
      });
      g.playerOne.playCard("new");
      const choice = g.playerOne.expectPendingChoice("Choose a unique copy to defeat");
      expect(choice.options.map((o) => o.id).sort()).toEqual(["new", "old"]);
      expect(g.playerOne.cardsIn("hand")).toHaveLength(0);
      g.playerTwo.expectFailure(() => g.playerTwo.resolveChoice(copy, choice.id));
      g.playerOne.expectFailure(() => g.playerOne.resolveChoice("other"));
      g.playerOne.resolveChoice(copy);
      expect(g.findCard(copy).zone).toBe("discard");
      expect(g.findCard("other").zone).toBe("spaceArena");
      expect(g.playerOne.cardsIn("spaceArena")).toHaveLength(1);
      expect(g.playerOne.expectPendingChoice("Choose the next ability").options).toHaveLength(2);
      g.playerOne.resolveFirstChoice();
      expect(g.playerOne.cardsIn("hand")).toHaveLength(2);
      expect(g.activePlayerId).toBe(P2);
    });
  }
  it("two different printings of the same Grogu count as copies", () => {
    const earlier = getCardBySetCode("SHD_196");
    const g = create({ playerOne: { resource: 11, hand: [ic(154)], groundArena: [earlier] } });
    g.playCard(ic(154));
    g.playerOne.expectPendingChoice("Choose a unique copy to defeat");
    g.playerOne.resolveChoice(g.findCard(earlier).instanceId);
    expect(g.findCard(earlier).zone).toBe("discard");
    expect(g.findCard(ic(154)).zone).toBe("groundArena");
  });
  it("different subtitles and copies in hand, discard, deck or resources are allowed", () => {
    const g = create({
      playerOne: {
        resource: [ic(165), ...Array.from({ length: 16 }, () => hmw(82))],
        hand: [fixtureCard("play", ic(165)), ic(165)],
        deck: [ic(165)],
        discard: [ic(165)],
        groundArena: [ic(82)],
      },
    });
    g.playCard("play");
    g.playerOne.expectPendingChoice("Resolve optional effect?");
    g.playerOne.resolveNo();
    expect(g.playerOne.cardsIn("groundArena")).toHaveLength(2);
    g.expectNoPendingChoices();
  });
  it("Hera as an attachment counts when playing her as a ground unit", () => {
    const hera = getCardBySetCode("JTL_045");
    const g = create({
      playerOne: {
        resource: 12,
        spaceArena: [fixtureCard("ship", hmw(270), { upgrades: [fixtureCard("pilot", hera)] })],
        hand: [fixtureCard("unit", hera)],
      },
    });
    g.playCard("unit");
    g.playerOne.expectPendingChoice("Choose a unique copy to defeat");
    g.resolveChoice("pilot");
    expect(g.findCard("ship").upgrades).toHaveLength(0);
    expect(g.findCard("unit").zone).toBe("groundArena");
    expect(g.findCard("pilot").zone).toBe("discard");
  });
  it("a change of control checks copies before granting Weakness", () => {
    const g = create({
      playerOne: { resource: 16, hand: [hmw(110)], groundArena: [fixtureCard("own", hmw(82))] },
      playerTwo: { groundArena: [fixtureCard("theirs", hmw(82))] },
    });
    g.playCard(hmw(110));
    g.playerOne.resolveYes();
    g.playerOne.expectPendingChoice("Choose a unique copy to defeat");
    expect(g.findCard("theirs").upgrades).toHaveLength(0);
    g.playerOne.resolveChoice("own");
    expect(g.findCard("own").zone).toBe("discard");
    expect(g.findCard("theirs").controller).toBe(P1);
    expect(g.findCard("theirs").upgrades).toHaveLength(2);
  });
});
