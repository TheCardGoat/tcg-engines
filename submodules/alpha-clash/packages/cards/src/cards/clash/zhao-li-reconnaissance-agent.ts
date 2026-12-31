import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/zhao-li-reconnaissance-agent.generated.ts";
import { reconnaissanceAgent } from "../../authoring/reconnaissance-agent.ts";
export const ZhaoLiReconnaissanceAgent = defineCard(acPrintedCard, {
  ...reconnaissanceAgent,
});
