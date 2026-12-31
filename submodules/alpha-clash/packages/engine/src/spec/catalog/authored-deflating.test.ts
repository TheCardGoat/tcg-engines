import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type { AcActionCard, AcClashCard, AcContenderCard } from "@tcg/alpha-clash-types";
import { Spec } from "../../testing/index.ts";

const deflating = getCard("ac-ac5-006");
const hero: AcContenderCard = {
  id: "deflating-hero",
  name: "Black Hero",
  cardType: "contender",
  colors: ["black"],
  health: 40,
  attack: 0,
  defense: 0,
};
const black: AcActionCard = {
  id: "deflating-black",
  name: "Black",
  cardType: "action",
  subtype: "basic",
  colors: ["black"],
  cost: { total: 0 },
  effects: [],
};
const red: AcActionCard = { ...black, id: "deflating-red", colors: ["red"] };
const multi: AcActionCard = { ...black, id: "deflating-multi", colors: ["red", "black"] };
const body: AcClashCard = {
  id: "deflating-body",
  name: "Victim",
  cardType: "clash",
  colors: ["black"],
  cost: { total: 0 },
  attack: 4,
  defense: 5,
};
const attacker: AcClashCard = {
  ...body,
  id: "deflating-attacker",
  name: "Attacker",
  attack: 1,
  defense: 10,
};
const target = { type: "card", cardTypes: ["clash"], zones: ["clash"], chosen: true } as const;
const defeat: AcActionCard = {
  ...black,
  id: "deflating-defeat",
  effects: [{ type: "defeat", target }],
};
const send: AcActionCard = {
  ...black,
  id: "deflating-send",
  effects: [{ type: "sendToOblivion", target }],
};
const bounce: AcActionCard = {
  ...black,
  id: "deflating-bounce",
  subtype: "quick",
  counterTags: ["counter-play"],
  effects: [{ type: "returnToHand", target }],
};
const negate: AcActionCard = { ...bounce, id: "deflating-negate", effects: [{ type: "negate" }] };
const recover: AcActionCard = {
  ...black,
  id: "deflating-recover",
  effects: [
    {
      type: "tutor",
      controller: "friendly",
      target: { type: "card", zones: ["oblivion"], cardTypes: ["clash"], chosen: true },
      destination: "clash",
    },
  ],
};
const suppress: AcActionCard = {
  ...black,
  id: "deflating-suppress",
  effects: [{ type: "suppressAbilities", target }],
};
const steal: AcActionCard = {
  ...black,
  id: "deflating-steal",
  effects: [{ type: "takeControl", target }],
};
const kill: AcActionCard = {
  ...black,
  id: "deflating-kill",
  effects: [{ type: "dealDamage", target, amount: 10, damageType: "non-clash" }],
};
function fixture(
  victim: AcClashCard = body,
  contender = hero,
  resources: readonly AcActionCard[] = [black, red],
  deck = 4,
) {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [
      hero,
      contender,
      black,
      red,
      multi,
      body,
      victim,
      attacker,
      defeat,
      send,
      bounce,
      negate,
      recover,
      suppress,
      steal,
      kill,
    ],
    playerOne: {
      contender,
      clash: [attacker, victim],
      hand: [deflating, defeat, send, recover, suppress, steal, kill],
      resource: resources,
      deck: Array.from({ length: deck }, () => black),
    },
    playerTwo: {
      contender: hero,
      clash: [{ card: victim, ready: false }],
      hand: [bounce, negate],
      deck: [black, black],
    },
  });
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  return g;
}
function settle(g: Spec) {
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).passRound();
}
function play(
  g: Spec,
  victim = body,
  color: "black" | "red" = "black",
  resource = black,
  friendly = false,
) {
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(deflating, "hand").instanceId,
    targetId: g.asPlayer(friendly ? "player-one" : "player-two").at(victim, "clash").instanceId,
    resourcePayment: [{ cardId: g.playerOne.at(resource, "resource").instanceId, color }],
  });
  settle(g);
}
function finishClash(g: Spec) {
  g.clashToDamage();
  settle(g);
}
it.each(["black", "red"] as const)(
  "actual %s payment gives the correct total stat reduction",
  (color) => {
    const g = fixture();
    play(g, body, color, color === "black" ? black : red);
    expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(color === "black" ? 2 : 3);
    expect(g.playerTwo.dfn(g.playerTwo.at(body, "clash"))).toBe(color === "black" ? 3 : 4);
    expect(g.state.delayedDefeatTriggers).toHaveLength(1);
  },
);
it.each(["black", "red"] as const)(
  "a multicolor resource generates only the chosen %s color",
  (color) => {
    const g = fixture(body, hero, [multi]);
    play(g, body, color, multi);
    expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(color === "black" ? 2 : 3);
  },
);
it("lethal stat reduction creates its watch before state-based Defeat", () => {
  const victim = { ...body, id: "deflating-lethal", defense: 2 };
  const g = fixture(victim);
  play(g, victim);
  expect(g.playerTwo.at(victim, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
  expect(g.state.delayedDefeatTriggers).toEqual([]);
});
it("one-point reduction can defeat a one-defense card and draws for the caster", () => {
  const victim = { ...body, id: "deflating-one", defense: 1 };
  const g = fixture(victim);
  play(g, victim, "red", red);
  expect(g.playerTwo.at(victim, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("later explicit Defeat draws once for the caster", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.play(defeat, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.deckOrder["player-two"]).toHaveLength(2);
});
it("later non-clash damage Defeat draws for the caster", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.play(kill, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("friendly targets can be weakened and their Defeat also draws", () => {
  const g = fixture();
  play(g, body, "black", black, true);
  finishClash(g);
  expect(g.playerOne.atk(g.playerOne.at(body, "clash"))).toBe(2);
  g.playerOne.play(defeat, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("a different card being defeated does not fire the watch", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.play(defeat, g.playerOne.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(4);
});
it("Send to Oblivion does not count as Defeat", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.play(send, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(4);
  expect(g.state.delayedDefeatTriggers).toEqual([]);
});
it("the watch does not follow a sent card into its new recovered object", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  const old = g.playerTwo.at(body, "clash");
  g.playerOne.play(send, old);
  settle(g);
  g.playerOne.play(recover, old);
  settle(g);
  expect(g.state.cards[old.instanceId].zone).toBe("clash");
  g.playerOne.play(defeat, g.state.cards[old.instanceId]);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(4);
});
it("changing control retains the watch and its caster", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  const watched = g.playerTwo.at(body, "clash");
  g.playerOne.play(steal, watched);
  settle(g);
  expect(g.state.cards[watched.instanceId].controller).toBe("player-one");
  g.playerOne.play(defeat, g.state.cards[watched.instanceId]);
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("suppressing the watched card does not remove a delayed effect", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.play(suppress, g.playerTwo.at(body, "clash"));
  settle(g);
  g.playerOne.play(defeat, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("Fortitude prevents opposing reduction but the independent Defeat watch still works", () => {
  const victim: AcClashCard = { ...body, id: "deflating-fortitude", keywords: ["fortitude"] };
  const g = fixture(victim);
  play(g, victim);
  finishClash(g);
  expect(g.playerTwo.atk(g.playerTwo.at(victim, "clash"))).toBe(4);
  expect(g.playerTwo.dfn(g.playerTwo.at(victim, "clash"))).toBe(5);
  g.playerOne.play(defeat, g.playerTwo.at(victim, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(3);
});
it("saved resolved watch still draws after Defeat", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  const saved = Spec.fromState(structuredClone(g.state));
  saved.playerOne.play(defeat, saved.playerTwo.at(body, "clash"));
  settle(saved);
  expect(saved.state.deckOrder["player-one"]).toHaveLength(3);
  expect(g.state.deckOrder["player-one"]).toHaveLength(4);
});
it("saved Standby retains the actual black payment", () => {
  const g = fixture();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(deflating, "hand").instanceId,
    targetId: g.playerTwo.at(body, "clash").instanceId,
    resourcePayment: [{ cardId: g.playerOne.at(black, "resource").instanceId, color: "black" }],
  });
  const saved = Spec.fromState(structuredClone(g.state));
  settle(saved);
  expect(saved.playerTwo.atk(saved.playerTwo.at(body, "clash"))).toBe(2);
});
it("negation does not reduce stats or create the watch", () => {
  const g = fixture();
  g.playerOne.play(deflating, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(negate);
  settle(g);
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(4);
  expect(g.state.delayedDefeatTriggers).toEqual([]);
});
it("a response removing the target prevents both modifiers and the watch", () => {
  const g = fixture();
  g.playerOne.play(deflating, g.playerTwo.at(body, "clash"));
  g.playerTwo.respond(bounce, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.playerTwo.at(body, "hand")).toBeDefined();
  expect(g.state.delayedDefeatTriggers).toEqual([]);
  expect(g.state.deckOrder["player-one"]).toHaveLength(4);
});
it.each([{ colors: [] }, { colors: ["red"] }, { colors: ["black", "red"] }] as const)(
  "checks the printed Contender-color gate (%s)",
  ({ colors }) => {
    const contender: AcContenderCard = {
      ...hero,
      id: `deflating-gate-${colors.join("-")}`,
      colors,
    };
    const g = fixture(body, contender);
    const before = structuredClone(g.state);
    if (colors.some((c) => c === "black")) {
      play(g);
      expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(2);
    } else {
      expect(g.playerOne.playFail(deflating, g.playerTwo.at(body, "clash"))).toBeTruthy();
      expect(g.state).toEqual(before);
    }
  },
);
it.each(["missing", "contender", "hand", "safeguard"] as const)(
  "rejects a %s target before payment",
  (kind) => {
    const victim: AcClashCard =
      kind === "safeguard" ? { ...body, id: "deflating-safeguard", keywords: ["safeguard"] } : body;
    const g = fixture(victim);
    const before = structuredClone(g.state);
    const target =
      kind === "missing"
        ? undefined
        : kind === "contender"
          ? g.playerTwo.contender()
          : kind === "hand"
            ? g.playerOne.at(defeat, "hand")
            : g.playerTwo.at(victim, "clash");
    expect(g.playerOne.playFail(deflating, target)).toBeTruthy();
    expect(g.state).toEqual(before);
  },
);
it("the modifier and watch expire at turn end", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  expect(g.playerTwo.atk(g.playerTwo.at(body, "clash"))).toBe(4);
  expect(g.state.delayedDefeatTriggers).toEqual([]);
});
it("clash damage Defeat also fires the caster's draw", () => {
  const strong = { ...attacker, id: "deflating-strong", attack: 3 };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, body, strong],
    playerOne: {
      contender: hero,
      hand: [deflating],
      clash: [strong],
      resource: [black],
      deck: [black, black],
    },
    playerTwo: { contender: hero, clash: [{ card: body, ready: false }], deck: [black, black] },
  });
  g.playerOne.attack(g.playerOne.at(strong, "clash"), g.playerTwo.at(body, "clash"));
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  play(g);
  finishClash(g);
  expect(g.playerTwo.at(body, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
});
it("defending player two receives the delayed draw from their own buff", () => {
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, attacker, defeat],
    playerOne: { contender: hero, hand: [defeat], clash: [attacker], deck: [black, black] },
    playerTwo: { contender: hero, hand: [deflating], resource: [black], deck: [black, black] },
  });
  const watched = g.playerOne.at(attacker, "clash");
  g.playerOne.attack(watched, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.playerOne.passRound();
  g.run({
    type: "playCard",
    playerId: "player-two",
    cardId: g.playerTwo.at(deflating, "hand").instanceId,
    targetId: watched.instanceId,
    resourcePayment: [{ cardId: g.playerTwo.at(black, "resource").instanceId, color: "black" }],
  });
  settle(g);
  finishClash(g);
  g.playerOne.play(defeat, watched);
  settle(g);
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
  expect(g.state.deckOrder["player-one"]).toHaveLength(2);
});
it("Defeat in a later turn does not draw from the expired watch", () => {
  const g = fixture();
  play(g);
  finishClash(g);
  g.playerOne.endTurn();
  settle(g);
  g.playerTwo.turn("skip");
  g.playerTwo.endTurn();
  settle(g);
  g.playerOne.turn("skip");
  const before = g.state.deckOrder["player-one"].length;
  g.playerOne.play(defeat, g.playerTwo.at(body, "clash"));
  settle(g);
  expect(g.state.deckOrder["player-one"]).toHaveLength(before);
});
it("a lethal watch draw loses if the caster's deck is empty", () => {
  const victim = { ...body, id: "deflating-empty-deck", defense: 2 };
  const g = fixture(victim, hero, [black], 0);
  play(g, victim);
  expect(g.state.phase.name).toBe("complete");
});

it("copied Deflating has no paid-black bonus and each caster keeps their own watch", () => {
  const victim = { ...body, id: "deflating-copy-victim", defense: 2 };
  const copy: AcActionCard = {
    ...bounce,
    id: "deflating-copy",
    effects: [
      {
        type: "copyAction",
        target: {
          type: "card",
          cardTypes: ["action"],
          zones: ["standby"],
          controller: "opponent",
          chosen: true,
        },
      },
    ],
  };
  const g = Spec.fromFixture({
    turnNumber: 3,
    definitions: [hero, black, attacker, victim, copy],
    playerOne: {
      contender: hero,
      hand: [deflating],
      clash: [attacker],
      resource: [black],
      deck: [black, black],
    },
    playerTwo: { contender: hero, hand: [copy], clash: [victim], deck: [black, black] },
  });
  g.playerOne.attack(g.playerOne.at(attacker, "clash"), g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  g.run({
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.at(deflating, "hand").instanceId,
    targetId: g.playerTwo.at(victim, "clash").instanceId,
    resourcePayment: [{ cardId: g.playerOne.at(black, "resource").instanceId, color: "black" }],
  });
  g.playerTwo.respond(copy, g.playerOne.at(deflating, "standby"));
  settle(g);
  expect(g.playerTwo.at(victim, "oblivion")).toBeDefined();
  expect(g.state.deckOrder["player-one"]).toHaveLength(1);
  expect(g.state.deckOrder["player-two"]).toHaveLength(1);
});
