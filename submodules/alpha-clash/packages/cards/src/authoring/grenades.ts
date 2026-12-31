import type { AcAbility, AcCondition, AcEffect } from "@tcg/alpha-clash-types";
/** 704.36b. The original Grenades print the effect in full, without the keyword. */
export const toss: AcAbility = {
  kind: "triggered",
  text: "When the attached Clash card attacks, you may attach this to target opposing Clash card for free.",
  trigger: { event: "attackDeclared" },
  condition: { type: "hostControlledBy", controller: "friendly" },
  optional: true,
  effects: [
    {
      type: "attach",
      weapon: { type: "source" },
      host: {
        type: "declared",
        index: 0,
        selector: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          controller: "opponent",
          canHostSourceWeapon: true,
        },
      },
    },
  ],
};
export const enemyHost: AcCondition = { type: "hostControlledBy", controller: "opponent" };
export const spent: AcEffect = { type: "sendToOblivion", target: { type: "source" } };
export const disarm: AcEffect = {
  type: "sendToOblivion",
  target: { type: "bound", binding: "grantingCard" },
};
