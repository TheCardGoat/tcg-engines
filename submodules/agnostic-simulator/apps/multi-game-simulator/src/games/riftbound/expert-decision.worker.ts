import { installDecisionWorker } from "../../simulator/bot/decision-worker";
import { timedExpertDecision } from "./timed-expert-decision";

installDecisionWorker((_: null) => timedExpertDecision);
