import { installDecisionWorker } from "../../simulator/bot/decision-worker";
import { createReviewBot } from "./review-decision";
installDecisionWorker(createReviewBot);
