import { createBuilder } from "vite";

// Use the same app build as the Vite CLI, including SvelteKit's adapter.
const builder = await createBuilder({}, null);
await builder.buildApp();
