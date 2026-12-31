import { black } from "../nexus-helpers.ts";
import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import type {
  AcActionCard,
  AcAccessoryCard,
  AcClashCard,
  AcContenderCard,
} from "@tcg/alpha-clash-types";
import { effectiveKeywords } from "../../state.ts";
import { Spec } from "../../testing/index.ts";
const specter = getCard("ac-ac2-012");
const hero: AcContenderCard = {
  id: "specter-hero",
  name: "Hero",
  cardType: "contender",
  colors: [],
  health: 40,
  attack: 0,
  defense: 0,
};
const body: AcClashCard = {
  id: "specter-body",
  name: "Body",
  cardType: "clash",
  colors: [],
  cost: { total: 0 },
  attack: 3,
  defense: 8,
};
const high: AcClashCard = { ...body, id: "specter-high", name: "High", attack: 4 };
const relic: AcAccessoryCard = {
  id: "specter-relic",
  name: "Relic",
  cardType: "accessory",
  subtype: "relic",
  colors: [],
  cost: { total: 0 },
};
const base: AcActionCard = {
  id: "specter-base",
  name: "Resource",
  cardType: "action",
  subtype: "basic",
  colors: [],
  cost: { total: 0 },
  effects: [],
};
const target = {
  type: "card",
  controller: "any",
  zones: ["clash", "resource", "hand", "accessory"],
  chosen: true,
} as const;
const send: AcActionCard = {
  ...base,
  id: "specter-send",
  effects: [{ type: "sendToOblivion", target }],
};
const defeat: AcActionCard = {
  ...base,
  id: "specter-defeat",
  effects: [{ type: "defeat", target }],
};
const guard: AcAccessoryCard = {
  ...relic,
  id: "specter-guard",
  abilities: [
    {
      kind: "static",
      text: "Cannot send Body",
      moveGuard: { target: { type: "card", names: ["Body"] }, destinations: ["oblivion"] },
    },
  ],
};
function fixture(enter = false, protectedBody = false) {
  return Spec.fromFixture({
    definitions: [hero, body, high, relic, base, send, defeat, guard],
    playerOne: {
      contender: hero,
      clash: enter ? [body, high] : [specter, body, high],
      hand: [...(enter ? [specter] : []), send, send, defeat, body],
      accessory: protectedBody ? [relic, guard] : [relic],
      resource: [body, base, base, base, black, black],
      deck: [base, base],
    },
    playerTwo: { contender: hero, clash: [body], hand: [send], deck: [base, base] },
  });
}
function stats(g: Spec, attack = 4, defense = 5) {
  expect(g.playerOne.atk(g.playerOne.at(specter, "clash"))).toBe(attack);
  expect(g.playerOne.dfn(g.playerOne.at(specter, "clash"))).toBe(defense);
}
function choice(g: Spec, id: string) {
  const c = g.state.pendingChoices[0];
  if (!c) throw new Error("Expected choice");
  g.run({ type: "resolveChoice", playerId: c.playerId, choiceId: c.id, optionId: id });
}
function enter(g: Spec) {
  g.playerOne.play(specter);
  while (g.state.responseWindow && !g.state.pendingChoices.length)
    g.asPlayer(g.state.responseWindow.openFor).pass();
}
it.each(["player-one", "player-two"] as const)(
  "a %s Clash sent from play gives the bonus",
  (player) => {
    const g = fixture();
    g.playerOne.playAndResolve(send, g.asPlayer(player).at(body, "clash"));
    stats(g);
  },
);
it.each(["hand", "resource"] as const)(
  "a Clash sent from %s cannot trigger the Clash Zone bonus",
  (zone) => {
    const g = fixture();
    g.playerOne.playAndResolve(send, g.playerOne.at(body, zone));
    stats(g, 3, 4);
  },
);
it("sending an Accessory does not trigger the Clash-card observer", () => {
  const g = fixture();
  g.playerOne.playAndResolve(send, g.playerOne.at(relic, "accessory"));
  stats(g, 3, 4);
});
it("defeating a Clash is distinct from sending it", () => {
  const g = fixture();
  g.playerOne.playAndResolve(defeat, g.playerOne.at(body, "clash"));
  stats(g, 3, 4);
});
it("a second send in the same turn does not stack the bonus", () => {
  const g = fixture();
  g.playerOne.playAndResolve(send, g.playerOne.at(body, "clash"));
  g.playerOne.playAndResolve(send, g.playerTwo.at(body, "clash"));
  stats(g);
});
it("the bonus expires and can trigger on the opposing player's turn", () => {
  const g = fixture();
  g.playerOne.playAndResolve(send, g.playerOne.at(body, "clash"));
  g.playerOne.endTurn();
  stats(g, 3, 4);
  g.playerTwo.passRound();
  g.playerTwo.playAndResolve(send, g.playerOne.at(high, "clash"));
  stats(g);
});
it("an unsuccessful protected send gives no bonus", () => {
  const g = fixture(false, true);
  g.playerOne.playAndResolve(send, g.playerOne.at(body, "clash"));
  stats(g, 3, 4);
  expect(g.playerOne.at(body, "clash").zone).toBe("clash");
});
it("Enter declares an eligible target before accepting the optional send", () => {
  const g = fixture(true);
  enter(g);
  const c = g.state.pendingChoices[0];
  if (c.kind !== "target") throw new Error("Expected declared target");
  expect(c.candidates).toContain(g.playerOne.at(body, "clash").instanceId);
  expect(c.candidates).not.toContain(g.playerOne.at(high, "clash").instanceId);
  choice(g, g.playerTwo.at(body, "clash").instanceId);
  stats(g, 3, 4);
  choice(g, "yes");
  stats(g);
});
it("declining Enter preserves the target and does not grant the bonus", () => {
  const g = fixture(true);
  enter(g);
  const victim = g.playerOne.at(body, "clash");
  choice(g, victim.instanceId);
  choice(g, "no");
  expect(g.zone(victim)).toBe("clash");
  stats(g, 3, 4);
});
it("saved Enter declaration retains target and optional choice", () => {
  const g = fixture(true);
  enter(g);
  const saved = Spec.fromState(structuredClone(g.state));
  choice(saved, saved.playerTwo.at(body, "clash").instanceId);
  choice(saved, "yes");
  stats(saved);
  stats(g, 3, 4);
});
it("sending the Specter itself does not put a stat modifier on the Oblivion object", () => {
  const g = fixture();
  const source = g.playerOne.at(specter, "clash");
  g.playerOne.playAndResolve(send, source);
  expect(g.zone(source)).toBe("oblivion");
  expect(g.state.cards[source.instanceId].temporaryMods).toHaveLength(0);
});
it("the printed Flight and base stats remain present", () => {
  const g = fixture();
  stats(g, 3, 4);
  expect(effectiveKeywords(g.state, g.playerOne.at(specter, "clash").instanceId)).toContain(
    "flight",
  );
  if (specter.cardType !== "clash") throw new Error("Expected printed Clash card");
  expect(specter.cost).toEqual({ total: 5, pips: { black: 2 } });
});
it("simultaneous sends activate the observer only once", () => {
  const mass: AcActionCard = {
    ...send,
    id: "specter-mass",
    effects: [
      { type: "sendToOblivion", target: { type: "card", names: ["Body"], zones: ["clash"] } },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [body, mass],
    playerOne: { clash: [specter, body, body], hand: [mass] },
  });
  g.playerOne.playAndResolve(mass);
  g.resolveOblivionOrder();
  stats(g);
  expect(g.state.pendingChoices).toHaveLength(0);
});
it("a set Ambush Clash sent from the Accessory Zone cannot trigger the bonus", () => {
  const ambush: AcClashCard = { ...body, id: "specter-ambush", keywords: ["ambush"] };
  const g = Spec.fromFixture({
    definitions: [ambush, send],
    playerOne: { clash: [specter], accessory: [{ card: ambush, faceDown: true }], hand: [send] },
  });
  g.playerOne.playAndResolve(send, g.playerOne.at(ambush, "accessory"));
  stats(g, 3, 4);
});
it("sending a Clash token grants the bonus before the token ceases to exist", () => {
  const create: AcActionCard = {
    ...base,
    id: "specter-create",
    effects: [
      {
        type: "createTokens",
        amount: 1,
        token: { name: "Probe Token", cardType: "clash", colors: [], attack: 1, defense: 1 },
      },
    ],
  };
  const g = Spec.fromFixture({
    definitions: [create, send],
    playerOne: { clash: [specter], hand: [create, send] },
  });
  g.playerOne.playAndResolve(create);
  const token = Object.values(g.state.cards).find((c) => c.isToken && c.zone === "clash");
  if (!token) throw new Error("Missing created Clash token");
  g.playerOne.playAndResolve(send, token);
  stats(g);
});
