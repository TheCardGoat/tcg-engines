import { expect, it } from "vite-plus/test";
import { getCard, hawk } from "@tcg/alpha-clash-cards";
import { stagedCardData } from "@tcg/alpha-clash-cards/review";
import { Spec } from "../testing/index.ts";
import { effectiveKeywords } from "../index.ts";
import { alphaClashExpertCandidates } from "../automation/candidates.ts";
import {
  staged,
  green,
  black,
  blue,
  white,
  select,
  triggers,
  roundTrip,
  spent,
} from "./nexus-helpers.ts";

const intentions = staged(4),
  member = staged(17),
  absence = staged(25),
  path = staged(27),
  relic = staged(96),
  weapon = staged(29),
  assault = staged(75),
  valen = staged(89),
  archer = staged(93),
  anarchy = staged(180),
  dragon = staged(188),
  wrath = staged(196);
const arrow = getCard("ac-ac5-058"),
  ground = getCard("ac-ac7-143");
const colors = [175, 185, 186].map((n) => getCard("ac-ac7-" + n));
type Card = ReturnType<typeof staged>;
function propose(g: Spec, card: Card, manifestCardIds: string[] = []) {
  return {
    type: "playCard",
    playerId: "player-one",
    cardId: g.playerOne.hand(card).instanceId,
    manifest: true,
    manifestCardIds,
  } as const;
}

it("704.39c-f permits returning a Relic once and still playing a second card for its normal cost", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [member, archer, arrow],
      resource: [white, white],
      accessory: [relic, weapon],
      clash: [{ card: hawk, counters: { bounty: 1 } }],
    },
  });
  const payment = g.playerOne.at(relic, "accessory").instanceId;
  expect(g.fail(propose(g, member, [g.playerOne.at(weapon, "accessory").instanceId]))).toContain(
    "Manifest",
  );
  expect(g.fail(propose(g, member, []))).toContain("Manifest");
  expect(alphaClashExpertCandidates(g.state, "player-one")).toContainEqual(
    expect.objectContaining({
      cardId: g.playerOne.hand(member).instanceId,
      manifest: true,
      manifestCardIds: [payment],
    }),
  );
  g.run(propose(g, member, [payment]));
  triggers(g);
  select(g, hawk.name);
  expect(g.playerOne.at(hawk, "clash").counters.bounty).toBe(2);
  expect(g.playerOne.zone(relic)).toBe("hand");
  expect(spent(g)).toHaveLength(0);
  const next = roundTrip(g);
  expect(next.fail(propose(next, archer, [next.playerOne.hand(arrow).instanceId]))).toMatch(
    /once per turn/,
  );
  next.playerOne.playAndResolve(archer);
  expect(spent(next)).toHaveLength(2);
  expect(next.playerOne.zone(arrow)).toBe("hand");
});
it("704.39 cannot discard the proposed card itself as an Arrow", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [archer, arrow, blue] },
  });
  for (const card of [archer, blue])
    expect(g.fail(propose(g, archer, [g.playerOne.hand(card).instanceId]))).toContain("Manifest");
  g.run(propose(g, archer, [g.playerOne.hand(arrow).instanceId]));
  triggers(g);
  expect(g.playerOne.zone(arrow)).toBe("oblivion");
  expect(g.playerOne.zone(archer)).toBe("clash");
});
it.each([1, 10])("704.39c pays two health for Counter - Play from %i health", (health) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { hand: [valen], resource: [white, white] },
    playerTwo: { hand: [absence], clash: [hawk], health },
  });
  g.playerOne.play(valen);
  const cmd = {
    type: "respond",
    playerId: "player-two",
    cardId: g.playerTwo.hand(absence).instanceId,
    targetId: g.playerTwo.at(hawk, "clash").instanceId,
    manifest: true,
  } as const;
  if (health < 2) {
    expect(g.fail(cmd)).toMatch(/Manifest/);
    expect(g.playerTwo.health()).toBe(1);
    expect(g.state.manifestedThisTurn["player-two"]).toBe(false);
    return;
  }
  expect(g.fail({ ...cmd, targetId: undefined })).toBeTruthy();
  expect(g.playerTwo.health()).toBe(health);
  g.run(cmd);
  expect(g.playerTwo.health()).toBe(8);
  expect(g.state.manifestedThisTurn).toMatchObject({ "player-one": false, "player-two": true });
  triggers(g);
  expect(g.playerTwo.zone(hawk)).toBe("oblivion");
  expect(g.playerOne.zone(valen)).toBe("clash");
});
it("requires three distinct Colorless objects from the controller's Oblivion", () => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: { health: 10, hand: [anarchy], oblivion: [...colors, black] },
    playerTwo: { oblivion: [colors[0]] },
  });
  const ids = colors.map((c) => g.playerOne.at(c, "oblivion").instanceId);
  for (const invalid of [
    ids[0],
    g.playerOne.at(black, "oblivion").instanceId,
    g.playerTwo.at(colors[0], "oblivion").instanceId,
  ]) {
    expect(g.fail(propose(g, anarchy, [ids[0], ids[1], invalid]))).toContain("Manifest");
    expect(g.state.manifestedThisTurn["player-one"]).toBe(false);
    expect(ids.every((id) => g.state.cards[id].zone === "oblivion")).toBe(true);
  }
  g.run(propose(g, anarchy, ids));
  triggers(g);
  expect(g.playerOne.health()).toBe(16);
  expect(ids.every((id) => g.state.cards[id].zone === "banished")).toBe(true);
});
it.each([false, true])(
  "Manifest on a Clash Buff engages a ready Clashground and checks Flight (%s)",
  (flying) => {
    const attacker = flying ? hawk : valen;
    const g = Spec.fromFixture({
      definitions: stagedCardData,
      playerOne: { hand: [assault], clash: [attacker], clashground: [ground], deck: [blue] },
    });
    const before = g.playerOne.atk(attacker);
    g.playerOne.attack(attacker, g.playerTwo.contender());
    g.playerTwo.passRound();
    g.playerTwo.passRound();
    const id = g.playerOne.at(ground, "clashground").instanceId;
    g.run({ ...propose(g, assault, [id]), targetId: g.playerOne.at(attacker, "clash").instanceId });
    expect(g.state.cards[id].ready).toBe(false);
    expect(g.playerOne.atk(attacker)).toBe(before);
    triggers(g);
    expect(g.playerOne.atk(attacker)).toBe(before + (flying ? 2 : 1));
    expect(g.playerOne.hand(blue)).toBeDefined();
  },
);
it.each([false, true])("two Collection Counters can come from one or two sources (%s)", (split) => {
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [intentions],
      clash: [valen],
      accessory: [
        { card: path, counters: { collection: split ? 1 : 2 } },
        { card: relic, counters: { collection: split ? 1 : 0 } },
      ],
      deck: [blue],
    },
  });
  g.playerOne.attack(valen, g.playerTwo.contender());
  g.playerTwo.passRound();
  g.playerTwo.passRound();
  const a = g.playerOne.at(path, "accessory").instanceId,
    b = g.playerOne.at(relic, "accessory").instanceId;
  const cmd = {
    ...propose(g, intentions, [a, split ? b : a]),
    targetId: g.playerOne.at(valen, "clash").instanceId,
  };
  expect(g.fail({ ...cmd, manifestCardIds: [b, b] })).toMatch(/Manifest/);
  g.run(cmd);
  triggers(g);
  for (const id of [a, b]) expect(g.state.cards[id].counters.collection).toBe(0);
  select(g, path.name);
  select(g, relic.name);
  expect(g.playerOne.atk(valen)).toBe(5);
  expect(g.playerOne.dfn(valen)).toBe(3);
  expect(g.playerOne.hand(blue)).toBeDefined();
  g.clashToDamage();
  triggers(g);
  expect(g.playerOne.atk(valen)).toBe(3);
});
it("704.29 requires a more expensive Dragon for Wrath and keeps the Temper Counter through entry", () => {
  const small = staged(151);
  const g = Spec.fromFixture({
    definitions: stagedCardData,
    playerOne: {
      hand: [wrath, dragon, small, valen],
      clash: [hawk],
      resource: [green],
      deck: [blue],
    },
  });
  for (const invalid of [small, valen])
    expect(g.fail(propose(g, wrath, [g.playerOne.hand(invalid).instanceId]))).toMatch(/Manifest/);
  const id = g.playerOne.hand(dragon).instanceId;
  g.run(propose(g, wrath, [id]));
  triggers(g);
  expect(g.state.deckOrder["player-one"].at(-1)).toBe(id);
  expect(g.playerOne.at(wrath, "accessory").counters.temper).toBe(1);
  g.playerOne.attach(wrath, hawk);
  expect(effectiveKeywords(g.state, g.playerOne.at(hawk, "clash").instanceId)).toEqual(
    expect.arrayContaining(["brutal", "enrage"]),
  );
});
