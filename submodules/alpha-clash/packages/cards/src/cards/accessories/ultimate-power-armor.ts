//
// Ultimate Power Armor (ac-tp1-031) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/ultimate-power-armor.generated.ts";

export const UltimatePowerArmor = defineCard(acPrintedCard, {
  keywords: ["rivaled"],
  attachRestriction: {
    text: "Attach only to Moxie or Webber.",
    host: { type: "card", zones: ["contender"], characterNames: ["Moxie", "Webber"] },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "The host gains +1/+1, an Attack trigger and up to five differently named Contender Weapons.",
      statMod: { target: { type: "self" }, attack: 1, defense: 1 },
      contenderWeaponLimit: 5,
      distinctContenderWeapons: true,
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          trigger: { event: "attackDeclared" },
          text: "Get +1/+1 and Flight for this turn.",
          effects: [
            {
              type: "modifyStats",
              target: { type: "self" },
              duration: "endOfTurn",
              attack: 1,
              defense: 1,
            },
            {
              type: "gainKeyword",
              target: { type: "self" },
              duration: "endOfTurn",
              keyword: "flight",
            },
          ],
        },
      },
    },
    {
      kind: "triggered",
      text: "On your turn, attach the first Contender Weapon as it enters without paying.",
      trigger: { event: "enterPlay", firstContenderWeaponOnOwnTurn: true },
      observer: { controller: "any" },
      effects: [
        {
          type: "optionalAttach",
          weapon: { type: "eventCard", zones: ["accessory"] },
          host: { type: "contender", controller: "friendly" },
        },
      ],
    },
    {
      kind: "static",
      text: "You may copy each Grenade trigger while it is attached to an opposing card.",
      condition: { type: "selfAttached" },
      copyAttachedTrigger: { nameIncludes: "Grenade" },
    },
    {
      kind: "activated",
      activation: "hand",
      counter: "play",
      text: "Discard this to give target friendly Contender Weapon Safeguard this turn.",
      cost: { kind: "discardSelf" },
      effects: [
        {
          type: "gainKeyword",
          target: {
            type: "card",
            zones: ["accessory"],
            subtypes: ["contender-weapon"],
            controller: "friendly",
            chosen: true,
          },
          keyword: "safeguard",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
