import { createAlphaClashExpert } from "@tcg/alpha-clash-engine";
import type { ExpertReply, ExpertRequest } from "./practice-expert";

const expert = createAlphaClashExpert();
self.onmessage = (event: MessageEvent<ExpertRequest>) => {
  const { id, state, seat } = event.data;
  let reply: ExpertReply;
  try {
    reply = { id, command: expert.decide(state, seat).command };
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(reply);
};
