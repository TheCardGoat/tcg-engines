import { main } from "./server.ts";
import { riftboundAdapter } from "./riftbound-adapter.ts";

/** Entry point: `bun src/serve.ts` (or node --experimental-transform-types). */
await main(riftboundAdapter());
