import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";
const commend = getCard("ac-ac5-124");
const hero: AcContenderCard = {
  id: "commend-hero",
  name: "Hunter",
  cardType: "contender",
  colors: ["blue"],
  affiliation: "alpha-hunter",
  health: 30,
  attack: 0,
  defense: 0,
};
const red: AcActionCard = {
  id: "commend-red",
  name: "Red",
  cardType: "action",
  subtype: "basic",
  colors: ["red"],
  cost: { total: 0 },
  effects: [],
};
const drawn: AcActionCard = { ...red, id: "commend-drawn", name: "Drawn" };
const spare: AcActionCard = { ...red, id: "commend-spare", name: "Spare" };
const body: AcClashCard = {
  id: "commend-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 1,
  defense: 8,
};
const other: AcClashCard = { ...body, id: "commend-other", name: "Other" };
const idle: AcClashCard = { ...body, id: "commend-idle", name: "Idle" };
const chosen = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const bounce: AcActionCard = {
  ...red,
  id: "commend-bounce",
  name: "Bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target: chosen }],
};
const reenter: AcActionCard = {
  ...bounce,
  id: "commend-reenter",
  name: "Reenter",
  effects: [
    { type: "returnToHand", target: chosen },
    {
      type: "tutor",
      controller: "any",
      target: { type: "card", zones: ["hand"], exactNames: ["Body"] },
      destination: "clash",
    },
  ],
};
const negate: AcActionCard = {
  ...bounce,
  id: "commend-negate",
  name: "Negate",
  effects: [{ type: "negate" }],
};
const protection: AcActionCard = {
  ...bounce,
  id: "commend-protection",
  name: "Protection",
  effects: [{ type: "gainKeyword", target: chosen, keyword: "safeguard", duration: "endOfTurn" }],
};
function fixture(
  options: {
    hero?: AcContenderCard;
    body?: AcClashCard;
    obstruct?: boolean;
    attackClash?: boolean;
    spares?: boolean;
    resource?: AcActionCard;
  } = {},
) {
  const actualHero = options.hero ?? hero;
  const actualBody = options.body ?? body;
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      actualHero,
      red,
      drawn,
      spare,
      actualBody,
      other,
      idle,
      bounce,
      reenter,
      negate,
      protection,
      ...(options.resource ? [options.resource] : []),
    ],
    playerOne: {
      contender: actualHero,
      clash: [actualBody, idle],
      hand: [commend, ...(options.spares === false ? [] : [spare])],
      resource: [options.resource ?? red],
      deck: [drawn, red],
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: other, ready: !options.attackClash }],
      hand: [commend, bounce, reenter, negate, protection, spare],
      resource: [red],
      deck: [drawn, red],
    },
  });
  g.playerOne.attack(
    actualBody,
    options.attackClash ? g.playerTwo.at(other, "clash") : g.playerTwo.contender(),
  );
  g.playerTwo.passRound();
  if (options.obstruct) g.playerTwo.obstruct([other]);
  else g.playerTwo.passRound();
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function discard(g: Spec, card = drawn, player: "player-one" | "player-two" = "player-one") {
  const choice = g.state.pendingChoices[0];
  if (choice.kind !== "target" || !choice.discard) throw new Error("Expected discard selection");
  g.run({
    type: "resolveChoice",
    playerId: player,
    choiceId: choice.id,
    optionId: g.asPlayer(player).at(card, "hand").instanceId,
  });
  settle(g);
}
function buff(g: Spec, target = g.playerOne.at(body, "clash")) {
  g.playerOne.play(commend, target);
  settle(g);
}
it("uses the printed one-red Clash Buff and its Alpha Hunter restriction", () => {
  expect(commend).toMatchObject({
    cardType: "action",
    subtype: "clash-buff",
    cost: { total: 1, pips: { red: 1 } },
  });
  expect(commend.text).toContain("If the target is obstructing");
  expect(commend.printings?.length).toBeGreaterThan(1);
});
it.each(["attacker", "idle", "friendly-contender", "opposing-contender"] as const)(
  "gives only +1/+1 to the %s",
  (kind) => {
    const g = fixture();
    const target =
      kind === "attacker"
        ? g.playerOne.at(body, "clash")
        : kind === "idle"
          ? g.playerOne.at(idle, "clash")
          : kind === "friendly-contender"
            ? g.playerOne.contender()
            : g.playerTwo.contender();
    const before = { attack: g.atk(target), defense: g.dfn(target) };
    buff(g, target);
    expect(g.atk(target)).toBe(before.attack + 1);
    expect(g.dfn(target)).toBe(before.defense + 1);
    expect(g.playerOne.at(drawn, "hand")).toBeDefined();
    expect(g.playerOne.at(commend, "standby")).toBeDefined();
    discard(g);
    expect(g.playerOne.at(drawn, "oblivion")).toBeDefined();
    expect(g.playerOne.at(commend, "oblivion")).toBeDefined();
    expect(g.state.discardedThisTurn["player-one"]).toBe(1);
    expect(g.state.deckOrder["player-one"]).toHaveLength(1);
    expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  },
);
it("gives +2/+2 to an opposing obstructor chosen by the attacker", () => {
  const g = fixture({ obstruct: true });
  const target = g.playerTwo.at(other, "clash");
  buff(g, target);
  expect(g.playerTwo.atk(other)).toBe(3);
  expect(g.playerTwo.dfn(other)).toBe(10);
  discard(g);
});
it("gives only +1/+1 to the original attacked Clash", () => {
  const g = fixture({ attackClash: true });
  buff(g, g.playerTwo.at(other, "clash"));
  expect(g.playerTwo.atk(other)).toBe(2);
  expect(g.playerTwo.dfn(other)).toBe(9);
  discard(g);
});
it("allows the defender to buff its own obstructor", () => {
  const g = fixture({ obstruct: true });
  g.playerOne.passRound();
  g.playerTwo.play(commend, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.playerTwo.atk(other)).toBe(3);
  expect(g.playerTwo.dfn(other)).toBe(10);
  discard(g, drawn, "player-two");
  expect(g.state.clash?.step).toBe("beforeDamage");
});
it("expires both obstructor bonuses at Clash end", () => {
  const g = fixture({ obstruct: true });
  buff(g, g.playerTwo.at(other, "clash"));
  discard(g);
  g.clashToDamage();
  expect(g.playerTwo.atk(other)).toBe(1);
  expect(g.playerTwo.dfn(other)).toBe(8);
});
it("expires the base bonus at Clash end", () => {
  const g = fixture();
  buff(g);
  discard(g);
  g.clashToDamage();
  expect(g.playerOne.atk(body)).toBe(1);
  expect(g.playerOne.dfn(body)).toBe(8);
});
it("draws before discarding and can discard a pre-existing hand card instead", () => {
  const g = fixture();
  buff(g);
  const choice = g.state.pendingChoices[0];
  expect(choice).toMatchObject({ kind: "target" });
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  discard(g, spare);
  expect(g.playerOne.at(drawn, "hand")).toBeDefined();
  expect(g.playerOne.at(spare, "oblivion")).toBeDefined();
});
it("draws and automatically discards the only card when the prior hand was empty", () => {
  const g = fixture({ spares: false });
  buff(g);
  expect(g.state.pendingChoices).toHaveLength(0);
  expect(g.playerOne.at(drawn, "oblivion")).toBeDefined();
  expect(g.playerOne.at(commend, "oblivion")).toBeDefined();
  expect(g.state.discardedThisTurn["player-one"]).toBe(1);
});
it("rejects a red Contender without the Alpha Hunter affiliation before payment", () => {
  const wrong: AcContenderCard = {
    ...hero,
    id: "commend-wrong",
    colors: ["red"],
    affiliation: "alpha",
  };
  const g = fixture({ hero: wrong });
  const before = structuredClone(g.state);
  g.playerOne.playFail(commend, g.playerOne.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("accepts a blue Alpha Hunter Contender", () => {
  const g = fixture();
  buff(g);
  discard(g);
  expect(g.playerOne.at(commend, "oblivion")).toBeDefined();
});
it("rejects payment without a red resource", () => {
  const blue: AcActionCard = { ...red, id: "commend-blue", colors: ["blue"] };
  const g = fixture({ resource: blue });
  const before = structuredClone(g.state);
  g.playerOne.playFail(commend, g.playerOne.at(body, "clash"));
  expect(g.state).toEqual(before);
});
it("rejects a missing target before payment", () => {
  const g = fixture();
  const before = structuredClone(g.state);
  g.playerOne.playFail(commend);
  expect(g.state).toEqual(before);
});
it("rejects targeting an opposing Safeguard Clash before payment", () => {
  const g = fixture();
  const state = structuredClone(g.state);
  const target = g.playerTwo.at(other, "clash");
  state.cards[target.instanceId].temporaryMods.push({ keyword: "safeguard", expires: "endOfTurn" });
  const saved = Spec.fromState(state);
  const before = structuredClone(saved.state);
  saved.playerOne.playFail(commend, saved.playerTwo.at(other, "clash"));
  expect(saved.state).toEqual(before);
});
it.each(["gone", "new-object", "negated"] as const)(
  "does not draw or discard after the target is %s",
  (change) => {
    const g = fixture();
    g.playerOne.play(commend, g.playerOne.at(body, "clash"));
    g.playerTwo.respond(
      { gone: bounce, "new-object": reenter, negated: negate }[change],
      g.playerOne.at(body, "clash"),
    );
    settle(g);
    expect(g.state.pendingChoices).toHaveLength(0);
    expect(g.state.deckOrder["player-one"]).toHaveLength(2);
    expect(g.state.discardedThisTurn["player-one"]).toBe(0);
    expect(g.playerOne.at(commend, "oblivion")).toBeDefined();
  },
);
it("does not draw or discard if the opposing target gains Safeguard in response", () => {
  const g = fixture();
  g.playerOne.play(commend, g.playerTwo.at(other, "clash"));
  g.playerTwo.respond(protection, g.playerTwo.at(other, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
  expect(g.state.discardedThisTurn["player-one"]).toBe(0);
});
it("preserves a saved Standby buff and a saved discard choice", () => {
  const g = fixture({ obstruct: true });
  g.playerOne.play(commend, g.playerTwo.at(other, "clash"));
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.atk(other)).toBe(3);
  const choosing = Spec.fromState(structuredClone(saved.state));
  discard(choosing);
  expect(choosing.playerTwo.atk(other)).toBe(3);
  expect(choosing.playerOne.at(commend, "oblivion")).toBeDefined();
});
it("rejects the wrong discard actor without changing the choice", () => {
  const g = fixture();
  buff(g);
  const c = g.state.pendingChoices[0];
  const before = structuredClone(g.state);
  g.fail({
    type: "resolveChoice",
    playerId: "player-two",
    choiceId: c.id,
    optionId: g.playerOne.at(drawn, "hand").instanceId,
  });
  expect(g.state).toEqual(before);
  discard(g);
});
it("prevents a second player from buffing the same target this turn", () => {
  const g = fixture({ obstruct: true });
  const target = g.playerTwo.at(other, "clash");
  buff(g, target);
  discard(g);
  const before = structuredClone(g.state);
  g.playerTwo.playFail(commend, target);
  expect(g.state).toEqual(before);
});

it("shares one executable definition between the Equilibrium and Starter printings", () => {
  expect(getCard("ac-st5-005")).toBe(commend);
  expect(commend.printings).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "ac-st5-005", rarity: "starter-rare" }),
      expect.objectContaining({ id: "ac-ac5-124", rarity: "common" }),
    ]),
  );
});
