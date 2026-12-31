import { main } from "./server.ts";
import { cyberpunkAdapter } from "./cyberpunk-adapter.ts";

/** Entry point: `node --experimental-transform-types src/serve.ts` (or bun). */
await main(cyberpunkAdapter());
