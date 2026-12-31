//
// Grenade Launcher (ac-ac4-025) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
const hunter = {
  type: "contenderHasSymbol",
  controller: "friendly",
  symbol: "alpha-hunter",
} as const;
const grenade = {
  type: "card",
  cardTypes: ["accessory"],
  subtypes: ["weapon"],
  nameIncludes: "Grenade",
  controller: "friendly",
} as const;
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/grenade-launcher.generated.ts";

export const GrenadeLauncher = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Pay B or R to attach one of your Grenade Weapons to an opposing Clash card.",
      phase: "primary",
      condition: { type: "selfAttached" },
      cost: { kind: "resources", cost: { total: 1, pips: { black: 1 } } },
      alternateCosts: [{ kind: "resources", cost: { total: 1, pips: { red: 1 } } }],
      effects: [
        {
          type: "optionalAttach",
          required: true,
          weapon: { ...grenade, zones: ["accessory", "clash"] },
          host: { type: "card", zones: ["clash"], cardTypes: ["clash"], controller: "opponent" },
        },
      ],
    },
    {
      kind: "static",
      condition: hunter,
      text: "Alpha Hunter reduces the black pip of Grenade Weapons.",
      playCostReduction: { target: grenade, color: "black", amount: 1 },
    },
    {
      kind: "static",
      condition: hunter,
      text: "Alpha Hunter reduces the red pip of Grenade Weapons.",
      playCostReduction: { target: grenade, color: "red", amount: 1 },
    },
  ],
});
