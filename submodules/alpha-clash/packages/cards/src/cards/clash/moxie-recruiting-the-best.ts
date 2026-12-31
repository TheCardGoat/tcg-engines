import { defineCard } from "../../authoring/card.ts";
import { BADGE_TOKEN } from "../../authoring/tokens.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/moxie-recruiting-the-best.generated.ts";

export const MoxieRecruitingTheBest = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Create one red Badge Weapon Accessory token.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "createTokens", controller: "friendly", amount: 1, token: BADGE_TOKEN }],
    },
  ],
});
