import {
  applyAction,
  combatDamagePlans,
  damageRanks,
  previewCombatDamage,
  RiftboundTestEngine,
  type CombatDamageEntry,
  type PlayerId,
} from "@tcg/riftbound-engine";
import { expect, it } from "vitest";
import { damagePriorityChoice, reorderDamagePriority } from "./damage-priority-choice";

const roles = ["Tank", "Unit", "Backline"] as const;
type Role = (typeof roles)[number];
const twoMight: Record<Role, string> = {
  Tank: "ogn-087-298", // Lecturing Yordle
  Unit: "ogn-136-298", // Pit Rookie
  Backline: "unl-043-219", // Enthusiastic Promoter
};
const formations = [
  ["Tank"],
  ["Unit"],
  ["Backline"],
  ["Tank", "Unit"],
  ["Tank", "Backline"],
  ["Unit", "Backline"],
  ["Tank", "Unit", "Backline"],
] satisfies Role[][];

// A buffed Recruit contributes the exact budget. The other seat moves or defends
// with 2/3/4 Might in the chosen rank and a single 2-Might unit in every other rank.
function formCombat(player: PlayerId, formation: Role[], amount: number, triple?: Role) {
  const units = formation.flatMap((role) =>
    (role === triple ? [0, 1, 2] : [0]).map((buff) => ({ cardId: twoMight[role], buff })),
  );
  const recruit = [{ cardId: "ven-t04", buff: amount - 1 }];
  const field = "battlefield:0" as const;
  const game = new RiftboundTestEngine(
    {
      p1: { deck: [], board: player === "p1" ? recruit : units },
      p2: {
        deck: [],
        board: (player === "p1" ? units : recruit).map((unit) => ({ ...unit, location: field })),
      },
    },
    ["ogn-280-298", "ogn-297-298"],
  );
  game.playerOne.act({ type: "setPriority", mode: "full-control" });
  game.playerTwo.act({ type: "setPriority", mode: "full-control" });
  game.playerOne.move(
    Object.values(game.state.cards)
      .filter((card) => card.controller === "p1" && card.zone === "board")
      .map((card) => card.id),
    field,
  );
  game.settle({ showdown: true, triggerOrder: "listed" });
  if (player === "p2") game.playerOne.assignDamage([game.id("p2", "ven-t04", "board")]);
  const state = game.state;
  expect(state.prompt).toMatchObject({ type: "damage", player, amount });
  return state;
}

function receipt(entries: CombatDamageEntry[]) {
  return entries
    .map(({ id, input, damage, lethal, defeat }) => [id, input, damage, lethal, defeat])
    .sort();
}

for (const player of ["p1", "p2"] as const) {
  for (const formation of formations) {
    it(`preserves native damage orders for ${player} into ${formation.join(" + ")}`, () => {
      for (const [rankIndex, role] of formation.entries()) {
        const before = 2 * rankIndex;
        for (const damage of [1, 3]) {
          const state = formCombat(player, formation, before + damage, role);
          const search = combatDamagePlans(state, player);
          expect(search.complete).toBe(true);
          const choice = damagePriorityChoice(state, player, search);
          expect(choice?.kind).toBe(damage === 1 ? undefined : "order");
          expect(choice).toMatchObject({ group: role, damage });
          if (!choice) throw new Error("Expected a choice between three units");
          const recommended = search.plans[0]!.order;
          const ids = choice.unitIds;
          expect(ids).toEqual(
            recommended.filter(
              (id) => damageRanks(state, state.cards[id]!, player)[0] === roles.indexOf(role),
            ),
          );
          expect(ids).toHaveLength(3);
          for (const plan of search.plans) {
            if (plan.preview.status !== "ready") throw new Error("Expected exact native preview");
            const inRank = plan.order.filter((id) => ids.includes(id));
            const selected = reorderDamagePriority(
              recommended,
              ids,
              choice.kind === "order"
                ? inRank
                : [inRank[0]!, ...ids.filter((id) => id !== inRank[0])],
            );
            if (!selected) throw new Error("Cannot express a native order in the prompt");
            const projected = previewCombatDamage(state, player, selected);
            if (projected.status !== "ready") throw new Error("Prompt produced an illegal order");
            expect(receipt(projected.entries)).toEqual(receipt(plan.preview.entries));
            expect(selected.filter((id) => !ids.includes(id))).toEqual(
              recommended.filter((id) => !ids.includes(id)),
            );
            const applied = applyAction(state, player, { type: "assignDamage", order: selected });
            if (!applied.ok) throw new Error(applied.error);
            if (player === "p1") {
              expect(applied.state.showdown?.assignments.p1).toEqual(
                Object.fromEntries(projected.entries.map(({ id, damage }) => [id, damage])),
              );
            } else {
              for (const { id, damage } of projected.entries.filter((entry) => entry.damage > 0)) {
                expect(applied.state.events).toContainEqual(
                  expect.objectContaining({
                    type: "combatDamage",
                    player,
                    card: id,
                    amount: damage,
                  }),
                );
              }
            }
          }
        }
        const fullRank = before + 9;
        const overkill = 9 + 2 * (formation.length - 1) + 1;
        for (const amount of new Set([fullRank, overkill, ...(before ? [before] : [])])) {
          const state = formCombat(player, formation, amount, role);
          const search = combatDamagePlans(state, player);
          expect(search.automatic).toBe(true);
          expect(damagePriorityChoice(state, player, search)).toBeUndefined();
        }
      }
      const singletons = formCombat(player, formation, 1);
      const forced = combatDamagePlans(singletons, player);
      expect(forced.plans).toHaveLength(1);
      expect(damagePriorityChoice(singletons, player, forced)).toBeUndefined();
    });
  }
}
