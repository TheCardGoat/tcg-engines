import { expect, test } from "bun:test";
import {
  donaldDuckMusketeer,
  genieOnTheJob,
  geniePowersUnleashed,
  justInTime,
} from "@tcg/lorcana-cards/cards/001";
import { madamMimElephant } from "@tcg/lorcana-cards/cards/005";
import { theQueenCommandingPresence } from "@tcg/lorcana-cards/cards/002";
import { handintheboxSidsToy } from "@tcg/lorcana-cards/cards/012";
import { mickeyMouseMinnieMouseAdventuringDuo } from "@tcg/lorcana-cards/cards/013";
import { baymaxAmpedUp, baymaxQualifiedPhysician, merlinsWand } from "@tcg/lorcana-cards/cards/014";
import {
  belleApprenticeInventor,
  scroogeMcduckResourcefulMiser,
  mulanDisguisedSoldier,
} from "@tcg/lorcana-cards/cards/007";
import {
  LorcanaMultiplayerTestEngine,
  createMockCharacter,
  createMockItem,
  PLAYER_ONE,
} from "@tcg/lorcana-engine/testing";
import { buildInteractionSubmission, type InteractionSubmission } from "@tcg/protocol";
import { LorcanaServerEngine } from "./lorcana-server-engine";

test("the chooser accepts Mulan's draw and submits the mandatory discard", () => {
  const drawn = createMockCharacter({ id: "drawn", name: "Drawn card", cost: 1 });
  const fodder = createMockCharacter({ id: "discard", name: "Discard card", cost: 1 });
  const fixture = LorcanaMultiplayerTestEngine.createWithFixture({
    deck: [drawn],
    hand: [mulanDisguisedSoldier, fodder],
    inkwell: mulanDisguisedSoldier.cost,
  });
  const actor = fixture.asPlayerOne();
  const server = new LorcanaServerEngine(fixture.getServerEngine());
  function choose(
    actionMatch: (id: string) => boolean,
    values: InteractionSubmission["values"] = {},
  ) {
    const view = server.getInteractionView("player_one")!;
    const action = view.actions.find((action) => actionMatch(action.id))!;
    expect(action).toBeDefined();
    const submission = buildInteractionSubmission({ view, action, values });
    expect(
      server.submitInteraction("player_one", submission, {
        gameId: "fixture",
        sourceAuthority: "server",
      }).success,
    ).toBe(true);
  }
  choose(
    (id) =>
      id.startsWith("playCard:") &&
      id.endsWith(fixture.findCardInstanceId(mulanDisguisedSoldier, "hand", "player_one")),
  );
  choose((id) => id.endsWith(":accept"));
  expect(actor.getCardZone(drawn)).toBe("hand");
  choose((id) => id.endsWith(":targets"), {
    targets: [fixture.findCardInstanceId(fodder, "hand", "player_one")],
  });
  expect(actor.getCardZone(fodder)).toBe("discard");
  expect(actor.getCardZone(drawn)).toBe("hand");
  expect(
    server.getInteractionView("player_one")!.actions.some((action) => action.id === "passTurn"),
  ).toBe(true);
});

type SeatFixture = Parameters<typeof LorcanaMultiplayerTestEngine.createWithFixture>[0];
function match(one: SeatFixture, two: SeatFixture = {}) {
  const fixture = LorcanaMultiplayerTestEngine.createWithFixture(one, two);
  const player = fixture.asPlayerOne();
  const server = new LorcanaServerEngine(fixture.getServerEngine());
  const actions = () => server.getInteractionView(PLAYER_ONE)!.actions;
  function submit(id: string, values: InteractionSubmission["values"] = {}) {
    const view = server.getInteractionView(PLAYER_ONE)!;
    const action = view.actions.find((a) => a.id === id)!;
    return server.submitInteraction(
      PLAYER_ONE,
      buildInteractionSubmission({ view, action, values }),
      {
        gameId: "fixture",
        sourceAuthority: "server",
      },
    );
  }
  return { fixture, player, actions, submit };
}
const item = createMockItem({ id: "payment-item", name: "Payment item", cost: 1 });

test("Belle can sacrifice an item with an empty inkwell", () => {
  const { fixture, player, actions, submit } = match({
    hand: [belleApprenticeInventor],
    play: [item],
  });
  const id = "playCard:" + fixture.findCardInstanceId(belleApprenticeInventor, "hand", PLAYER_ONE);
  expect(actions().map((a) => a.id)).not.toContain(id);
  expect(
    submit(id + ":banishItems", {
      banishItems: [fixture.findCardInstanceId(item, "play", PLAYER_ONE)],
    }).success,
  ).toBe(true);
  expect(player.getCardZone(belleApprenticeInventor)).toBe("play");
  expect(player.getCardZone(item)).toBe("discard");
});

test("Scrooge can pay with the four items the player selects", () => {
  const items = Array.from({ length: 5 }, (_, i) =>
    createMockItem({ id: "cost-item-" + i, name: "Item " + i, cost: 1 }),
  );
  const { fixture, player, submit } = match({ hand: [scroogeMcduckResourcefulMiser], play: items });
  const cards = items.slice(1).map((card) => fixture.findCardInstanceId(card, "play", PLAYER_ONE));
  const id = fixture.findCardInstanceId(scroogeMcduckResourcefulMiser, "hand", PLAYER_ONE);
  expect(submit("playCard:" + id + ":exertItems", { exertItems: cards }).success).toBe(true);
  expect(items.map((card) => player.isExerted(card))).toEqual([false, true, true, true, true]);
});

test("Hand-in-the-Box can put the selected Toy on the deck bottom", () => {
  const toy = createMockCharacter({
    id: "test-toy",
    name: "Toy",
    cost: 1,
    classifications: ["Toy"],
  });
  const { fixture, player, submit } = match({ hand: [handintheboxSidsToy], discard: [toy] });
  const id = fixture.findCardInstanceId(handintheboxSidsToy, "hand", PLAYER_ONE);
  expect(
    submit("playCard:" + id + ":putOnDeckBottom", {
      putOnDeckBottom: [fixture.findCardInstanceId(toy, "discard", PLAYER_ONE)],
    }).success,
  ).toBe(true);
  expect(player.getCardZone(toy)).toBe("deck");
});

for (const exerted of [true, false])
  test("Bodyguard entry choice " + exerted, () => {
    const { fixture, player, submit } = match({
      hand: [donaldDuckMusketeer],
      inkwell: donaldDuckMusketeer.cost,
    });
    const id = fixture.findCardInstanceId(donaldDuckMusketeer, "hand", PLAYER_ONE);
    expect(submit("playCard:" + id, { enterPlayExerted: exerted }).success).toBe(true);
    expect(player.isExerted(donaldDuckMusketeer)).toBe(exerted);
  });

for (const exerted of [true, false])
  test("Just in Time preserves the chosen Bodyguard entry mode " + exerted, () => {
    const { fixture, player, actions, submit } = match({
      hand: [justInTime, donaldDuckMusketeer],
      inkwell: justInTime.cost,
    });
    const card = fixture.findCardInstanceId(donaldDuckMusketeer, "hand", PLAYER_ONE);
    expect(
      submit("playCard:" + fixture.findCardInstanceId(justInTime, "hand", PLAYER_ONE)).success,
    ).toBe(true);
    const accept = actions().find((action) => action.id.endsWith(":accept"));
    if (accept) expect(submit(accept.id).success).toBe(true);
    const action = actions().find((action) => action.id.endsWith(":targets"))!;
    expect(action.inputs.map((input) => input.id)).toContain("enterPlayExerted");
    expect(submit(action.id, { targets: [card], enterPlayExerted: exerted }).success).toBe(true);
    expect(player.getCardZone(donaldDuckMusketeer)).toBe("play");
    expect(player.isExerted(donaldDuckMusketeer)).toBe(exerted);
  });

test("Duo Shift offers complete legal groups and uses both selected bases", () => {
  const mickey = createMockCharacter({ id: "mickey", name: "Mickey Mouse", cost: 1 });
  const minnie = createMockCharacter({ id: "minnie", name: "Minnie Mouse", cost: 1 });
  const duo = mickeyMouseMinnieMouseAdventuringDuo;
  const { fixture, actions, submit } = match({ hand: [duo], play: [mickey, mickey, minnie] });
  const shifts = actions().filter((a) => a.id.startsWith("shiftCard:"));
  expect(shifts).toHaveLength(2);
  expect(
    shifts.every((a) => a.text.key.includes("Minnie Mouse") && a.text.key.includes("Mickey Mouse")),
  ).toBe(true);
  expect(submit(shifts[1]!.id).success).toBe(true);
  expect(fixture.getCardsUnder(duo)).toHaveLength(2);
});

test("Baymax offers one mandatory two-drop payment per base", () => {
  const { fixture, actions, submit } = match({
    hand: [baymaxAmpedUp],
    play: [baymaxQualifiedPhysician, baymaxQualifiedPhysician],
    inkDrops: 4,
    inkwell: 7,
  });
  const shifts = actions().filter((action) => action.id.startsWith("shiftCard:"));
  expect(shifts.map((action) => action.text.key)).toEqual(
    [1, 2].map(
      (position) =>
        `Shift · Baymax - Amped Up onto Baymax - Qualified Physician (position ${position}) · Remove 2 ink drops`,
    ),
  );
  expect(submit(shifts[1]!.id).success).toBe(true);
  expect(fixture.getInkDrops(PLAYER_ONE)).toBe(2);
  expect(fixture.asPlayerOne().getAvailableInk(PLAYER_ONE)).toBe(7);
});

test("Shift shows the exact split when an ink drop pays part of the ink cost", () => {
  const { fixture, actions, submit } = match({
    hand: [geniePowersUnleashed],
    play: [genieOnTheJob],
    inkwell: 5,
    inkDrops: 1,
  });
  const shifts = actions().filter((action) => action.id.startsWith("shiftCard:"));
  expect(shifts.map((action) => action.text.key)).toEqual([
    "Shift · Genie - Powers Unleashed onto Genie - On the Job · 5 ink + 1 ink drop",
  ]);
  expect(submit(shifts[0]!.id).success).toBe(true);
  expect(fixture.getInkDrops(PLAYER_ONE)).toBe(0);
  expect(fixture.asPlayerOne().getAvailableInk(PLAYER_ONE)).toBe(0);
});

test("a player can spend the last ink drop to activate a six-ink ability", () => {
  const character = createMockCharacter({
    id: "drop",
    name: "Drop",
    cost: 1,
    abilities: [
      {
        type: "activated",
        cost: { ink: 6 },
        effect: { type: "gain-lore", amount: 1, target: "CONTROLLER" },
      },
    ],
  });
  const { fixture, actions, submit } = match({ play: [character], inkwell: 5, inkDrops: 1 });
  const choices = actions().filter((a) => a.id.startsWith("activateAbility:"));
  expect(choices).toHaveLength(1);
  expect(submit(choices[0]!.id).success).toBe(true);
  expect(fixture.getInkDrops(PLAYER_ONE)).toBe(0);
  expect(fixture.getLore(PLAYER_ONE)).toBe(1);
});

test("Merlin's Wand preserves same-name reveal groups", () => {
  const chars = ["One", "One", "Two", "Two"].map((name, i) =>
    createMockCharacter({ id: "wand-" + i, name, cost: 1 }),
  );
  const { fixture, player, actions, submit } = match({ hand: chars, play: [merlinsWand] });
  const ids = chars.map((card) => fixture.findCardInstanceId(card, "hand", PLAYER_ONE));
  const options = actions().filter((a) => a.id.startsWith("activateAbility:"));
  expect(options).toHaveLength(2);
  const option = options.find((a) => a.text.key.endsWith("One"))!;
  expect(submit(option.id, { revealCards: [ids[0]!, ids[2]!] }).success).toBe(false);
  expect(player.isExerted(merlinsWand)).toBe(false);
  expect(submit(option.id, { revealCards: ids.slice(0, 2) }).success).toBe(true);
  expect(player.isExerted(merlinsWand)).toBe(true);
});

test("two independent choices can select the same opposing character", () => {
  const { fixture, player, actions, submit } = match(
    { play: [{ card: theQueenCommandingPresence, isDrying: false }] },
    { play: [donaldDuckMusketeer] },
  );
  const queen = fixture.findCardInstanceId(theQueenCommandingPresence, "play", PLAYER_ONE);
  const donald = fixture.findCardInstanceId(donaldDuckMusketeer, "play", "player_two");
  expect(submit("quest:" + queen).success).toBe(true);
  const choice = actions().find((action) => action.id.endsWith(":targets"))!;
  const firstGroup = choice.inputs.find((input) => input.kind === "entity-selection")!;
  expect(firstGroup.candidates.map((c) => c.entity.instanceId)).toEqual([donald]);
  expect(submit(choice.id, { targets: [donald] }).success).toBe(true);
  expect(player.getCardStrength(donaldDuckMusketeer)).toBe(donaldDuckMusketeer.strength - 4);
  const secondChoice = actions().find((action) => action.id.endsWith(":targets"))!;
  const secondGroup = secondChoice.inputs.find((input) => input.kind === "entity-selection")!;
  expect(secondGroup.candidates.map((c) => c.entity.instanceId).sort()).toEqual(
    [donald, queen].sort(),
  );
  expect(submit(secondChoice.id, { targets: [donald] }).success).toBe(true);
  expect(player.getCardStrength(donaldDuckMusketeer)).toBe(donaldDuckMusketeer.strength);
  expect(player.getBagEffects()).toHaveLength(0);
});

for (const [damage, amount] of [
  [3, 0],
  [3, 1],
  [3, 2],
  [1, 1],
] as const) {
  test("Mim moves the chosen " + amount + " of " + damage + " damage", () => {
    const { fixture, player, actions, submit } = match(
      { play: [{ card: madamMimElephant, damage }] },
      { play: [donaldDuckMusketeer] },
    );
    player.passTurn();
    fixture.asPlayerTwo().passTurn();
    const accept = actions().find((action) => action.id.endsWith(":accept"));
    if (accept) expect(submit(accept.id).success).toBe(true);
    const action = actions().find((action) => action.id.endsWith(":targets"))!;
    expect(action.inputs.find((input) => input.id === "amount")).toMatchObject({
      kind: "number",
      min: 0,
      max: Math.min(damage, 2),
    });
    const targets = [fixture.findCardInstanceId(donaldDuckMusketeer, "play", "player_two")];
    expect(submit(action.id, { targets, amount: 3 }).success).toBe(false);
    expect(submit(action.id, { targets, amount }).success).toBe(true);
    expect(player.getDamage(madamMimElephant)).toBe(damage - amount);
    expect(player.getDamage(donaldDuckMusketeer)).toBe(amount);
  });
}
