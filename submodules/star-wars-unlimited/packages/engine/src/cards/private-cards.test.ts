import { getCardBySetCode } from "@tcg/star-wars-unlimited-cards";
import { describe, expect, it } from "vite-plus/test";
import { P1, P2, SwuTestEngine, fixtureCard } from "../testing/index.ts";
import { deckCards } from "../state.ts";
const hmw = (n: number) => getCardBySetCode("HMW_" + String(n).padStart(3, "0"));
const ic = (n: number) => getCardBySetCode("IC27_" + String(n).padStart(3, "0"));
const create = SwuTestEngine.fromFixture;
const enemyBase = (g: SwuTestEngine) => g.playerTwo.cardsIn("base")[0];

const id = (g: SwuTestEngine, c: ReturnType<typeof ic> | string) => g.findCard(c).instanceId;
const order = (g: SwuTestEngine) => deckCards(g.state, P1).map((c) => c.instanceId);
const visible = (g: SwuTestEngine, player: typeof P1 | typeof P2, c: ReturnType<typeof ic>) =>
  g.getProjectedState(player).cards.some((card) => card.definitionId === c.id);
describe("CR 8.26 · choices with hidden information", () => {
  it("a filtered search exposes eight cards privately, limits choices and puts the unchosen cards below the rest", () => {
    const g = create({
      playerOne: {
        resource: 12,
        hand: [hmw(85)],
        deck: [
          hmw(82),
          hmw(116),
          hmw(96),
          hmw(89),
          hmw(93),
          hmw(167),
          hmw(190),
          hmw(270),
          ic(111),
          ic(51),
        ],
      },
    });
    const before = order(g);
    g.playCard(hmw(85));
    const privateChoice = g.getProjectedState(P1).choice;
    expect(privateChoice?.inspected).toEqual(before.slice(0, 8));
    expect(privateChoice?.options.map((o) => o.id)).toEqual([
      id(g, hmw(96)),
      id(g, hmw(190)),
      "skip",
    ]);
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    expect(visible(g, P1, hmw(116))).toBe(true);
    expect(visible(g, P2, hmw(116))).toBe(false);
    expect(visible(g, P1, ic(111))).toBe(false);
    g.expectFailure(() => g.resolveChoice(id(g, ic(111))));
    g.expectFailure(() => g.resolveChoice(id(g, hmw(116))));
    g.resolveChoice(id(g, hmw(190)));
    expect(g.findCard(hmw(190)).zone).toBe("hand");
    expect(order(g).slice(0, 2)).toEqual(before.slice(8));
    expect(new Set(order(g).slice(2))).toEqual(
      new Set(before.slice(0, 8).filter((i) => i !== id(g, hmw(190)))),
    );
    expect(visible(g, P1, hmw(116))).toBe(false);
    expect(g.getProjectedState(P2).publicLog.some((l) => l.message.includes(hmw(190).title))).toBe(
      true,
    );
  });
  it("an unrestricted search requires one card, keeps it private and ignores cards below the search window", () => {
    const g = create({
      playerOne: {
        resource: 7,
        hand: [hmw(101)],
        groundArena: [hmw(89)],
        deck: [hmw(82), hmw(93), hmw(116), ic(51)],
      },
    });
    g.playCard(hmw(101));
    expect(g.findCard(hmw(89)).shield).toBe(1);
    expect(g.expectPendingChoice("Search your deck").options).toHaveLength(3);
    g.expectFailure(() => g.resolveChoice("skip"));
    g.resolveChoice(id(g, hmw(93)));
    expect(order(g)[0]).toBe(id(g, ic(51)));
    expect(g.findCard(hmw(93)).zone).toBe("hand");
    expect(visible(g, P2, hmw(93))).toBe(false);
    expect(g.getProjectedState(P2).publicLog.some((l) => l.message.includes(hmw(93).title))).toBe(
      false,
    );
  });
  it("a search with a required property can miss and still move the window", () => {
    const g = create({
      playerOne: {
        hand: [hmw(85)],
        resource: 8,
        deck: [hmw(96), hmw(82), hmw(116), hmw(89), hmw(93), hmw(167), hmw(190), hmw(270), ic(111)],
      },
    });
    g.playCard(hmw(85));
    g.resolveChoice("skip");
    expect(order(g)[0]).toBe(id(g, ic(111)));
    expect(g.playerOne.cardsIn("hand")).toHaveLength(0);
  });
  it("Anakin limits a full deck search to Darth Vader", () => {
    const g = create({
      activePlayer: P2,
      playerOne: { groundArena: [ic(78)], deck: [hmw(116), hmw(43), ic(67), hmw(82)] },
      playerTwo: { groundArena: [hmw(93)] },
    });
    g.playerTwo.attack(hmw(93), ic(78));
    expect(g.getProjectedState(P2).choice).toBeUndefined();
    expect(g.playerOne.expectPendingChoice("Search your deck").options.map((o) => o.id)).toEqual([
      id(g, hmw(43)),
      id(g, ic(67)),
      "skip",
    ]);
    g.playerOne.resolveChoice(id(g, ic(67)));
    expect(g.findCard(ic(67)).zone).toBe("hand");
  });
  it("looking at another hand only reveals it to the chooser until resolution", () => {
    for (const accept of [true, false]) {
      const g = create({
        playerOne: { resource: 10, hand: [hmw(232)] },
        playerTwo: { hand: [hmw(82), hmw(93)], deck: [ic(51)] },
      });
      g.playCard(hmw(232));
      expect(visible(g, P1, hmw(82))).toBe(false);
      g.resolveChoice("hand");
      expect(visible(g, P1, hmw(82))).toBe(true);
      expect(visible(g, P1, ic(51))).toBe(false);
      expect(g.getProjectedState(P2).choice).toBeUndefined();
      g.resolveChoice(accept ? id(g, hmw(93)) : "skip");
      expect(visible(g, P1, hmw(82))).toBe(false);
      expect(g.findCard(ic(51)).zone).toBe(accept ? "hand" : "deck");
      expect(g.findCard(hmw(93)).zone).toBe(accept ? "discard" : "hand");
    }
  });
  it("the controller must guess before looking, and a wrong guess only permits leaving the top card", () => {
    for (const hit of [true, false]) {
      const g = create({ playerOne: { resource: 8, hand: [ic(188)], deck: [hmw(82), hmw(93)] } });
      g.playCard(ic(188));
      g.expectPendingChoice("Choose a cost");
      expect(visible(g, P1, hmw(82))).toBe(false);
      g.resolveChoice(hit ? "2" : "3");
      expect(visible(g, P1, hmw(82))).toBe(true);
      expect(visible(g, P2, hmw(82))).toBe(false);
      if (!hit) g.expectFailure(() => g.resolveChoice(id(g, hmw(82))));
      g.resolveChoice(hit ? id(g, hmw(82)) : "skip");
      expect(g.findCard(hmw(82)).zone).toBe(hit ? "hand" : "deck");
      expect(g.getProjectedState(P2).publicLog.some((l) => l.message.includes(hmw(82).title))).toBe(
        hit,
      );
    }
  });
  it("R2 can leave or bottom the top card on play and again on attack", () => {
    const g = create({ playerOne: { hand: [ic(186)], resource: 8, deck: [hmw(82), hmw(93)] } });
    g.playCard(ic(186));
    g.resolveChoice(id(g, hmw(82)));
    expect(order(g)).toEqual([id(g, hmw(93)), id(g, hmw(82))]);
    const h = create({ playerOne: { groundArena: [ic(186)], deck: [hmw(82), hmw(93)] } });
    h.attack(ic(186), enemyBase(h));
    h.resolveChoice("skip");
    expect(order(h)[0]).toBe(id(h, hmw(82)));
  });
  it("a paid three-card inspection can be saved before assigning top and bottom positions", () => {
    const g = create({
      playerOne: { groundArena: [ic(49)], resource: 1, deck: [hmw(82), hmw(93), hmw(116), ic(51)] },
    });
    const before = order(g);
    g.attack(ic(49), enemyBase(g));
    g.resolveChoice("yes");
    expect(g.state.players[P1].readyResources).toBe(0);
    expect(g.getProjectedState(P1).choice?.inspected).toEqual(before.slice(0, 3));
    g.resolveChoice("top-" + before[2]);
    const h = SwuTestEngine.fromState(JSON.parse(JSON.stringify(g.state)));
    h.resolveChoice("bottom-" + before[1]);
    h.resolveChoice("top-" + before[0]);
    expect(order(h)).toEqual([before[2], before[0], before[3], before[1]]);
    expect(h.activePlayerId).toBe(P2);
    expect(h.state.combat).toBeUndefined();
  });
  it("Leia exhausts and pays to draw before choosing what to put back", () => {
    const g = create({
      playerOne: { leader: ic(8), resource: 1, hand: [hmw(89)], deck: [hmw(82), hmw(93)] },
    });
    g.activateAbility(ic(8), 0);
    expect(g.findCard(ic(8)).exhausted).toBe(true);
    expect(g.findCard(hmw(82)).zone).toBe("hand");
    g.resolveChoice(id(g, hmw(89)));
    g.resolveChoice("bottom");
    expect(order(g)).toEqual([id(g, hmw(93)), id(g, hmw(89))]);
    expect(g.state.players[P1].readyResources).toBe(0);
  });
});
