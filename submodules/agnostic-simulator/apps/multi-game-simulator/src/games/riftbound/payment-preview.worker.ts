import { installDecisionWorker } from "../../simulator/bot/decision-worker";
import { prepareHumanPayment } from "./payment-preview";
installDecisionWorker((_: null) => prepareHumanPayment);
