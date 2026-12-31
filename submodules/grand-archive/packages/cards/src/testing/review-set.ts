// Test-only lookup across the release boundary. A promoted card keeps its
// named export, but now uses the generated production module. Never export
// drafts from the package or the playable registry.
export * from "../cards/index.ts";
export * from "./generated/candidate-cards.ts";
