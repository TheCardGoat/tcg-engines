import { RiftboundTestEngine } from "@tcg/riftbound-engine";

const yordle = "ogn-087-298"; // Lecturing Yordle, 2 Might Tank.
const rookie = "ogn-136-298"; // Pit Rookie, 2 Might.
const sergeant = "ogn-219-298"; // Vanguard Sergeant, 4 Might.
const recruit = "ven-t04"; // Recruit, 1 Might.
const tanks = [yordle, "ogn-191-298", "ogn-067-298"]; // 2, 4 and 5 Might.
const units = [rookie, "ogn-274-298", sergeant]; // 2, 3 and 4 Might.
const backline = ["unl-043-219", "ogn-068-298", "unl-090-219"]; // 2, 3 and 4 Might.

// In the seven formations each earlier group takes two damage, leaving five to divide.
const formations = [
  { value: "formation-tanks", label: "Tanks only", fixed: [], choosing: tanks },
  { value: "formation-units", label: "Regular units only", fixed: [], choosing: units },
  { value: "formation-backline", label: "Backline only", fixed: [], choosing: backline },
  {
    value: "formation-tanks-units",
    label: "Tanks and regular units",
    fixed: [yordle],
    choosing: units,
  },
  {
    value: "formation-tanks-backline",
    label: "Tanks and Backline",
    fixed: [yordle],
    choosing: backline,
  },
  {
    value: "formation-units-backline",
    label: "Regular units and Backline",
    fixed: [rookie],
    choosing: backline,
  },
  {
    value: "formation-all",
    label: "Tanks, regular units and Backline",
    fixed: [yordle, rookie],
    choosing: backline,
  },
  {
    value: "formation-backline-chip",
    label: "Choose one of three Backline units for 1 damage",
    fixed: [],
    choosing: backline,
    attackers: [recruit],
  },
];

export const combatFormationFixtures = formations.map(({ value, label }) => ({
  value,
  label: `Combat formation · ${label}`,
}));

export function createCombatFormationFixture(scene: string) {
  const formation = formations.find(({ value }) => value === scene);
  if (!formation) return;
  const field = "battlefield:0" as const;
  const attackers = formation.attackers ?? [
    sergeant,
    recruit,
    ...formation.fixed.map(() => rookie),
  ];
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: ["ogn-095-298", "ogn-057-298"],
        board: attackers.map((cardId) => ({ cardId })),
      },
      p2: {
        hand: ["ogn-095-298"],
        board: [...formation.fixed, ...formation.choosing].map((cardId) => ({
          cardId,
          location: field,
        })),
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.act({ type: "setPriority", mode: "full-control" });
  game.playerTwo.act({ type: "setPriority", mode: "full-control" });
  game.playerOne.move(
    [...new Set(attackers)].flatMap((id) => game.ids("p1", id, "board")),
    field,
  );
  game.settle({ showdown: true, triggerOrder: "listed" });
  return game.state;
}
