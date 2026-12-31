import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/i-am-demise.generated.ts";
import { iAmDemise } from "../../authoring/i-am-demise.ts";
export const IAmDemise = defineCard(acPrintedCard, iAmDemise);
