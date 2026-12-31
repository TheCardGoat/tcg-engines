import { installDecisionWorker } from "../../simulator/bot/decision-worker";
import { decideRiftboundBot } from "./practice";
installDecisionWorker((_: null) => decideRiftboundBot);
