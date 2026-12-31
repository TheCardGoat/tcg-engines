import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, runeBoard, testRunes, type GameState } from "@tcg/riftbound-engine";

import { combatFormationFixtures, createCombatFormationFixture } from "./combat-formation-fixtures";

export const showdownFixtures = [
  { value: "rengar-mask", label: "Rengar · respond to Zaun Warrens" },
  { value: "smite-hourglass", label: "Smite · choose the death replacement" },
  { value: "focus", label: "Your focus" },
  { value: "waiting", label: "Opponent focus" },
  { value: "response", label: "Your response · opponent Focus" },
  { value: "last-pass", label: "Last pass before damage" },
  { value: "damage", label: "Damage · 5 into 2 + 4" },
  { value: "seven-hand", label: "Damage · seven cards in hand" },
  { value: "crowded", label: "Damage · 4 into eight Recruits" },
  { value: "single", label: "Automatic · one versus one" },
  { value: "clear", label: "Automatic · enough for all" },
  { value: "backline", label: "Automatic · only Backline survives" },
  { value: "chip", label: "Choice · damage without a defeat" },
  { value: "damage-waiting", label: "Opponent assigning damage" },
  { value: "restricted", label: "Damage · Tank and Backline" },
  { value: "grouped", label: "Damage · 2 Tanks / 3 Normal / 2 Backline" },
  { value: "tank-choice", label: "Damage · 5 into two Tanks" },
  { value: "caitlyn-copies", label: "Damage · buffed and equipped Caitlyns" },
  ...combatFormationFixtures,
  { value: "grouped-focus", label: "Formation · before damage" },
  { value: "prevention", label: "Damage · prevention" },
  { value: "doubling", label: "Damage · doubled against one unit" },
  { value: "marked", label: "Damage · existing damage" },
  { value: "stunned", label: "Damage · stunned attacker" },
  { value: "replacement", label: "Replacement choice" },
  { value: "death-choice", label: "Preview · death replacement" },
  { value: "unopposed", label: "Unopposed Showdown" },
  { value: "result", label: "Settled combat result" },
] as const;

/** Long Sword's Quick-Draw ability attaches it to the second Caitlyn during the showdown. */
function createCaitlynCopiesFixture(): GameState {
  const field = "battlefield:0" as const;
  const caitlyn = "ogn-068-298";
  const sword = "sfd-022-221";
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-095-298", "ogn-057-298", "ogn-219-298"],
        board: ["ogn-088-298", "ogn-088-298", "ogn-219-298", "ven-t04", "ogn-136-298"].map(
          (cardId) => ({ cardId }),
        ),
      },
      p2: {
        hand: [sword, "ogn-095-298"],
        board: [
          ...runeBoard(3, ["fury"]),
          ...["ogn-067-298", "ogn-087-298", "ogn-219-298", "ogn-274-298", "ogn-136-298"].map(
            (cardId) => ({ cardId, location: field }),
          ),
          { cardId: caitlyn, location: field, buff: 1 },
          { cardId: caitlyn, location: field },
        ],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.act({ type: "setPriority", mode: "full-control" });
  game.playerTwo.act({ type: "setPriority", mode: "full-control" });
  const [, equipped] = game.ids("p2", caitlyn, "board");
  game.playerOne.move(
    [
      ...game.ids("p1", "ogn-088-298", "board"),
      game.id("p1", "ogn-219-298", "board"),
      game.id("p1", "ven-t04", "board"),
    ],
    field,
  );
  game.playerOne.pass();
  game.playerTwo.energy(2);
  game.playerTwo.power(testRunes.fury);
  game.playerTwo.play(sword);
  game.playerTwo.chooseTargets([[equipped!]]);
  game.settle({ showdown: true, triggerOrder: "listed" });
  return game.state;
}

/** Real decisions reached with public actions, not hand-built UI status flags. */
export function createShowdownFixture(scene: string): GameState {
  const formationFixture = createCombatFormationFixture(scene);
  if (formationFixture) return formationFixture;
  if (scene === "caitlyn-copies") return createCaitlynCopiesFixture();
  if (scene === "smite-hourglass") {
    const faefolk = "unl-112-219",
      hourglass = "ogn-077-298",
      smite = "unl-007-219";
    const game = new RiftboundTestEngine({
      p1: { board: [{ cardId: faefolk, location: "battlefield:0" }, { cardId: hourglass }] },
      p2: { hand: [smite], board: runeBoard(4, ["fury"]) },
    });
    game.playerOne.endTurn();
    const cost = getGameplayCard(smite).cost;
    game.playerTwo.energy(cost.energy);
    if (cost.power) game.playerTwo.power(testRunes[cost.domains[0]!], cost.power);
    game.playerTwo.play(smite, { targets: [[game.id("p1", faefolk, "board")]] });
    game.resolveChain();
    return game.state;
  }
  if (scene === "rengar-mask") {
    const defender = "ogn-044-298",
      attacker = "ogn-219-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["unl-120-219"],
          board: [
            { cardId: "ogn-060-298" },
            { cardId: defender, location: "battlefield:0" },
            ...runeBoard(6, ["body"]),
          ],
        },
        p2: { hand: ["ogn-049-298"], board: [{ cardId: attacker }] },
      },
      ["ogn-298-298", "ogn-297-298"],
    );
    game.playerOne.endTurn();
    const attackingUnit = game.id("p2", attacker, "board");
    game.playerTwo.move([attackingUnit], "battlefield:0");
    game.settle({ showdown: true, triggerOrder: "listed" });
    game.playerTwo.assignDamage([game.id("p1", defender, "board")]);
    game.playerOne.assignDamage([attackingUnit]);
    game.playerTwo.pass();
    return game.state;
  }
  const sevenCards = scene === "seven-hand";
  if (sevenCards) scene = "damage";
  const grouped = scene === "grouped" || scene === "grouped-focus";
  const crowded = scene === "crowded";
  const formation =
    grouped || scene === "tank-choice"
      ? [
          "ogn-136-298",
          "ogn-068-298",
          "ogn-087-298",
          "ogn-219-298",
          "unl-043-219",
          "ogn-067-298",
          "ogn-274-298",
        ]
      : crowded
        ? Array.from({ length: 8 }, () => "ven-t04")
        : undefined;
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [
          "ogn-095-298",
          "ogn-057-298",
          ...(sevenCards
            ? ["ogn-095-298", "ogn-057-298", "ogn-057-298", "ogn-095-298", "ogn-057-298"]
            : []),
          ...(scene === "replacement" ? ["ven-126-166", "unl-013-219"] : []),
          ...(scene === "doubling" ? ["unl-013-219"] : []),
        ],
        deck: ["ogn-219-298"],
        board: [
          ...(scene === "chip"
            ? []
            : [
                {
                  cardId: "ogn-219-298",
                  buff: grouped ? 14 : scene === "clear" ? 5 : scene === "backline" ? 1 : 0,
                },
              ]),
          ...(scene === "single" || crowded ? [] : [{ cardId: "ven-t04" }]),
          ...runeBoard(3, [
            "mind",
            "calm",
            "order",
            ...(["replacement", "doubling"].includes(scene) ? ["fury" as const] : []),
          ]),
        ],
      },
      p2: {
        hand: [scene === "stunned" ? "unl-042-219" : "ogn-095-298", "ven-126-166"],
        deck: ["ogn-219-298"],
        board: [
          ...(scene === "death-choice" ? [{ cardId: "ogn-077-298" }] : []),
          ...runeBoard(3, ["mind", "calm", "order"]),
          ...(formation
            ? formation.map((cardId) => ({ cardId, location: "battlefield:0" as const }))
            : scene === "single"
              ? [{ cardId: "ogn-219-298", location: "battlefield:0" as const }]
              : scene === "unopposed"
                ? []
                : [
                    {
                      cardId: ["restricted", "backline"].includes(scene)
                        ? "ogn-087-298"
                        : "ogn-136-298",
                      location: "battlefield:0" as const,
                    },
                    {
                      cardId: "ogn-219-298",
                      location: "battlefield:0" as const,
                      damage: scene === "marked" ? 3 : 0,
                    },
                    ...(["restricted", "backline"].includes(scene)
                      ? [{ cardId: "ogn-068-298", location: "battlefield:0" as const }]
                      : []),
                  ]),
        ],
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  if (scene === "doubling") {
    const spell = getGameplayCard("unl-013-219");
    game.playerOne.energy(spell.cost.energy);
    if (spell.cost.power) game.playerOne.power(testRunes[spell.cost.domains[0]!], spell.cost.power);
    game.playerOne.play(spell, { targets: [[game.id("p2", "ogn-219-298")]] });
    game.resolveChain();
  }
  if (scene === "replacement")
    for (const spell of ["ven-126-166", "unl-013-219"]) {
      const cost = getGameplayCard(spell).cost;
      game.playerOne.energy(cost.energy);
      if (cost.power) game.playerOne.power(testRunes[cost.domains[0]!], cost.power);
      game.playerOne.play(spell, { targets: [[game.id("p1", "ogn-219-298")]] });
      game.resolveChain();
    }
  game.playerOne.move(
    [
      ...(scene === "chip" ? [] : [game.id("p1", "ogn-219-298")]),
      ...(scene === "single" || crowded ? [] : [game.id("p1", "ven-t04")]),
    ],
    "battlefield:0",
  );
  if (scene === "waiting") game.playerOne.pass();
  if (scene === "response" || scene === "stunned" || scene === "prevention") {
    game.playerOne.pass();
    const spell =
      scene === "prevention" ? "ven-126-166" : scene === "stunned" ? "unl-042-219" : "ogn-095-298";
    const cost = getGameplayCard(spell).cost;
    game.playerTwo.energy(cost.energy);
    if (cost.power) game.playerTwo.power(testRunes[cost.domains[0]!], cost.power);
    game.playerTwo.play(spell, {
      targets: [[game.id(scene === "prevention" ? "p2" : "p1", "ogn-219-298")]],
    });
    game.playerTwo.pass();
    if (scene !== "response") game.resolveChain();
  }
  if (scene === "last-pass") {
    game.playerOne.energy(1);
    game.playerOne.play("ogn-095-298", { targets: [[game.id("p2", "ogn-219-298")]] });
    game.resolveChain();
    game.playerTwo.pass();
  }
  if (
    [
      "damage",
      "crowded",
      "damage-waiting",
      "restricted",
      "grouped",
      "tank-choice",
      "single",
      "clear",
      "backline",
      "chip",
      "death-choice",
      "prevention",
      "doubling",
      "marked",
      "stunned",
      "replacement",
      "result",
    ].includes(scene)
  ) {
    game.settle({ showdown: true, triggerOrder: "listed" });
    if (game.state.prompt?.type !== "damage") throw new Error("Expected combat damage fixture");
    if (scene === "damage-waiting" || scene === "result" || scene === "replacement") {
      game.playerOne.assignDamage(game.state.prompt.targets);
      if (scene === "result" || scene === "replacement") {
        const prompt = game.state.prompt;
        if (prompt?.type !== "damage") throw new Error("Expected defender damage");
        game.playerTwo.assignDamage(prompt.targets);
        game.settle({ triggerOrder: "listed" });
      }
    }
  }
  return game.state;
}
