//
// Weapon of Choice (ac-sotv-033) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/weapon-of-choice.generated.ts";

export const WeaponOfChoice = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only Alpha Hunters and Rogues.",
    host: { type: "card", zones: ["contender"], affiliations: ["alpha-hunter", "rogue"] },
  },
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "selfAttached" },
      text: "Give the host +1/+0 and prevent obstruction by Clash cards with defense three or more.",
      effects: [
        { type: "modifyStats", target: { type: "self" }, attack: 1, duration: "endOfClash" },
        { type: "prohibitObstruction", clashDefenseAtLeast: 3 },
      ],
    },
    {
      kind: "activated",
      counter: "attack",
      text: "Send this Weapon to Oblivion to give the attacking Clash a Bounty Counter.",
      cost: { kind: "sendSelf" },
      effects: [
        {
          type: "addCounters",
          amount: 1,
          counter: "bounty",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            attacking: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
